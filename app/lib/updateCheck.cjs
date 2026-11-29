// Anything that does not parse answers not newer, so a bad tag or version never raises a notice.

'use strict';

function parseReleaseTag(tag) {
  const m = /^app-v(\d+)\.(\d+)\.(\d+)$/.exec(String(tag ?? '').trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function parseVersion(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(v ?? '').trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function isNewerRelease(currentVersion, tag) {
  const cur = parseVersion(currentVersion);
  const rel = parseReleaseTag(tag);
  if (!cur || !rel) return false;
  for (let i = 0; i < 3; i++) {
    if (rel[i] > cur[i]) return true;
    if (rel[i] < cur[i]) return false;
  }
  return false;
}

module.exports = { parseReleaseTag, parseVersion, isNewerRelease };
