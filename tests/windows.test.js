import { expect, it } from 'vitest'
import { win32 } from 'node:path'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { runtimeAnchors } from '../runtime.js'
import { installationCandidates, findDesktop, commandPlan, parseArguments } from '../scripts/desktop-install.mjs'

const app = 'C:\\Users\\测试用户\\Apps & Tools\\DeepSeek Harness'
const resources = win32.join(app, 'resources')
const exe = win32.join(app, 'DeepSeek Harness.exe')

it('uses native Windows path rules for drive letters, Unicode and UNC runtime locations', () => {
  const anchors = runtimeAnchors({ platform: 'win32', resourcesPath: resources, entryPoint: 'C:\\runtime\\cli.js', execPath: exe, runtimeRoot: '' })
  expect(anchors[0]).toBe(win32.join(resources, 'app.asar', 'dsh', 'package.json'))
  expect(anchors).toContain('C:\\runtime\\cli.js')
  expect(anchors.filter(item => item === anchors[0])).toHaveLength(1)
  const unc = runtimeAnchors({ platform: 'win32', runtimeRoot: '\\\\server\\共享目录\\Harness\\dsh', resourcesPath: undefined, entryPoint: undefined, execPath: undefined })
  expect(unc[0]).toBe('\\\\server\\共享目录\\Harness\\dsh\\package.json')
})

it('discovers per-user and system installs without relying on the current working directory', () => {
  const candidates = installationCandidates({ platform: 'win32', env: { LOCALAPPDATA: 'C:\\Users\\测试\\AppData\\Local', ProgramFiles: 'C:\\Program Files' } })
  expect(candidates).toContain('C:\\Users\\测试\\AppData\\Local\\Programs\\DeepSeek Harness')
  expect(candidates).toContain('C:\\Program Files\\DeepSeek Harness')
})

it('validates the packaged runtime and locates the official CLI entry', () => {
  const available = new Set([exe, win32.join(resources, 'app.asar')])
  const result = findDesktop({ platform: 'win32', directory: app, exists: p => available.has(p), list: () => [] })
  expect(result.cli).toBe(win32.join(resources, 'app.asar', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'cli.js'))
  expect(result.executable).toBe(exe)
  expect(() => findDesktop({ platform: 'win32', directory: app, exists: () => false, list: () => [] })).toThrow('--harness-dir')
})

it('passes paths as native argument arrays without cmd, shell expansion or environment mutation', () => {
  const root = 'D:\\开源目录\\balance & %USERPROFILE% ! plugin'
  const env = { KEEP: 'unchanged' }
  const desktop = { executable: exe, resources, cli: win32.join(resources, 'app.asar', 'dsh', 'cli.js') }
  const plan = commandPlan(desktop, { root, env, platform: 'win32' })
  expect(plan.command).toBe(exe)
  expect(plan.args.at(-1)).toBe(`link:${root}`)
  expect(plan.options.shell).toBe(false)
  expect(plan.options.cwd).toBe(root)
  expect(plan.options.env.DSH_RUNTIME_ROOT).toBe(win32.join(resources, 'app.asar', 'dsh'))
  expect(plan.options.env.ELECTRON_RUN_AS_NODE).toBe('1')
  expect(env).toEqual({ KEEP: 'unchanged' })
  const smoke = commandPlan(desktop, { root, action: 'runtime-test', platform: 'win32' })
  expect(smoke.args.at(-1)).toBe(win32.join(root, 'scripts', 'smoke-runtime.cjs'))
  expect(commandPlan(desktop, { root, action: 'uninstall' }).args.slice(-2)).toEqual(['remove', '@local/dsh-balance'])
  expect(() => commandPlan(desktop, { profile: 'desktop && echo wrong' })).toThrow('Invalid profile')
})

it('handles check-only flags and refuses missing or ambiguous actions', () => {
  expect(parseArguments(['--check', '--harness-dir', app])).toMatchObject({ check: true, action: 'install', directory: app })
  expect(parseArguments(['--runtime-test'])).toMatchObject({ action: 'runtime-test' })
  expect(() => parseArguments(['--harness-dir'])).toThrow('Missing value')
  expect(() => parseArguments(['--install', '--uninstall'])).toThrow('one action')
  expect(() => parseArguments(['--harness-dir', app, '--harness-exe', exe])).toThrow('not both')
})

it('checks filesystem layout in a real temporary path containing Unicode and spaces', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'balance 测试 & '))
  try {
    const resources = path.join(root, 'resources')
    mkdirSync(resources)
    writeFileSync(path.join(resources, 'app.asar'), '')
    writeFileSync(path.join(root, 'DeepSeek Harness.exe'), '')
    // The Win32 filesystem check runs natively on windows-latest; path logic runs everywhere above.
    if (process.platform === 'win32') expect(findDesktop({ directory: root }).root).toBe(root)
    else expect(() => findDesktop({ platform: 'win32', directory: root })).toThrow('not found')
  } finally { rmSync(root, { recursive: true, force: true }) }
})
