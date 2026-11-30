import { existsSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { linuxLocations } from './linux-discovery.mjs'
import { findDesktop, installationCandidates } from './desktop-install.mjs'

const execute = promisify(execFile)
const BRAND = /deepseek|harness/i

// Read-only system discovery. No command lines, credentials or uninstall commands are read/run.
export const WINDOWS_LOOKUP = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
$OutputEncoding = [Console]::OutputEncoding
$items = New-Object System.Collections.Generic.List[object]
function Add-Path([string]$value, [string]$kind) {
  if ($value) { $items.Add(@{ path = [Environment]::ExpandEnvironmentVariables($value); source = $kind }) }
}
try {
  Get-CimInstance -ClassName Win32_Process -Filter "Name LIKE '%deepseek%' OR Name LIKE '%harness%'" -OperationTimeoutSec 3 | ForEach-Object {
    if ($_.ExecutablePath) { Add-Path $_.ExecutablePath 'running' }
  }
} catch {}
foreach ($base in @('HKCU:\Software\Microsoft\Windows\CurrentVersion', 'HKLM:\Software\Microsoft\Windows\CurrentVersion', 'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion')) {
  Get-ChildItem -LiteralPath ($base + '\Uninstall') | ForEach-Object {
    $p = Get-ItemProperty -LiteralPath $_.PSPath
    if ($p.DisplayName -match 'deepseek|harness') {
      Add-Path $p.InstallLocation 'registry'
      Add-Path $p.DisplayIcon 'registry'
    }
  }
  Get-ChildItem -LiteralPath ($base + '\App Paths') | Where-Object { $_.PSChildName -match '^deepseek.*\.exe$' } | ForEach-Object {
    Add-Path ((Get-Item -LiteralPath $_.PSPath).GetValue('')) 'registry'
  }
}
try {
  $ws = New-Object -ComObject WScript.Shell
  foreach ($folder in @('Programs','CommonPrograms','DesktopDirectory','CommonDesktopDirectory')) {
    $root = [Environment]::GetFolderPath($folder)
    if ($root) {
      Get-ChildItem -LiteralPath $root -Filter '*.lnk' -Recurse -File | Where-Object { $_.BaseName -match 'deepseek|harness' } | ForEach-Object {
        Add-Path ($ws.CreateShortcut($_.FullName).TargetPath) 'shortcut'
      }
    }
  }
} catch {}
$drives = @([System.IO.DriveInfo]::GetDrives() | Where-Object { $_.DriveType -eq 'Fixed' -and $_.IsReady } | ForEach-Object { $_.RootDirectory.FullName })
@{ items = @($items.ToArray()); drives = $drives } | ConvertTo-Json -Compress -Depth 4
`

export function windowsLookupPlan(env = process.env) {
  const systemRoot = env.SystemRoot || env.WINDIR || 'C:\\Windows'
  return {
    command: path.win32.join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    args: ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(WINDOWS_LOOKUP, 'utf16le').toString('base64')],
    options: { shell: false, windowsHide: true, encoding: 'utf8', timeout: 12000, maxBuffer: 1024 * 1024 },
  }
}

export function parseWindowsLookup(stdout) {
  try {
    const value = JSON.parse(stdout.replace(/^\uFEFF/, '').trim())
    const items = Array.isArray(value.items) ? value.items : value.items ? [value.items] : []
    return {
      items: items.filter(item => item && typeof item.path === 'string' && ['running', 'registry', 'shortcut'].includes(item.source)),
      drives: (Array.isArray(value.drives) ? value.drives : value.drives ? [value.drives] : []).filter(drive => typeof drive === 'string' && /^[A-Za-z]:\\$/.test(drive)),
    }
  } catch { return { items: [], drives: [] } }
}

export function normalizeWindowsLocation(value) {
  if (typeof value !== 'string' || value.includes('\0')) return null
  let location = value.trim()
  if (location.startsWith('"')) {
    const end = location.indexOf('"', 1)
    if (end === -1 || !/^\s*(?:,\s*-?\d+)?$/.test(location.slice(end + 1))) return null
    location = location.slice(1, end)
  } else location = location.replace(/,\s*-?\d+$/, '')
  if (!path.win32.isAbsolute(location) || !/^[A-Za-z]:\\/.test(location)) return null
  // Ignore installer/uninstaller icons and registry values containing command arguments.
  if (/\.exe$/i.test(location)) return /^deepseek.*\.exe$/i.test(path.win32.basename(location)) ? { executable: location } : null
  if (/\.exe\b/i.test(location)) return null
  return { directory: location }
}

/** Bounded breadth-first search. No symlink traversal or full recursive disk crawl. */
export async function searchFolders(roots, { platform = process.platform, list = readdir, maxDirectories = 220, maxEntries = 12000, maxDepth = 2 } = {}) {
  const p = platform === 'win32' ? path.win32 : path.posix
  const queue = [...new Set(roots)].map(folder => ({ folder, depth: 0 }))
  const seen = new Set(), found = []
  let directories = 0, entries = 0
  while (queue.length && directories < maxDirectories && entries < maxEntries) {
    const { folder, depth } = queue.shift()
    const key = platform === 'win32' ? folder.toLowerCase() : folder
    if (seen.has(key)) continue
    seen.add(key); directories++
    let children
    try { children = await list(folder, { withFileTypes: true }) } catch { continue }
    for (const child of children) {
      if (++entries > maxEntries) break
      if (child.isSymbolicLink() || child.name.startsWith('.')) continue
      const full = p.join(folder, child.name)
      if (child.isDirectory()) {
        if (platform === 'darwin' && child.name.endsWith('.app')) { if (BRAND.test(child.name)) found.push({ directory: full, source: 'scan' }); continue }
        if ((platform === 'win32' || platform === 'linux') && (BRAND.test(child.name) || platform === 'linux' && child.name === 'squashfs-root')) found.push({ directory: full, source: 'scan' })
        if (depth < maxDepth && !/^(?:node_modules|Windows|Library|AppData|System Volume Information|\$Recycle\.Bin)$/i.test(child.name)) queue.push({ folder: full, depth: depth + 1 })
      } else if (platform === 'linux' && child.isFile() && /^(?:deepseek(?:[-_ ]harness)?|DeepSeek Harness|AppRun)$/i.test(child.name)) found.push({ executable: full, source: 'scan' })
      else if (platform === 'win32' && child.isFile() && /^deepseek.*\.exe$/i.test(child.name)) found.push({ executable: full, source: 'scan' })
    }
  }
  return found
}

export async function scanDesktopInstallations({ platform = process.platform, env = process.env, home = homedir(), run = execute, exists = existsSync, list = readdir, locate = findDesktop, linux = linuxLocations } = {}) {
  if (!['darwin', 'win32', 'linux'].includes(platform)) return []
  const p = platform === 'win32' ? path.win32 : path.posix
  const candidates = []
  const { DSH_DESKTOP_DIR: configuredDirectory, ...defaultEnv } = env
  const common = installationCandidates({ platform, env: defaultEnv, home }).map(directory => ({ directory, source: 'standard' }))
  let searchRoots
  if (platform === 'win32') {
    let lookup = { items: [], drives: [] }
    const plan = windowsLookupPlan(env)
    try { lookup = parseWindowsLookup((await run(plan.command, plan.args, plan.options)).stdout) } catch {}
    for (const item of lookup.items) { const normalized = normalizeWindowsLocation(item.path); if (normalized) candidates.push({ ...normalized, source: item.source }) }
    searchRoots = [env.LOCALAPPDATA && p.join(env.LOCALAPPDATA, 'Programs'), env.ProgramFiles, env['ProgramFiles(x86)'], p.join(home, 'Desktop'), p.join(home, 'Downloads'), ...lookup.drives.flatMap(drive => [drive, ...['Apps', 'Programs', 'Tools', 'Software', 'Applications', '软件'].map(folder => p.join(drive, folder))])].filter(Boolean)
  } else if (platform === 'linux') {
    candidates.push(...await linux({ env, home, list }))
    searchRoots = ['/opt', p.join(home, 'Applications'), p.join(home, 'Downloads'), p.join(home, '.local/share')]
  } else {
    try {
      const result = await run('/usr/bin/mdfind', ['-0', 'kMDItemCFBundleIdentifier == "com.deepseek.dsh" || kMDItemFSName == "*DeepSeek*.app"cd'], { shell: false, encoding: 'utf8', timeout: 6000, maxBuffer: 1024 * 1024 })
      for (const directory of result.stdout.split('\0').filter(Boolean)) {
        if (p.isAbsolute(directory) && directory.endsWith('.app') && !directory.startsWith('/Volumes/') && !directory.includes('/AppTranslocation/')) candidates.push({ directory, source: 'spotlight' })
      }
    } catch {}
    searchRoots = ['/Applications', p.join(home, 'Applications'), p.join(home, 'Downloads'), p.join(home, 'Desktop')]
  }
  const hint = configuredDirectory ? [{ directory: configuredDirectory, source: 'configured' }] : []
  candidates.unshift(...hint)
  // Prefer running/custom registered installs, then common locations, then bounded fallback search.
  candidates.push(...common)
  candidates.push(...await searchFolders(searchRoots, { platform, list }))
  const found = [], seen = new Set()
  for (const candidate of candidates) {
    try {
      const desktop = locate({ ...candidate, platform, env, home, exists })
      const cliLauncher = p.join(desktop.resources, 'runtime', 'cli', 'bin', platform === 'win32' ? 'dsh.cmd' : 'dsh')
      if (!exists(cliLauncher) && !exists(desktop.cli)) continue // Reject unrelated DeepSeek-branded Electron apps.
      const key = platform === 'win32' ? desktop.root.toLowerCase() : desktop.root
      if (seen.has(key)) continue
      seen.add(key); found.push({ ...desktop, source: candidate.source })
    } catch {} // Removed paths, denied folders and stale shortcuts do not abort other detections.
  }
  return found
}
