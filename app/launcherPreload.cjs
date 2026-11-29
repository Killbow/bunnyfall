// The launcher window is sandboxed, so this bridge only forwards two calls and does no file or network IO.
'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('daggerLauncher', {
  onView: (cb) => {
    ipcRenderer.on('launcher:view', (_e, view) => cb(view));
    ipcRenderer.send('launcher:ready');
  },
  act: (action, arg) => ipcRenderer.send('launcher:act', { action: String(action), arg: arg ?? null }),
});
