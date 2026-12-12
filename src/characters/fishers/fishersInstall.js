// @ts-check
// Fishing NPCs: the switch (mod setting `fishing-npcs` Enabled), the `fishers` console command, and the sprite loader.
import { modSetting } from '../../mods/modSettings.js';
import { registerCommand, gateConsoleCommand } from '../../ui/consoleCommands.js';
import { FISHERS_VENDOR, FISHERS_COMMAND, FISHER_ARCHIVES } from './fishersLaw.js';
import { decodeFnpc, inflateFnpcText } from './fishersSprites.js';
import { setFishersTest } from './fishersHost.js';

export const fishersOn = () => modSetting(FISHERS_VENDOR, 'Enabled') === true;

const urlOf = (archive) => (FISHER_ARCHIVES.includes(archive) ? new URL(`../../../vendor/fishing-npcs/p${archive}.txt`, import.meta.url).href : null);

/** @param {number} archive */
export async function loadFisherSprite(archive) {
  const url = urlOf(archive);
  if (!url) return null;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return decodeFnpc(await inflateFnpcText(await r.text()));
}

/** @type {{ describe: (camPos: number[]) => string } | null} */
let _host = null;
/** @type {() => number[]} */
let _camPos = () => [0, 0, 0];
/** @param {any} host @param {() => number[]} camPos */
export function setFishersHost(host, camPos) { _host = host ?? null; if (camPos) _camPos = camPos; }

let _installed = false;
export function installFishers() {
  if (_installed) return;
  _installed = true;
  registerCommand(FISHERS_COMMAND.name, FISHERS_COMMAND.description, FISHERS_COMMAND.usage, (args = []) => {
    if (args[0] === 'test') { setFishersTest(true); return "Fishing NPCs: test mode on, every spot gets its fisher fishing now (any hour). 'fishers off' to stop."; }
    if (args[0] === 'off') { setFishersTest(false); return 'Fishing NPCs: test mode off, fishers follow the clock again.'; }
    return _host ? _host.describe(_camPos()) : 'Fishing NPCs: not in a town (or the town is still loading).';
  });
  gateConsoleCommand(FISHERS_COMMAND.name, fishersOn);
}
