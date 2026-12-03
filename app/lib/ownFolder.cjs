// A separate data folder keeps this app's sign-in, lock, and game versions apart from the other desktop app's.

const fs = require('node:fs');
const path = require('node:path');

const OWN_FOLDER = 'Bunnyfall';
const OLD_FOLDER = 'Daggerfall JavaScript';
const CARRIED = ['config.json', 'Prefs', 'Saves'];
// Version notes from the other app (a failed install, the last version played) do not apply to this app's versions.
const NOT_CARRIED = ['installAttempt', 'lastPlayed'];

function copyConfig(from, to) {
  let cfg;
  try { cfg = JSON.parse(fs.readFileSync(from, 'utf8')); } catch { cfg = null; }
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return;
  for (const key of NOT_CARRIED) delete cfg[key];
  fs.writeFileSync(to, JSON.stringify(cfg, null, 2));
}

function ownUserData(appData) {
  const own = path.join(appData, OWN_FOLDER);
  if (fs.existsSync(own)) return own;
  const old = path.join(appData, OLD_FOLDER);
  try {
    fs.mkdirSync(own, { recursive: true });
    for (const name of CARRIED) {
      const from = path.join(old, name);
      if (!fs.existsSync(from)) continue;
      if (name === 'config.json') copyConfig(from, path.join(own, name));
      else fs.cpSync(from, path.join(own, name), { recursive: true, errorOnExist: false, force: false });
    }
  } catch (e) {
    console.warn('[own-folder] the old folder was not copied', e);
  }
  return own;
}

module.exports = { ownUserData, OWN_FOLDER, OLD_FOLDER };
