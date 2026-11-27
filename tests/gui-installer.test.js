import { afterEach, describe, expect, it } from 'vitest'
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { profileStatus, stagePayload, installationPlan, runPlan, runInstallOperation, parseStoreDirectory, existingStoreDirectory, failureSummary, failureMessage, MAX_LOG } from '../installer/core.mjs'

const temporary = []
async function fixture() { const p = await mkdtemp(path.join(tmpdir(), 'balance GUI 中文 & ')); temporary.push(p); return p }
afterEach(async () => { await Promise.all(temporary.splice(0).map(folder => rm(folder, { recursive: true, force: true }))) })

describe('GUI installer package metadata', () => {
  it('distinguishes an uninitialized profile from a profile without the plugin', async () => {
    const home = await fixture()
    expect(await profileStatus(home)).toEqual({ initialized: false, installed: false, installedVersion: null })
    await mkdir(path.join(home, 'profiles', 'desktop'), { recursive: true })
    await writeFile(path.join(home, 'profiles', 'desktop', 'package.json'), '{}')
    expect(await profileStatus(home)).toEqual({ initialized: true, installed: false, installedVersion: null })
  })
  it('detects a CLI-installed plugin without reading credentials', async () => {
    const home = await fixture()
    const profile = path.join(home, 'profiles', 'desktop')
    await mkdir(path.join(profile, 'node_modules', '@local', 'dsh-balance'), { recursive: true })
    await writeFile(path.join(profile, 'package.json'), JSON.stringify({ dependencies: { '@local/dsh-balance': 'link:old' } }))
    await writeFile(path.join(profile, 'node_modules', '@local', 'dsh-balance', 'package.json'), '{"version":"0.3.0"}')
    expect(await profileStatus(home)).toEqual({ initialized: true, installed: true, installedVersion: '0.3.0' })
  })
  it('reports malformed metadata instead of silently treating it as not installed', async () => {
    const home = await fixture()
    await mkdir(path.join(home, 'profiles', 'desktop'), { recursive: true })
    await writeFile(path.join(home, 'profiles', 'desktop', 'package.json'), 'invalid')
    await expect(profileStatus(home)).rejects.toThrow('配置')
  })
})

describe('permanent GUI payload', () => {
  async function payload(version = '0.4.0') {
    const root = await fixture()
    const source = path.join(root, 'DMG')
    const storage = path.join(root, 'permanent')
    await mkdir(source)
    const bytes = Buffer.from('test archive bytes')
    await writeFile(path.join(source, 'plugin.tgz'), bytes)
    const manifest = { version, file: 'plugin.tgz', sha256: createHash('sha256').update(bytes).digest('hex') }
    await writeFile(path.join(source, 'manifest.json'), JSON.stringify(manifest))
    return { source, storage, bytes, manifest }
  }
  it('keeps the verified archive after the installation medium disappears', async () => {
    const p = await payload()
    const archive = await stagePayload(p.source, p.storage, '0.4.0')
    await rm(p.source, { recursive: true })
    expect(await readFile(archive)).toEqual(p.bytes)
    expect(archive.startsWith(p.storage + path.sep)).toBe(true)
  })
  it('rejects corrupt bytes before creating the destination', async () => {
    const p = await payload()
    await writeFile(path.join(p.source, 'plugin.tgz'), 'corrupt')
    await expect(stagePayload(p.source, p.storage, '0.4.0')).rejects.toThrow('校验失败')
  })
  it('rejects version mismatches and manifest traversal', async () => {
    const p = await payload('0.3.0')
    await expect(stagePayload(p.source, p.storage, '0.4.0')).rejects.toThrow('信息不完整')
    await writeFile(path.join(p.source, 'manifest.json'), JSON.stringify({ ...p.manifest, version: '0.4.0', file: '../other.tgz' }))
    await expect(stagePayload(p.source, p.storage, '0.4.0')).rejects.toThrow('信息不完整')
  })
})

