import { existsSync, readdirSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const PACKAGE_NAME = '@local/dsh-balance'
export const pluginRoot = fileURLToPath(new URL('../', import.meta.url))

/** Pure path generation so Windows drive and UNC cases can run on every CI host. */
export function installationCandidates({ platform = process.platform, env = process.env, home = homedir(), directory } = {}) {
  const p = platform === 'win32' ? path.win32 : path.posix
  if (directory) return [p.resolve(directory)]
  if (env.DSH_DESKTOP_DIR) return [p.resolve(env.DSH_DESKTOP_DIR)]
  if (platform === 'win32') {
    const parents = [env.LOCALAPPDATA && p.join(env.LOCALAPPDATA, 'Programs'), env.LOCALAPPDATA, env.ProgramFiles, env.ProgramW6432, env['ProgramFiles(x86)']].filter(Boolean)
    return [...new Set(parents.flatMap(parent => ['DeepSeek Harness', 'DeepSeek', 'deepseek-harness'].map(name => p.join(parent, name))))]
  }
  if (platform === 'darwin') return ['/Applications/DeepSeek Harness.app', p.join(home, 'Applications', 'DeepSeek Harness.app')]
  if (platform === 'linux') return ['/opt/deepseek-harness', '/opt/DeepSeek Harness', '/usr/lib/deepseek-harness', '/usr/lib/deepseek', p.join(home, '.local/share/deepseek-harness'), p.join(home, 'Applications/deepseek-harness'), p.join(home, 'Applications/squashfs-root')]
  return []
}

export function findDesktop({ platform = process.platform, directory, executable, env = process.env, home = homedir(), exists = existsSync, list = readdirSync, real = realpathSync } = {}) {
  const p = platform === 'win32' ? path.win32 : path.posix
  if (platform === 'linux') {
    try { if (executable) executable = real(executable); else if (directory) directory = real(directory) } catch { /* fixture or stale path; validation follows */ }
    if (executable?.endsWith('.AppImage')) throw new Error('Please extract the Harness AppImage first, then select its squashfs-root directory. Do not select the balance installer itself.')
  }
  const roots = executable
    ? [platform === 'darwin' ? p.resolve(p.dirname(executable), '..', '..') : p.dirname(p.resolve(executable))]
    : installationCandidates({ platform, directory, env, home })
  for (const root of roots) {
    const resources = platform === 'darwin' ? p.join(root, 'Contents', 'Resources') : p.join(root, 'resources')
    const archive = exists(p.join(resources, 'app.asar')) ? 'app.asar' : platform === 'linux' && exists(p.join(resources, 'app', 'dsh', 'package.json')) ? 'app' : null
    if (!archive) continue
    let exe = executable ? p.resolve(executable) : platform === 'darwin' ? p.join(root, 'Contents', 'MacOS', 'DeepSeek Harness') : p.join(root, platform === 'linux' ? 'deepseek-harness' : 'DeepSeek Harness.exe')
    if (!exists(exe)) {
      let names
      try { names = list(platform === 'darwin' ? p.join(root, 'Contents', 'MacOS') : root) } catch { continue }
      const candidates = names.filter(name => platform === 'win32' ? /^deepseek.*\.exe$/i.test(name) : platform === 'linux' ? /^(?:deepseek(?:[-_ ]harness)?|DeepSeek Harness|AppRun)$/i.test(name) : /^deepseek/i.test(name))
      if (candidates.length !== 1) continue
      exe = platform === 'darwin' ? p.join(root, 'Contents', 'MacOS', candidates[0]) : p.join(root, candidates[0])
    }
    if (exists(exe)) return { root, executable: exe, resources, runtime: p.join(resources, archive, 'dsh'), cli: p.join(resources, archive, 'dsh', 'node_modules', '@deepseek-ai', 'dsh-desktop-host', 'lib', 'cli.js') }
  }
  throw new Error('Official Harness Desktop not found. Use --harness-dir with its installation folder (or --harness-exe with the executable).')
}

/** Invoke Electron directly: no shell/.cmd expansion of %, !, &, spaces or Unicode. */
export function commandPlan(desktop, { action = 'install', profile = 'desktop', root = pluginRoot, env = process.env, platform = process.platform } = {}) {
  const p = platform === 'win32' ? path.win32 : path.posix
  if (!/^[A-Za-z0-9_-]+$/.test(profile)) throw new Error('Invalid profile name')
  const args = ['--expose-internals']
  if (action === 'runtime-test') args.push(p.join(root, 'scripts', 'smoke-runtime.cjs'))
  else {
    args.push(desktop.cli, 'plugin', '--profile', profile)
    if (action === 'install') args.push('add', `link:${root}`)
    else if (action === 'uninstall') args.push('remove', PACKAGE_NAME)
    else throw new Error('Unknown action')
  }
  const childEnv = { ...env }
  if (platform === 'linux') for (const name of ['APPIMAGE', 'APPDIR', 'OWD']) delete childEnv[name]
  return { command: desktop.executable, args, options: { cwd: root, shell: false, windowsHide: true, stdio: 'inherit', env: { ...childEnv, ELECTRON_RUN_AS_NODE: '1', DSH_RUNTIME_ROOT: desktop.runtime || p.join(desktop.resources, 'app.asar', 'dsh') } } }
}

export function parseArguments(args) {
  const result = { action: 'install', profile: 'desktop', check: false, help: false }
  let actionSeen = false
  for (let i = 0; i < args.length; i++) {
    const flag = args[i]
    if (['--install', '--uninstall', '--runtime-test'].includes(flag)) {
      if (actionSeen) throw new Error('Choose only one action')
      result.action = flag.slice(2); actionSeen = true
    } else if (flag === '--check') result.check = true
    else if (flag === '--help' || flag === '-h') result.help = true
    else if (['--harness-dir', '--harness-exe', '--profile'].includes(flag)) {
      const value = args[++i]
      if (!value || value.startsWith('--')) throw new Error(`Missing value for ${flag}`)
      result[flag === '--harness-dir' ? 'directory' : flag === '--harness-exe' ? 'executable' : 'profile'] = value
    } else throw new Error(`Unknown option: ${flag}`)
  }
  if (result.directory && result.executable) throw new Error('Choose --harness-dir or --harness-exe, not both')
  return result
}

export async function main(args = process.argv.slice(2)) {
  const options = parseArguments(args)
  if (options.help) {
    console.log('node scripts/desktop-install.mjs [--install|--uninstall|--runtime-test] [--check] [--harness-dir PATH|--harness-exe PATH] [--profile desktop]')
    return 0
  }
  if (!['win32', 'darwin', 'linux'].includes(process.platform)) throw new Error('This installer targets Windows/macOS/Linux Desktop. Use its bundled dsh CLI for other layouts.')
  const desktop = options.directory || options.executable ? findDesktop(options) : (await (await import('./desktop-discovery.mjs')).scanDesktopInstallations())[0]
  if (!desktop) throw new Error('Harness not found automatically. Open Harness once, then retry, or use --harness-dir.')
  const plan = commandPlan(desktop, options)
  if (options.check) {
    console.log(JSON.stringify({ executable: plan.command, args: plan.args, shell: plan.options.shell, readOnly: true }, null, 2))
    return 0
  }
  if (options.action === 'install' && !existsSync(path.join(pluginRoot, 'lib', 'client.js'))) throw new Error('Client build missing. Run pnpm install --frozen-lockfile --ignore-scripts and node scripts/verify.mjs first.')
  const dshHome = process.env.DSH_HOME || path.join(homedir(), '.dsh')
  if (options.profile === 'desktop' && options.action !== 'runtime-test' && !existsSync(path.join(dshHome, 'profiles', 'desktop', 'package.json'))) {
    throw new Error('Desktop profile is not initialized. Launch Harness once, fully exit it, then run this installer again.')
  }
  console.log('Use this with Harness fully exited. Its CLI will refuse a profile that is still locked.')
  const result = spawnSync(plan.command, plan.args, plan.options)
  if (result.error) throw result.error
  if (result.status === 0) console.log(options.action === 'runtime-test' ? 'Runtime smoke check passed.' : 'Done. Reopen Harness to apply the plugin change.')
  return result.status ?? 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Finish module evaluation before discovery imports these shared path helpers.
  main().then(code => { process.exitCode = code }, error => { console.error(error.message); process.exitCode = 1 })
}
