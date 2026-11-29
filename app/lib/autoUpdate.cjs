// Notice for unpackaged, portable, unconfigured, macOS, and non-AppImage Linux copies; electron-updater otherwise.
'use strict';

/**
 * @param {{ packaged: boolean, platform: string, portable: boolean, configured?: boolean, appImage?: boolean }} env
 * @returns {'updater' | 'notice'}
 */
function updateTransport({ packaged, platform, portable, configured = true, appImage = true }) {
  if (!packaged) return 'notice';
  // A portable exe carries app-update.yml, so `configured` alone does not rule it out.
  if (portable) return 'notice';
  if (!configured) return 'notice';
  if (platform === 'darwin') return 'notice';
  if (platform === 'linux' && !appImage) return 'notice';
  return 'updater';
}

module.exports = { updateTransport };
