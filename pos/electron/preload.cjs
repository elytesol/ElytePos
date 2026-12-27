const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('elyteposDesktop', {
  isElectron: true,
  getInfo: () => ipcRenderer.invoke('app:info'),
  print: () => ipcRenderer.invoke('app:print'),
  savePdf: (html, filename) => ipcRenderer.invoke('app:save-pdf', html, filename)
});
