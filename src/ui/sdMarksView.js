// @ts-check
import { sdEndingOf, sdOmensOf, validSdMarks, sdMarksOf } from '../net/sdMarks.js';
import { SD_STONES, realmToDungeon } from '../net/sdBrain.js';
import { stonePoint, SD_DIAL } from '../world/sdHall.js';

export const SD_MARK_ICONS = Object.freeze({
  daggerfall: Object.freeze({ fill: false, d: 'M12 2.5l2 2.6 3.1-1 .2 3.2 3.1 1.1-1.8 2.7 1.8 2.7-3.1 1.1-.2 3.2-3.1-1-2 2.6-2-2.6-3.1 1-.2-3.2-3.1-1.1 1.8-2.7-1.8-2.7 3.1-1.1.2-3.2 3.1 1zM9.5 12a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0' }),
  sentinel: Object.freeze({ fill: false, d: 'M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10M12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1' }),
  wayrest: Object.freeze({ fill: false, d: 'M3 16h18l-3 5H6zM12 3v13M12 4l6 8h-6M12 6l-5 8h5' }),
  orsinium: Object.freeze({ fill: true, d: 'M6 21.5c0-8.5 4.2-14.8 12.5-19-3.2 5.3-4.3 10.6-3.2 19z' }),
  underking: Object.freeze({ fill: false, d: 'M3 19h18M4 19L3 7l5 5 4-8 4 8 5-5-1 12M9 15.5a1 1 0 1 0 2 0 1 1 0 1 0-2 0M13 15.5a1 1 0 1 0 2 0 1 1 0 1 0-2 0' }),
  blades: Object.freeze({ fill: true, d: 'M2.5 20.5c3.2-6.4 7.4-9.5 12.6-10.3L13 6l8.5 2.2-3.2 3.1c1.1 3.2 0 7.4-4.2 9.5-2.1-3.2-5.3-3.2-11.6-.3z' }),
  brazen: Object.freeze({ fill: false, d: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z' }),
  quickened: Object.freeze({ fill: false, d: 'M4 6l6 6-6 6M12 6l6 6-6 6' }),
  short: Object.freeze({ fill: false, d: 'M6 2h12M6 22h12M7 2c0 6 10 8 10 20M17 2c0 6-10 8-10 20' }),
  hardened: Object.freeze({ fill: false, d: 'M12 2l5 7-5 13-5-13zM7 9h10' }),
  burning: Object.freeze({ fill: true, d: 'M12 2c2 4-2 6 0 9 1-2 3-3 3-5 3 3 4 6 4 8a7 7 0 0 1-14 0c0-5 4-7 7-12z' }),
  fraying: Object.freeze({ fill: false, d: 'M2 12c3-5 5 5 8 0M14 12c3-5 5 5 8 0' }),
  restless: Object.freeze({ fill: false, d: 'M2 12h5l2-5 3 10 3-7 2 2h5' }),
  unending: Object.freeze({ fill: false, d: 'M7 9a3 3 0 1 0 0 6c3 0 7-6 10-6a3 3 0 1 1 0 6c-3 0-7-6-10-6z' }),
  twin: Object.freeze({ fill: false, d: 'M12 13L4 6M12 13l8-7M12 13v9' }),
});
export const SD_ELEMENT_WORD = Object.freeze({ fire: 'Fire', frost: 'Frost', shock: 'Lightning', poison: 'Poison', magic: 'Magic' });
export const SD_MARK_TIPS = Object.freeze({
  daggerfall: 'Its Stomp\'s ring reaches the rim. Jump it.',
  sentinel: 'Spread out. Its brass burns long.',
  wayrest: 'Its Hand reaches three quarters round. Keep a pillar near.',
  orsinium: 'It closes fast. Give its Stomp a wider berth.',
  underking: 'Heal between Pulses. They come quicker.',
  blades: 'Fell Gold and Silver within 10 seconds of each other.',
  brazen: 'Bring more damage.',
  quickened: 'Move at the word, before the fill.',
  short: 'Fell it in 12 minutes.',
  hardened: 'Bring everyone to the Hearts.',
  burning: 'Fight clear of the brass.',
  fraying: 'Learn the gearing before you spend turns.',
  restless: 'Heal after every Pulse.',
  unending: 'Keep near the Hearts\' ring.',
  twin: 'Keep a pillar between you and the pair.',
});
const hex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
export const sdEndingCss = (id) => hex(sdEndingOf([id, '', ''])?.light ?? [1, 0.8, 0.4]);
export const sdEndingEpithet = (E) => `Keeper of the Ending of ${E.stone}`;

const _views = new Map();
/** @param {unknown} mk */
export function sdMarksViewOf(mk) {
  if (!validSdMarks(mk)) return null;
  const key = /** @type {string[]} */ (mk).join(',');
  const had = _views.get(key);
  if (had) return had;
  const E = sdEndingOf(mk), el = SD_ELEMENT_WORD[E.el] ?? 'Magic', I = SD_MARK_ICONS[E.id];
  const view = Object.freeze({
    key,
    aspect: Object.freeze({ id: E.id, kind: 'aspect', name: E.sig, epithet: sdEndingEpithet(E), element: el, text: E.text,
      tip: `Resist ${el === 'Lightning' ? 'shock' : el.toLowerCase()} to blunt its own blows and brass. ${SD_MARK_TIPS[E.id]}`, color: sdEndingCss(E.id), path: I.d, fill: I.fill }),
    trials: Object.freeze(sdOmensOf(mk).map((o) => Object.freeze({ id: o.id, kind: 'trial', name: o.name, text: o.text, tip: SD_MARK_TIPS[o.id] ?? '', path: SD_MARK_ICONS[o.id].d, fill: SD_MARK_ICONS[o.id].fill }))),
  });
  _views.set(key, view);
  return view;
}

export const SD_STONE_LIGHT = Object.freeze({ up: SD_DIAL.y, out: 0.6, range: 9, gain: 1.8, breathe: 0.15, hz: 0.25 });
const _stoneLightAt = new Map(), _stoneOfSlot = new Map();
export function sdEndingStoneLight(slot, t = 0, out = null) {
  if (slot == null) return null;
  let had = _stoneOfSlot.get(slot);
  if (!had) { const E0 = sdEndingOf(sdMarksOf(slot)); had = { E: E0, k: E0 ? SD_STONES.findIndex((st) => st.key === E0.id) : -1 }; _stoneOfSlot.set(slot, had); }
  const E = had.E, k = had.k;
  if (!E || k < 0) return null;
  let d = _stoneLightAt.get(k);
  if (!d) { const P = stonePoint(k, 0, SD_STONE_LIGHT.up, SD_STONE_LIGHT.out); d = realmToDungeon(P[0], P[1], P[2]); _stoneLightAt.set(k, d); }
  const b = SD_STONE_LIGHT.gain * (1 - SD_STONE_LIGHT.breathe + SD_STONE_LIGHT.breathe * Math.sin(t * Math.PI * 2 * SD_STONE_LIGHT.hz));
  const o = out ?? { x: 0, y: 0, z: 0, range: 0, color: [0, 0, 0], stone: -1 };
  o.x = d[0]; o.y = d[1]; o.z = d[2]; o.range = SD_STONE_LIGHT.range; o.stone = k;
  o.color[0] = E.light[0] * b; o.color[1] = E.light[1] * b; o.color[2] = E.light[2] * b;
  return o;
}

export const SD_MARKS_CARD_TEXT = Object.freeze({
  title: 'The Hour\'s Marks',
  sub: (E) => `The Brass Remnant keeps the Ending of ${E.stone}`,
});
export const SD_MARKS_ARRIVE_MS = 9000;
export const SD_MARKS_FADE_MS = 700;
/**
 * @param {unknown} mk
 * @param {{ since?: number, now?: number, mode?: 'arrive'|'gate' }} [o]
 */
export function sdMarksCardModel(mk, { since = 0, now = 0, mode = 'arrive' } = {}) {
  const view = sdMarksViewOf(mk);
  if (!view) return null;
  let alpha = 1;
  if (mode !== 'gate') {
    const age = now - since;
    if (!(age >= 0) || age >= SD_MARKS_ARRIVE_MS) return null;
    alpha = Math.min(1, age / 250, (SD_MARKS_ARRIVE_MS - age) / SD_MARKS_FADE_MS);
  }
  return {
    mode: mode === 'gate' ? 'gate' : 'arrive', key: view.key, alpha: Math.round(alpha * 100) / 100, look: 'brass',
    title: SD_MARKS_CARD_TEXT.title, sub: SD_MARKS_CARD_TEXT.sub(sdEndingOf(mk)),
    aspect: view.aspect, trials: view.trials,
  };
}
