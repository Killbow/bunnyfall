// The browser permissions the game window may use; camera, microphone, location, and the rest are refused.
'use strict';

const GAME_PERMISSIONS = new Set(['pointerLock', 'fullscreen', 'clipboard-read', 'clipboard-sanitized-write', 'midi']);

const gameMayUse = (permission) => GAME_PERMISSIONS.has(permission);

module.exports = { GAME_PERMISSIONS, gameMayUse };
