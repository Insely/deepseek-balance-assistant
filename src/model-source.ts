import type { ClientContext } from './types'

export type BalanceSource = 'account' | 'api-key' | 'unsupported' | 'none'

export function sourceForProvider(provider: string | undefined): BalanceSource {
  if (provider === 'deepseek-account') return 'account'
  if (provider === 'deepseek-official') return 'api-key'
  return provider === undefined ? 'none' : 'unsupported'
}

/** Observe the same per-session model store used by the composer's model picker. */
export function observeModelSource(ctx: ClientContext, changed: (source: BalanceSource) => void): () => void {
  const currentSession = ctx.uiSession.adapter.current
  let sessionBinding: unknown = Symbol('initial')
  let stopModel = () => {}
  const syncSession = (): void => {
    const binding = currentSession.getSnapshot()
    if (binding === sessionBinding) return
    sessionBinding = binding
    const key = binding.key
    stopModel()
    stopModel = () => {}
    if (typeof key !== 'string' || key.length === 0) { changed('none'); return }
    try {
      const directory = ctx.modelDirectories.directoryFor(key)
      const syncModel = (): void => changed(sourceForProvider(directory.store.getSnapshot().current?.provider))
      stopModel = directory.store.subscribe(syncModel)
      syncModel()
    } catch { changed('none') }
  }
  const stopSession = currentSession.subscribe(syncSession)
  syncSession()
  return () => { stopSession(); stopModel() }
}
