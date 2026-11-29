// With VSync off in the saved settings, the shell lifts Chromium's frame wait at launch.

'use strict';

const { readPref } = require('./fileStorage.cjs');

// Must equal STORAGE_KEY in src/platform/settings.js.
const SETTINGS_PREF = 'dagger.settings.v1';

// Both are needed: disable-frame-rate-limit frees requestAnimationFrame; disable-gpu-vsync alone leaves it at 60.
const VSYNC_OFF_SWITCHES = Object.freeze(['disable-gpu-vsync', 'disable-frame-rate-limit']);

function savedVSync(userDataRoot) {
  try {
    const raw = readPref(userDataRoot, SETTINGS_PREF);
    const v = raw ? JSON.parse(raw)?.Video?.VSync : undefined;
    if (v == null) return true;
    return String(v).trim().toLowerCase() === 'true';
  } catch {
    return true;
  }
}

function frameRateSwitches(userDataRoot) {
  return savedVSync(userDataRoot) ? [] : [...VSYNC_OFF_SWITCHES];
}

module.exports = { SETTINGS_PREF, VSYNC_OFF_SWITCHES, savedVSync, frameRateSwitches };
