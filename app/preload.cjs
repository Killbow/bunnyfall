// contextBridge cannot carry a live `length` property, so storage is exposed as functions.

'use strict';

const { contextBridge, ipcRenderer } = require('electron');
const path = require('node:path');
const { createFileStorage } = require('./lib/fileStorage.cjs');

// The root is asked for synchronously, since storage must exist before the first game module reads a setting.
const root = ipcRenderer.sendSync('dagger:user-data-path');
const store = createFileStorage(root);
// A save copied into the Saves folder while the window was in the background is listed when it regains focus.
window.addEventListener('focus', () => store.rescan());

// The update message is saved here and replayed on subscribe, since a download can finish before the page boots.
let updateHeard = null;
const updateListeners = [];
ipcRenderer.on('dagger:update-ready', (_e, info) => {
  updateHeard = info;
  for (const cb of updateListeners) cb(info);
});

contextBridge.exposeInMainWorld('daggerShell', {
  platform: process.platform,
  versions: { app: process.env.npm_package_version ?? '', electron: process.versions.electron },
  savesPath: path.join(store.root, 'Saves'),
  relockPointer: () => ipcRenderer.send('dagger:relock'),
  onUpdateReady: (cb) => {
    updateListeners.push(cb);
    if (updateHeard) cb(updateHeard);
    ipcRenderer.send('dagger:game-up');
  },
  framesLifted: ipcRenderer.sendSync('dagger:frames-lifted') === true,
  gpuTrail: (trail) => ipcRenderer.send('dagger:gpu-trail', trail),
  sitePage: () => ipcRenderer.invoke('dagger:site-page'),
  storage: {
    length: () => store.length(),
    key: (i) => store.key(i),
    getItem: (k) => store.getItem(k),
    // A thrown setItem crosses the bridge as a rethrown Error, the same contract as localStorage quota errors.
    setItem: (k, v) => store.setItem(k, v),
    removeItem: (k) => store.removeItem(k),
    rescan: () => store.rescan(),
  },
});
