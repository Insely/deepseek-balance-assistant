/* Developer-only native GUI acceptance. Not included in distributable applications. */
const { app, BrowserWindow, dialog, clipboard } = require('electron')
const { mkdirSync, writeFileSync } = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const nativeFs = require('original-fs')

const home = process.env.DSH_HOME
const output = process.env.BALANCE_QA_OUTPUT
if (!home || !output || !process.env.BALANCE_QA_USER_DATA) throw new Error('Set isolated DSH_HOME, BALANCE_QA_OUTPUT and BALANCE_QA_USER_DATA for this test')
app.setPath('userData', process.env.BALANCE_QA_USER_DATA)
dialog.showMessageBox = async () => ({ response: 1 }) // Confirm only this isolated test's uninstall.
require('./main.cjs')

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
async function until(read, check, timeout = 60000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const result = await read()
    if (check(result)) return result
    await wait(100)
  }
  throw new Error('GUI acceptance timed out')
}
app.whenReady().then(async () => {
  try {
    const w = await until(async () => BrowserWindow.getAllWindows()[0], Boolean)
    await until(async () => !w.webContents.isLoading() && w.webContents.getURL().endsWith('/ui/index.html'), Boolean)
    const js = code => w.webContents.executeJavaScript(code)
    await until(() => js('document.getElementById("headline").textContent'), text => text === '准备好安装')
    assert.equal(await js('document.getElementById("install").disabled'), false)
    assert.equal(await js('document.getElementById("rescan").click(); document.getElementById("headline").textContent'), '正在自动扫描')
    await until(() => js('window.installer.state()'), state => !state.scanning && state.installations.length > 0)
    await until(() => js('document.getElementById("headline").textContent'), text => text === '准备好安装')
    mkdirSync(output, { recursive: true })
    writeFileSync(path.join(output, 'installer-preview.png'), (await w.webContents.capturePage()).toPNG())
    await js('document.getElementById("install").click()')
    let title = await until(() => js('document.getElementById("headline").textContent'), text => ['安装完成', '操作未完成'].includes(text), 180000)
    if (title !== '安装完成') throw new Error(await js('document.getElementById("log").textContent + document.getElementById("message").textContent'))
    assert.equal(await js('document.getElementById("installed").textContent'), 'v' + require('./package.json').version)
    writeFileSync(path.join(output, 'installer-success.png'), (await w.webContents.capturePage()).toPNG())
    await js('document.getElementById("uninstall").click()')
    title = await until(() => js('document.getElementById("headline").textContent'), text => ['卸载完成', '操作未完成'].includes(text), 180000)
    if (title !== '卸载完成') throw new Error(await js('document.getElementById("log").textContent + document.getElementById("message").textContent'))
    assert.equal(await js('document.getElementById("uninstall").disabled'), true)
    // Produce a real process-start failure in this isolated fixture, then verify error-copy IPC.
    const broken = path.join(app.getPath('userData'), process.platform === 'win32' ? `broken Harness ${Date.now()}` : `broken Harness ${Date.now()}.app`)
    const resources = path.join(broken, process.platform === 'win32' ? 'resources' : 'Contents/Resources')
    const exe = path.join(broken, process.platform === 'win32' ? 'DeepSeek Harness.exe' : 'Contents/MacOS/DeepSeek Harness')
    mkdirSync(resources, { recursive: true }); mkdirSync(path.dirname(exe), { recursive: true })
    const currentDesktop = (await js('window.installer.state()')).desktop
    const originalArchive = path.join(currentDesktop, process.platform === 'win32' ? 'resources/app.asar' : 'Contents/Resources/app.asar')
    nativeFs.copyFileSync(originalArchive, path.join(resources, 'app.asar'), nativeFs.constants.COPYFILE_FICLONE)
    writeFileSync(exe, '', { mode: 0o600 })
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [process.platform === 'win32' ? exe : broken] })
    await js('document.getElementById("choose").click()')
    await until(() => js('window.installer.state()'), state => state.desktop === broken)
    await js('document.getElementById("install").click()')
    await until(() => js('document.getElementById("headline").textContent'), text => text === '操作未完成')
    assert.equal(await js('document.getElementById("copy-error").hidden'), false)
    let copied = ''
    const original = clipboard.writeText
    clipboard.writeText = text => { copied = text } // Test boundary only; preserve the user's real clipboard.
    assert.notEqual(clipboard.writeText, original)
    await js('document.getElementById("copy-error").click()')
    await until(() => js('document.getElementById("copy-error").textContent'), text => text === '错误详情已复制')
    clipboard.writeText = original
    assert(copied.includes('Model Balance installer ' + require('./package.json').version))
    assert(copied.includes('Exit code: startup-error'))
    writeFileSync(path.join(output, 'installer-error-copy.png'), (await w.webContents.capturePage()).toPNG())
    try { nativeFs.rmSync(broken, { recursive: true, force: true }) } catch {}
    console.log('PASS native GUI: automatic scan, install, uninstall, visible error and diagnostic-copy IPC; real clipboard preserved')
    app.exit(0)
  } catch (error) { console.error(error); app.exit(1) }
})
