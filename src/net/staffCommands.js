// @ts-check
import { parseRelayCfgCommand } from './relayCfg.js';

export const STAFF_GLYPHS = Object.freeze(['dev', 'dm', 'shadowfang']);
export const isStaff = (glyphs) => Array.isArray(glyphs) && glyphs.some((g) => STAFF_GLYPHS.includes(g));

export const STAFF_COMMANDS = Object.freeze(['tp', 'god', 'fly', 'heal', 'pos', 'staff', 'relay']);
export const TP_MAP_W = 1000;
export const TP_MAP_H = 500;

export const STAFF_HELP_LINES = Object.freeze([
  'Staff commands:',
  '/tp <place>: to a named place anywhere',
  '/tp <x> <y>: to a map pixel (x 0-999, y 0-499)',
  '/tp @<player>: to their exact live position',
  '/god [on|off]: take no damage',
  '/fly [on|off]: levitate',
  '/heal: restore health, fatigue and magicka',
  '/pos: show your position',
  '/relay [<setting> <value>|-]: server settings (developers only)',
]);

const onOff = (word, was) => (word === 'on' ? true : word === 'off' ? false : word === undefined ? !was : null);

/**
 * @param {string} text
 * @param {{ god?: boolean, fly?: boolean }} [now]
 */
export function parseStaffCommand(text, now = {}) {
  const m = /^\/([A-Za-z]+)(?:\s+([\s\S]*))?$/.exec(String(text ?? '').trim());
  if (!m) return null;
  const name = m[1].toLowerCase();
  if (!STAFF_COMMANDS.includes(name)) return null;
  const rest = (m[2] ?? '').replace(/\s+/g, ' ').trim();
  const words = rest ? rest.split(' ') : [];
  if (name === 'tp') {
    if (!rest) return { error: 'Usage: /tp <place>, /tp <x> <y>, or /tp @<player>.' };
    if (rest.startsWith('@')) {
      const player = rest.slice(1).trim();
      return player ? { cmd: 'tp', player } : { error: 'Usage: /tp @<player>.' };
    }
    if (words.length === 2 && words.every((w) => /^\d+$/.test(w))) {
      const px = Number(words[0]), py = Number(words[1]);
      if (px >= TP_MAP_W || py >= TP_MAP_H) return { error: `A map pixel is x 0-${TP_MAP_W - 1}, y 0-${TP_MAP_H - 1}.` };
      return { cmd: 'tp', px, py };
    }
    return { cmd: 'tp', place: rest.slice(0, 64) };
  }
  if (name === 'god' || name === 'fly') {
    if (words.length > 1) return { error: `Usage: /${name} [on|off].` };
    const on = onOff(words[0]?.toLowerCase(), !!now[name]);
    return on === null ? { error: `Usage: /${name} [on|off].` } : { cmd: name, on };
  }
  if (name === 'relay') return parseRelayCfgCommand(rest);
  if (words.length) return { error: `/${name} takes nothing after it.` };
  return { cmd: name };
}

const fold = (s) => String(s ?? '').toLowerCase().replace(/['\u2019]/g, '').replace(/[\s-]+/g, ' ').trim();

/**
 * @template {{ name: string }} P
 * @param {Iterable<P>} places
 * @param {string} typed
 * @returns {P|null}
 */
export function findPlace(places, typed) {
  const want = fold(typed);
  if (!want) return null;
  const rungs = [null, null, null];
  for (const p of places) {
    const n = fold(p?.name);
    if (!n) continue;
    const r = n === want ? 0 : n.startsWith(want) ? 1 : n.includes(want) ? 2 : -1;
    if (r < 0) continue;
    if (!rungs[r] || n.length < fold(rungs[r].name).length) rungs[r] = p;
  }
  return rungs[0] ?? rungs[1] ?? rungs[2];
}

export function findPlayer(players, typed) {
  const want = fold(typed);
  if (!want) return null;
  let begins = null;
  for (const p of players) {
    const n = fold(p?.name);
    if (n === want) return p;
    if (!begins && n.startsWith(want)) begins = p;
  }
  return begins;
}
