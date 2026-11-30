import { expect, it } from 'vitest'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { findDesktop } from '../scripts/desktop-install.mjs'
import { WINDOWS_LOOKUP, windowsLookupPlan, parseWindowsLookup, normalizeWindowsLocation, searchFolders, scanDesktopInstallations } from '../scripts/desktop-discovery.mjs'

const p = path.win32
const custom = 'D:\\我的程序 & Tools\\DeepSeek'
const standard = 'C:\\Program Files\\DeepSeek Harness'
function windowsFixture(roots) {
  const files = new Set(roots.flatMap(root => [p.join(root, root === standard ? 'DeepSeek Harness.exe' : 'DeepSeek.exe'), p.join(root, 'resources', 'app.asar'), p.join(root, 'resources', 'runtime', 'cli', 'bin', 'dsh.cmd')]))
  return { exists: file => files.has(file), locate: options => findDesktop({ ...options, list: () => ['DeepSeek.exe'] }), list: async () => [] }
}
function item(name, kind = 'directory') {
  return { name, isDirectory: () => kind === 'directory', isFile: () => kind === 'file', isSymbolicLink: () => kind === 'link' }
}

it('normalizes quoted and unquoted registry icon paths without invoking them', () => {
  const exe = p.join(custom, 'DeepSeek.exe')
  expect(normalizeWindowsLocation(`"${exe}",0`)).toEqual({ executable: exe })
  expect(normalizeWindowsLocation(`${exe},-1`)).toEqual({ executable: exe })
  expect(normalizeWindowsLocation(custom)).toEqual({ directory: custom })
})

it('rejects command arguments, uninstallers, relative paths and network locations', () => {
  for (const value of ['DeepSeek.exe', 'C:\\Tools\\Uninstall DeepSeek.exe', '"C:\\DeepSeek.exe" --uninstall', 'C:\\DeepSeek.exe --foo', '\\\\network\\DeepSeek.exe', 'C:\\bad\0path']) expect(normalizeWindowsLocation(value)).toBeNull()
})

it('handles BOM, singleton arrays and malformed system lookup results', () => {
  expect(parseWindowsLookup('\uFEFF' + JSON.stringify({ items: { path: custom, source: 'registry' }, drives: 'D:\\' }))).toEqual({ items: [{ path: custom, source: 'registry' }], drives: ['D:\\'] })
  expect(parseWindowsLookup('unavailable')).toEqual({ items: [], drives: [] })
  expect(parseWindowsLookup(JSON.stringify({ items: [{ path: 4, source: 'running' }], drives: ['\\\\server\\share', 'relative', 'E:\\'] })).drives).toEqual(['E:\\'])
})

it('uses a fixed read-only encoded PowerShell query without shell or policy changes', () => {
  const plan = windowsLookupPlan({ SystemRoot: 'C:\\Windows' })
  expect(plan.command).toBe('C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe')
  expect(Buffer.from(plan.args.at(-1), 'base64').toString('utf16le')).toBe(WINDOWS_LOOKUP)
  expect(plan.options).toMatchObject({ shell: false, windowsHide: true, timeout: 12000 })
  expect(WINDOWS_LOOKUP).not.toMatch(/Set-ExecutionPolicy|Start-Process|CommandLine|Remove-Item|Set-Item|credentials/i)
  expect(WINDOWS_LOOKUP).toContain('WOW6432Node')
})

it('finds a custom-drive registry install with a non-Harness executable name', async () => {
  const result = await scanDesktopInstallations({ platform: 'win32', env: {}, home: 'C:\\Users\\test', ...windowsFixture([custom]), run: async () => ({ stdout: JSON.stringify({ items: [{ path: `"${p.join(custom, 'DeepSeek.exe')}",0`, source: 'registry' }] }) }) })
  expect(result).toHaveLength(1)
  expect(result[0]).toMatchObject({ root: custom, source: 'registry', executable: p.join(custom, 'DeepSeek.exe') })
})

it('prefers a running install, deduplicates it and also returns other installed copies', async () => {
  const result = await scanDesktopInstallations({ platform: 'win32', env: { ProgramFiles: 'C:\\Program Files' }, ...windowsFixture([custom, standard]), run: async () => ({ stdout: JSON.stringify({ items: [{ path: p.join(custom, 'DeepSeek.exe'), source: 'running' }, { path: custom, source: 'registry' }] }) }) })
  expect(result.map(item => item.root)).toEqual([custom, standard])
  expect(result[0].source).toBe('running')
})

it('uses shortcut targets when no registry install exists', async () => {
  const result = await scanDesktopInstallations({ platform: 'win32', env: {}, ...windowsFixture([custom]), run: async () => ({ stdout: JSON.stringify({ items: [{ path: p.join(custom, 'DeepSeek.exe'), source: 'shortcut' }] }) }) })
  expect(result[0].source).toBe('shortcut')
})

