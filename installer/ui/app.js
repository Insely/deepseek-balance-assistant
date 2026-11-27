const $ = id => document.getElementById(id)
let current, busy = false

function notice(title, message, type = '') {
  $('headline').textContent = title
  $('message').textContent = message
  $('dot').className = `status-dot ${type}`
}

function render(state, keepNotice = false) {
  if (current && (current.initialized !== state.initialized || current.desktop !== state.desktop || current.scanning !== state.scanning)) keepNotice = false
  current = state
  $('version').textContent = `v${state.version}`
  $('path').textContent = state.desktop || (state.scanning ? '正在自动查找本机的 Harness…' : '暂未找到应用程序。')
  $('badge').textContent = state.scanning ? '扫描中' : state.desktop ? '已找到' : '未找到'
  $('badge').className = `badge${state.desktop ? '' : ' missing'}`
  $('installed').textContent = state.installed ? state.installedVersion ? `v${state.installedVersion}` : '已安装，版本未知' : '尚未安装'
  $('storage').textContent = state.storage
  $('install').textContent = state.installed ? state.installedVersion === state.version ? '重新安装' : '更新插件' : '安装插件'
  $('install').disabled = busy || state.scanning || !state.desktop || !state.initialized
  $('uninstall').disabled = busy || state.scanning || !state.desktop || !state.installed
  $('choose').disabled = busy || state.scanning
  $('rescan').disabled = busy || state.scanning
  $('rescan').textContent = state.scanning ? '正在扫描…' : '重新扫描'
  const locations = state.installations || []
  $('locations').replaceChildren(...locations.map((item, index) => {
    const option = document.createElement('option'); option.value = String(index); option.textContent = item.root; option.selected = item.root === state.desktop; return option
  }))
  $('locations').hidden = locations.length < 2
  $('locations').disabled = busy || state.scanning
  $('open').hidden = !state.desktop || busy
  $('progress').hidden = !busy && !state.scanning
  if (!keepNotice) {
    if (state.scanning) notice('正在自动扫描', '正在查找 DeepSeek Harness 的安装位置，请稍候。')
    else if (!state.desktop) notice('暂未找到 Harness', '先打开一次 Harness，再点击「重新扫描」，即可尝试识别正在运行的程序。')
    else if (!state.initialized) notice('需要先启动一次 Harness', '完成首次启动后，彻底退出 Harness，再重新打开安装器。')
    else notice(state.installed ? '可以更新或重新安装' : '准备好安装', '安装前，请从菜单彻底退出 DeepSeek Harness。')
  }
}

async function refresh(keepNotice = false) { render(await window.installer.state(), keepNotice) }
function report(error) { notice('操作未完成', error.message || String(error), 'error') }
$('copy-error').addEventListener('click', async () => {
  try { if (await window.installer.copyDiagnostics()) $('copy-error').textContent = '错误详情已复制' } catch (error) { report(error) }
})

window.installer.onDetected(() => { if (!busy) refresh().catch(report) })
$('rescan').addEventListener('click', async () => {
  if (busy) return
  render({ ...current, scanning: true })
  try { render(await window.installer.scan()) } catch (error) { await refresh(true).catch(() => {}); report(error) }
})
$('locations').addEventListener('change', async event => {
  try { render(await window.installer.select(Number(event.target.value))) } catch (error) { report(error) }
})

$('choose').addEventListener('click', async () => {
  try { render(await window.installer.choose()) } catch (error) { report(error) }
})
$('open').addEventListener('click', async () => {
  try { await window.installer.open(); await refresh() } catch (error) { report(error) }
})

async function act(action) {
  if (busy) return
  busy = true
  $('log').hidden = true
  $('log').textContent = ''
  $('error-summary').hidden = true
  $('copy-error').hidden = true
  $('copy-error').textContent = '复制错误详情'
  notice(action === 'install' ? '正在安装插件' : '正在卸载插件', '请稍候，完成前请保持安装器打开。')
  render(current, true)
  try {
    const result = await window.installer[action]()
    if (result.canceled) { busy = false; await refresh(); return }
    if (result.ok) notice(action === 'install' ? '安装完成' : '卸载完成', '重新打开 Harness 后生效。', 'success')
    else {
      notice('操作未完成', result.message, 'error')
      $('copy-error').hidden = false
      if (result.summary) { $('error-summary').textContent = result.summary; $('error-summary').hidden = false }
      if (result.log) { $('log').textContent = result.log; $('log').hidden = false; $('details').open = true }
    }
  } catch (error) { report(error) }
  finally { busy = false; await refresh(true).catch(report) }
}
$('install').addEventListener('click', () => act('install'))
$('uninstall').addEventListener('click', () => act('uninstall'))
window.addEventListener('focus', () => { if (!busy && current) refresh(true).catch(report) })
refresh().catch(report)
