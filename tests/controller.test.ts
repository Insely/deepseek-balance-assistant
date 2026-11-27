import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BalanceController } from '../src/controller'
import type { ClientContext } from '../src/types'

/** Startup outcome the fake account Remote returns for one attempt. */
type Outcome = 'ready' | 'failed' | 'null' | 'reject'

interface Harness {
  ctx: ClientContext
  /** Timestamps of every `getBalance` call. */
  balanceCalls: number[]
  accountCalls: number[]
  setProvider(provider: string): void
  focusHandlers: Set<() => void>
  visibilityHandlers: Set<() => void>
  /** Effect cleanups registered through `ctx.effect`. */
  cleanups: (() => void)[]
  events: Map<string, (...args: any[]) => void>
}

/**
 * Build a Cordis-like Client context around a scripted account Remote.
 *
 * @param outcomes - one outcome per balance read, the last one repeats.
 */
function createHarness(outcomes: Outcome[]): Harness {
  const balanceCalls: number[] = []
  const accountCalls: number[] = []
  const modelListeners = new Set<() => void>()
  let provider = 'deepseek-official'
  const focusHandlers = new Set<() => void>()
  const visibilityHandlers = new Set<() => void>()
  const cleanups: (() => void)[] = []
  const events = new Map<string, (...args: any[]) => void>()
  let read = 0

  const nextOutcome = (): Outcome => {
    const outcome = outcomes[Math.min(read, outcomes.length - 1)] ?? 'failed'
    read += 1
    return outcome
  }

  const windowStub = {
    addEventListener: (type: string, listener: () => void): void => {
      if (type === 'focus') focusHandlers.add(listener)
    },
    removeEventListener: (type: string, listener: () => void): void => {
      if (type === 'focus') focusHandlers.delete(listener)
    },
  }
  const documentStub = {
    visibilityState: 'visible',
    addEventListener: (type: string, listener: () => void): void => {
      if (type === 'visibilitychange') visibilityHandlers.add(listener)
    },
    removeEventListener: (type: string, listener: () => void): void => {
      if (type === 'visibilitychange') visibilityHandlers.delete(listener)
    },
  }
  ;(globalThis as Record<string, unknown>).window = windowStub
  ;(globalThis as Record<string, unknown>).document = documentStub

  const readyValue = {
    status: 'ready' as const,
    value: [{ currency: 'CNY', balance: '12.5' }],
    bonusWallets: [],
  }

  const ctx = {
    uiSession: { adapter: { current: { getSnapshot: () => ({ key: 's1' }), subscribe: () => () => {} } } },
    modelDirectories: { directoryFor: () => ({ store: { getSnapshot: () => ({ current: { provider } }), subscribe: (listener: () => void) => { modelListeners.add(listener); return () => modelListeners.delete(listener) } } }) },
    effect: (callback: () => void | (() => void)): (() => void) => {
      const cleanup = callback()
      if (typeof cleanup === 'function') cleanups.push(cleanup)
      return () => {}
    },
    locale: {
      register: () => () => {},
      bind: () => (key: string) => key,
      getSnapshot: () => ({ active: 'zh-CN', revision: 1 }),
    },
    slots: {
      inject: () => () => {},
      register: () => () => {},
    },
    configForms: {
      get: () => ({
        getSnapshot: () => ({
          status: 'ready',
          // Polling off keeps the fake timers deterministic; the startup path is what is under test.
          value: { pollingEnabled: false, pollingIntervalMs: 60000, warnThresholdCny: 10, dangerThresholdCny: 1 },
          writable: true,
        }),
        subscribe: () => () => {},
        set: () => true,
        mutate: () => true,
      }),
    },
    remote: {
      $on: (name: string, listener: (...args: any[]) => void) => { events.set(name, listener); return () => events.delete(name) },
      account: { getBalance: async () => { accountCalls.push(Date.now()); return { ok: true, value: { status: 'ready', value: [{ currency: 'CNY', balance: '20.00' }], bonusWallets: [] } } } },
      deepseekApiBalance: {
        getBalance: () => {
          balanceCalls.push(Date.now())
          const outcome = nextOutcome()
          if (outcome === 'reject') return Promise.reject(new Error('boom'))
          if (outcome === 'null') return Promise.resolve({ ok: true, value: null })
          if (outcome === 'failed') return Promise.resolve({ ok: true, value: { status: 'failed' } })
          return Promise.resolve({ ok: true, value: readyValue })
        },
      },
    },
  } as unknown as ClientContext

  return { ctx, balanceCalls, accountCalls, focusHandlers, visibilityHandlers, cleanups, events, setProvider: value => { provider = value; for (const listener of modelListeners) listener() } }
}

