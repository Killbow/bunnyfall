// These names are a contract with the artifactName templates in app/package.json and scripts/desktopRelease.mjs.
'use strict';

const RELEASES_URL = 'https://github.com/Killbow/bunnyfall/releases';

const DOWNLOAD_FILES = Object.freeze({
  winSetup: 'Bunnyfall-win-x64-setup.exe',
  winPortable: 'Bunnyfall-win-x64-portable.exe',
  mac: 'Bunnyfall-mac-arm64.dmg',
  linux: 'Bunnyfall-linux-x86_64.AppImage',
});

// Copies built before the rename request these old names, so each release also publishes them.
const LEGACY_DOWNLOAD_FILES = Object.freeze({
  winSetup: 'DaggerfallOnline-win-x64-setup.exe',
  winPortable: 'DaggerfallOnline-win-x64-portable.exe',
  mac: 'DaggerfallOnline-mac-arm64.dmg',
  linux: 'DaggerfallOnline-linux-x86_64.AppImage',
});

const latestDownloadUrl = (file) => `${RELEASES_URL}/latest/download/${file}`;

const platformTail = (file) => /-(?:win|mac|linux)-[^/]+$/.exec(file)?.[0] ?? null;

function releaseAssetUrl(release, file) {
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const link = (a) => (typeof a?.browser_download_url === 'string' && a.browser_download_url.startsWith(`${RELEASES_URL}/download/`)
    ? a.browser_download_url : null);
  const exact = assets.find((a) => a?.name === file && link(a));
  if (exact) return link(exact);
  const tail = platformTail(file);
  const same = tail && assets.find((a) => typeof a?.name === 'string' && a.name.endsWith(tail) && link(a));
  return same ? link(same) : null;
}

function manualDownloadFile({ platform, portable, packaged }) {
  if (!packaged) return null;
  if (platform === 'darwin') return DOWNLOAD_FILES.mac;
  if (platform === 'win32') return portable ? DOWNLOAD_FILES.winPortable : DOWNLOAD_FILES.winSetup;
  if (platform === 'linux') return DOWNLOAD_FILES.linux;
  return null;
}

module.exports = { RELEASES_URL, DOWNLOAD_FILES, LEGACY_DOWNLOAD_FILES, latestDownloadUrl, releaseAssetUrl, manualDownloadFile };