it('continues with standard directories when system lookup fails or an old hint is stale', async () => {
  const result = await scanDesktopInstallations({ platform: 'win32', env: { ProgramFiles: 'C:\\Program Files', DSH_DESKTOP_DIR: 'D:\\removed' }, ...windowsFixture([standard]), run: async () => { throw new Error('PowerShell denied') } })
  expect(result[0].root).toBe(standard)
})

it('uses bounded local folder discovery for an unregistered portable install', async () => {
  const portable = 'D:\\Tools\\DeepSeek'
  const fixture = windowsFixture([portable])
  const list = async folder => folder === 'D:\\Tools' ? [item('DeepSeek')] : []
  const result = await scanDesktopInstallations({ platform: 'win32', env: {}, ...fixture, list, run: async () => ({ stdout: JSON.stringify({ items: [], drives: ['D:\\'] }) }) })
  expect(result[0]).toMatchObject({ root: portable, source: 'scan' })
})

it('finds a renamed macOS app through its bundle identifier and ignores mounted/translocated apps', async () => {
  const root = '/Custom/改过名字.app'
  const resources = root + '/Contents/Resources'
  const available = new Set([root + '/Contents/MacOS/DeepSeek Harness', resources + '/app.asar', resources + '/runtime/cli/bin/dsh'])
  const result = await scanDesktopInstallations({ platform: 'darwin', env: {}, home: '/test', exists: file => available.has(file), list: async () => [], run: async (command, args) => {
    expect(command).toBe('/usr/bin/mdfind'); expect(args[0]).toBe('-0'); expect(args[1]).toContain('com.deepseek.dsh')
    return { stdout: root + '\0/Volumes/Installer/DeepSeek Harness.app\0/private/var/AppTranslocation/DeepSeek Harness.app\0' }
  } })
  expect(result).toHaveLength(1)
  expect(result[0]).toMatchObject({ root, source: 'spotlight' })
})

it('does not accept an unrelated DeepSeek-branded Electron app without the Harness runtime', async () => {
  const files = new Set([p.join(custom, 'DeepSeek.exe'), p.join(custom, 'resources', 'app.asar')])
  const result = await scanDesktopInstallations({ platform: 'win32', env: {}, ...windowsFixture([]), exists: file => files.has(file), run: async () => ({ stdout: JSON.stringify({ items: [{ path: p.join(custom, 'DeepSeek.exe'), source: 'registry' }] }) }) })
  expect(result).toEqual([])
})

it('bounds directory traversal, skips symlinks and tolerates denied folders', async () => {
  const calls = []
  const list = async folder => {
    calls.push(folder)
    if (folder === '/apps') return [item('linked.app', 'link'), item('DeepSeek.app'), item('denied'), item('nested')]
    if (folder.endsWith('denied')) throw new Error('denied')
    return [item('more')]
  }
  const result = await searchFolders(['/apps'], { platform: 'darwin', list, maxDirectories: 3 })
  expect(result).toEqual([{ directory: '/apps/DeepSeek.app', source: 'scan' }])
  expect(calls).toHaveLength(3)
  expect(calls).not.toContain('/apps/DeepSeek.app')
  expect(calls).not.toContain('/apps/linked.app')
})

it('does not inspect the system on unsupported platforms', async () => {
  expect(await scanDesktopInstallations({ platform: 'freebsd', run: () => { throw new Error('must not call') } })).toEqual([])
})

it.skipIf(!['darwin', 'win32', 'linux'].includes(process.platform))('starts automatic CLI preflight without a circular async-import deadlock', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'discovery cli 中文 & '))
  try {
    const resources = process.platform === 'darwin' ? path.join(root, 'Contents', 'Resources') : path.join(root, 'resources')
    const executable = process.platform === 'darwin' ? path.join(root, 'Contents', 'MacOS', 'DeepSeek Harness') : path.join(root, process.platform === 'linux' ? 'deepseek-harness' : 'DeepSeek Harness.exe')
    const launcher = path.join(resources, 'runtime', 'cli', 'bin', process.platform === 'win32' ? 'dsh.cmd' : 'dsh')
    for (const file of [path.join(resources, 'app.asar'), executable, launcher]) { await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, '') }
    const result = await promisify(execFile)(process.execPath, [fileURLToPath(new URL('../scripts/desktop-install.mjs', import.meta.url)), '--check'], { env: { ...process.env, DSH_DESKTOP_DIR: root }, timeout: 20000 })
    expect(JSON.parse(result.stdout)).toMatchObject({ executable, readOnly: true, shell: false })
    expect(result.stderr).not.toContain('unsettled top-level await')
  } finally { await rm(root, { recursive: true, force: true }) }
}, 25000)

it.skipIf(process.platform !== 'win32')('executes and parses the actual Windows PowerShell query', async () => {
  const plan = windowsLookupPlan()
  const result = await promisify(execFile)(plan.command, plan.args, plan.options)
  const data = JSON.parse(result.stdout.replace(/^\uFEFF/, '').trim())
  expect(data).toHaveProperty('items')
  expect(data).toHaveProperty('drives')
}, 20000)
