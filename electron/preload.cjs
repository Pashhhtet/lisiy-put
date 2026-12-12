const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('lisiySaves', {
  read: (slot) => ipcRenderer.invoke('save:read', slot),
  write: (slot, text) => ipcRenderer.invoke('save:write', slot, text),
  remove: (slot) => ipcRenderer.invoke('save:remove', slot),
  dir: () => ipcRenderer.invoke('save:dir')
});
