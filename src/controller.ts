/**
 * Balance state and refresh scheduling for the sidebar row.
 *
 * The controller owns every trigger, timer and Remote subscription, and is
 * attached to the **plugin lifecycle** (see `apply()` in `client.tsx`) rather
 * than to the row component: collapsing the sidebar unmounts the row, and the
 * startup read, focus refresh, turn-end refresh, poll and credential changes must
 * keep working while it is hidden.
 *
 * The row itself only reads the snapshot and asks for forced refreshes.
 */
import type { WalletSet } from './balance'
import { normalizeWalletSet } from './balance'
import { CLIENT_VERSION, FOCUS_THROTTLE_MS, REQUEST_TIMEOUT_MS, ROW_ID } from './constants'
import { balanceError, remoteBalanceError } from './errors'
import { DEFAULT_SETTINGS, normalizeSettings, type BalanceSettings } from './settings'
import { StartupRetrySequence } from './startup-retry'
import type { BalanceResult, ClientContext, RemoteResult } from './types'
import { observeModelSource, type BalanceSource } from './model-source'

/** Official platform destinations for balance details. */
export interface AccountLinks {
  usageUrl?: string
  topUpUrl?: string
}

/** Everything the row renders from. */
export interface RowSnapshot {
  source: BalanceSource
  /** Latest wallet snapshot, `null` when signed out or never read. */
  wallets: WalletSet | null
  /** Epoch milliseconds of the read that produced `wallets`. */
  fetchedAt: number | null
  /** Whether the Host reports a missing API key. */
  signedOut: boolean
  /** Last failure description, or `null`. */
  error: string | null
  /** Whether a read is in flight or a startup retry is queued. */
  refreshing: boolean
  /** Whether any read or cache restore has completed. */
  initialized: boolean
  /** Platform destinations for the tooltip actions. */
  links: AccountLinks
}

function linksForSource(source: BalanceSource): AccountLinks {
  return source === 'account' || source === 'api-key'
    ? { usageUrl: 'https://platform.deepseek.com/usage', topUpUrl: 'https://platform.deepseek.com/top_up' }
    : {}
}

/** Read the live plugin configuration, falling back to defaults when unserved. */
export function readConfig(ctx: ClientContext): BalanceSettings {
  try {
    const form = ctx.configForms.get(ROW_ID)
    const snapshot = typeof form?.getSnapshot === 'function' ? form.getSnapshot() : undefined
    return normalizeSettings(snapshot?.value)
  } catch {
    return DEFAULT_SETTINGS
  }
}

/**
 * Balance state and refresh triggers.
 *
 * `attach()` is idempotent: the second call is a no-op so a duplicate lifecycle
 * effect cannot register a second set of listeners or a second startup read.
 */
export class BalanceController {
  private ctx: ClientContext
  private listeners = new Set<() => void>()
  private snapshot: RowSnapshot
  private attached = false
  private disposed = false
  private inFlight = false
  private pending = false
  private lastRequestAt = 0
  private pollTimer: ReturnType<typeof setTimeout> | undefined
  private cleanupStack: (() => void)[] = []
  private runningSessions = new Set<string>()
  private credentialGeneration = 0
  private activeRequest: AbortController | undefined
  /** Startup retry schedule, owned by this controller. */
  private startupRetry = new StartupRetrySequence()
  /** Pending startup retry timer, cleared on teardown and on success. */
  private startupRetryTimer: ReturnType<typeof setTimeout> | undefined
  /** Whether the in-flight read is a startup attempt (only those retry). */
  private requestIsStartup = false
  /** Whether the queued follow-up read must continue the startup sequence. */
  private pendingStartup = false

  constructor(ctx: ClientContext) {
    this.ctx = ctx
    this.snapshot = {
      source: 'none',
      wallets: null,
      fetchedAt: null,
      signedOut: false,
      error: null,
      refreshing: false,
      initialized: false,
      links: {},
    }
  }

  /** Subscribe to snapshot replacements. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** Current snapshot (stable between mutations). */
  getSnapshot = (): RowSnapshot => this.snapshot

  /** Force a read, still sharing the in-flight/queued slot. */
  refreshNow(): void {
    this.request('manual')
  }

