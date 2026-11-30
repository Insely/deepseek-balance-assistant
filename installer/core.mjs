import { createHash } from 'node:crypto'
import { readFile, mkdir, copyFile } from 'node:fs/promises'
import path from 'node:path'
import { homedir } from 'node:os'
import { spawn } from 'node:child_process'
import { StringDecoder } from 'node:string_decoder'

export const PACKAGE_NAME = '@local/dsh-balance'
export const MAX_LOG = 48 * 1024

/** An installer AppImage must not identify its child as that same AppImage. */
export function desktopEnvironment(env = process.env, platform = process.platform) {
  const result = { ...env }
  if (platform === 'linux') for (const name of ['APPIMAGE', 'APPDIR', 'OWD']) delete result[name]
  return result
}

/** Linux xdg-open does not reliably execute an application binary. */
export function openLinuxDesktop(desktop, env = process.env, spawnProcess = spawn) {
  const clean = desktopEnvironment(env, 'linux')
  delete clean.ELECTRON_RUN_AS_NODE
  return new Promise((resolve, reject) => {
    const child = spawnProcess(desktop.executable, [], { shell: false, detached: true, stdio: 'ignore', env: clean })
    child.once('error', () => reject(new Error('无法启动 Harness，请检查可执行权限并手动启动。')))
    child.once('spawn', () => { child.unref(); resolve() })
  })
}

export function dataHome(env = process.env, home = homedir()) {
  return env.DSH_HOME || path.join(home, '.dsh')
}

async function json(file) {
  try { return JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, '')) }
  catch (error) { if (error.code === 'ENOENT') return null; throw new Error('无法读取插件配置。请检查文件权限或配置文件格式。') }
}

/** Read package metadata only. Never open credentials or account files. */
export async function profileStatus(dshHome) {
  const folder = path.join(dshHome, 'profiles', 'desktop')
  const profile = await json(path.join(folder, 'package.json'))
  const reference = profile?.dependencies?.[PACKAGE_NAME]
  const installed = Boolean(reference || profile?.dsh?.profile?.bundles?.includes(PACKAGE_NAME))
  const metadata = installed ? await json(path.join(folder, 'node_modules', '@local', 'dsh-balance', 'package.json')) : null
  return { initialized: Boolean(profile), installed, installedVersion: metadata?.version || null }
}

