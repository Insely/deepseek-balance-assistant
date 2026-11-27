import { expect, it, vi } from 'vitest'
import { runtimeAnchors, resolveHarnessRuntime } from '../runtime.js'

it('prefers the running desktop runtime and supports paths containing spaces', () => {
  const anchors = runtimeAnchors({ platform: 'linux', resourcesPath: '/opt/Custom Harness/resources', entryPoint: '/opt/cli/main.js', execPath: '/opt/node', runtimeRoot: '' })
  expect(anchors[0]).toBe('/opt/Custom Harness/resources/app.asar/dsh/package.json')
  expect(anchors).toContain('/opt/cli/main.js')
  expect(anchors.join(' ')).not.toContain('/Applications/')
})

it('allows an explicit runtime root and falls back only when dependencies cannot resolve', () => {
  expect(runtimeAnchors({ platform: 'linux', runtimeRoot: '/custom/dsh' })[0]).toBe('/custom/dsh/package.json')
  const runtime = Object.assign(() => {}, { resolve: vi.fn() })
  const factory = vi.fn(anchor => { if (anchor === 'missing') throw new Error('not found'); return runtime })
  expect(resolveHarnessRuntime(['missing', 'working'], factory)).toBe(runtime)
  expect(factory).toHaveBeenCalledTimes(2)
})

it('reports a clear error when run outside a Harness runtime', () => {
  expect(() => resolveHarnessRuntime(['missing'], () => { throw new Error('not found') })).toThrow('DSH_RUNTIME_ROOT')
})