/** Let pending promise chains inside one request settle. */
async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0)
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(1_700_000_000_000)
})

afterEach(() => {
  vi.useRealTimers()
  delete (globalThis as Record<string, unknown>).window
  delete (globalThis as Record<string, unknown>).document
})

describe('BalanceController.attach', () => {
  it('queries account balance for an account model and API balance after switching back', async () => {
    const harness = createHarness(['ready'])
    harness.setProvider('deepseek-account')
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()
    await settle()
    expect(harness.balanceCalls).toHaveLength(0)
    expect(harness.accountCalls).toHaveLength(1)
    expect(controller.getSnapshot()).toMatchObject({ source: 'account', wallets: { value: [{ balance: '20.00' }] } })
    harness.setProvider('deepseek-official')
    expect(controller.getSnapshot().wallets).toBeNull()
    await settle()
    expect(harness.balanceCalls).toHaveLength(1)
    expect(controller.getSnapshot()).toMatchObject({ source: 'api-key', wallets: { value: [{ balance: '12.5' }] } })
    detach()
  })

  it('discards a late API response after the user switches to an account model', async () => {
    const harness = createHarness(['ready'])
    let resolve!: (value: any) => void
    harness.ctx.remote.deepseekApiBalance.getBalance = () => new Promise(done => { resolve = done })
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()
    await settle()
    harness.setProvider('deepseek-account')
    await settle()
    expect(harness.accountCalls).toHaveLength(1)
    expect(controller.getSnapshot()).toMatchObject({ source: 'account', wallets: { value: [{ balance: '20.00' }] } })
    resolve({ ok: true, value: { status: 'ready', value: [{ currency: 'CNY', balance: '-0.02' }], bonusWallets: [] } })
    await settle()
    expect(controller.getSnapshot()).toMatchObject({ source: 'account', wallets: { value: [{ balance: '20.00' }] } })
    detach()
  })

  it('does not show a DeepSeek balance for a different provider', async () => {
    const harness = createHarness(['ready'])
    harness.setProvider('other-provider')
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()
    await settle()
    expect(harness.balanceCalls).toHaveLength(0)
    expect(harness.accountCalls).toHaveLength(0)
    expect(controller.getSnapshot()).toMatchObject({ source: 'unsupported', wallets: null, error: 'unsupported-provider' })
    expect(controller.getSnapshot().links).toEqual({})
    detach()
  })

  it('does not expose arbitrary remote error messages or keep a stale amount', async () => {
    const harness = createHarness(['ready'])
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()
    await settle()
    harness.ctx.remote.deepseekApiBalance.getBalance = async () => ({ ok: false, error: { code: 'unexpected', message: 'private response text' } })
    controller.refreshNow()
    await settle()
    expect(controller.getSnapshot()).toMatchObject({ wallets: null, fetchedAt: null, error: 'plugin-unavailable' })
    expect(JSON.stringify(controller.getSnapshot())).not.toContain('private response text')
    detach()
  })

  it('cleans up an in-flight request without waiting for its transport', async () => {
    const harness = createHarness(['ready'])
    let resolve!: (value: any) => void
    harness.ctx.remote.deepseekApiBalance.getBalance = () => new Promise(done => { resolve = done })
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()
    await settle()
    detach()
    expect(vi.getTimerCount()).toBe(0)
    await settle()
    const snapshot = controller.getSnapshot()
    resolve({ ok: true, value: { status: 'ready', value: [{ currency: 'CNY', balance: '99' }], bonusWallets: [] } })
    await settle()
    expect(controller.getSnapshot()).toBe(snapshot)
  })

  it('reads API balance even when accessing account login would throw', async () => {
    const harness = createHarness(['ready'])
    Object.defineProperty(harness.ctx.remote, 'account', { get: () => { throw new Error('Account login must not be used') } })
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()
    await settle()
    expect(controller.getSnapshot().wallets?.value[0]?.balance).toBe('12.5')
    detach()
  })

  it('clears the previous balance immediately when the API credential changes', async () => {
    const harness = createHarness(['ready', 'null'])
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()
    await settle()
    harness.events.get('credentials/reference-updated')?.('DEEPSEEK_API_KEY')
    expect(controller.getSnapshot().wallets).toBeNull()
    await settle()
    expect(controller.getSnapshot().signedOut).toBe(true)
    expect(controller.getSnapshot().fetchedAt).toBeNull()
    detach()
  })

  it('is idempotent: a second attach registers nothing extra', async () => {
    const harness = createHarness(['ready'])
    const controller = new BalanceController(harness.ctx)

    const detachFirst = controller.attach()
    const detachSecond = controller.attach()

    expect(harness.focusHandlers.size).toBe(1)
    expect(harness.visibilityHandlers.size).toBe(1)
    await settle()
    expect(harness.balanceCalls.length).toBe(1)

    detachFirst()
    detachSecond()
    expect(harness.focusHandlers.size).toBe(0)
    expect(harness.visibilityHandlers.size).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('reads once on activation and does not retry a ready startup read', async () => {
    const harness = createHarness(['ready'])
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()

    await settle()
    expect(harness.balanceCalls.length).toBe(1)
    expect(controller.getSnapshot().refreshing).toBe(false)
    expect(controller.getSnapshot().wallets?.value[0]?.balance).toBe('12.5')

    await vi.advanceTimersByTimeAsync(10_000)
    expect(harness.balanceCalls.length).toBe(1)
    detach()
  })

  it('retries a failing startup read at 1s / 2s / 4s and stops when ready', async () => {
    const harness = createHarness(['failed', 'failed', 'ready'])
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()

    await settle()
    expect(harness.balanceCalls.length).toBe(1)
    expect(controller.getSnapshot().refreshing).toBe(true)

    await vi.advanceTimersByTimeAsync(1000)
    expect(harness.balanceCalls.length).toBe(2)
    expect(controller.getSnapshot().refreshing).toBe(true)

    await vi.advanceTimersByTimeAsync(2000)
    expect(harness.balanceCalls.length).toBe(3)
    expect(controller.getSnapshot().refreshing).toBe(false)
    expect(controller.getSnapshot().wallets).not.toBeNull()

    await vi.advanceTimersByTimeAsync(8000)
    expect(harness.balanceCalls.length).toBe(3)
    detach()
  })

  it('gives up after three retries and clears the refreshing flag', async () => {
    const harness = createHarness(['failed'])
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()

    await settle()
    await vi.advanceTimersByTimeAsync(1000 + 2000 + 4000)
    expect(harness.balanceCalls.length).toBe(4)
    expect(controller.getSnapshot().refreshing).toBe(false)

    await vi.advanceTimersByTimeAsync(30_000)
    expect(harness.balanceCalls.length).toBe(4)
    detach()
  })

  it('retries a missing API key and recovers when one becomes available', async () => {
    const harness = createHarness(['null', 'ready'])
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()

    await settle()
    expect(harness.balanceCalls.length).toBe(1)
    await vi.advanceTimersByTimeAsync(1000)
    expect(harness.balanceCalls.length).toBe(2)
    expect(controller.getSnapshot().signedOut).toBe(false)
    detach()
  })

  it('cancels queued startup retries when a manual refresh succeeds', async () => {
    const harness = createHarness(['failed', 'ready'])
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()

    await settle()
    expect(harness.balanceCalls.length).toBe(1)
    controller.refreshNow()
    await settle()
    expect(harness.balanceCalls.length).toBe(2)
    expect(controller.getSnapshot().refreshing).toBe(false)

    await vi.advanceTimersByTimeAsync(10_000)
    expect(harness.balanceCalls.length).toBe(2)
    detach()
  })

  it('never retries failures from non-startup triggers', async () => {
    const harness = createHarness(['ready', 'failed'])
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()

    await settle()
    expect(harness.balanceCalls.length).toBe(1)

    // The 20s focus throttle must have elapsed before the focus trigger.
    await vi.advanceTimersByTimeAsync(20_000)
    const focus = [...harness.focusHandlers][0]
    expect(focus).toBeDefined()
    focus?.()
    await settle()
    expect(harness.balanceCalls.length).toBe(2)

    await vi.advanceTimersByTimeAsync(10_000)
    expect(harness.balanceCalls.length).toBe(2)
    detach()
  })

  it('clears the startup retry timer on detach', async () => {
    const harness = createHarness(['failed'])
    const controller = new BalanceController(harness.ctx)
    const detach = controller.attach()

    await settle()
    expect(harness.balanceCalls.length).toBe(1)
    // One retry timer plus the poll timer are pending.
    expect(vi.getTimerCount()).toBeGreaterThanOrEqual(2)

    detach()
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(harness.balanceCalls.length).toBe(1)
  })
})
