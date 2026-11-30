/** Read-only, bounded Linux desktop discovery. Never execute .desktop commands. */
import { readdir, open, readlink } from 'node:fs/promises'
import { posix as path } from 'node:path'
import { homedir } from 'node:os'

const BRAND = /deepseek|harness/i
const EXECUTABLE = /^(?:deepseek(?:[-_ ]harness)?|DeepSeek Harness|AppRun)$/i

/** Parse Desktop Entry Exec quoting, not shell syntax. Field codes are arguments only. */
export function desktopExecutable(text) {
  const section = text.split(/^\[Desktop Entry\]\s*$/m)[1]?.split(/^\[/m)[0]
  if (!section || /^Hidden\s*=\s*true\s*$/mi.test(section)) return null
  const name = section.match(/^Name(?:\[[^\]]+\])?\s*=\s*(.*)$/m)?.[1] || ''
  const command = section.match(/^Exec\s*=\s*(.*)$/m)?.[1]
  if (!command || !BRAND.test(name + ' ' + command) || command.includes('\0')) return null
  const tokens = []; let token = '', quoted = false, started = false
  for (let i = 0; i < command.length; i++) {
    const c = command[i]
    if (c === '\\') { if (++i >= command.length) return null; token += command[i]; started = true }
    else if (c === '"') { quoted = !quoted; started = true }
    else if (/\s/.test(c) && !quoted) { if (started) tokens.push(token); token = ''; started = false }
    else { token += c; started = true }
  }
  if (quoted) return null
  if (started) tokens.push(token)
  if (['env', '/usr/bin/env', '/bin/env'].includes(tokens[0])) {
    tokens.shift()
    while (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[0] || '')) tokens.shift()
    if (tokens[0] === '--') tokens.shift()
  }
  const value = tokens[0]?.replaceAll('%%', '\0')
  if (!value || /[%\r\n]/.test(value)) return null
  const executable = value.replaceAll('\0', '%')
  // Do not infer targets from shell wrappers or other programs' arguments.
  if (!EXECUTABLE.test(path.basename(executable))) return null
  return executable
}

export function linuxDataDirectories(env, home) {
  const local = path.isAbsolute(env.XDG_DATA_HOME || '') ? env.XDG_DATA_HOME : path.join(home, '.local/share')
  const shared = (env.XDG_DATA_DIRS || '/usr/local/share:/usr/share').split(':').filter(dir => path.isAbsolute(dir))
  return [...new Set([local, ...shared])].map(dir => path.join(dir, 'applications'))
}

async function readSmall(file) {
  const handle = await open(file, 'r')
  try { const buffer = Buffer.alloc(64 * 1024); const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0); return buffer.toString('utf8', 0, bytesRead) }
  finally { await handle.close() }
}

export async function linuxLocations({ env = process.env, home = homedir(), list = readdir, read = readSmall, link = readlink } = {}) {
  const locations = []
  // /proc/PID/exe only: do not read process arguments or environment variables.
  try {
    const processes = (await list('/proc')).map(item => typeof item === 'string' ? item : item.name).filter(name => /^\d+$/.test(name)).slice(0, 512)
    for (const pid of processes) {
      try {
        const executable = await link(`/proc/${pid}/exe`)
        if (path.isAbsolute(executable) && EXECUTABLE.test(path.basename(executable)) && !executable.includes('/.mount_') && !executable.endsWith(' (deleted)')) locations.push({ executable, source: 'running' })
      } catch { /* exited process or another user's restricted entry */ }
    }
  } catch { /* procfs is optional */ }
  const binDirectories = (env.PATH || '/usr/local/bin:/usr/bin:/bin').split(':').filter(dir => path.isAbsolute(dir)).slice(0, 32)
  const fromCommand = (executable, source) => {
    if (path.isAbsolute(executable)) locations.push({ executable, source })
    else if (!executable.includes('/')) for (const dir of binDirectories) locations.push({ executable: path.join(dir, executable), source })
  }
  for (const directory of linuxDataDirectories(env, home)) {
    let entries
    try { entries = await list(directory, { withFileTypes: true }) } catch { continue }
    for (const entry of entries.slice(0, 512)) {
      const name = typeof entry === 'string' ? entry : entry.name
      if (!name.endsWith('.desktop') || (typeof entry !== 'string' && (!entry.isFile() || entry.isSymbolicLink()))) continue
      try { const executable = desktopExecutable(await read(path.join(directory, name))); if (executable) fromCommand(executable, 'desktop-entry') } catch { /* stale or denied entry */ }
    }
  }
  for (const name of ['deepseek-harness', 'deepseek', 'DeepSeek Harness']) fromCommand(name, 'path')
  return locations
}