/** pnpm 11 writes JSON to .modules.yaml; older versions use a YAML mapping. */
export function parseStoreDirectory(text, platform = process.platform) {
  text = text.replace(/^\uFEFF/, '')
  let value
  try { value = JSON.parse(text).storeDir } catch {
    const line = text.match(/^storeDir:\s*(.+?)\s*$/m)?.[1]
    if (line?.startsWith('"')) { try { value = JSON.parse(line) } catch {} }
    else if (line?.startsWith("'")) { if (line.endsWith("'")) value = line.slice(1, -1).replace(/''/g, "'") }
    else value = line?.replace(/[\t ]+#.*$/, '').trim()
  }
  const p = platform === 'win32' ? path.win32 : path.posix
  return typeof value === 'string' && !/[\r\n\0]/.test(value) && p.isAbsolute(value) ? value : undefined
}

export async function existingStoreDirectory(dshHome, platform = process.platform) {
  try { return parseStoreDirectory(await readFile(path.join(dshHome, 'profiles', 'desktop', 'node_modules', '.modules.yaml'), 'utf8'), platform) }
  catch (error) { if (error.code === 'ENOENT') return undefined; throw new Error('无法读取已有安装的缓存库信息，请检查文件权限。') }
}

/** A permanent, content-addressed archive; it remains available after ejecting the DMG. */
export async function stagePayload(payloadDirectory, storage, expectedVersion) {
  const manifest = await json(path.join(payloadDirectory, 'manifest.json'))
  if (!manifest || manifest.version !== expectedVersion || !/^[a-f0-9]{64}$/.test(manifest.sha256) || manifest.file !== 'plugin.tgz') {
    throw new Error('安装包信息不完整，请重新下载安装器。')
  }
  const source = path.join(payloadDirectory, 'plugin.tgz')
  const bytes = await readFile(source)
  if (createHash('sha256').update(bytes).digest('hex') !== manifest.sha256) throw new Error('插件安装包校验失败，请重新下载安装器。')
  await mkdir(storage, { recursive: true })
  const target = path.join(storage, `model-balance-${expectedVersion}-${manifest.sha256.slice(0, 16)}.tgz`)
  await copyFile(source, target)
  // Verify the actual staged bytes before handing their path to the host CLI.
  if (createHash('sha256').update(await readFile(target)).digest('hex') !== manifest.sha256) throw new Error('无法完整保存插件安装包，请检查磁盘空间。')
  return target
}

export function installationPlan(desktop, { action, archive, reference, storeDir, bootstrap, cwd, platform = process.platform, env = process.env } = {}) {
  const p = platform === 'win32' ? path.win32 : path.posix
  if (!['install', 'uninstall'].includes(action)) throw new Error('未知操作')
  if (action === 'install' && (reference ? !/^link:[^\r\n\0]+$/.test(reference) : !p.isAbsolute(archive || ''))) throw new Error('安装包路径无效')
  if (storeDir && (!p.isAbsolute(storeDir) || /[\r\n\0]/.test(storeDir))) throw new Error('缓存库路径无效')
  if (bootstrap && !p.isAbsolute(bootstrap)) throw new Error('安装器运行接口路径无效')
  const args = ['--expose-internals', ...(bootstrap ? [bootstrap, desktop.cli, desktop.resources] : [desktop.cli]), 'plugin', '--profile', 'desktop']
  if (action === 'install') args.push('add', reference || `file:${archive}`, '--ignore-scripts')
  else args.push('remove', PACKAGE_NAME)
  args.push('--reporter=append-only')
  if (storeDir) args.push('--store-dir', storeDir)
  return {
    command: desktop.executable,
    args,
    options: {
      cwd, shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...desktopEnvironment(env, platform), ELECTRON_RUN_AS_NODE: '1', ...(bootstrap && platform === 'win32' ? { ELECTRON_NO_ATTACH_CONSOLE: '1' } : {}), DSH_RUNTIME_ROOT: desktop.runtime || p.join(desktop.resources, 'app.asar', 'dsh') },
    },
  }
}

/** Keep the existing pnpm store. Migrate old source links through the official CLI. */
export async function runInstallOperation(desktop, options, onOutput = () => {}, execute = runPlan) {
  const storeDir = await existingStoreDirectory(options.dshHome, options.platform)
  const profile = await json(path.join(options.dshHome, 'profiles', 'desktop', 'package.json'))
  const previous = profile?.dependencies?.[PACKAGE_NAME]
  let tail = ''
  const run = async (action, reference) => {
    const before = tail
    const result = await execute(installationPlan(desktop, { ...options, action, reference, storeDir }), log => { tail = (before + log).slice(-MAX_LOG); onOutput(tail) })
    tail = (before + result.log).slice(-MAX_LOG)
    onOutput(tail)
    return { ...result, log: tail }
  }
  if (options.action === 'install' && typeof previous === 'string' && /^link:[^\r\n\0]+$/.test(previous)) {
    const p = options.platform === 'win32' ? path.win32 : path
    const restoreReference = `link:${p.resolve(options.dshHome, 'profiles', 'desktop', previous.slice(5))}`
    const removed = await run('uninstall')
    if (removed.code !== 0) return removed
    try {
      const installed = await run('install')
      if (installed.code === 0) return installed
      const restored = await run('install', restoreReference)
      return { ...installed, log: tail, restored: restored.code === 0 }
    } catch (error) {
      try { await run('install', restoreReference) } catch {}
      throw error
    }
  }
  return run(options.action)
}

