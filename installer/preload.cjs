const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('installer', Object.freeze({
  state: () => ipcRenderer.invoke('balance:state'),
  scan: () => ipcRenderer.invoke('balance:scan'),
  select: index => ipcRenderer.invoke('balance:select', index),
  onDetected: callback => {
    if (typeof callback !== 'function') return
    const listener = () => callback()
    ipcRenderer.on('balance:detected', listener)
    return () => ipcRenderer.removeListener('balance:detected', listener)
  },
  choose: () => ipcRenderer.invoke('balance:choose'),
  install: () => ipcRenderer.invoke('balance:action', 'install'),
  uninstall: () => ipcRenderer.invoke('balance:action', 'uninstall'),
  copyDiagnostics: () => ipcRenderer.invoke('balance:copy-diagnostics'),
  open: () => ipcRenderer.invoke('balance:open'),
}))
