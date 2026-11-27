import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('../', import.meta.url))
const checks = [
  [require.resolve('typescript/bin/tsc'), '--noEmit'],
  [require.resolve('vitest/vitest.mjs'), 'run'],
  [fileURLToPath(new URL('./build-client.mjs', import.meta.url))],
  [fileURLToPath(new URL('./smoke-client.mjs', import.meta.url))],
]
for (const args of checks) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