  /**
   * Start every trigger and the startup read. Bound to the plugin lifecycle.
   *
   * @returns the detach cleanup, used directly as the `ctx.effect` disposer.
   */
  attach(): () => void {
    if (this.disposed || this.attached) return () => {}
    this.attached = true
    if (typeof window !== 'undefined') {
      const onFocus = (): void => this.request('focus')
      window.addEventListener('focus', onFocus)
      this.cleanupStack.push(() => window.removeEventListener('focus', onFocus))
    }
    if (typeof document !== 'undefined') {
      const onVisibility = (): void => {
        if (document.visibilityState !== 'visible') return
        const settings = readConfig(this.ctx)
        if (!settings.pollingEnabled) return
        if (Date.now() - this.lastRequestAt < settings.pollingIntervalMs) return
        this.request('visibility')
      }
      document.addEventListener('visibilitychange', onVisibility)
      this.cleanupStack.push(() => document.removeEventListener('visibilitychange', onVisibility))
    }
    try {
      const off = this.ctx.remote.$on('api-session/status', (sessionId: string, running: boolean) => {
        if (running === true) {
          this.runningSessions.add(sessionId)
          return
        }
        if (this.runningSessions.delete(sessionId)) this.request('turn')
      })
      if (typeof off === 'function') this.cleanupStack.push(off)
    } catch {
      /* a deployment without forwarded session status simply polls */
    }
    const onCredential = (): void => {
      this.credentialGeneration += 1
      this.activeRequest?.abort()
      this.cancelStartupRetries()
      this.update({ wallets: null, fetchedAt: null, signedOut: false, error: null })
      this.request('credential')
    }
    for (const event of ['credentials/reference-updated', 'credentials/record-updated', 'deepseek-account/session-expired']) {
      this.cleanupStack.push(this.ctx.remote.$on(event, onCredential))
    }
    try {
      let reference = readConfig(this.ctx).apiKeyEnv
      const stop = this.ctx.configForms.get(ROW_ID)?.subscribe?.(() => {
        const next = readConfig(this.ctx).apiKeyEnv
        if (reference === next) return
        reference = next
        if (this.snapshot.source === 'api-key') onCredential()
      })
      if (typeof stop === 'function') this.cleanupStack.push(stop)
    } catch { /* older Hosts can still apply changes at the next poll */ }
    let starting = true
    this.cleanupStack.push(observeModelSource(this.ctx, source => {
      if (source === this.snapshot.source) return
      this.credentialGeneration += 1
      this.activeRequest?.abort()
      this.cancelStartupRetries()
      this.update({ source, links: linksForSource(source), wallets: null, fetchedAt: null, signedOut: false, error: null, initialized: false, refreshing: false })
      if (!starting) this.request('model-source')
    }))
    starting = false
    this.schedulePoll()
    this.beginStartup()
    return () => this.detach()
  }

  /** Stop triggers and timers; state and cache survive. */
  detach(): void {
    this.attached = false
    this.credentialGeneration += 1
    this.activeRequest?.abort()
    this.pending = false
    this.pendingStartup = false
    this.cancelStartupRetries()
    for (const cleanup of this.cleanupStack.splice(0)) {
      try {
        cleanup()
      } catch {
        /* cleanup is best effort */
      }
    }
    this.stopPoll()
  }

  /** Release everything; called when the plugin unloads. */
  dispose(): void {
    this.disposed = true
    this.detach()
    this.listeners.clear()
  }

