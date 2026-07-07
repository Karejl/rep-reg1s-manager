const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  parseCluster: (directory) => ipcRenderer.invoke('parse-cluster', directory),
  scanDirectory: (directory) => ipcRenderer.invoke('scan-directory', directory),
  scanBaseLogs: (baseDir) => ipcRenderer.invoke('scan-base-logs', baseDir),
  deleteFiles: (files) => ipcRenderer.invoke('delete-files', files),
  deleteFolders: (folders) => ipcRenderer.invoke('delete-folders', folders),
  getFolderSize: (folderPath) => ipcRenderer.invoke('get-folder-size', folderPath),
  getFolderInfo: (folderPath) => ipcRenderer.invoke('get-folder-info', folderPath),
  parseIbases: (rootDirectory) => ipcRenderer.invoke('parse-ibases', rootDirectory),
  scanLocalFolders: (rootDirectory) => ipcRenderer.invoke('scan-local-folders', rootDirectory),
  openInExplorer: (folderPath) => ipcRenderer.invoke('open-in-explorer', folderPath),
  getDefaultLocalDir: () => ipcRenderer.invoke('get-default-local-dir')
});
