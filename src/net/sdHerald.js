// @ts-check
import { sdPhase, sdNameOf, sdWhere, sdFoundLine, sdFadeLine, SD_COLLAPSE_MS, SD_FADE_GRACE_MS } from './sdLaw.js';
import { HERALD_FELL_KEEP_MS } from './gateHerald.js';
import { heraldCard, heraldName, heraldStamp, heraldWhen, heraldWho } from './herald/heraldCard.js';
import { REGION_NAMES } from '../formats/mapsTables.js';

/** @typedef {import('./wire.js').SdRecord} SdRecord */
/** @typedef {{ rise: number, found: number, end: number }} SdHeraldState */
/** @typedef {'rise'|'found'|'fell'|'fade'} SdHeraldKind */

export const sdRegionName = (r) => (Number.isSafeInteger(r) && r >= 0 ? REGION_NAMES[r] ?? '' : '');

export function sdHeraldName(s) {
  const named = sdNameOf(s, '\u0000');
  return named.includes('\u0000') ? null : named;
}

const whereField = (r) => { const w = sdWhere('', sdRegionName(r)); return w[0].toUpperCase() + w.slice(1); };

/**
 * @param {{ rec: SdRecord, role?: string|null }} o
 */
export function sdRisePost({ rec, role = null }) {
  return heraldCard({
    family: 'abyss', moment: 'Risen', role,
    title: 'An Abyss Dungeon has risen',
    ping: `An Abyss Dungeon has risen. Unfound, it fades ${heraldStamp(rec.until, 'R')}.`,
    text: 'A bell rings where there is no bell. A column of brass-gold light stands over it somewhere in the Iliac Bay, and the taverns of the nearest city speak of it. No map shows it until someone reaches its door.',
    fields: [['Fades unfound', heraldWhen(rec.until)]],
  });
}

/**
 * @param {{ rec: SdRecord, role?: string|null }} o
 */
export function sdFoundPost({ rec, role = null }) {
  const name = sdHeraldName(rec.s);
  return heraldCard({
    family: 'abyss', moment: 'Found', role,
    title: sdFoundLine({ who: heraldName(rec.fb) || 'Someone', near: '', region: sdRegionName(rec.r) }),
    text: `${name ?? 'It'} is on every map now. Fight through to the Rift at its end and break the Shattered Hour before it fades. Each fighter has one life.`,
    fields: [['Dungeon', name], ['Fades', heraldWhen(rec.until)]],
  });
}

/**
 * @param {{ rec: SdRecord }} o
 */
export function sdFellPost({ rec }) {
  const name = sdHeraldName(rec.s);
  return heraldCard({
    family: 'abyss', moment: 'Hour broken',
    title: `${heraldWho([heraldName(rec.top) || 'Someone'], rec.n)} broke the Hour`,
    text: 'The Brass Remnant has fallen, and the Abyss Dungeon collapses.',
    fields: [['Dungeon', name], ['Where', whereField(rec.r)], ['Next may rise', heraldWhen(rec.next)]],
  });
}

/**
 * @param {{ rec: SdRecord }} o
 */
export function sdFadePost({ rec }) {
  const name = sdHeraldName(rec.s);
  return heraldCard({
    family: 'abyss', moment: 'Faded',
    title: sdFadeLine({ name: name ?? 'an Abyss Dungeon' }).replace(/\.$/, ''),
    fields: [['Where', whereField(rec.r)], ['Next may rise', heraldWhen(rec.next)]],
  });
}

export function sdHeraldPost(kind, rec, role = null) {
  if (kind === 'rise') return sdRisePost({ rec, role });
  if (kind === 'found') return sdFoundPost({ rec, role });
  if (kind === 'fell') return sdFellPost({ rec });
  return sdFadePost({ rec });
}

/**
 * @param {SdRecord|null|undefined} rec
 * @param {SdHeraldState} st
 * @param {number} now
 * @returns {{ kind: SdHeraldKind|null, st: SdHeraldState }}
 */
export function sdHeraldDue(rec, st, now) {
  const out = { rise: st.rise, found: st.found, end: st.end };
  if (!rec || !Number.isSafeInteger(rec.s) || rec.s < 1) return { kind: null, st: out };
  const s = rec.s, phase = sdPhase(rec, now);
  if (s > out.rise) {
    if (phase === 'risen') return { kind: 'rise', st: out };
    out.rise = s;
  }
  if (s > out.found && rec.foundAt != null) {
    if (phase === 'found') return { kind: 'found', st: out };
    out.found = s;
  }
  if (s > out.end) {
    if (rec.fellAt != null) {
      if (now < rec.fellAt + SD_COLLAPSE_MS + HERALD_FELL_KEEP_MS) return { kind: 'fell', st: out };
      out.end = s;
    } else if (rec.ph === 'gone') {
      if (rec.foundAt != null && now < rec.until + SD_FADE_GRACE_MS + HERALD_FELL_KEEP_MS) return { kind: 'fade', st: out };
      out.end = s;
    }
  }
  return { kind: null, st: out };
}

/**
 * @returns {SdHeraldState}
 */
export function readSdHeraldState(v) {
  const slot = (x) => (Number.isSafeInteger(x) && x >= -1 ? x : -1);
  return { rise: slot(v?.rise), found: slot(v?.found), end: slot(v?.end) };
}
