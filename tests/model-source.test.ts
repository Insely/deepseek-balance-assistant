import { expect, it } from 'vitest'
import { observeModelSource } from '../src/model-source'
import type { ClientContext } from '../src/types'

function store<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  return { getSnapshot: () => value, subscribe: (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn) }, set: (next: T) => { value = next; for (const fn of listeners) fn() }, listeners }
}

it('follows session switches, ignores the previous session and cleans up subscriptions', () => {
  const session = store<{ key?: string }>({ key: 'one' })
  const one = store({ current: { provider: 'deepseek-official' } })
  const two = store({ current: { provider: 'deepseek-account' } })
  const ctx = { uiSession: { adapter: { current: session } }, modelDirectories: { directoryFor: (id: string) => ({ store: id === 'one' ? one : two }) } } as unknown as ClientContext
  const seen: string[] = []
  const stop = observeModelSource(ctx, source => seen.push(source))
  expect(seen).toEqual(['api-key'])
  session.set({ key: 'two' })
  expect(seen).toEqual(['api-key', 'account'])
  one.set({ current: { provider: 'unrelated' } })
  expect(seen).toHaveLength(2)
  session.set({})
  expect(seen.at(-1)).toBe('none')
  stop()
  expect(session.listeners.size + one.listeners.size + two.listeners.size).toBe(0)
})

it('rebinds a restored session even when its id is unchanged', () => {
  const session = store({ key: 'same-id' })
  const old = store({ current: { provider: 'deepseek-official' } })
  const restored = store({ current: { provider: 'deepseek-account' } })
  let model = old
  const ctx = { uiSession: { adapter: { current: session } }, modelDirectories: { directoryFor: () => ({ store: model }) } } as unknown as ClientContext
  const seen: string[] = []
  const stop = observeModelSource(ctx, source => seen.push(source))
  model = restored
  session.set({ key: 'same-id' })
  expect(seen).toEqual(['api-key', 'account'])
  expect(old.listeners.size).toBe(0)
  stop()
})
