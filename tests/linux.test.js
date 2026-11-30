import { afterEach, expect, it } from 'vitest'
import { mkdtemp, mkdir, writeFile, symlink, rm, realpath } from 'node:fs/promises'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { EventEmitter } from 'node:events'
import { desktopExecutable, linuxDataDirectories, linuxLocations } from '../scripts/linux-discovery.mjs'
import { installationCandidates, findDesktop, commandPlan } from '../scripts/desktop-install.mjs'
import { scanDesktopInstallations, searchFolders } from '../scripts/desktop-discovery.mjs'
import { installationPlan, runPlan, desktopEnvironment, openLinuxDesktop } from '../installer/core.mjs'
import { runtimeAnchors } from '../runtime.js'

const linuxFilesystem = process.platform === 'win32' ? it.skip : it
const temporary = []
afterEach(async () => { await Promise.all(temporary.splice(0).map(dir => rm(dir, { recursive: true, force: true }))) })
const entry = exec => `[Desktop Entry]\nType=Application\nName=DeepSeek Harness\nExec=${exec}\n`
const item = (name, kind = 'file') => ({ name, isDirectory: () => kind === 'directory', isFile: () => kind === 'file', isSymbolicLink: () => kind === 'link' })

it('parses Desktop Entry paths and env wrappers as data, retaining literal special characters', () => {
  expect(desktopExecutable(entry('"/opt/我的应用 & tools/DeepSeek Harness" %U'))).toBe('/opt/我的应用 & tools/DeepSeek Harness')
  expect(desktopExecutable(entry('/usr/bin/env LANG=zh_CN.UTF-8 "TEST=a b" /opt/harness/deepseek-harness %F'))).toBe('/opt/harness/deepseek-harness')
  expect(desktopExecutable(entry('deepseek-harness --new-window %U'))).toBe('deepseek-harness')
  expect(desktopExecutable(entry('"/opt/100%%/deepseek"'))).toBe('/opt/100%/deepseek')
})

it('rejects shell wrappers, malformed quoting, field codes in executables and hidden entries', () => {
  for (const command of ['sh -c /opt/deepseek-harness', '/bin/bash -c "deepseek"', 'env -S deepseek-harness', '"/opt/deepseek-harness', '/opt/%U/deepseek', '"/opt/deepseek\0-harness"']) expect(desktopExecutable(entry(command))).toBeNull()
  expect(desktopExecutable(entry('/opt/deepseek') + 'Hidden=true\n')).toBeNull()
  expect(desktopExecutable('[Other]\nName=DeepSeek\nExec=/opt/deepseek\n')).toBeNull()
})

it('follows XDG locations and ignores relative data directories', () => {
  expect(linuxDataDirectories({ XDG_DATA_HOME: '/custom/data', XDG_DATA_DIRS: '/custom/shared:relative:/usr/share' }, '/home/test')).toEqual(['/custom/data/applications', '/custom/shared/applications', '/usr/share/applications'])
  expect(linuxDataDirectories({ XDG_DATA_HOME: 'relative' }, '/home/test')[0]).toBe('/home/test/.local/share/applications')
  expect(installationCandidates({ platform: 'linux', env: {}, home: '/home/test' })).toContain('/opt/deepseek-harness')
})

it('reads only proc executable links and desktop files, resolves PATH names without running commands', async () => {
  const reads = [], links = []
  const locations = await linuxLocations({ env: { PATH: 'relative:/opt/bin', XDG_DATA_DIRS: '/usr/share' }, home: '/home/test',
    list: async folder => folder === '/proc' ? ['1', '2', '3', 'self'] : folder.endsWith('/applications') ? [item('renamed.desktop'), item('linked.desktop', 'link')] : [],
    link: async file => { links.push(file); return file === '/proc/1/exe' ? '/opt/custom/deepseek-harness' : file === '/proc/2/exe' ? '/tmp/.mount_harness/deepseek-harness' : '/usr/bin/bash' },
    read: async file => { reads.push(file); return entry('deepseek-harness %U') },
  })
  expect(locations[0]).toEqual({ executable: '/opt/custom/deepseek-harness', source: 'running' })
  expect(locations).toContainEqual({ executable: '/opt/bin/deepseek-harness', source: 'desktop-entry' })
  expect(locations.some(item => item.executable.includes('.mount_'))).toBe(false)
  expect(links).toHaveLength(3)
  expect(reads.every(file => file.endsWith('renamed.desktop'))).toBe(true)
})

it('continues after procfs and desktop permission errors, with a bounded PID scan', async () => {
  let count = 0
  const locations = await linuxLocations({ env: {}, home: '/home/test', list: async folder => { if (folder === '/proc') return Array.from({ length: 900 }, (_, i) => String(i)); throw Error('denied') }, link: async () => { count++; throw Error('gone') } })
  expect(count).toBe(512)
  expect(locations).toContainEqual({ executable: '/usr/bin/deepseek-harness', source: 'path' })
})

async function fixture(layout = 'app.asar') {
  const folder = await realpath(await mkdtemp(path.join(tmpdir(), 'Linux Harness 中文 & '))); temporary.push(folder)
  const resources = path.join(folder, 'resources'), runtime = path.join(resources, layout, 'dsh')
  const executable = path.join(folder, 'deepseek-harness')
  await mkdir(path.join(resources, 'runtime/cli/bin'), { recursive: true })
  await writeFile(path.join(resources, 'runtime/cli/bin/dsh'), '')
  if (layout === 'app.asar') await writeFile(path.join(resources, layout), '')
  else { await mkdir(runtime, { recursive: true }); await writeFile(path.join(runtime, 'package.json'), '{}') }
  await writeFile(executable, '', { mode: 0o755 })
  return { folder, resources, executable, runtime }
}