describe('GUI host command execution', () => {
  const desktop = { executable: 'C:\\Harness & 中文\\DeepSeek Harness.exe', cli: 'C:\\Harness & 中文\\resources\\app.asar\\dsh\\cli.js', resources: 'C:\\Harness & 中文\\resources' }
  it('passes Windows paths literally without cmd or PowerShell expansion', () => {
    const archive = 'C:\\Users\\中文 & ! %\\persistent payload.tgz'
    const plan = installationPlan(desktop, { action: 'install', archive, cwd: 'C:\\work', platform: 'win32', env: { SOME: 'value' } })
    expect(plan.args).toEqual(expect.arrayContaining(['add', `file:${archive}`, '--ignore-scripts', '--reporter=append-only']))
    expect(plan.options.shell).toBe(false)
    expect(plan.options.env.ELECTRON_RUN_AS_NODE).toBe('1')
    expect(plan.options.env.SOME).toBe('value')
    expect(plan.options.env.DSH_RUNTIME_ROOT).toBe('C:\\Harness & 中文\\resources\\app.asar\\dsh')
  })
  it('uninstalls only this package', () => {
    const plan = installationPlan(desktop, { action: 'uninstall' })
    expect(plan.args).toEqual(expect.arrayContaining(['remove', '@local/dsh-balance']))
    expect(plan.args).not.toContain('--force')
  })
  it('rejects arbitrary actions and relative archives', () => {
    expect(() => installationPlan(desktop, { action: 'exec' })).toThrow()
    expect(() => installationPlan(desktop, { action: 'install', archive: '../x.tgz' })).toThrow()
  })
  it('captures a bounded diagnostic tail and retains CLI failure status', async () => {
    const child = new EventEmitter()
    child.stdout = new EventEmitter(); child.stderr = new EventEmitter()
    const promise = runPlan({ command: 'harness', args: [], options: {} }, () => {}, () => child)
    child.stdout.emit('data', 'x'.repeat(MAX_LOG * 3))
    child.stderr.emit('data', 'locked')
    child.emit('close', 2)
    const result = await promise
    expect(result.log.length).toBe(MAX_LOG)
    expect(result.log.endsWith('locked')).toBe(true)
    expect(result.code).toBe(2)
  })
  it('reports spawn errors and interrupted processes as failures', async () => {
    const failed = new EventEmitter()
    const first = runPlan({ command: 'missing', args: [], options: {} }, undefined, () => failed)
    failed.emit('error', new Error('ENOENT'))
    await expect(first).rejects.toThrow('无法启动')
    const stopped = new EventEmitter()
    const second = runPlan({ command: 'harness', args: [], options: {} }, undefined, () => stopped)
    stopped.emit('close', null, 'SIGTERM')
    expect((await second).code).toBe(-1)
  })
  it('maps common failures to actionable messages', () => {
    expect(failureMessage('profile is locked')).toContain('彻底退出')
    expect(failureMessage('ECONNRESET')).toContain('网络')
    expect(failureMessage('Lockfile passes supply-chain policies\nECONNRESET')).toContain('网络')
    expect(failureMessage('EACCES')).toContain('权限')
  })
})

