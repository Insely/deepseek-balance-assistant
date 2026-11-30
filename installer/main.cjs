const { app, BrowserWindow, ipcMain, dialog, shell, clipboard } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

let window, desktop, busy = false, lastLog = '', core, findDesktop, storage, payloadDirectory
let scanDesktopInstallations, scanning = true, installations = [], scanJob
let bootstrap, lastReport = ''
const version = require('./package.json').version

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => { if (window) { if (window.isMinimized()) window.restore(); window.focus() } })
  app.whenReady().then(start).catch(error => { dialog.showErrorBox('无法启动安装器', error.message); app.quit() })
}

async function snapshot() {
  const profile = await core.profileStatus(core.dataHome())
  return { version, desktop: desktop?.root || null, storage, busy, scanning, installations: installations.map(item => ({ root: item.root, source: item.source })), ...profile }
}

function scan() {
  if (scanJob) return scanJob
  scanning = true
  scanJob = (async () => {
    try {
      installations = await scanDesktopInstallations()
      desktop = installations.find(item => item.root === desktop?.root) || installations[0] || null
    } finally {
      scanning = false; scanJob = null
      if (window && !window.isDestroyed()) window.webContents.send('balance:detected')
    }
    return snapshot()
  })()
  return scanJob
}

async function start() {
  core = await import('./core.mjs')
  const paths = app.isPackaged ? path.join(process.resourcesPath, 'desktop-install.mjs') : path.join(__dirname, '..', 'scripts', 'desktop-install.mjs')
  ;({ findDesktop } = await import(pathToFileURL(paths).href))
  ;({ scanDesktopInstallations } = await import(pathToFileURL(path.join(path.dirname(paths), 'desktop-discovery.mjs')).href))
  payloadDirectory = app.isPackaged ? path.join(process.resourcesPath, 'payload') : path.join(__dirname, 'payload')
  if (['win32', 'linux'].includes(process.platform)) bootstrap = app.isPackaged ? path.join(process.resourcesPath, 'runtime-bridge.cjs') : path.join(__dirname, 'runtime-bridge.cjs')
  storage = path.join(core.dataHome(), 'plugin-installers', 'model-balance', 'artifacts')
  desktop = null // Let the first complete scan choose its highest-priority installation.
  window = new BrowserWindow({
    width: 540, height: 760, minWidth: 500, minHeight: 640,
    title: 'DeepSeek 余额助手 · 安装器', backgroundColor: '#f3f8fb',
    autoHideMenuBar: true, show: false, icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  })
  window.removeMenu()
  const page = pathToFileURL(path.join(__dirname, 'ui', 'index.html')).href
  const allowed = event => {
    if (event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame || event.senderFrame.url !== page) throw new Error('不允许的页面请求')
  }
  ipcMain.handle('balance:state', async event => { allowed(event); return snapshot() })
  ipcMain.handle('balance:copy-diagnostics', event => { allowed(event); if (lastReport) clipboard.writeText(lastReport); return Boolean(lastReport) })
  ipcMain.handle('balance:scan', async event => { allowed(event); return busy ? snapshot() : scan() })
  ipcMain.handle('balance:select', async (event, index) => {
    allowed(event)
    if (!busy && !scanning && Number.isInteger(index) && index >= 0 && index < installations.length) desktop = installations[index]
    return snapshot()
  })
  ipcMain.handle('balance:choose', async event => {
    allowed(event)
    if (busy || scanning) return snapshot()
    const result = await dialog.showOpenDialog(window, {
      title: process.platform === 'darwin' ? '选择 DeepSeek Harness.app' : process.platform === 'linux' ? '选择 Harness 解压后的安装目录' : '选择 DeepSeek Harness.exe',
      properties: process.platform === 'darwin' ? ['openFile', 'openDirectory'] : process.platform === 'linux' ? ['openDirectory'] : ['openFile'],
      filters: process.platform === 'linux' ? [] : process.platform === 'win32' ? [{ name: 'Harness', extensions: ['exe'] }] : [{ name: '应用程序', extensions: ['app'] }],
    })
    if (!result.canceled && result.filePaths[0]) {
      try { desktop = findDesktop(process.platform === 'win32' ? { executable: result.filePaths[0] } : { directory: result.filePaths[0] }) }
      catch { throw new Error('没有找到有效的 Harness 安装。请选择带有完整运行时的 Harness 应用或解压目录。') }
    }
    return snapshot()
  })
  ipcMain.handle('balance:action', async (event, action) => {
    allowed(event)
    if (busy || scanning) return { ok: false, message: '正在处理，请稍候。' }
    if (!['install', 'uninstall'].includes(action)) throw new Error('未知操作')
    if (!desktop) return { ok: false, message: '请先选择 DeepSeek Harness 安装位置。' }
    busy = true; lastLog = ''; lastReport = ''
    try {
      const state = await snapshot()
      if (!state.initialized) return { ok: false, message: '请先打开 Harness 完成首次启动，再彻底退出并重试。' }
      if (action === 'uninstall' && !state.installed) return { ok: false, message: '当前没有安装此插件。' }
      if (action === 'uninstall') {
        const answer = await dialog.showMessageBox(window, { type: 'question', message: '卸载余额插件？', detail: '将移除 Harness 中的余额插件。', buttons: ['取消', '卸载插件'], defaultId: 0, cancelId: 0, noLink: true })
        if (answer.response !== 1) return { canceled: true }
      }
      const archive = action === 'install' ? await core.stagePayload(payloadDirectory, storage, version) : undefined
      const cwd = path.dirname(storage)
      await require('node:fs/promises').mkdir(cwd, { recursive: true })
      const result = await core.runInstallOperation(desktop, { action, archive, cwd, bootstrap, dshHome: core.dataHome() }, log => { lastLog = log })
      lastReport = core.diagnosticReport({ version, action, code: result.code, log: lastLog })
      if (result.code !== 0) return { ok: false, message: core.failureMessage(lastLog) + (result.restored === false ? ' 旧插件恢复未完成，请退出 Harness 后重试。' : ''), summary: core.failureSummary(lastLog), log: lastLog }
      const final = await snapshot()
      if (action === 'install' ? !final.installed || final.installedVersion !== version : final.installed) return { ok: false, message: '插件状态与预期不同，请查看详细信息后重试。', log: lastLog }
      return { ok: true, action, state: { ...final, busy: false } }
    } catch (error) { lastReport = core.diagnosticReport({ version, action, code: 'startup-error', log: `${error.message}\n${lastLog}` }); return { ok: false, message: error.message, log: lastLog } }
    finally { busy = false }
  })
  ipcMain.handle('balance:open', async event => {
    allowed(event)
    if (busy || !desktop) return
    if (process.platform === 'linux') { await core.openLinuxDesktop(desktop); return }
    const error = await shell.openPath(process.platform === 'darwin' ? desktop.root : desktop.executable)
    if (error) throw new Error('无法打开 Harness，请手动启动。')
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event, url) => { if (url !== page) event.preventDefault() })
  window.webContents.on('will-attach-webview', event => event.preventDefault())
  window.on('close', event => { if (busy) { event.preventDefault(); dialog.showMessageBoxSync(window, { type: 'info', message: '正在处理插件，请完成后再关闭安装器。' }) } })
  window.once('ready-to-show', () => window.show())
  await window.loadURL(page)
  await scan()
}
app.on('window-all-closed', () => app.quit())