linuxFilesystem.each(['app.asar', 'app'])('validates Linux %s layouts and uses the matching runtime', async layout => {
  const f = await fixture(layout), desktop = findDesktop({ platform: 'linux', directory: f.folder })
  expect(desktop).toMatchObject({ root: f.folder, executable: f.executable, runtime: f.runtime })
  expect(desktop.cli).toContain(path.join(layout, 'dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js'))
  expect(commandPlan(desktop, { platform: 'linux', root: '/tmp/source & 中文', env: {} }).options.env.DSH_RUNTIME_ROOT).toBe(f.runtime)
  const gui = installationPlan(desktop, { platform: 'linux', action: 'install', archive: '/tmp/plugin & 中文.tgz', bootstrap: '/tmp/runtime-bridge.cjs', env: {} })
  expect(gui.options).toMatchObject({ shell: false, env: { ELECTRON_RUN_AS_NODE: '1', DSH_RUNTIME_ROOT: f.runtime } })
  expect(gui.args).toContain('file:/tmp/plugin & 中文.tgz')
  expect(gui.options.env.ELECTRON_NO_ATTACH_CONSOLE).toBeUndefined()
})

linuxFilesystem('resolves /usr/bin-style symlinks to the actual packaged application', async () => {
  const f = await fixture(), bin = path.join(f.folder, 'bin')
  await mkdir(bin); const link = path.join(bin, 'deepseek-harness'); await symlink(f.executable, link)
  expect(findDesktop({ platform: 'linux', executable: link }).root).toBe(f.folder)
})

linuxFilesystem('finds AppRun-only extracted layouts and explains direct AppImage selection', async () => {
  const f = await fixture(); await rm(f.executable); await writeFile(path.join(f.folder, 'AppRun'), '', { mode: 0o755 })
  expect(findDesktop({ platform: 'linux', directory: f.folder }).executable).toBe(path.join(f.folder, 'AppRun'))
  expect(() => findDesktop({ platform: 'linux', executable: '/tmp/DeepSeek.AppImage' })).toThrow('extract')
})

linuxFilesystem('discovers a custom Linux install and deduplicates running and launcher references', async () => {
  const f = await fixture()
  const found = await scanDesktopInstallations({ platform: 'linux', env: {}, home: '/home/test', list: async () => [], linux: async () => [{ executable: f.executable, source: 'running' }, { directory: f.folder, source: 'desktop-entry' }] })
  expect(found).toHaveLength(1)
  expect(found[0]).toMatchObject({ root: f.folder, source: 'running' })
})

it('finds extracted Linux apps through bounded folder scanning', async () => {
  const found = await searchFolders(['/opt'], { platform: 'linux', list: async folder => folder === '/opt' ? [item('squashfs-root', 'directory'), item('linked', 'link')] : folder === '/opt/squashfs-root' ? [item('AppRun')] : [] })
  expect(found).toContainEqual({ directory: '/opt/squashfs-root', source: 'scan' })
  expect(found).toContainEqual({ executable: '/opt/squashfs-root/AppRun', source: 'scan' })
})

it('includes unpacked Linux runtime anchors without relying on an app bundle', () => {
  expect(runtimeAnchors({ platform: 'linux', resourcesPath: '/opt/harness/resources' })).toContain('/opt/harness/resources/app/dsh/package.json')
})

it('keeps installer AppImage identity out of Harness and launches without a shell or Node mode', async () => {
  const env = { APPIMAGE: '/tmp/Balance.AppImage', APPDIR: '/tmp/.mount_balance', OWD: '/old', ELECTRON_RUN_AS_NODE: '1', DSH_HOME: '/home/test/.dsh', PATH: '/usr/bin' }
  expect(desktopEnvironment(env, 'linux')).toEqual({ ELECTRON_RUN_AS_NODE: '1', DSH_HOME: '/home/test/.dsh', PATH: '/usr/bin' })
  const child = new EventEmitter(); let unref = false; child.unref = () => { unref = true }
  const opening = openLinuxDesktop({ executable: '/opt/Harness & 中文/deepseek-harness' }, env, (command, args, options) => {
    expect(command).toBe('/opt/Harness & 中文/deepseek-harness'); expect(args).toEqual([])
    expect(options).toMatchObject({ shell: false, detached: true, stdio: 'ignore', env: { PATH: '/usr/bin' } })
    expect(options.env.APPIMAGE).toBeUndefined(); expect(options.env.ELECTRON_RUN_AS_NODE).toBeUndefined()
    return child
  })
  child.emit('spawn'); await opening; expect(unref).toBe(true)
  expect(env.APPIMAGE).toBe('/tmp/Balance.AppImage')
  const plan = installationPlan({ executable: '/opt/deepseek', cli: '/opt/cli.js', resources: '/opt/resources' }, { platform: 'linux', action: 'uninstall', env })
  expect(plan.options.env.APPIMAGE).toBeUndefined(); expect(plan.options.env.ELECTRON_RUN_AS_NODE).toBe('1')
})