  /** Publish a partial snapshot. */
  private update(patch: Partial<RowSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch }
    for (const listener of this.listeners) listener()
  }

  /** Open the startup retry sequence and fire its first read. */
  private beginStartup(): void {
    this.startupRetry.begin()
    this.request('startup', { startup: true })
  }

  /**
   * Schedule the next startup retry after one completed attempt.
   *
   * Only startup attempts reach this method, so other triggers never retry.
   * Scheduling happens after the attempt settled, never while it is in flight.
   *
   * @param ready - whether the attempt produced a ready snapshot.
   */
  private afterStartupAttempt(ready: boolean): void {
    const schedule = this.startupRetry.afterAttempt(ready)
    if (schedule === undefined) return
    this.startupRetryTimer = setTimeout(() => {
      this.startupRetryTimer = undefined
      if (this.disposed || !this.attached || !this.startupRetry.active) return
      if (this.inFlight) {
        // A different trigger already reads; continue the sequence afterwards
        // instead of racing the in-flight merge.
        this.pending = true
        this.pendingStartup = true
        return
      }
      this.request('startup-retry', { startup: true })
    }, schedule.delayMs)
  }

  /** Clear the queued startup retry, if any, and close the sequence. */
  private cancelStartupRetries(): void {
    this.startupRetry.cancel()
    if (this.startupRetryTimer === undefined) return
    clearTimeout(this.startupRetryTimer)
    this.startupRetryTimer = undefined
  }

  /**
   * Request one balance read.
   *
   * @param reason - trigger identity; only `focus` is throttled.
   * @param options - `startup` marks an attempt that participates in the startup
   *   retry sequence.
   */
  private request(reason: string, options: { startup?: boolean } = {}): void {
    if (this.disposed || !this.attached) return
    if (this.inFlight) {
      this.pending = true
      if (options.startup === true) this.pendingStartup = true
      return
    }
    const now = Date.now()
    if (reason === 'focus' && now - this.lastRequestAt < FOCUS_THROTTLE_MS) return
    this.lastRequestAt = now
    this.inFlight = true
    const generation = this.credentialGeneration
    const activeRequest = new AbortController()
    this.activeRequest = activeRequest
    this.requestIsStartup = options.startup === true
    if (this.requestIsStartup || this.snapshot.initialized) this.update({ refreshing: true })
    void this.fetchOnce(activeRequest.signal).then((ready) => {
      this.inFlight = false
      if (this.activeRequest === activeRequest) this.activeRequest = undefined
      if (this.disposed || !this.attached) return
      const startup = this.requestIsStartup
      this.requestIsStartup = false
      if (generation === this.credentialGeneration) {
        this.update({ initialized: true })
        if (startup) this.afterStartupAttempt(ready)
        else if (ready) this.cancelStartupRetries()
      }
      if (!this.startupRetry.active) this.update({ refreshing: false })
      const rerun = this.pending
      const rerunIsStartup = this.pendingStartup && this.startupRetry.active
      this.pending = false
      this.pendingStartup = false
      if (rerun) this.request(rerunIsStartup ? 'startup-queued' : 'queued', { startup: rerunIsStartup })
    })
  }

  /**
   * Execute one API-key balance read under the client timeout.
   *
   * @returns whether the read produced a ready wallet snapshot.
   */
  private async fetchOnce(signal: AbortSignal): Promise<boolean> {
    const remote = this.ctx.remote
    const generation = this.credentialGeneration
    const source = this.snapshot.source
    if (source === 'none' || source === 'unsupported') {
      this.update({ wallets: null, fetchedAt: null, error: source === 'unsupported' ? 'unsupported-provider' : null, signedOut: false })
      return true
    }
    let response: RemoteResult<BalanceResult>
    try {
      response = await this.withTimeout(source === 'account'
        ? remote.account.getBalance({ version: CLIENT_VERSION, locale: this.ctx.locale.getSnapshot().active ?? 'zh-CN', timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60 })
        : remote.deepseekApiBalance.getBalance(), signal)
    } catch (error) {
      if (!this.disposed && generation === this.credentialGeneration) this.update({ wallets: null, fetchedAt: null, error: error instanceof Error && error.message === 'timeout' ? 'timeout' : 'plugin-unavailable' })
      return false
    }
    if (this.disposed || generation !== this.credentialGeneration) return false
    const result = response
    if (result === undefined || result === null || result.ok !== true) {
      this.update({ wallets: null, fetchedAt: null, error: remoteBalanceError(result?.ok === false ? result.error : undefined) })
      return false
    }
    const value = result.value
    if (value === null) {
      this.update({ wallets: null, fetchedAt: null, signedOut: true, error: null })
      return false
    }
    if (typeof value !== 'object' || value === undefined) {
      this.update({ wallets: null, fetchedAt: null, error: 'invalid-response' })
      return false
    }
    if (value.status === 'ready') {
      const wallets = normalizeWalletSet(value)
      const fetchedAt = Date.now()
      this.update({ wallets, fetchedAt, signedOut: false, error: null })
      return true
    }
    const error = balanceError(value.error ?? 'failed')
    this.update({ wallets: null, fetchedAt: null, signedOut: false, error })
    return ['invalid-key', 'rate-limited', 'credential-read-failed'].includes(error)
  }

  /** (Re)schedule the fallback poll using the live interval. */
  private schedulePoll(): void {
    this.stopPoll()
    if (this.disposed || !this.attached) return
    const { pollingIntervalMs } = readConfig(this.ctx)
    this.pollTimer = setTimeout(() => {
      this.pollTimer = undefined
      try {
        const settings = readConfig(this.ctx)
        if (
          this.attached &&
          settings.pollingEnabled &&
          typeof document !== 'undefined' &&
          document.visibilityState === 'visible'
        ) {
          this.request('poll')
        }
      } finally {
        this.schedulePoll()
      }
    }, pollingIntervalMs)
  }

  /** Cancel the pending poll. */
  private stopPoll(): void {
    if (this.pollTimer === undefined) return
    clearTimeout(this.pollTimer)
    this.pollTimer = undefined
  }

  /** Race one request against the client timeout. */
  private withTimeout<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const clean = (): void => { clearTimeout(timer); signal.removeEventListener('abort', abort) }
      const abort = (): void => { clean(); reject(new Error('cancelled')) }
      const timer = setTimeout(() => { clean(); reject(new Error('timeout')) }, REQUEST_TIMEOUT_MS)
      signal.addEventListener('abort', abort, { once: true })
      promise.then(value => { clean(); resolve(value) }, error => { clean(); reject(error) })
      if (signal.aborted) abort()
    })
  }
}
