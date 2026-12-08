const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rq', {
  onSnapshot: (cb) => ipcRenderer.on('snapshot', (_e, s) => cb(s)),
  interactive: (on) => ipcRenderer.send('overlay:interactive', on),
  dragStart: () => ipcRenderer.send('overlay:drag-start'),
  drag: (dx, dy) => ipcRenderer.send('overlay:drag', dx, dy),
  dragEnd: () => ipcRenderer.send('overlay:drag-end'),
  action: (name) => ipcRenderer.send('overlay:action', name),
  save: (name) => ipcRenderer.send('overlay:save', name),
  setHp: (mob, hp) => ipcRenderer.send('overlay:hp', mob, hp),
  detail: (sel) => ipcRenderer.send('overlay:detail', sel || null),
  size: (h) => ipcRenderer.send('overlay:size', h),
  onCalibInit: (cb) => ipcRenderer.on('calib:init', (_e, d) => cb(d)),
  calibDone: (rect) => ipcRenderer.send('calib:done', rect),
  calibCancel: () => ipcRenderer.send('calib:cancel'),
});
