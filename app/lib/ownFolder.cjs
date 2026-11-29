// A separate data folder keeps this app's sign-in, lock, and game versions apart from the other desktop app's.

const fs = require('node:fs');
const path = require('node:path');

const OWN_FOLDER = 'Bunnyfall';
const OLD_FOLDER = 'Daggerfall JavaScript';
const CARRIED = ['config.json', 'Prefs', 'Saves'];

function ownUserData(appData) {
  const own = path.join(appData, OWN_FOLDER);
  if (fs.existsSync(own)) return own;
  const old = path.join(appData, OLD_FOLDER);
  try {
    fs.mkdirSync(own, { recursive: true });
    for (const name of CARRIED) {
      const from = path.join(old, name);
      if (fs.existsSync(from)) fs.cpSync(from, path.join(own, name), { recursive: true, errorOnExist: false, force: false });
    }
  } catch (e) {
    console.warn('[own-folder] the old folder was not copied', e);
  }
  return own;
}

module.exports = { ownUserData, OWN_FOLDER, OLD_FOLDER };
