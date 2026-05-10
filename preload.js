const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  selectItems: () => ipcRenderer.invoke('select-items'),
  selectOutput: () => ipcRenderer.invoke('select-output'),
  runGzip: (data) => ipcRenderer.send('run-gzip', data),
  onProgress: (callback) => ipcRenderer.on('progress-update', (event, val) => callback(val)),
  onFinished: (callback) => ipcRenderer.on('command-finished', (event, msg) => callback(msg)),
  // Critical for Drag and Drop
  getFilePath: (file) => webUtils.getPathForFile(file) 
});

