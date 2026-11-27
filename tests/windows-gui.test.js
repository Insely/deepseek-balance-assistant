import { afterEach, expect, it } from 'vitest'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { installationPlan, runInstallOperation, runPlan, parseStoreDirectory, profileStatus, diagnosticReport, MAX_LOG } from '../installer/core.mjs'
import { EventEmitter } from 'node:events'

const temporary = []
async function fixture() { const dir = await mkdtemp(path.join(tmpdir(), 'Windows GUI 中文 & % ! ')); temporary.push(dir); return dir }
afterEach(async () => { await Promise.all(temporary.splice(0).map(dir => rm(dir, { recursive: true, force: true }))) })
const desktop = { executable: 'C:\\Program Files\\DeepSeek Harness\\DeepSeek Harness.exe', resources: 'C:\\Program Files\\DeepSeek Harness\\resources', cli: 'C:\\Program Files\\DeepSeek Harness\\resources\\app.asar\\dsh\\cli.js' }

it('uses the GUI bridge and literal Windows arguments for every migration phase', async () => {
  const home = await fixture(), profile = path.join(home, 'profiles', 'desktop')
  await mkdir(path.join(profile, 'node_modules'), { recursive: true })
  await writeFile(path.join(profile, 'package.json'), '\uFEFF' + JSON.stringify({ dependencies: { '@local/dsh-balance': 'link:C:\\旧插件 & Tools\\balance' } }))
  const store = 'D:\\缓存库 # & % !\\v11'
  await writeFile(path.join(profile, 'node_modules', '.modules.yaml'), '\uFEFF' + JSON.stringify({ storeDir: store }))
  const bootstrap = 'C:\\临时安装器 & Tools\\resources\\runtime-bridge.cjs', archive = 'D:\\持久目录 & % !\\plugin.tgz'
  const plans = []
  const result = await runInstallOperation(desktop, { dshHome: home, action: 'install', archive, bootstrap, platform: 'win32' }, () => {}, async plan => { plans.push(plan); return { code: plans.length === 2 ? 1 : 0, log: 'result\n' } })
  expect(result).toMatchObject({ code: 1, restored: true })
  expect(plans).toHaveLength(3)
  for (const plan of plans) {
    expect(plan.args.slice(0, 4)).toEqual(['--expose-internals', bootstrap, desktop.cli, desktop.resources])
    expect(plan.args.slice(-2)).toEqual(['--store-dir', store])
    expect(plan.options).toMatchObject({ shell: false, windowsHide: true })
    expect(plan.options.env.ELECTRON_NO_ATTACH_CONSOLE).toBe('1')
    expect(plan.command).toBe(desktop.executable)
  }
  expect(plans[1].args).toContain(`file:${archive}`)
  expect(plans[2].args).toContain('link:C:\\旧插件 & Tools\\balance')
})

it('loads the official exported CLI without entering its console-only main block', async () => {
  const dir = await fixture(), cli = path.join(dir, 'fake official cli.mjs'), resources = path.join(dir, '资源 & runtime')
  await mkdir(resources)
  await writeFile(cli, `if (import.meta.main) throw new Error('console setup must not run');\nexport async function runDesktopCli(support) { console.log(JSON.stringify({support,args:process.argv.slice(1)})) }`)
  const bridge = fileURLToPath(new URL('../installer/runtime-bridge.cjs', import.meta.url))
  const args = ['plugin', '--profile', 'desktop', 'add', 'file:D:\\插件 & %NAME% !\\bundle.tgz', '--store-dir', 'D:\\缓存 & 中文\\v11']
  const result = await promisify(execFile)(process.execPath, [bridge, cli, resources, ...args])
  expect(JSON.parse(result.stdout)).toEqual({ support: path.join(resources, 'runtime'), args: [cli, ...args] })
})

it('rejects unsupported runtime interfaces with a specific error code', async () => {
  const dir = await fixture(), cli = path.join(dir, 'unsupported.mjs')
  await writeFile(cli, 'export const otherInterface = true')
  const bridge = fileURLToPath(new URL('../installer/runtime-bridge.cjs', import.meta.url))
  await expect(promisify(execFile)(process.execPath, [bridge, cli, dir, 'plugin'])).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining('ERR_DSH_GUI_CLI_UNSUPPORTED') })
})

