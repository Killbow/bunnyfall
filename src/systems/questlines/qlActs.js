// @ts-check
export const ACT_KINDS = Object.freeze({
  'fish-caught': 'gather',
  'herb-gathered': 'gather',
  'ore-mined': 'gather',
  'wood-chopped': 'gather',
  'piece-crafted': 'make',
  'gem-socketed': 'loot',
  'piece-reforged': 'loot',
  'gambit-won': 'tavern',
  'cards-won': 'tavern',
  'port-reached': 'sea',
  'cargo-delivered': 'sea',
  'ship-struck': 'sea',
  'raid-repelled': 'world',
  'arena-won': 'world',
  'revenant-knelt': 'world',
  'star-taken': 'world',
  'wyrd-met': 'world',
  'rite-broken': 'endgame',
  'breach-closed': 'endgame',
  'elite-foe-slain': 'endgame',
  'redoubt-taken': 'endgame',
  'valkynaz-felled': 'endgame',
  'hour-broken': 'endgame',
  'serpent-slain': 'endgame',
  'star-held': 'endgame',
  'heart-star-held': 'endgame',
  'ketch-boarded': 'endgame',
  'ketch-cell-banked': 'endgame',
  'warden-felled': 'endgame',
  // Legend chapter 1: the three times James is caught in his night chase (src/systems/legend/jamesChase*.js).
  'james-market': 'legend',
  'james-roofs': 'legend',
  'james-stable': 'legend',
  // Legend chapter 2: a tavern crowd got talking (a song played or a round bought, once a tavern a day), and Odile's
  // song finished on her stage (src/systems/legend/odileStage*.js).
  'tavern-crowd': 'legend',
  'odile-song': 'legend',
  // Legend chapter 3: the night sky read through Corvin's chart (legendSkyWatch.js), an Engine Fall held by a fighter
  // in its circle, and Corvin's orrery stilled (src/systems/legend/orrery*.js).
  'stars-read': 'legend',
  'engine-held': 'legend',
  'corvin-orrery': 'legend',
  // Legend chapter 4: Hulda Grimsbane's stall broken for the last time in her deep hall (src/systems/legend/hulda*.js).
  'hulda-seam': 'legend',
  // Legend chapter 5: Sifrit felled and an elite dungeon cleansed (src/systems/eliteDungeons/edFight.js), and the
  // Wabbajack dropped in her grey hall (src/systems/legend/aldous*.js).
  'sifrit-felled': 'legend',
  'wabbajack-found': 'legend',
  // Legend chapter 6: Edrin Hale's crossbowmen all kneeling, and dawn over his gate (src/systems/legend/edrin*.js).
  'edrin-trust': 'legend',
  'edrin-dawn': 'legend',
  // Legend chapter 7: Brannoc Veyl stopped on the causeway, his men kept through the dark (src/systems/legend/veyl*.js).
  'veyl-stopped': 'legend',
  'ysmay-door': 'legend',
  'cromwark-heart': 'legend',
  'ilsabet-answered': 'legend',
  'rodney-fallen': 'legend',
  // Embertales Chapter III, The Last Watch (src/systems/embertales/lastWatchHost.js): the courier heard, the bell rung and its
  // volley over, the survivor brought to cover, the cart braced, and the dispatch taken.
  'watch-courier': 'embertales',
  'watch-bell': 'embertales',
  'watch-cover': 'embertales',
  'watch-brace': 'embertales',
  'watch-back': 'embertales',
});
export const ACT_IDS = Object.freeze(Object.keys(ACT_KINDS));

let _sink = null;
export function setActSink(fn) { _sink = typeof fn === 'function' ? fn : null; }

const _hearers = new Map();
export function hearActs(name, fn) { if (typeof fn === 'function') _hearers.set(name, fn); else _hearers.delete(name); }

export function noteAct(kind, n = 1) {
  if (!Object.hasOwn(ACT_KINDS, kind)) { console.warn(`[questlines] no act "${kind}"`); return 0; }
  const count = Math.floor(Number(n) || 0);
  if (count > 0) for (const fn of _hearers.values()) { try { fn(kind, count); } catch (e) { console.warn(`[questlines] a hearer of "${kind}" threw (${e?.message ?? e})`); } }
  if (count <= 0 || !_sink) return 0;
  try { return _sink(kind, count) | 0; } catch (e) { console.warn(`[questlines] the act "${kind}" was not heard (${e?.message ?? e})`); return 0; }
}