describe('existing desktop profile migration', () => {
  const desktop = { executable: '/Applications/Harness', cli: '/runtime/cli.js', resources: '/runtime' }
  async function profile(reference = 'link:/old/source') {
    const home = await fixture(), folder = path.join(home, 'profiles', 'desktop')
    await mkdir(path.join(folder, 'node_modules'), { recursive: true })
    await writeFile(path.join(folder, 'package.json'), JSON.stringify({ dependencies: { '@local/dsh-balance': reference, '@other/plugin': '1.0.0' } }))
    await writeFile(path.join(folder, 'node_modules', '.modules.yaml'), JSON.stringify({ storeDir: '/custom store/v11' }))
    return home
  }
  it('reads JSON pnpm 11 metadata and old YAML, preserving versioned and Unicode store paths', () => {
    expect(parseStoreDirectory('{"storeDir":"/custom 中文 store/v11"}')).toBe('/custom 中文 store/v11')
    expect(parseStoreDirectory('nodeLinker: hoisted\nstoreDir: /old store/v3\n')).toBe('/old store/v3')
    expect(parseStoreDirectory("storeDir: '/store/it''s here/v11'\n")).toBe("/store/it's here/v11")
    expect(parseStoreDirectory(JSON.stringify({ storeDir: 'D:\\工具 & 缓存\\v11' }), 'win32')).toBe('D:\\工具 & 缓存\\v11')
    for (const text of ['{}', 'storeDir: relative/path', '{"storeDir":"/bad\\narg"}', 'malformed']) expect(parseStoreDirectory(text)).toBeUndefined()
  })
  it('handles a fresh profile with no store metadata', async () => {
    expect(await existingStoreDirectory(await fixture())).toBeUndefined()
  })
  it('passes the existing store through native arguments for install and uninstall', () => {
    for (const action of ['install', 'uninstall']) {
      const plan = installationPlan(desktop, { action, archive: '/payload.tgz', storeDir: '/custom store/v11' })
      expect(plan.args.slice(-2)).toEqual(['--store-dir', '/custom store/v11'])
      expect(plan.options.shell).toBe(false)
      expect(plan.args).not.toContain('--force')
    }
  })
  it('removes only the old source-linked plugin before installing the permanent archive', async () => {
    const home = await profile(), plans = []
    const result = await runInstallOperation(desktop, { action: 'install', archive: '/new.tgz', cwd: home, dshHome: home }, () => {}, async plan => { plans.push(plan); return { code: 0, log: 'ok\n' } })
    expect(result.code).toBe(0)
    expect(plans).toHaveLength(2)
    expect(plans[0].args).toEqual(expect.arrayContaining(['remove', '@local/dsh-balance']))
    expect(plans[0].args).not.toContain('@other/plugin')
    expect(plans[1].args).toContain('file:/new.tgz')
    for (const plan of plans) expect(plan.args.slice(-2)).toEqual(['--store-dir', '/custom store/v11'])
  })
  it('restores the old link through the official CLI when the new install fails', async () => {
    const home = await profile('link:../source'), plans = []
    const result = await runInstallOperation(desktop, { action: 'install', archive: '/new.tgz', cwd: home, dshHome: home }, () => {}, async plan => { plans.push(plan); return { code: plans.length === 2 ? 1 : 0, log: plans.length === 2 ? 'network failure\n' : 'ok\n' } })
    expect(result).toMatchObject({ code: 1, restored: true })
    expect(plans).toHaveLength(3)
    expect(plans[2].args).toContain(`link:${path.resolve(home, 'profiles', 'source')}`)
  })
  it('leaves the previous plugin alone if its official removal fails', async () => {
    const home = await profile(), plans = []
    const result = await runInstallOperation(desktop, { action: 'install', archive: '/new.tgz', cwd: home, dshHome: home }, () => {}, async plan => { plans.push(plan); return { code: 1, log: 'profile locked' } })
    expect(result.code).toBe(1)
    expect(plans).toHaveLength(1)
  })
  it('keeps ordinary archive updates to a single CLI call and classifies store errors', async () => {
    const home = await profile('file:/old.tgz'), plans = []
    await runInstallOperation(desktop, { action: 'install', archive: '/new.tgz', cwd: home, dshHome: home }, () => {}, async plan => { plans.push(plan); return { code: 0, log: '' } })
    expect(plans).toHaveLength(1)
    expect(failureMessage('[ERR_PNPM_UNEXPECTED_STORE] Unexpected store location')).toContain('缓存库')
    expect(failureSummary('progress\n[ERR_PNPM_UNEXPECTED_STORE] Unexpected store location\nmore')).toBe('[ERR_PNPM_UNEXPECTED_STORE] Unexpected store location')
  })
})