it.each(['app.asar', 'app'])('reproduces the missing second path and supports the older two-path CLI in %s layouts', async layout => {
  const dir = await fixture(), resources = path.join(dir, '资源 & runtime'), runtimeDir = path.join(resources, layout, 'dsh')
  const cli = path.join(runtimeDir, 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'cli.mjs')
  await mkdir(path.dirname(cli), { recursive: true })
  await writeFile(cli, `import {join} from 'node:path';\nif(import.meta.main)throw Error('console-only entry');\nexport async function runDesktopCli(runtimeDir, supportDir) { const pnpm=join(supportDir,'pnpm','bin','pnpm.mjs'); console.log(JSON.stringify({runtimeDir,supportDir,pnpm,args:process.argv.slice(1)})) }`)
  // 0.4.3 passed one path to this interface, reproducing the user's exact exception.
  const previousCall = `const {runDesktopCli}=await import(${JSON.stringify(pathToFileURL(cli).href)});await runDesktopCli(${JSON.stringify(path.join(resources, 'runtime'))})`
  await expect(promisify(execFile)(process.execPath, ['--input-type=module', '-e', previousCall])).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining('ERR_INVALID_ARG_TYPE') })
  const bridge = fileURLToPath(new URL('../installer/runtime-bridge.cjs', import.meta.url))
  const args = ['plugin', '--profile', 'desktop', 'add', 'file:D:\\插件 & %NAME% !\\bundle.tgz']
  const result = await promisify(execFile)(process.execPath, [bridge, cli, resources, ...args])
  expect(JSON.parse(result.stdout)).toEqual({ runtimeDir, supportDir: path.join(resources, 'runtime'), pnpm: path.join(resources, 'runtime', 'pnpm', 'bin', 'pnpm.mjs'), args: [cli, ...args] })
})

it('refuses unknown CLI signatures before any package operation is invoked', async () => {
  const dir = await fixture(), cli = path.join(dir, 'unknown.mjs')
  await writeFile(cli, 'export function runDesktopCli(a,b,c) { throw Error("must not invoke unknown interface") }')
  const bridge = fileURLToPath(new URL('../installer/runtime-bridge.cjs', import.meta.url))
  await expect(promisify(execFile)(process.execPath, [bridge, cli, dir, 'plugin'])).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining('ERR_DSH_GUI_CLI_UNSUPPORTED') })
})

it('keeps Windows JSON BOM, YAML comments, quotes and UNC store paths compatible', () => {
  expect(parseStoreDirectory('\uFEFF' + JSON.stringify({ storeDir: 'C:\\缓存 # 中文\\v11' }), 'win32')).toBe('C:\\缓存 # 中文\\v11')
  expect(parseStoreDirectory("\uFEFFstoreDir: 'D:\\缓存 # 中文\\v11'\r\n", 'win32')).toBe('D:\\缓存 # 中文\\v11')
  expect(parseStoreDirectory('storeDir: D:\\store\\v11 # comment\r\n', 'win32')).toBe('D:\\store\\v11')
  expect(parseStoreDirectory(JSON.stringify({ storeDir: '\\\\server\\共享\\pnpm\\v11' }), 'win32')).toBe('\\\\server\\共享\\pnpm\\v11')
})

it('reads Windows-authored BOM package metadata', async () => {
  const dir = await fixture(), folder = path.join(dir, 'profiles', 'desktop')
  await mkdir(folder, { recursive: true }); await writeFile(path.join(folder, 'package.json'), '\uFEFF{}')
  expect(await profileStatus(dir)).toMatchObject({ initialized: true, installed: false })
})

it('decodes multibyte Chinese output even when child-process chunks split a character', async () => {
  const child = new EventEmitter(); child.stdout = new EventEmitter(); child.stderr = new EventEmitter()
  const promise = runPlan({ command: 'test', args: [], options: {} }, () => {}, () => child)
  const bytes = Buffer.from('缓存库路径冲突')
  for (const byte of bytes) child.stderr.emit('data', Buffer.from([byte]))
  child.stderr.emit('end'); child.emit('close', 1)
  expect((await promise).log).toBe('缓存库路径冲突')
})

it('retains a Windows process-start error code for diagnostic copying', async () => {
  const child = new EventEmitter()
  const promise = runPlan({ command: 'test', args: [], options: {} }, () => {}, () => child)
  child.emit('error', Object.assign(new Error('denied'), { code: 'EACCES' }))
  await expect(promise).rejects.toThrow('EACCES')
})

it('copies bounded diagnostics with useful version data and redacts secrets', () => {
  const text = diagnosticReport({ version: '0.4.3', action: 'install', platform: 'win32', arch: 'x64', code: 1, log: 'x'.repeat(MAX_LOG) + '\nBearer sensitive-value\nhttps://user:pass@example.com/\n_authToken=private-value\n' })
  expect(text).toContain('Model Balance installer 0.4.3')
  expect(text).toContain('Platform: win32 x64')
  expect(text).toContain('Exit code: 1')
  for (const value of ['sensitive-value', 'user:pass', 'private-value']) expect(text).not.toContain(value)
  expect(text.length).toBeLessThanOrEqual(MAX_LOG)
})

it('never invokes the bridge through cmd or PowerShell and rejects relative bridge paths', () => {
  const plan = installationPlan(desktop, { platform: 'win32', action: 'uninstall', bootstrap: 'D:\\installer\\runtime-bridge.cjs' })
  expect(plan.options.shell).toBe(false)
  expect(plan.args).not.toContain('/c')
  expect(() => installationPlan(desktop, { platform: 'win32', action: 'uninstall', bootstrap: '.\\bridge.cjs' })).toThrow('接口路径')
})
