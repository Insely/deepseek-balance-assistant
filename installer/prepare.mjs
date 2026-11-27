import { readFile, mkdir, copyFile, writeFile, rm, mkdtemp } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'

const here = fileURLToPath(new URL('.', import.meta.url))
const root = path.resolve(here, '..')
const plugin = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
const installer = JSON.parse(await readFile(path.join(here, 'package.json'), 'utf8'))
if (plugin.version !== installer.version) throw new Error('Plugin/installer versions must match')
const destination = path.join(here, 'payload')
const temporary = await mkdtemp(path.join(tmpdir(), 'model-balance-pack-'))
try {
  const npmCli = process.env.npm_execpath
  const executable = npmCli ? process.execPath : process.platform === 'win32' ? null : 'npm'
  if (!executable) throw new Error('On Windows, run npm run prepare:payload from the installer directory')
  // npm is a development/build requirement only. No npm executable is shipped or invoked by the GUI.
  const result = spawnSync(executable, [...(npmCli ? [npmCli] : []), 'pack', '--ignore-scripts', '--json', '--pack-destination', temporary], { cwd: root, encoding: 'utf8', shell: false })
  if (result.error || result.status !== 0) throw result.error || new Error(result.stderr)
  const [{ filename }] = JSON.parse(result.stdout)
  const source = path.join(temporary, filename)
  const bytes = await readFile(source)
  await mkdir(destination, { recursive: true })
  await copyFile(source, path.join(destination, 'plugin.tgz'))
  await writeFile(path.join(destination, 'manifest.json'), JSON.stringify({ version: plugin.version, file: 'plugin.tgz', sha256: createHash('sha256').update(bytes).digest('hex') }, null, 2) + '\n')
  console.log(`Prepared plugin v${plugin.version} (${bytes.length} bytes)`)
} finally { await rm(temporary, { recursive: true, force: true }) }
