/* Linux CI acceptance: real Electron window and child process, isolated simulated Harness. */
const { app, BrowserWindow, dialog } = require('electron')
const { mkdtemp, mkdir, writeFile, readFile, rm } = require('node:fs/promises')
const path = require('node:path')
const assert = require('node:assert/strict')
const version = require('./package.json').version
let dir
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
async function until(read, accepts, ms = 30000) {
  const end = Date.now() + ms
  while (Date.now() < end) { const value = await read(); if (accepts(value)) return value; await wait(100) }
  throw Error('Linux GUI acceptance timed out')
}
async function main() {
  assert.equal(process.platform, 'linux', 'Run this test on Linux with xvfb-run')
  dir = await mkdtemp(path.join(app.getPath('temp'), 'balance-linux 中文 & '))
  const home = path.join(dir, 'home'), desktop = path.join(dir, 'DeepSeek Harness')
  const resources = path.join(desktop, 'resources'), runtime = path.join(resources, 'app/dsh')
  const cli = path.join(runtime, 'node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js')
  const profile = path.join(home, 'profiles/desktop'), executable = path.join(desktop, 'deepseek-harness')
  await mkdir(path.dirname(cli), { recursive: true }); await mkdir(profile, { recursive: true })
  await writeFile(path.join(runtime, 'package.json'), '{"type":"module"}')
  await writeFile(path.join(profile, 'package.json'), '{"private":true}')
  const quote = value => "'" + value.replaceAll("'", "'\\''") + "'"
  await writeFile(executable, '#!/bin/sh\nexec ' + quote(process.execPath) + ' "$@"\n', { mode: 0o755 })
  await writeFile(path.resolve(path.dirname(cli), '..', 'package.json'), '{"type":"module"}')
  await writeFile(cli, `import {mkdir,writeFile,readFile} from 'node:fs/promises';import path from 'node:path';\nif(import.meta.main)throw Error('GUI must use exported CLI');\nexport async function runDesktopCli(support){\n const args=process.argv.slice(2);const folder=path.join(process.env.DSH_HOME,'profiles/desktop');\n const p=JSON.parse(await readFile(path.join(folder,'package.json'),'utf8'));\n const add=args.indexOf('add');const remove=args.indexOf('remove');\n if(add>=0){const reference=args[add+1];if(!reference.startsWith('file:'))throw Error('Expected independent archive');await readFile(reference.slice(5));p.dependencies={'@local/dsh-balance':reference};await mkdir(path.join(folder,'node_modules/@local/dsh-balance'),{recursive:true});await writeFile(path.join(folder,'node_modules/@local/dsh-balance/package.json'),JSON.stringify({version:${JSON.stringify(version)}}));}\n else if(remove>=0)delete p.dependencies;else throw Error('Unexpected command');\n await writeFile(path.join(folder,'package.json'),JSON.stringify(p));await writeFile(${JSON.stringify(path.join(dir, 'received.json'))},JSON.stringify({args,support,runtime:process.env.DSH_RUNTIME_ROOT,tty:!!process.stdin.isTTY}));\n}`)
  process.env.DSH_HOME = home; process.env.DSH_DESKTOP_DIR = desktop
  await mkdir(path.join(dir, 'user-data'))
  app.setPath('userData', path.join(dir, 'user-data'))
  dialog.showMessageBox = async () => ({ response: 1 })
  require('./main.cjs')
  await app.whenReady()
  const window = await until(async () => BrowserWindow.getAllWindows()[0], Boolean)
  await until(async () => !window.webContents.isLoading() && window.webContents.getURL().endsWith('/ui/index.html'), Boolean)
  const js = code => window.webContents.executeJavaScript(code)
  await until(() => js('document.getElementById("headline").textContent'), text => text === '准备好安装')
  assert.equal(await js('document.getElementById("install").disabled'), false)
  assert.equal(await js('document.querySelector(".hero-art").naturalWidth > 0'), true)
  await js('document.getElementById("install").click()')
  await until(() => js('document.getElementById("headline").textContent'), text => ['安装完成','操作未完成'].includes(text))
  assert.equal(await js('document.getElementById("headline").textContent'), '安装完成', await js('document.getElementById("log").textContent'))
  // Completion notice precedes the asynchronous profile-state render.
  await until(() => js('document.getElementById("installed").textContent'), value => value === 'v' + version)
  assert.equal(await js('document.getElementById("installed").textContent'), 'v' + version)
  const received = JSON.parse(await readFile(path.join(dir, 'received.json'), 'utf8'))
  assert.equal(received.runtime, runtime); assert.equal(received.support, path.join(resources, 'runtime')); assert.equal(received.tty, false)
  const saved = JSON.parse(await readFile(path.join(profile, 'package.json'), 'utf8')).dependencies['@local/dsh-balance'].slice(5)
  await readFile(saved)
  await js('document.getElementById("uninstall").click()')
  await until(() => js('document.getElementById("headline").textContent'), text => text === '卸载完成')
  await until(() => js('document.getElementById("uninstall").disabled'), Boolean)
  assert.equal(await js('document.getElementById("uninstall").disabled'), true)
  console.log('PASS Linux native Electron GUI: detect, local artwork, install/uninstall buttons, exported CLI child, unpacked runtime, permanent archive, no TTY; simulated Harness only')
}
main().then(async () => { if(dir)await rm(dir,{recursive:true,force:true});app.exit(0) }, async error => { console.error(error);if(dir)await rm(dir,{recursive:true,force:true});app.exit(1) })
