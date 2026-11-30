import { createRequire } from 'node:module'
import path from 'node:path'

/** Resolve against the running Harness before considering the plugin's own peers. */
export function runtimeAnchors({ platform = process.platform, resourcesPath = process.resourcesPath, entryPoint = process.argv[1], execPath = process.execPath, runtimeRoot = process.env.DSH_RUNTIME_ROOT } = {}) {
  const { dirname, isAbsolute, join } = platform === 'win32' ? path.win32 : path.posix
  const anchors = []
  if (runtimeRoot) anchors.push(join(runtimeRoot, 'package.json'))
  if (resourcesPath) { anchors.push(join(resourcesPath, 'app.asar', 'dsh', 'package.json')); anchors.push(join(resourcesPath, 'app', 'dsh', 'package.json')) }
  if (entryPoint && isAbsolute(entryPoint)) anchors.push(entryPoint)
  if (execPath) {
    anchors.push(join(dirname(execPath), '..', 'Resources', 'app.asar', 'dsh', 'package.json'))
    anchors.push(join(dirname(execPath), 'resources', 'app.asar', 'dsh', 'package.json'))
  }
  anchors.push(import.meta.url)
  return [...new Set(anchors)]
}

export function resolveHarnessRuntime(anchors = runtimeAnchors(), factory = createRequire) {
  for (const anchor of anchors) {
    try {
      const runtime = factory(anchor)
      runtime.resolve('@deepseek-ai/cordis')
      runtime.resolve('@deepseek-ai/dsh-typert-protocol')
      return runtime
    } catch { /* try the next supported installation layout */ }
  }
  throw new Error('DeepSeek Harness runtime was not found. Run this plugin inside Harness or set DSH_RUNTIME_ROOT to its dsh directory.')
}
