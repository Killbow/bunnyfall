// @ts-check
// A hidden boss's clues (its file's `boss.clues`), read where the world already speaks:
//  - `rumour` and `npc`: a line among the rumours a townsperson tells (systems/quest/questSessionWorld.js's chain),
//    only in the region the clue names;
//  - `book`: a port book on the shelves and in the shops (bestiary/clueBooks.js);
//  - `landmark`: a carving read at a native spot by a Wild Lands landmark (bestiary/plaque.js), which marks the boss
//    found (bestiary/bossFound.js).
// Each clue's words are its file's `text`, through t() under `bestiary.<slug>.clue.<n>`. Card: tools/codex/cards/bestiary-clues.md.
import { registry } from './registry.js';
import { REGION_NAMES } from '../formats/mapsTables.js';
import { MAX_ANSWERS_TELL_ME_ABOUT_OR_RUMORS } from '../talk/rumorMill.js';
import { t } from '../ui/textManager.js';

export const CLUE_RUMOUR_CHANCE = 0.3;   // the share of rumour asks in a clue's region that tell the clue

/** The switched-on hidden bosses. @param {() => readonly any[]} [files] */
const bosses = (files = () => registry.all()) => files().filter((f) => registry.bossOn(f));

/** A clue's words. @param {any} f @param {any} c */
export const clueText = (f, c) => (typeof c?.text === 'string' && c.text ? t(`bestiary.${f.slug}.clue.${f.boss.clues.indexOf(c)}`, c.text) : '');

/**
 * A rumour a hidden boss's clue tells here, else null: a `rumour` or `npc` clue whose ref is the region's name, on a
 * roll, counted as one of the session's rumour answers as the chain's other links do.
 * @param {{ px?: number, py?: number, region?: number }|null} here @param {any} session
 * @param {{ rolls?: () => number, files?: () => any[] }} [o]
 */
export function bossRumor(here, session, { rolls = Math.random, files } = {}) {
  if (!here || !session || !Number.isInteger(here.region)) return null;
  if (!((session.numAnswersGivenTellMeAboutOrRumors | 0) < MAX_ANSWERS_TELL_ME_ABOUT_OR_RUMORS || session.isSpyMaster)) return null;
  const region = REGION_NAMES[/** @type {number} */ (here.region)];
  if (!region) return null;
  const told = [];
  for (const f of bosses(files)) for (const c of f.boss.clues) if ((c.kind === 'rumour' || c.kind === 'npc') && c.ref === region && c.text) told.push([f, c]);
  if (!told.length || !(rolls() < CLUE_RUMOUR_CHANCE)) return null;
  const [f, c] = told[Math.min(told.length - 1, Math.floor(rolls() * told.length))];
  session.numAnswersGivenTellMeAboutOrRumors = (session.numAnswersGivenTellMeAboutOrRumors | 0) + 1;
  return clueText(f, c);
}

/** The landmark carvings: each switched-on boss's `landmark` clue with its native spot. @param {() => readonly any[]} [files]
 *  @returns {{ slug: string, ref: string, at: number[], text: string }[]} */
export function landmarkCarvings(files) {
  const out = [];
  for (const f of bosses(files)) for (const c of f.boss.clues) if (c.kind === 'landmark' && Array.isArray(c.at)) out.push({ slug: f.slug, ref: c.ref, at: c.at, text: clueText(f, c) });
  return out;
}