/** No shell, no downloaded scripts, and no modifications outside the official plugin CLI. */
export function runPlan(plan, onOutput = () => {}, spawnProcess = spawn) {
  return new Promise((resolve, reject) => {
    let tail = ''
    const child = spawnProcess(plan.command, plan.args, plan.options)
    const append = value => {
      tail = (tail + value).slice(-MAX_LOG)
      onOutput(tail)
    }
    for (const stream of [child.stdout, child.stderr]) {
      const decoder = new StringDecoder('utf8')
      stream?.on('data', bytes => append(typeof bytes === 'string' ? bytes : decoder.write(bytes)))
      stream?.once('end', () => { const remaining = decoder.end(); if (remaining) append(remaining) })
    }
    child.once('error', error => {
      const code = /^[A-Z0-9_]+$/.test(error.code || '') ? `（${error.code}）` : ''
      const message = ['EACCES', 'EPERM'].includes(error.code)
        ? '系统拒绝启动 Harness 安装组件，请检查文件访问权限。'
        : '无法启动 Harness 的插件管理器，请重新扫描应用安装位置。'
      reject(new Error(message + code))
    })
    child.once('close', (code, signal) => resolve({ code: code ?? -1, signal, log: tail }))
  })
}

export function failureMessage(log = '') {
  if (/ERR_DSH_GUI_CLI_UNSUPPORTED/.test(log)) return '当前 Harness 版本未提供所需的安装接口。请更新官方 Harness 后重试。'
  if (/cannot register the Windows console handler|SetConsoleCtrlHandler/.test(log)) return '旧版 Windows 安装入口依赖控制台，请关闭旧安装器并改用新版 EXE。'
  if (/ERR_PNPM_UNEXPECTED_STORE|Unexpected store location/i.test(log)) return '已有安装与当前缓存库位置冲突。请使用修正版安装器，沿用已有缓存库后重试。'
  if (/\blocked\b|already running|still running|\bprofile\b[^\n]*(?:in use|being used)|\b(?:lock|lease)\b[^\n]*(?:held|busy|timed out|timeout)/i.test(log)) return 'Harness 仍在运行。请从菜单彻底退出 Harness，再重试。'
  if (/initializ|reserved profile|profile.*not.*exist/i.test(log)) return '请先打开 Harness 完成首次启动，再彻底退出并重试。'
  if (/EACCES|EPERM|permission denied/i.test(log)) return '没有写入权限。请检查个人用户目录的权限后重试。'
  if (/ECONN|ENOTFOUND|ETIMEDOUT|fetch|network|registry/i.test(log)) return '安装所需的依赖下载失败。请检查网络或代理后重试。'
  return '操作未完成。请查看详细信息，检查 Harness 版本及网络后重试。'
}

export function diagnosticReport({ version, platform = process.platform, arch = process.arch, action, code, log = '' }) {
  const text = [
    `Model Balance installer ${version}`,
    `Platform: ${platform} ${arch}`,
    `Action: ${action}`,
    `Exit code: ${code}`,
    '', log.slice(-(MAX_LOG - 512)),
  ].join('\n')
  return text
    .replace(/Bearer\s+[^\s"']+/gi, 'Bearer [REDACTED]')
    .replace(/sk-[A-Za-z0-9_-]{16,}/g, '[REDACTED]')
    .replace(/(https?:\/\/)[^\s/@]+@/gi, '$1[REDACTED]@')
    .replace(/((?:_authToken|password|api[_-]?key|secret)\s*[:=]\s*)[^\s,;]+/gi, '$1[REDACTED]')
    .slice(0, MAX_LOG)
}

export function failureSummary(log = '') {
  return log.split(/\r?\n/).map(line => line.trim()).find(line => /(?:ERR_|^Error:|^dsh:|permission denied|cannot resolve)/i.test(line))?.slice(0, 400) || ''
}

