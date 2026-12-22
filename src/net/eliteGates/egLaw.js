// @ts-check
import { sdSeed, sdRng } from '../sdBrain.js';
import { egSpanProof, egRoadCross, EG_MEDIAN_X, egJumpReach, EG_SPAN_RUN_MPS, EG_JUMP_MPS, EG_JUMP_FWD, EG_JUMP_G } from './egSpanLaw.js';
import { EG_SINK_MPS, EG_SINK_ON_S } from './egSpanLaw.js';
import { egSpanOf, egDieBetween, EG_GAP_MIN_CM, EG_GAP_MAX_CM, EG_BEAT_HALF_MS, EG_STEP_DOWN_CM, EG_DROP_CM } from './egSpanLaw.js';
import { egFragPassage, egFragChamber, egSetPiece, egSetPieceOf, EG_PASSAGE_KITS, EG_CHAMBER_KITS, EG_FRAGS } from './egFragLaw.js';
import { egFragShaft, EG_SHAFT_KITS, EG_SLAG_LAW, EG_SLAG_STEP } from './egFragLaw.js';
import { egFragInPoly, egFragApart, egFragBoxAt, egFragSwept, EG_SET_PIECES, EG_FRAG_SOCKET_TOL_CM, EG_FRAG_HEADROOM_CM, EG_SHAFT_FLIGHT_CM, EG_SHAFT_DROP_CM } from './egFragLaw.js';
import { EG_HERO_FRAGS, egHeroFragLaws } from './egHeroFrags.js';
import { egPieceIn, egPolyIn, egPolyKeep } from './egShape.js';
import { egInShape, shRing, shLane } from './egShape.js';
import { gateTrialOf } from '../gateMods.js';
import { egAscentLay, egAscentSane, egAscentNote, egTape, EG_ASCENT_FRAGS_MAX, EG_BROKEN_LAW } from './egAscent.js';
import { egRoomHero, EG_ROOM_NAMES } from './egRoomLaw.js';
import { egRouteInHall } from './egRoute.js';
import { egByHeight, egFeetY, egBears, egOneStorey } from './egWalkGraph.js';

// A change to any draw below needs a new law number and relay version; earlier laws keep halls byte for byte.
export const EG_SPEC = 10;
export { EG_BROKEN_LAW };
export const EG_ASCENT_LAW = 9;
export const egLawOf = (spec) => spec?.law ?? spec?.v ?? 0;
// Equal to EG_SOLVE_LAW in src/net/eliteGates/egSpanLaw.js.
export const EG_WAYS_LAW = 8;
export const EG_HERO_LAW = 7;
export const EG_DECREE_LAW = 6;
// Equals PARTY_MAX in net/wire.js.
export const EG_PARTY_MAX = 8;

export const EG_BREACH_RE = /^[0-9a-f]{16}$/;
export const EG_ORDER_ID_RE = /^[a-z0-9]{16,32}$/;
export const EG_ROOM = /^eg:[0-9a-f]{16}$/;
export const egRoomKey = (b) => `eg:${b}`;
export const isEgRoom = (key) => typeof key === 'string' && EG_ROOM.test(key);
export const egBreachOfRoom = (key) => (isEgRoom(key) ? key.slice(3) : null);

// One game minute in real ms, matching sharedClassicMinutes in net/wire.js.
export const EG_GAME_MIN_MS = 5000;
export const EG_RISE_MS = 20_000;
export const EG_RISE_MIN = 60;
export const EG_SEALED_MS = EG_RISE_MIN * EG_GAME_MIN_MS;
export const EG_ADMIT_MAX_MIN = 60;
export const EG_ADMIT_MAX_MS = EG_ADMIT_MAX_MIN * EG_GAME_MIN_MS;
export const EG_COUNT_START_MIN = 360;
export const EG_REDOUBT_HOLD_MIN = 180;
export const EG_COUNT_CAP_MIN = 360;
export const EG_COUNT_START_MS = EG_COUNT_START_MIN * EG_GAME_MIN_MS;
export const EG_REDOUBT_HOLD_MS = EG_REDOUBT_HOLD_MIN * EG_GAME_MIN_MS;
export const EG_COUNT_CAP_MS = EG_COUNT_CAP_MIN * EG_GAME_MIN_MS;
export const EG_LAST_WORD_MIN = 2160;
export const EG_LAST_WORD_MS = EG_LAST_WORD_MIN * EG_GAME_MIN_MS;
export const EG_REST_S = 90;
export const EG_REST_MS = EG_REST_S * 1000;
export const EG_CLOSING_COUNT_S = 15;
export const EG_CLOSING_COUNT_MS = EG_CLOSING_COUNT_S * 1000;
export const EG_ARRIVE_MAX_MS = 30_000;
export const EG_GATHER_MS = 8000;
export const EG_CLOSING_FIGHT_MS = 20_000;
export const EG_CLOSING_SPAN_MS = 45_000;
export const EG_DOOR_REACH_M = 3;
export const EG_LATE_HALLS = 2;
export const EG_LATE_ARRIVE_MS = 10_000;
export const EG_TOLL_STEP = 0.05;
export const EG_TOLL_QUARTERS = 4;
export const EG_TOLL_WAIVE_MS = 15_000;
export const EG_TOLL_KINDS = Object.freeze(['span', 'deepway', 'brink', 'proving']);
export const EG_WAKE_RING_MS = 20_000;
export const EG_CAST_BACK_LOSS = 0.1;
export const EG_CAST_BACK_FLOOR = 0.25;
export const EG_VOID_Y = -30;
export const EG_ABSENT_TRIAL_MS = 180_000;

/** @param {{ openedAt: number }} rec */
export function egTimes(rec) {
  const o = rec.openedAt;
  return { openedAt: o, risenAt: o + EG_RISE_MS, openAt: o + EG_SEALED_MS, admitUntil: o + EG_SEALED_MS + EG_ADMIT_MAX_MS, lastWordAt: o + EG_LAST_WORD_MS };
}
/**
 * @param {{ openedAt: number, wokeAt?: number, endAt?: number, why?: string|null }} rec
 * @param {number} now
 */
export function egPhase(rec, now) {
  if (rec.endAt > 0 && now >= rec.endAt) return rec.why === 'tear' ? 'torn' : 'ended';
  const T = egTimes(rec);
  if (now >= T.lastWordAt) return 'ended';
  if (rec.wokeAt > 0) return 'deep';
  if (now < T.risenAt) return 'rising';
  if (now < T.openAt) return 'sealed';
  return now < T.admitUntil ? 'open' : 'ended';
}
export const egAdmits = (rec, now) => egPhase(rec, now) === 'open';
export const EG_OPEN_ENDS = Object.freeze(['home', 'seal', 'last', 'void']);

export const egCountNew = () => ({ left: EG_COUNT_START_MS, at: 0 });
export const egCountLeft = (c, now) => (c.at > 0 ? Math.max(0, c.left - Math.max(0, now - c.at)) : c.left);
export const egCountRun = (c, now) => (c.at > 0 ? c : { left: c.left, at: now });
export const egCountHold = (c, now) => (c.at > 0 ? { left: egCountLeft(c, now), at: 0 } : c);
export const egRedoubtHold = (press = 0) => (press >= 2 ? EG_REDOUBT_HOLD_MS / 3 : press ? (EG_REDOUBT_HOLD_MS * 2) / 3 : EG_REDOUBT_HOLD_MS);
export function egCountRedoubt(c, now, lastWordLeft, hold = EG_REDOUBT_HOLD_MS) {
  const left = Math.max(0, Math.min(egCountLeft(c, now) + hold, EG_COUNT_CAP_MS, lastWordLeft));
  return { left, at: c.at > 0 ? now : 0 };
}
export const egCountOver = (c, now, add) => Math.max(0, egCountLeft(c, now) + add - EG_COUNT_CAP_MS);
export function egCountText(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export const egCircleOfHall = (h) => Math.ceil(h / 5);
export const egSlotOfHall = (h) => ((h - 1) % 5) + 1;
export const egIsCourt = (h) => h % 5 === 0;
export const egFirstHallOf = (c) => 5 * (c - 1) + 1;
export const egStartHall = (ew) => (Number.isSafeInteger(ew) && ew > 0 ? egFirstHallOf(ew + 1) : 1);

export const EG_BANDS = Object.freeze([
  Object.freeze({ key: 'galleries', name: 'The Broken Galleries', aspect: 'burning', el: 'fire' }),
  Object.freeze({ key: 'cairn', name: 'The Soul Cairn', aspect: 'venom', el: 'poison' }),
  Object.freeze({ key: 'shade', name: 'The Shade Perilous', aspect: 'rime', el: 'frost' }),
  Object.freeze({ key: 'wellhead', name: 'The Havoc Wellhead', aspect: 'burning', el: 'fire' }),
]);
export const EG_BAND_NAMES = Object.freeze(EG_BANDS.map((b) => b.name));
export const egBandOfHall = (h) => (h <= 25 ? 0 : h <= 50 ? 1 : h <= 75 ? 2 : 3);
export const egBandOfCircle = (c) => egBandOfHall(egFirstHallOf(c));
export const EG_BRINK_HALLS = Object.freeze([26, 51, 76]);
export const EG_OPEN = EG_BANDS.length;

export const EG_HALL_KINDS = Object.freeze(['yard', 'span', 'proving', 'rampart', 'court', 'athenaeum', 'deepway', 'brink', 'scriptorium']);
export const EG_VARIANTS = Object.freeze({
  yard: Object.freeze(['riftyard', 'wellspring', 'muster', 'holdfast', 'wellmouth']),
  rampart: Object.freeze(['siege', 'fallingwall', 'winch', 'gauntlet', 'forgebridge']),
});
export const EG_VARIANT_BAND = Object.freeze([0, 0, 1, 2, 3]);
export const egVariantsOf = (kind, band) => (EG_VARIANTS[kind] ?? []).filter((_, i) => EG_VARIANT_BAND[i] <= band);
export const EG_HALL_NAMES = Object.freeze({
  yard: 'The Rift-Yard', span: 'The Span', proving: 'The Proving Walk', rampart: 'The Rampart', court: 'The Court', athenaeum: 'The Athenaeum', deepway: 'The Deepway', brink: 'The Brink', scriptorium: 'The Scriptorium',
  riftyard: 'The Rift-Yard', wellspring: 'The Wellspring', muster: 'The Muster', holdfast: 'The Holdfast', wellmouth: 'The Wellmouth',
  siege: 'The Siege-Walk', fallingwall: 'The Falling Wall', winch: 'The Winch', gauntlet: 'The Gauntlet', forgebridge: 'The Forge Bridge',
});
export const EG_OBJECTIVES = Object.freeze({
  yard: 'Close the rifts.', riftyard: 'Close the rifts.', wellspring: 'Break the anchors, then the Wellspring.', muster: 'Fell the standard.', holdfast: 'Hold the relic.', wellmouth: 'Close the wandering rifts.',
  rampart: 'Break the wards at the portcullis.', siege: 'Break the wards at the portcullis.', fallingwall: 'Outrun the falling wall. Break the wards.', winch: 'Hold the winch plates.', gauntlet: 'Silence the casters.', forgebridge: 'Climb the forge bridge. Break the wards.',
  span: 'Cross.', proving: 'Fell the champion.', court: 'Fell the lord.', athenaeum: 'Turn the Orrery true.', deepway: 'Find the way down.', brink: 'Cross into the deep.', scriptorium: 'Rest a moment.',
});
export const egObjectiveOf = (spec) => EG_OBJECTIVES[spec?.variant] ?? EG_OBJECTIVES[spec?.kind] ?? '';

export const EG_KIND_WEIGHTS = Object.freeze([
  Object.freeze({ yard: 3, rampart: 2, proving: 3, athenaeum: 1 }),
  Object.freeze({ yard: 3, rampart: 3, proving: 2, athenaeum: 1 }),
  Object.freeze({ yard: 2, rampart: 3, proving: 3, athenaeum: 1 }),
  Object.freeze({ yard: 3, rampart: 3, proving: 3, athenaeum: 1 }),
]);

export const EG_TWISTS = Object.freeze(['vault', 'bargain', 'squad', 'scriptorium', 'ghost', 'deserter', 'mimic', 'captive', 'sutler']);
const TRIAL_KINDS = Object.freeze(['yard', 'span', 'proving', 'rampart', 'athenaeum', 'deepway']);
export const EG_TWIST_ON = Object.freeze({
  vault: Object.freeze(['span', 'proving']), bargain: TRIAL_KINDS, squad: Object.freeze(['yard', 'rampart']), scriptorium: Object.freeze(['proving', 'athenaeum']),
  ghost: TRIAL_KINDS, deserter: Object.freeze(['yard']), mimic: TRIAL_KINDS, captive: TRIAL_KINDS, sutler: TRIAL_KINDS,
});
export const EG_TWIST_NAMES = Object.freeze({
  vault: 'Reliquary Vault', bargain: "Dagon's Bargain", squad: 'Kynval Squad', scriptorium: 'The Scriptorium', ghost: "A Battlemage's Ghost",
  deserter: 'The Deserter', mimic: 'The Kyn Mimic', captive: 'The Captive Battlemage', sutler: 'The Sutler',
});
export const EG_TWIST_LINES = Object.freeze({
  vault: 'A side span leads to a vault with an extra Reliquary.', bargain: 'A shrine to Dagon offers a Reliquary for one more decree.', squad: 'A Kynval squad holds this hall.', scriptorium: 'A quiet hall. You heal, and the door opens in 30 s.',
  ghost: "A Battlemage's ghost fights beside you.", deserter: 'A Dremora deserter races you to close the rifts.', mimic: 'Some caches are Kyn Mimics. Their lids breathe red.', captive: 'A Battlemage hangs in chains. Break them for a Cantrip each.', sutler: 'The Sutler sells Cantrips, Tonics and shards for lumen.',
});

export const EG_LORDS = Object.freeze({
  hound: Object.freeze({ key: 'hound', name: 'Grath', epithet: 'the Hound', band: 0, mobile: 27, scale: 3, el: 'fire', ground: 'isles', motif: 0 }),
  spellmaster: Object.freeze({ key: 'spellmaster', name: 'The Last Spellmaster', epithet: 'Raised by the Kyn', band: 0, mobile: 33, scale: 2.5, el: 'shock', ground: 'disc18', motif: 1 }),
  armsmaster: Object.freeze({ key: 'armsmaster', name: 'The Last Armsmaster', epithet: 'Raised by the Kyn', band: 0, mobile: 15, scale: 2.6, el: null, ground: 'disc20', motif: 2 }),
  ilthys: Object.freeze({ key: 'ilthys', name: 'Valkynaz Ilthys', epithet: 'of the Galleries', band: 0, mobile: 31, scale: 3.0, el: 'fire', ground: 'rotunda', valk: 1, motif: 3 }),
  cairnkeeper: Object.freeze({ key: 'cairnkeeper', name: 'The Cairn-Keeper', epithet: 'Warden of the Dead', band: 1, mobile: 32, scale: 3, el: 'poison', ground: 'crypt', motif: 4 }),
  twins: Object.freeze({ key: 'twins', name: 'The Twin Lords', epithet: 'Vael and Isk', band: 1, mobile: 26, scale: 2.6, el: 'fire', ground: 'twins', motif: 5 }),
  morvayn: Object.freeze({ key: 'morvayn', name: 'Valkynaz Morvayn', epithet: 'of the Cairn', band: 1, mobile: 31, scale: 3.3, el: 'poison', ground: 'soulbridge', valk: 1, motif: 6 }),
  dusk: Object.freeze({ key: 'dusk', name: 'The Mother of Dusk', epithet: 'Winged by Dagon', band: 2, mobile: 29, scale: 3, el: 'frost', ground: 'glade', fly: 1, motif: 7 }),
  stalker: Object.freeze({ key: 'stalker', name: 'The Night-Stalker', epithet: 'Who Drinks the Dark', band: 2, mobile: 30, scale: 2.5, el: null, ground: 'disc22', motif: 8 }),
  seyth: Object.freeze({ key: 'seyth', name: 'Valkynaz Seyth', epithet: 'of the Shade', band: 2, mobile: 31, scale: 3.6, el: 'frost', ground: 'vault', valk: 1, motif: 9 }),
  colossus: Object.freeze({ key: 'colossus', name: 'The Bound Colossus', epithet: "The Battlemages' Engine", band: 3, mobile: 36, scale: 4, el: 'shock', ground: 'forge', motif: 10 }),
  wyrm: Object.freeze({ key: 'wyrm', name: 'The Wellhead Wyrm', epithet: 'Of the Molten Deep', band: 3, mobile: 34, scale: 5, el: 'fire', ground: 'perches', fly: 1, motif: 11 }),
  garoth: Object.freeze({ key: 'garoth', name: 'Valkynaz Garoth', epithet: 'of the Wellhead', band: 3, mobile: 31, scale: 4.0, el: 'fire', ground: 'pit', valk: 1, motif: 12 }),
});
export const EG_BAND_LORDS = Object.freeze([
  Object.freeze(['hound', 'spellmaster', 'armsmaster']), Object.freeze(['cairnkeeper', 'twins']), Object.freeze(['dusk', 'stalker']), Object.freeze(['colossus', 'wyrm']),
]);
export const EG_VALKYNAZ = Object.freeze(['ilthys', 'morvayn', 'seyth', 'garoth']);
export const EG_CHAMPIONS = Object.freeze([
  Object.freeze({ key: 'kynreeve', name: 'The Kynreeve', sig: 'shieldwall', title: 'Shield-Wall' }),
  Object.freeze({ key: 'kynmarcher', name: 'The Kynmarcher', sig: 'citadel', title: 'The Citadel' }),
  Object.freeze({ key: 'markynaz', name: 'The Markynaz', sig: 'decree', title: "The Grand Duke's Decree" }),
  Object.freeze({ key: 'markynaz', name: 'The Markynaz', sig: 'decree', title: "The Grand Duke's Decree" }),
]);

export const EG_LAW_UNIT = 1000;
const lawRanks = (one, two) => Object.freeze([Object.freeze(one), Object.freeze(two)]);
const trial = (k) => /** @type {any} */ (gateTrialOf(k));
const milli = (v) => Math.round(v * EG_LAW_UNIT);
export const EG_DECREE_FAMILIES = Object.freeze(['blows', 'legion', 'ground', 'covenant', 'lord']);
export const EG_DECREES = Object.freeze([
  Object.freeze({ id: 0, key: 'chained', fam: 'blows', name: 'Chained Blows', line: 'Each legion blow is followed by a second.' }),
  Object.freeze({ id: 1, key: 'twincharge', fam: 'blows', name: 'Twin Charge', line: 'A Breaker\'s charge is followed by a second.' }),
  Object.freeze({ id: 2, key: 'pyre', fam: 'blows', name: 'Pyre-Bound', line: 'A slain minion bursts into flame.' }),
  Object.freeze({ id: 3, key: 'shades', fam: 'blows', name: 'Vengeful Shades', line: 'A slain minion\'s shade chases its killer, then bursts.' }),
  Object.freeze({ id: 4, key: 'pack', fam: 'legion', name: 'Hunting Pack', line: 'Harriers hunt every hall.' }),
  Object.freeze({ id: 5, key: 'swarm', fam: 'legion', name: 'Swarm-Mother', line: 'Every wave carries a Binder.' }),
  Object.freeze({ id: 6, key: 'vigil', fam: 'legion', name: "Kyn's Vigil", line: 'A champion and its escort wait at the start of every hall.' }),
  Object.freeze({ id: 7, key: 'rally', fam: 'legion', name: "Kyn's Rally", line: 'A slain minion makes the rest of its wave stronger.' }),
  Object.freeze({ id: 8, key: 'soulpools', fam: 'legion', name: 'Soul-Pools', line: 'A slain minion leaves a pool that heals other minions unless you stand in it.' }),
  Object.freeze({ id: 9, key: 'ashfall', fam: 'ground', name: 'Ashfall', line: 'Meteors fall on the fight floors.' }),
  Object.freeze({ id: 10, key: 'gale', fam: 'ground', name: 'Gale-Swept', line: 'Gusts blow across every span.' }),
  Object.freeze({ id: 11, key: 'crumbling', fam: 'ground', name: 'Crumbling Halls', line: 'Part of every span crumbles away.' }),
  Object.freeze({ id: 12, key: 'sparks', fam: 'ground', name: 'Wellhead Sparks', line: 'Sparks rise and burst unless struck down.' }),
  Object.freeze({ id: 13, key: 'press', fam: 'covenant', name: "The Covenant's Press", line: 'The next Redoubt gives less time.' }),
  Object.freeze({ id: 14, key: 'ashen', fam: 'covenant', name: 'Ashen Vigil', line: 'The next rest heals less.' }),
  Object.freeze({ id: 15, key: 'colossal', fam: 'lord', name: 'Colossal', line: 'The lord is larger and tougher, with a wider reach.', law: lawRanks({ sizeX: milli(trial('colossal').size), hpX: milli(trial('colossal').hp), radiusX: 1200 }, { sizeX: 1400, hpX: 1400, radiusX: 1300 }) }),
  Object.freeze({ id: 16, key: 'unyielding', fam: 'lord', name: 'Unyielding', line: 'The lord takes less damage, and its ward holds longer.', law: lawRanks({ shieldX: 2000, hitX: milli(trial('unyielding').hit) }, { shieldX: 3000, hitX: 750 }) }),
  Object.freeze({ id: 17, key: 'vengeful', fam: 'lord', name: 'Vengeful', line: 'The lord strikes harder.', law: lawRanks({ dmgX: milli(trial('vengeful').dmg) }, { dmgX: 1400 }) }),
  Object.freeze({ id: 18, key: 'grudge', fam: 'lord', name: 'Grudge-Bearer', line: 'The lord hunts whoever hurts it most.', law: lawRanks({ threatPick: milli(trial('grudge').threatPick), threatDecay: milli(trial('grudge').threatDecay) }, { threatPick: 950, threatDecay: 0 }) }),
  Object.freeze({ id: 19, key: 'fraying', fam: 'ground', name: 'The Fraying', line: 'The Orrery snaps back sooner.' }),
]);
export const EG_DECREE_BY_KEY = Object.freeze(Object.fromEntries(EG_DECREES.map((d) => [d.key, d])));
export const egDecreeCount = (c) => (c <= 1 ? 0 : Math.min(4, 1 + Math.floor((c - 2) / 2)));
export const egDecreeRanksUp = (c) => c >= 10;
export const EG_PROCLAMATIONS = Object.freeze(['rally', 'sparks', 'soulpools', 'shades', 'pyre', 'crumbling', 'ashfall', 'pack']);
export const egProclamationOf = (week) => EG_PROCLAMATIONS[((week % 8) + 8) % 8];
export const egGeoOf = (decrees) => {
  let g = 0, cr = 0;
  for (const [id, rank] of decrees ?? []) { if (id === EG_DECREE_BY_KEY.gale.id) g = Math.max(g, rank); if (id === EG_DECREE_BY_KEY.crumbling.id) cr = Math.max(cr, rank); }
  return g + 3 * cr;
};


export const EG_DECREES_MAX = 9;
export const EG_LAW_X_KEYS = Object.freeze([...new Set(EG_DECREES.flatMap((d) => (/** @type {any} */ (d).law ?? []).flatMap((L) => Object.keys(L))).filter((k) => k.endsWith('X')))]);
/**
 * @param {unknown} dc
 * @returns {Array<[number, number]>|null}
 */
export function validEgDecrees(dc) {
  if (!Array.isArray(dc) || dc.length > EG_DECREES_MAX) return null;
  const seen = new Set(), out = [];
  for (const p of dc) {
    if (!Array.isArray(p) || p.length !== 2 || !Number.isInteger(p[0]) || !EG_DECREES[p[0]] || (p[1] !== 1 && p[1] !== 2) || seen.has(p[0])) return null;
    seen.add(p[0]);
    out.push([p[0], p[1]]);
  }
  return out;
}
export const EG_PROFILE_CACHE_MAX = 256;
const _profiles = new Map();
/** @param {ReadonlyArray<Readonly<Record<string, number>>|undefined|null>} laws */
export function egLawFold(laws) {
  /** @type {Record<string, number>} */
  const acc = {};
  for (const k of EG_LAW_X_KEYS) acc[k] = EG_LAW_UNIT;
  for (const L of laws) for (const [k, v] of Object.entries(L ?? {})) acc[k] = k.endsWith('X') ? Math.round(((acc[k] ?? EG_LAW_UNIT) * v) / EG_LAW_UNIT) : v;
  return acc;
}
/** @param {unknown} dc */
export function egFightProfile(dc) {
  const ok = validEgDecrees(dc) ?? [];
  ok.sort((a, b) => a[0] - b[0]);
  const key = ok.map(([id, rank]) => `${id}:${rank}`).join(',');
  const had = _profiles.get(key);
  if (had) { _profiles.delete(key); _profiles.set(key, had); return had; }
  const acc = egLawFold(ok.map(([id, rank]) => /** @type {any} */ (EG_DECREES[id]).law?.[rank - 1]));
  /** @type {Record<string, number>} */
  const law = {};
  for (const [k, v] of Object.entries(acc)) law[k] = v / EG_LAW_UNIT;
  const P = Object.freeze({ dc: ok.length ? Object.freeze(ok.map((p) => Object.freeze(p))) : null, key, law: Object.freeze(law) });
  if (_profiles.size >= EG_PROFILE_CACHE_MAX) _profiles.delete(_profiles.keys().next().value);
  _profiles.set(key, P);
  return P;
}
export const egProfilesKept = () => _profiles.size;

export const EG_HALL_PITCH = 500;

export const egSeed = (seed, salt) => sdSeed(seed >>> 0, salt >>> 0);
const CIRCLE_SALT = 0x0e6c1c;
const HALL_SALT = 0x0e6a11;
const RELAY_SALT = 0x5a1d;
const LORD_SALT = 0x0e610d;
const ASCENT_SALT = 0x0e9a5c;

/**
 * @param {number} seed
 * @param {number} c
 * @param {number} [law]
 * @returns {ReadonlyArray<{kind: string, variant: string|null, twist: string|null}>}
 */
export function egCirclePlan(seed, c, law = EG_SPEC) {
  const s = seed >>> 0, key = `${s}:${law >= EG_WAYS_LAW ? 1 : 0}`;
  let rec = _plans.get(key);
  if (!rec) { rec = { plans: [null, FIRST_PLAN], last: { yard: ['riftyard'], rampart: ['siege'] } }; if (_plans.size >= 16) _plans.delete(_plans.keys().next().value); _plans.set(key, rec); }
  for (let k = rec.plans.length; k <= c; k++) rec.plans.push(layPlan(s, k, rec.last, law));
  return rec.plans[Math.max(1, c)];
}
const _plans = new Map();
const FIRST_PLAN = Object.freeze([
  Object.freeze({ kind: 'yard', variant: 'riftyard', twist: null }), Object.freeze({ kind: 'span', variant: null, twist: null }),
  Object.freeze({ kind: 'proving', variant: null, twist: null }), Object.freeze({ kind: 'rampart', variant: 'siege', twist: null }),
  Object.freeze({ kind: 'court', variant: null, twist: null }),
]);
function layPlan(seed, c, last, law) {
  const r = sdRng(egSeed(seed, CIRCLE_SALT + c)), band = egBandOfCircle(c), W = EG_KIND_WEIGHTS[band];
  const weighed = (a, b) => (r() * (W[a] + W[b]) < W[a] ? a : b);
  const variant = (kind, not = null) => {
    const open = egVariantsOf(kind, band), mem = Math.min(2, open.length - 1);
    const recent = (last[kind] ?? []).slice(-mem);
    let pool = open.filter((v) => !recent.includes(v) && v !== not);
    if (!pool.length) pool = open.filter((v) => v !== not);
    if (!pool.length) pool = open;
    const v = pool[Math.floor(r() * pool.length)];
    last[kind] = [...(last[kind] ?? []), v].slice(-4);
    return v;
  };
  const slots = [];
  const brink = c === 6 || c === 11 || c === 16;
  const k1 = brink ? 'brink' : weighed('yard', 'rampart');
  const v1 = brink ? null : variant(k1);
  slots.push({ kind: k1, variant: v1, twist: null });
  slots.push({ kind: c >= 3 && r() * 3 < 1 ? 'deepway' : 'span', variant: null, twist: null });
  slots.push({ kind: weighed('proving', 'athenaeum'), variant: null, twist: null });
  const k4 = weighed('yard', 'rampart');
  slots.push({ kind: k4, variant: variant(k4, k4 === k1 ? v1 : null), twist: null });
  slots.push({ kind: 'court', variant: null, twist: null });
  let prev = false, bargain = false;
  for (let i = 0; i < 4; i++) {
    const sl = slots[i];
    const roll = r(), pickAt = r();
    if (prev || sl.kind === 'brink' || (law >= EG_WAYS_LAW ? roll * 3 >= 1 : roll >= 0.25)) { prev = false; continue; }
    const can = EG_TWISTS.filter((t) => EG_TWIST_ON[t].includes(sl.kind) && !(t === 'bargain' && bargain) && !(t === 'scriptorium' && i !== 2) && !(t === 'deserter' && !['riftyard', 'wellmouth'].includes(sl.variant)));
    if (!can.length) { prev = false; continue; }
    const t = can[Math.floor(pickAt * can.length)];
    sl.twist = t;
    if (t === 'bargain') bargain = true;
    if (t === 'scriptorium') { sl.kind = 'scriptorium'; sl.variant = null; }
    prev = true;
  }
  return Object.freeze(slots.map((sl) => Object.freeze(sl)));
}
export const egCircleOf = (seed, c, law = EG_SPEC) => Object.freeze(egCirclePlan(seed, c, law).map((p) => p.kind));

export function egBossOf(seed, c) {
  if (c % 5 === 0) return EG_VALKYNAZ[Math.min(3, c / 5 - 1)];
  if (c <= 1) return 'hound';
  const s = seed >>> 0;
  let rec = _lords.get(s);
  if (!rec) { rec = ['', 'hound']; if (_lords.size >= 16) _lords.delete(_lords.keys().next().value); _lords.set(s, rec); }
  for (let k = rec.length; k <= c; k++) {
    if (k % 5 === 0) { rec.push(EG_VALKYNAZ[Math.min(3, k / 5 - 1)]); continue; }
    const band = egBandOfCircle(k), pool = [];
    for (let b = 0; b <= band; b++) for (const l of EG_BAND_LORDS[b]) pool.push([l, b === band ? 2 : 1]);
    const drawn = rec.slice(1).filter((l, i) => (i + 1) % 5 !== 0);
    const mem = Math.min(2, pool.length - 1), recent = drawn.slice(-mem);
    const open = pool.filter(([l]) => !recent.includes(l));
    const r = sdRng(egSeed(s, LORD_SALT + k));
    let x = r() * open.reduce((m, [, w]) => m + w, 0), pick = open[open.length - 1][0];
    for (const [l, w] of open) { x -= w; if (x < 0) { pick = l; break; } }
    rec.push(pick);
  }
  return rec[c];
}
const _lords = new Map();
export const egLordCard = (key) => EG_LORDS[key] ? { name: EG_LORDS[key].name, epithet: EG_LORDS[key].epithet } : { name: 'The Lord', epithet: '' };

// Sines in 5-degree steps, times 10,000, so no transcendental runs and every engine agrees to the last bit.
const SIN_Q = Object.freeze([0, 872, 1736, 2588, 3420, 4226, 5000, 5736, 6428, 7071, 7660, 8192, 8660, 9063, 9397, 9659, 9848, 9962, 10000]);
export function lawSin(deg) {
  const d = (((deg | 0) % 360) + 360) % 360;
  if (d % 5 !== 0) throw new Error(`lawSin: ${deg} is not a multiple of 5`);
  const q = d / 5;
  if (q <= 18) return SIN_Q[q];
  if (q <= 36) return SIN_Q[36 - q];
  if (q <= 54) return -SIN_Q[q - 36];
  return -SIN_Q[72 - q];
}
export const lawCos = (deg) => lawSin((deg | 0) + 90);
export function lawIsqrt(n) {
  const m = Math.trunc(n);
  if (!(m > 0)) return 0;
  let q = m, r = Math.trunc((q + 1) / 2);
  while (r < q) { q = r; r = Math.trunc((q + Math.trunc(m / q)) / 2); }
  return q;
}
const polar = (x, z, r, deg) => [x + Math.trunc((r * lawSin(deg)) / 10000), z + Math.trunc((r * lawCos(deg)) / 10000)];

const between = egDieBetween;
const m = (cm) => cm / 100;
// In cm: drift, beat, and crumble equal SD_DRIFT_SIZE, SD_BEAT_SIZE, and SD_CRUMBLE_SIZE in src/world/sdSteps.js.
export const EG_STEP = Object.freeze({
  drift: Object.freeze({ w: 300, d: 240 }), beat: Object.freeze({ w: 300, d: 260 }), riser: Object.freeze({ w: 300, d: 260 }),
  crumble: Object.freeze({ w: 260, d: 260 }), still: Object.freeze({ w: 300, d: 260 }), ledge: Object.freeze({ w: 240, d: 200 }),
  gust: Object.freeze({ w: 300, d: 260 }), rail: Object.freeze({ w: 300, d: 300 }), pend: Object.freeze({ w: 300, d: 260 }),
  vent: Object.freeze({ w: 420, d: 420 }), drop: Object.freeze({ w: 600, d: 600 }),
  moon: Object.freeze({ w: 280, d: 220 }), drum: Object.freeze({ w: 300, d: 300 }), bone: Object.freeze({ w: 260, d: 260 }), sink: Object.freeze({ w: 300, d: 260 }),
  slag: EG_SLAG_STEP,
});
export const EG_HERO_WAY_CM = EG_STEP.ledge.w;
export const EG_BAND_PIECES = Object.freeze([
  Object.freeze(['drift', 'beat', 'riser', 'crumble', 'drop']),
  Object.freeze(['drift', 'beat', 'riser', 'crumble', 'drop', 'gust', 'rail']),
  Object.freeze(['drift', 'beat', 'riser', 'crumble', 'drop', 'gust', 'rail', 'pend']),
  Object.freeze(['drift', 'beat', 'riser', 'crumble', 'drop', 'gust', 'rail', 'pend', 'vent']),
]);
export { EG_RISER_CM, EG_BEAT_HALF_MS, EG_GAP_MIN_CM, EG_GAP_MAX_CM, EG_STEP_DOWN_CM, EG_DROP_CM } from './egSpanLaw.js';
// Stays under GATE_COURT_BOUND (160) in src/net/wire.js, so every hall point passes the gate wire check.
export const EG_HALL_LEN_MAX = 158;
const PLATE_R = 500, ISLE_R = 300, BRIDGE_HALF = 200;
export const EG_PILLAR_UP_CM = 200;
export const EG_PERCH_UP_CM = 300;
export const EG_SINK_LOW_CM = Math.round(EG_SINK_MPS * EG_SINK_ON_S * 100);
export const EG_CAVE = Object.freeze({ halfW: 300, len: 2800, chasm: 1000, height: 520 });
export const EG_FRAG_KITS = Object.freeze(['caverns', 'ossuary', 'gloam', 'forge']);
export const EG_FORK_FROM_C = 2;
export const EG_LOW_X_CM = 1500;
export const EG_FORK_DROP_CM = 450;
export const EG_FORK_VAULT_CM = 1000;
export const EG_FORK_THIRD_CM = 3100 + 500 + 320 + 1000;
export const EG_FORK_COURSE_CM = 12500;
export const EG_ROAD = Object.freeze({ high: 0, low: 1, side: 2 });
export const EG_WAYSTONE_EVERY_M = 30;
export const EG_WALL_FALL_AFTER_MS = 20_000;
export const EG_WALL_FALL_MPS = 1.5;
export const EG_BELT_MPS = 1.0;

/**
 * @param {number} seed
 * @param {number} h
 * @param {number} [geo]
 */
export function egHallOf(seed, h, geo = 0, law = _lawUnnamed) {
  const key = `${seed >>> 0}:${h}:${geo | 0}`;
  const given = _given.get(key);
  if (given) return given;
  const lawKey = law === EG_SPEC ? key : `${key}:${law}`;
  const had = _specs.get(lawKey);
  if (had) return had;
  let spec, tries = 0, at = 0;
  if (law >= EG_ASCENT_LAW) {
    ({ spec, at } = ascentLaid(seed >>> 0, h, geo | 0, law));
    tries = at;
  } else {
    spec = layHall(seed >>> 0, h, geo | 0, 0, law);
    while (spec.steps.length && !egSpanProof(spec).ok && tries < EG_RELAY_MAX) spec = layHall(seed >>> 0, h, geo | 0, at = ++tries, law);
    if (spec.steps.length && !egSpanProof(spec).ok) spec = layHall(seed >>> 0, h, geo | 0, at = EG_RELAY_MAX + 1, law);
  }
  if (law >= EG_HERO_LAW) { const hx = { at }; spec = heroHall(seed >>> 0, h, geo | 0, law, at, spec, null, hx); if (law >= EG_ASCENT_LAW) tries = hx.at; }
  if (spec.fork) { const F = law >= EG_ASCENT_LAW ? forkCourse(spec) : spec; spec.fork = { ...spec.fork, hi: Math.round(egRoadCross(F, 0, spec.fork.z).fast * 10) / 10, lo: Math.round((egRoadCross(F, 1).fast + (2 * (spec.fork.lowX - spec.fork.x)) / EG_SPAN_RUN_MPS) * 10) / 10 }; }
  spec = deepFreeze({ ...spec, laid: tries });
  if (_specs.size >= 48) _specs.delete(_specs.keys().next().value);
  _specs.set(lawKey, spec);
  return spec;
}
const _specs = new Map();
let _lawUnnamed = EG_SPEC;
/** @param {number} [law] */
export function egLawSeam(law = EG_SPEC) {
  const was = _lawUnnamed;
  _lawUnnamed = law;
  return was;
}
const deepFreeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); } return o; };
const _given = new Map();
export function egSpecGive(spec) {
  if (!spec || typeof spec !== 'object' || !Number.isSafeInteger(spec.seed) || !Number.isSafeInteger(spec.h) || spec.h < 1 || !Number.isSafeInteger(spec.geo ?? 0)) return false;
  const key = `${spec.seed >>> 0}:${spec.h}:${(spec.geo ?? 0) | 0}`;
  if (!_given.has(key) && _given.size >= 32) _given.delete(_given.keys().next().value);
  _given.set(key, deepFreeze(JSON.parse(JSON.stringify(spec))));
  return true;
}
export function egSpecForget() { _given.clear(); }

export const EG_RELAY_MAX = 8;

function ascentLaid(seed, h, geo, law) {
  let spec = null, at = 0;
  const said = (q) => JSON.stringify(q).length <= EG_SPEC_SAID_MAX, own = law >= EG_BROKEN_LAW ? EG_BROKEN_TRIES : 0;
  const leaps = (q) => law < EG_BROKEN_LAW || (q.route?.links ?? []).some((l) => l.kind === 'span');
  for (; at <= EG_RELAY_MAX + own + 1; at++) {
    spec = layHall(seed, h, geo, at, law);
    if (spec) { const pr = egAscentProof(spec); if (pr.ok && said(spec) && leaps(spec)) return { spec, at }; egAscentNote(`try ${at}: ${!pr.ok ? pr.why.slice(0, 3).join('; ') : !said(spec) ? 'past the wire\'s bound' : 'jumpless'}`); }
  }
  for (at = EG_RELAY_MAX + own + 1; at < EG_RELAY_MAX + own + 1 + EG_ASCENT_LAST_TRIES; at++) { spec = layHall(seed, h, geo, at, law); if (spec && egAscentProof(spec).ok && said(spec)) return { spec, at }; }
  throw new Error(`net/eliteGates/egLaw.js: spec law ${law} lays no way for seed ${seed} hall ${h} ground ${geo}`);
}
export const egHallTry = (seed, h, geo = 0, at = 0, law = _lawUnnamed) => layHall(seed >>> 0, h, geo | 0, at, law);
export const EG_ASCENT_LAST_TRIES = 24;
export const EG_BROKEN_TRIES = 8;
export function egAscentCourses(spec) {
  const steps = spec.steps ?? [], out = [], { route: _way, ...bare } = spec, G = spec.route?.courses ?? [];
  const one = egLawOf(spec) >= EG_BROKEN_LAW ? steps.map((s) => egCourseHolding(G, s.x, s.y, s.z, 0.5, 0.01)) : null;
  for (const g of G) {
    const inG = (x, z) => x >= g.x0 - 0.01 && x <= g.x1 + 0.01 && z >= g.z0 - 0.01 && z <= g.z1 + 0.01;
    const own = one ? steps.filter((s, i) => one[i] === g) : steps.filter((s) => inG(s.x, s.z) && s.y >= g.y0 - 0.5 && s.y <= g.y1 + 0.5);
    out.push({ ...bare, steps: own.map((s, i) => ({ ...s, i })), frags: (spec.frags ?? []).filter((f) => !f.room && inG(f.x, f.z0) && inG(f.x, f.z1)), fork: spec.fork && inG(spec.fork.x, spec.fork.z) ? spec.fork : null });
  }
  return out;
}
export function egCourseHolding(G, x, y, z, dy, pad = 0) {
  let best, area = Infinity;
  for (const g of G) {
    if (!(x >= g.x0 - pad && x <= g.x1 + pad && z >= g.z0 - pad && z <= g.z1 + pad && y >= g.y0 - dy && y <= g.y1 + dy)) continue;
    const a = (g.x1 - g.x0) * (g.z1 - g.z0);
    if (a < area) { area = a; best = g; }
  }
  return best;
}
const forkCourse = (spec) => egAscentCourses(spec).find((q) => q.fork) ?? spec;
/** @param {any} spec */
export function egAscentProof(spec) {
  const why = [], courses = egAscentCourses(spec);
  let n = 0;
  for (const C of courses) { const p = egSpanProof(C, false); n += C.steps.length; if (!p.ok) why.push(...p.why.map((w) => `course at ${C.steps[0]?.z ?? '?'} m: ${w}`)); }
  if (n !== (spec.steps ?? []).length) why.push(`${(spec.steps ?? []).length - n} pieces stand in no course`);
  const sane = why.length ? '' : egAscentSane(spec);
  if (sane) why.push(sane);
  if (!why.length) { const p = egSpanProof(spec); if (!p.ok) why.push(...p.why.map((w) => `the way: ${w}`)); }
  return { ok: why.length === 0, why };
}

export const EG_FRAGS_MAX = 4;
// Must equal SD_ROOT_DEPTH (22 m) in src/world/sdRealm.js; the relay bundle carries no world module.
export const EG_HANG_CM = 2200;
export const EG_VAULT_UNDER_CM = 300;
// Equals EG_SPEC_WIRE_MAX in net/wire.js.
export const EG_SPEC_SAID_MAX = 32_768;
// The hero die has its own salt, so the hall stream never feels the coin.
const HERO_SALT = 0x0e6e40;
let _heroFrags = EG_HERO_FRAGS;
/** @param {Readonly<Record<string, any>>} [frags] */
export function egHeroSeam(frags = EG_HERO_FRAGS) {
  const was = _heroFrags;
  _heroFrags = frags;
  _specs.clear();
  return was;
}
export const egHeroCands = (kit, cls, frags = _heroFrags) => egHeroFragLaws(kit, frags).filter((L) => L.class === cls);
/**
 * @param {number} seed
 * @param {number} h
 * @param {number} geo
 * @param {number} law
 * @param {number} at
 * @param {any} spec
 */
function heroHall(seed, h, geo, law, at, spec, log = /** @type {any[]|null} */ (null), out = /** @type {{ at: number }|null} */ (null)) {
  const slots = [];
  let k = 0;
  spec.frags.forEach((f, n) => { if (f.room) return; if (!EG_SET_PIECES.includes(f.play)) { const c = egHeroCands(f.kit, f.cls); if (c.length) slots.push({ n, k, c }); } k++; });
  if (!slots.length) return spec;
  const hr = sdRng(egSeed(seed, HERO_SALT + h));
  for (const { n, k: slot, c } of slots) {
    const u = hr(), rec = c[Math.min(c.length - 1, Math.floor(u * 2 * c.length))];
    if (u >= 0.5) { log?.push({ n, kit: spec.frags[n].kit, cls: spec.frags[n].cls, u, id: null, why: 'tails' }); continue; }
    const proof = law >= EG_ASCENT_LAW ? egAscentProof : egSpanProof;
    let why = '';
    for (let t = at; t < at + (law >= EG_ASCENT_LAW ? EG_ASCENT_HERO_TRIES : 1); t++) {
      const fit = { ok: false, why: '' };
      const H = layHall(seed, h, geo, t, law, { n: slot, rec }, fit);
      why = !H ? 'no way laid about it' : !fit.ok ? fit.why || 'not laid' : !proof(H).ok ? `THE TIMED SOLVER refuses the hall: ${proof(H).why.join('; ')}` : JSON.stringify(H).length > EG_SPEC_SAID_MAX ? `its spec runs past ${EG_SPEC_SAID_MAX} characters` : '';
      if (!why) { if (out) out.at = t; log?.push({ n, kit: spec.frags[n].kit, cls: spec.frags[n].cls, u, id: rec.id, why }); return H; }
    }
    log?.push({ n, kit: spec.frags[n].kit, cls: spec.frags[n].cls, u, id: rec.id, why });
  }
  return spec;
}
export const EG_ASCENT_HERO_TRIES = 4;
/**
 * @param {number} seed
 * @param {number} h
 * @param {number} [geo]
 * @param {number} [law]
 */
export function egHeroTrials(seed, h, geo = 0, law = EG_SPEC) {
  let spec, at = 0;
  if (law >= EG_ASCENT_LAW) ({ spec, at } = ascentLaid(seed >>> 0, h, geo | 0, law));
  else {
    spec = layHall(seed >>> 0, h, geo | 0, 0, law);
    while (spec.steps.length && !egSpanProof(spec).ok && at < EG_RELAY_MAX) spec = layHall(seed >>> 0, h, geo | 0, ++at, law);
    if (spec.steps.length && !egSpanProof(spec).ok) spec = layHall(seed >>> 0, h, geo | 0, at = EG_RELAY_MAX + 1, law);
  }
  const log = [];
  if (law >= EG_HERO_LAW) heroHall(seed >>> 0, h, geo | 0, law, at, spec, log);
  return log;
}
export function egHeroExit(rec) {
  let k = -1;
  (rec?.sockets?.out ?? []).forEach((o, i) => {
    if (!(o.w >= EG_HERO_WAY_CM) || Math.abs(o.x) * 2 > o.w) return;
    const b = rec.sockets.out[k];
    if (k < 0 || o.y < b.y || (o.y === b.y && Math.abs(o.x) < Math.abs(b.x))) k = i;
  });
  return k;
}
const kitDescent = (kit) => Math.min(0, egFragPassage(kit, () => 0).yB);
export const EG_HERO_SHAFT_CM = 4 * EG_SHAFT_FLIGHT_CM + EG_SHAFT_DROP_CM[1];
export const EG_HERO_LAND_ROOM_CM = 40;
export const EG_HERO_ALONG = Object.freeze(['rail', 'drum']);
/**
 * @param {any} rec
 * @param {number} [law]
 */
export function egHeroLanding(rec, law = EG_SPEC) {
  let prev = null;
  for (const [i, q] of (rec.course ?? []).entries()) {
    const lz = prev ? prev.z + prev.d / 2 : q.z - q.d / 2 - q.gap;
    const ay = prev ? prev.y : Math.max(0, ...rec.floors.filter((f) => egFragInPoly(f.poly, q.x, lz - 1)).map((f) => f.y)), dy = q.y - ay;
    prev = q;
    if (q.amp > 0 && (law >= EG_WAYS_LAW ? EG_HERO_ALONG : ['drift', 'rail', 'drum', 'pend']).includes(q.kind)) continue;
    const air = egJumpReach(dy / 100).air, land = lz + Math.floor(100 * (EG_SPAN_RUN_MPS + EG_JUMP_MPS * EG_JUMP_FWD) * air);
    const off = dy < -30 ? Math.floor((EG_SPAN_RUN_MPS * lawIsqrt(Math.floor((-dy * 20000) / EG_JUMP_G))) / 10) : -1;
    if (off >= q.gap + 40 && off <= q.gap + q.d - 50) continue;
    const room = q.z + q.d / 2 - land;
    if (room < EG_HERO_LAND_ROOM_CM) return `its course's piece ${i} (${q.kind}) leaves the span build's landing ${room} cm before its far edge, under ${EG_HERO_LAND_ROOM_CM}`;
  }
  return '';
}
/**
 * @param {any} rec
 * @param {boolean} [low]
 * @param {number} [law]
 */
export function egHeroStatic(rec, low = false, law = EG_SPEC) {
  const S = rec.sockets, B = rec.box;
  if (!(B[5] > 0) || B[2] < -EG_FRAG_SOCKET_TOL_CM) return 'its box does not run along +Z from its mouth';
  if (!(S.in.w >= EG_HERO_WAY_CM) || !rec.floors.some((f) => f.y === 0 && egFragInPoly(f.poly, 0, 0))) return `its mouth is under ${EG_HERO_WAY_CM} cm wide or has no floor at its foot`;
  const k = egHeroExit(rec);
  if (k < 0) return 'no exit on the course\'s line';
  const o = S.out[k];
  const [lo, hi] = rec.class === 'shaft' ? [-EG_HERO_SHAFT_CM, -1] : rec.class === 'chamber' || low ? [0, 0] : [kitDescent(rec.kit), 0];
  if (o.y < lo || o.y > hi) return `its course's exit stands at ${o.y} cm, outside ${lo} to ${hi}`;
  if (!rec.floors.some((f) => f.y === o.y && egFragInPoly(f.poly, o.x, o.z))) return 'no floor reaches its course\'s exit';
  if (rec.class === 'chamber' && !egHeroCourtOf(rec)) return 'no fight floor at its mouth\'s height holds its middle';
  return egHeroLanding(rec, law);
}
function segD2(px, pz, a, b) {
  const ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez, ax = px - a[0], az = pz - a[1], t = ax * ex + az * ez;
  if (t <= 0 || L2 === 0) return ax * ax + az * az;
  if (t >= L2) { const bx = px - b[0], bz = pz - b[1]; return bx * bx + bz * bz; }
  return Math.max(0, Math.floor(ax * ax + az * az - (t * t) / L2));
}
export function egHeroCourtOf(rec) {
  const cz = Math.floor(rec.box[5] / 2), main = rec.floors.find((f) => f.fight && f.y === 0 && egFragInPoly(f.poly, 0, cz));
  if (!main) return null;
  let d2 = Infinity;
  for (let i = 0; i < main.poly.length; i++) d2 = Math.min(d2, segD2(0, cz, main.poly[i], main.poly[(i + 1) % main.poly.length]));
  const R = lawIsqrt(d2);
  return R > 300 ? { cz, R } : null;
}
const apartOrJoined = (a, b) => egFragApart(a, b) || (Math.min(a[5], b[5]) - Math.max(a[2], b[2]) <= EG_FRAG_SOCKET_TOL_CM && (Math.abs(b[5] - a[2]) <= EG_FRAG_SOCKET_TOL_CM || Math.abs(b[2] - a[5]) <= EG_FRAG_SOCKET_TOL_CM));

function layHall(seed, h, geo, attempt = 0, law = EG_SPEC, hero = /** @type {{ n: number, rec: any }|null} */ (null), fit = /** @type {{ ok: boolean, why: string }|null} */ (null)) {
  const c = egCircleOfHall(h), slot = egSlotOfHall(h), plan = egCirclePlan(seed, c, law)[slot - 1];
  const kind = plan.kind, variant = plan.variant, twist = plan.twist, bnd = egBandOfHall(h);
  const L9 = law >= EG_ASCENT_LAW;
  const r0 = sdRng(egSeed(seed, HALL_SALT + h + attempt * RELAY_SALT)), r = L9 ? egTape(r0) : r0;
  const plain = attempt > EG_RELAY_MAX + (law >= EG_BROKEN_LAW ? EG_BROKEN_TRIES : 0);
  const gale = geo % 3, crumbling = Math.floor(geo / 3) % 3;
  const L6 = law >= EG_DECREE_LAW;
  const L8 = law >= EG_WAYS_LAW;
  let X = 0;
  const P = { discs: [], bands: [], lanes: [], steps: [], islands: [], caves: [], rifts: [], vents: [], fl: [], spots: {}, deco: [], gate: null, foe: null, arrive: null, end: null, ring: null, walk: null, waystones: [], chamber: 0,
    frags: [], hazards: [], ramps: [], engines: [], alcoves: [], vignettes: [], lights: [], tube: null, fork: null,
    heroes: /** @type {Array<{ rec: any, f: number, x: number, y: number, z: number, exit: number, road: number }>} */ ([]) };
  const disc = (x, z, rad, role, y = 0) => { const d = { x, y, z, r: rad, role }; P.discs.push(d); return d; };
  const band = (z0, z1, half, role, y = 0, x = X) => { const b = { x, y, z0, z1, halfW: half, role }; P.bands.push(b); return b; };
  const lane = (ax, az, bx, bz, half, role, y = 0) => { const l = { ax, az, bx, bz, hw: half, role, y }; P.lanes.push(l); return l; };
  const flD = (x, z, rad, y = 0) => P.fl.push({ t: 'd', x, z, r: rad, y });
  const flL = (ax, az, bx, bz, half, y = 0) => P.fl.push({ t: 'l', ax, az, bx, bz, hw: half, y });
  const spot = (role, x, z, extra = {}) => { (P.spots[role] ??= []).push(L9 ? { x, z, y, ...extra } : { x, z, ...extra }); };
  let edge = 0, y = 0, road = 0, kitNow = '', xRoad = 0;
  const pieces = plain ? EG_BAND_PIECES[bnd].slice(0, 2) : EG_BAND_PIECES[bnd];
  const S = egSpanOf(seed, h, bnd, { r, sizes: EG_STEP, start: { x: X, y: 0, z: 0, r: PLATE_R }, checkR: ISLE_R, floors: L9, broken: law >= EG_BROKEN_LAW });
  const step = (k, gap, o = {}) => { S.at(edge, y); const at = S.step(k, gap, { ...o, x: X + (o.x ?? xRoad), kit: kitNow }); edge = S.edge; stepEdge = edge; return at; };
  const gap = () => S.gap();
  const island = (g = gap(), x = X) => { if (L9 && edge !== stepEdge) lane(x, edge - 50, x, edge + g + 50, BRIDGE_HALF, 'bridge', y); S.at(edge, y); const z = S.check(g); P.islands.push({ x, y, z, r: ISLE_R, road }); disc(x, z, ISLE_R, 'island', y); edge = S.edge; isleEdge = edge; return z; };
  let stepEdge = NaN;
  let isleEdge = -1;
  const run = (k, n) => { S.at(edge, y); S.run(k, n, X + xRoad, kitNow); edge = S.edge; y = S.y; if (n > 0) stepEdge = edge; };
  const lay = (Q, x0, z0, y0) => {
    const yAt = (zr) => y0 + (Q.cls === 'passage' && zr >= (Q.zB ?? Infinity) ? Q.yB ?? 0 : 0);
    const at = (q) => [x0 + q[0], z0 + q[1]];
    for (const h of Q.hazards) {
      const z1 = h.sh ? h.sh[1] : h.spots ? h.spots[0][1] : h.lanes ? h.lanes[0][1] : h.path ? h.path[1] : 0;
      const o = { kind: h.kind, i: P.hazards.length, x: x0, z: z0, y: (h.kind === 'mist' ? y0 : yAt(z1)) + (h.kind === 'mist' ? h.y : (h.y ?? 0)), period: h.period ?? 0, phase: h.phase ?? 0, w: h.w ?? 0, r: h.r ?? 0, ring: h.ring ?? 0, sh: null, spots: null, lanes: null, path: null };
      if (h.sh) o.sh = [x0 + h.sh[0], z0 + h.sh[1], x0 + h.sh[2], z0 + h.sh[3]];
      if (h.spots) o.spots = h.spots.map(at);
      if (h.lanes) o.lanes = h.lanes.map((q) => [x0 + q[0], z0 + q[1], x0 + q[2], z0 + q[3]]);
      if (h.path) o.path = [x0 + h.path[0], z0 + h.path[1], h.path[2], h.path[3]];
      P.hazards.push(o);
    }
    for (const [k, list] of Object.entries(Q.anchors ?? {})) for (const q of list) { const [ax, az] = at(q); spot(k, ax, az, { y: yAt(q[1]), road, f: P.frags.length - 1 }); }
    for (const q of Q.alcoves ?? []) P.alcoves.push({ i: P.alcoves.length, x: x0 + q.x, z: z0 + q.z, y: y0 + (q.y ?? 0), seal: q.seal, side: q.side ?? 1, holds: q.holds });
    for (const q of Q.vignettes ?? []) P.vignettes.push({ t: q.t, x: x0 + q.x, z: z0 + q.z, y: y0 + (q.y ?? 0), yaw: q.yaw ?? 0 });
    for (const q of Q.lights ?? []) P.lights.push([x0 + q[0], y0 + q[1], z0 + q[2], q[3]]);
  };
  let heroEnd = -1;
  const back = () => (edge === heroEnd ? 0 : 50);
  let hc = /** @type {{ rec: any, z0: number, zc: number, R: number, L: number, laid: number }|null} */ (null);
  const refuse = (why) => { if (fit && !fit.why) fit.why = why; return null; };
  const heroAt = (cls, low = false, kit = '') => {
    if (!hero || hero.rec.class !== cls || P.frags.filter((f) => !f.room).length !== hero.n || P.heroes.some((q) => !q.rec.room) || (kit && hero.rec.kit !== kit)) return null;
    const why = egHeroStatic(hero.rec, low, law);
    return why ? refuse(why) : hero.rec;
  };
  const heroCourtAt = (z0) => {
    const rec = heroAt('chamber');
    if (!rec) return null;
    if (kind === 'proving' && twist === 'vault') return refuse('a Reliquary Vault\'s side span leaves its court');
    const C = /** @type {{ cz: number, R: number }} */ (egHeroCourtOf(rec));
    hc = { rec, z0, zc: z0 + C.cz, R: C.R, L: rec.box[5], laid: 0 };
    return hc;
  };
  const heroRamp = (q, x0, y0, z0) => {
    const lo = q.poly.filter((p) => p[1] === q.y0), hi = q.poly.filter((p) => p[1] === q.y1);
    const mid = (ps) => [Math.round(ps.reduce((s, p) => s + p[0], 0) / ps.length), Math.round(ps.reduce((s, p) => s + p[2], 0) / ps.length)];
    let w2 = 0;
    for (const s of [lo, hi]) for (const p of s) for (const o of s) w2 = Math.max(w2, (p[0] - o[0]) * (p[0] - o[0]) + (p[2] - o[2]) * (p[2] - o[2]));
    const a = mid(lo), b = mid(hi);
    return { ax: x0 + a[0], az: z0 + a[1], bx: x0 + b[0], bz: z0 + b[1], hw: Math.floor(lawIsqrt(w2) / 2), y0: y0 + q.y0, y1: y0 + q.y1 };
  };
  const heroLay = (rec, x0, z0, y0, xOff) => {
    const k = egHeroExit(rec), o = rec.sockets.out[k], L = rec.box[5];
    const at = (q) => [x0 + q[0], z0 + q[1]];
    P.frags.push({ kit: rec.kit, cls: rec.class, name: EG_FRAGS[rec.kit].name, x: x0, y: y0, z0, z1: z0 + L, play: rec.play.join(','), reverb: rec.reverb, road, hero: rec.id });
    const f = P.frags.length - 1;
    P.heroes.push({ rec, f, x: x0, y: y0, z: z0, exit: k, road });
    for (const g of rec.floors) if (g.fight) P.fl.push({ t: 'p', poly: g.poly.map(at), y: y0 + g.y });
    for (const q of rec.ramps) P.ramps.push(heroRamp(q, x0, y0, z0));
    for (const hz of rec.hazards) {
      P.hazards.push({ kind: hz.kind, i: P.hazards.length, x: x0 + hz.x, z: z0 + hz.z, y: y0 + hz.y, period: hz.period, phase: hz.phase, w: hz.w, r: hz.r, ring: hz.ring,
        sh: hz.sh ? [...at([hz.sh[0], hz.sh[1]]), ...at([hz.sh[2], hz.sh[3]])] : null, spots: hz.spots ? hz.spots.map(at) : null,
        lanes: hz.lanes ? hz.lanes.map((q) => [...at([q[0], q[1]]), ...at([q[2], q[3]])]) : null, path: hz.path ? [...at([hz.path[0], hz.path[1]]), hz.path[2], hz.path[3]] : null });
    }
    const engine = EG_FRAGS[rec.kit].engine;
    for (const [kk, list] of Object.entries(rec.anchors)) for (const q of list) {
      if (kk === 'engine') { if (engine) P.engines.push({ i: P.engines.length, kind: engine, x: x0 + q[0], z: z0 + q[2], y: y0 + q[1] }); continue; }
      spot(kk, x0 + q[0], z0 + q[2], { y: y0 + q[1], road, f });
    }
    for (const a of rec.alcoves) P.alcoves.push({ i: P.alcoves.length, x: x0 + a.x, z: z0 + a.z, y: y0 + a.y, seal: a.seal, side: a.side, holds: a.holds });
    for (const l of rec.lights) P.lights.push([x0 + l[0], y0 + l[1], z0 + l[2], l[3]]);
    kitNow = rec.kit;
    for (const q of rec.course) {
      edge = z0 + q.z - q.d / 2 - q.gap; y = y0 + q.y;
      step(q.kind, q.gap, { x: xOff + q.x, amp: q.amp, period: q.period, phase: q.phase, beat: q.kind === 'moon' ? z0 + q.beat : q.beat, size: { w: q.w, d: q.d } });
    }
    kitNow = '';
    edge = heroEnd = z0 + L; y = y0 + o.y;
  };
  const roomLay = (R, outI, x0, y0, z0, id) => {
    const rec = egRoomHero(R, outI, [], id), B = rec.box;
    P.frags.push({ kit: rec.kit, cls: rec.class, name: EG_ROOM_NAMES[R.k], x: x0, y: y0, z0: z0 + B[2], z1: z0 + B[5], play: '', reverb: rec.reverb, road: 0, hero: id, room: R.k });
    P.heroes.push({ rec, f: P.frags.length - 1, x: x0, y: y0, z: z0, exit: 0, road: 0 });
    for (const q of rec.ramps) P.ramps.push(heroRamp(q, x0, y0, z0));
    for (const a of rec.alcoves) P.alcoves.push({ i: P.alcoves.length, x: x0 + a.x, z: z0 + a.z, y: y0 + a.y, seal: a.seal, side: a.side, holds: a.holds });
    for (const l of rec.lights) P.lights.push([x0 + l[0], y0 + l[1], z0 + l[2], l[3]]);
    return P.heroes.length - 1;
  };
  const heroRifts = (n) => {
    const H = hc?.laid ? P.heroes.find((q) => !q.rec.room) : null, list = H?.rec.anchors.rift ?? [];
    return H && list.length >= n ? list.slice(0, n).map((q) => ({ x: H.x + q[0], z: H.z + q[2], a: 1, ...(L9 ? { y: H.y + q[1] } : {}) })) : null;
  };
  const passageKit = () => { const L = EG_PASSAGE_KITS[bnd]; return L[between(r, 0, L.length - 1)]; };
  const cave = (kit = passageKit(), x = 0) => {
    const H = heroAt('passage', x !== 0, kit);
    if (H) { heroLay(H, X + x, edge, y, x); return; }
    const Q = egFragPassage(kit, r, { c, deep: bnd, law });
    const X0 = X + x, z0 = edge, zA = z0 + Q.zA, zB = z0 + Q.zB, z1 = z0 + Q.len, y0 = y, role = Q.open ? 'colonnade' : 'cave';
    band(z0, zA, Q.halfW, role, y, X0); flL(X0, z0, X0, zA, Q.halfW, y);
    edge = zA; kitNow = kit;
    for (const it of Q.course) { y += it.dy ?? 0; step(it.k, it.gap, { x: x + (it.x ?? 0), amp: it.amp, period: it.period, phase: it.phase, beat: it.beat != null ? z0 + it.beat : 0 }); }
    kitNow = '';
    band(zB, z1, Q.halfW, role, y, X0); flL(X0, zB, X0, z1, Q.halfW, y);
    P.caves.push({ x: X0, y: y0, yB: y, z0, z1, zA, zB, halfW: Q.halfW, height: Q.height, kit, open: Q.open, road });
    P.frags.push({ kit, cls: 'passage', name: Q.name, x: X0, y: y0, z0, z1, play: '', reverb: Q.reverb, road });
    lay(Q, X0, z0, y0);
    edge = z1;
  };
  const shaft = (kit = EG_SHAFT_KITS[bnd][between(r, 0, EG_SHAFT_KITS[bnd].length - 1)]) => {
    const H = heroAt('shaft', false, kit);

    if (H) { heroLay(H, X, edge, y, 0); return; }
    const Q = egFragShaft(kit, r);
    const z0 = edge, zA = z0 + Q.zA, zB = z0 + Q.zB, z1 = z0 + Q.len, y0 = y;
    band(z0, zA, Q.halfW, 'cave', y);
    edge = zA; kitNow = kit;
    for (const it of Q.course) { y += it.dy ?? 0; step(it.k, it.gap, { x: it.x ?? 0, amp: it.amp, period: it.period, phase: it.phase, beat: it.beat != null ? z0 + it.beat : 0 }); }
    kitNow = '';
    band(zB, z1, Q.halfW, 'cave', y);
    P.caves.push({ x: X, y: y0, yB: y, z0, z1, zA, zB, halfW: Q.halfW, height: Q.height, kit, open: 0, road, shaft: 1 });
    P.frags.push({ kit, cls: 'shaft', name: Q.name, x: X, y: y0, z0, z1, play: '', reverb: Q.reverb, road });
    lay(Q, X, z0, y0);
    edge = z1;
  };
  const setPiece = (kind, short = false) => {
    const Q = egSetPiece(kind, r, { short, law });
    if (kind === 'tube') {
      const z0 = edge, z1 = z0 + Q.len;
      band(z0, z1, Q.halfW, 'tube', y); flL(X, z0, X, z1, Q.halfW, y);
      P.caves.push({ x: X, y, yB: y, z0, z1, zA: z1, zB: z1, halfW: Q.halfW, height: Q.height, kit: 'caverns', open: 0, road, tube: 1 });
      P.frags.push({ kit: 'caverns', cls: 'passage', name: Q.name, x: X, y, z0, z1, play: 'tube', reverb: 'cave', road });
      P.tube = { x: X, y, z0, z1, halfW: Q.halfW, start: Q.tube.start, mps: Q.tube.mps };
      P.lights.push([X, y + 160, z0 + 300, 'lava'], [X, y + 160, Math.floor((z0 + z1) / 2), 'lava'], [X, y + 160, z1 - 300, 'lava']);
      edge = z1;
      return;
    }
    const z0 = edge, y0 = y;
    kitNow = kind;
    for (const it of Q.course) {
      y += it.dy ?? 0;
      const s0 = step(it.k, it.gap, { x: it.x ?? 0, amp: it.amp, period: it.period, phase: it.phase, beat: it.beatRel != null ? z0 + it.beatRel : 0 });
      if (it.hammer) { P.hazards.push({ kind: 'hammerline', i: P.hazards.length, x: X, z: s0.z, y, period: 0, phase: between(r, 0, 49) * 100, w: 0, r: 300, ring: 0, sh: null, spots: [[s0.x, s0.z]], lanes: null, path: null }); }
    }
    kitNow = '';
    P.frags.push({ kit: kind, cls: 'passage', name: Q.name, x: X, y: y0, z0, z1: edge, play: kind, reverb: kind === 'forgeline' ? 'cave' : 'quarry', road });
    for (const h of Q.hazards) P.hazards.push({ kind: h.kind, i: P.hazards.length, x: X, z: z0, y: y0 + h.y, period: 0, phase: h.phase ?? 0, w: 0, r: 0, ring: 0, sh: null, spots: null, lanes: null, path: null });
  };
  const chamberAt = (zc, R, kit = /** @type {string|null} */ (EG_CHAMBER_KITS[bnd][between(r, 0, EG_CHAMBER_KITS[bnd].length - 1)])) => {
    P.chamber = 1;
    if (!kit) { P.deco.push({ t: 'wall', x: X, z: zc, r: R + 150, h: 900, y }); return; }
    if (hc && !hc.laid) { hc.laid = 1; heroLay(hc.rec, X, hc.z0, y, 0); if (egFragChamber(kit, () => 0, R).horn) spot('horn', X, zc, { r: 600 }); return; }
    const Q = egFragChamber(kit, r, R, { law });
    const rim = Q.floors.length ? R + 900 : R + 150;
    P.deco.push({ t: 'wall', x: X, z: zc, r: rim, h: kit === 'clanpit' ? 600 : 900, y, kit });
    for (const f of Q.floors) { disc(X + f.x, zc + f.z, f.r, 'balcony', y + f.y); flD(X + f.x, zc + f.z, f.r, y + f.y); spot('balcony', X + f.x, zc + f.z, { y: y + f.y }); }
    for (const q of Q.ramps) P.ramps.push({ ax: X + q.ax, az: zc + q.az, bx: X + q.bx, bz: zc + q.bz, hw: q.hw, y0: y + q.y0, y1: y + q.y1 });
    if (Q.arch) P.deco.push({ t: 'arch', x: X, z: zc + Q.arch.z, w: Q.arch.w, h: Q.arch.h, r: R, y });
    if (Q.engine) P.engines.push({ i: P.engines.length, kind: Q.engine.kind, x: X + Q.engine.x, z: zc + Q.engine.z, y });
    if (Q.horn) spot('horn', X, zc, { r: 600 });
    P.frags.push({ kit, cls: 'chamber', name: Q.name, x: X, y, z0: zc - R, z1: zc + R, play: Q.play, reverb: Q.reverb, road });
    lay(Q, X, zc, y);
  };
  const court = (R, role = 'court', H = /** @type {typeof hc} */ (null)) => {
    if (H) { band(edge - back(), H.z0, BRIDGE_HALF, 'bridge', y); edge = H.z0 + H.L; return H.zc; }
    const zc = edge + 400 + R; band(edge - back(), edge + 450, BRIDGE_HALF, 'bridge', y); disc(X, zc, R, role, y); flD(X, zc, R, y); edge = zc + R; return zc;
  };
  const downToPlate = () => { if (y > 0) { island(); run('crumble', Math.max(2, Math.ceil(y / EG_STEP_DOWN_CM))); } };
  function decreeSections() {
    if (!L6) {
      if (gale > 0) { island(); run('gust', Math.max(2, Math.min(2 + gale, Math.floor((10200 - edge) / 560)))); }
      if (crumbling > 0) { if (crumbling < 2) island(); run('crumble', Math.max(2, Math.min(2 + crumbling, Math.floor((10200 - edge) / 560)))); }
      return;
    }
    for (let k = 0; k < gale; k++) { if (edge !== isleEdge) island(gap(), X + xRoad); run('gust', sectionOf(gale)); }
    if (crumbling > 0) run('crumble', sectionOf(crumbling));
  }
  const sectionOf = (rank) => (rank >= 2 ? 2 : L9 ? 3 : Math.max(2, Math.min(3, Math.floor((10200 - edge) / 560))));
  const crumbleTwo = () => { if (L6 && crumbling >= 2) run('crumble', 2); };
  function fork(two, extra) {
    const zStart = edge;
    const trunk = L8 && c >= 3 && extra <= (law >= EG_BROKEN_LAW ? 1 : 2) && (c >= 11 || r() < 0.5);
    if (trunk) cave(); else run(two[0], extra > 0 ? 2 : between(r, 3, 4));
    const zc = island(trunk ? between(r, 200, 260) : gap()), yF = y, zF = edge;
    spot('fork', X, zc);
    if (L8 && twist === 'vault') { lane(X - ISLE_R + 50, zc, X - EG_FORK_VAULT_CM + 350, zc, BRIDGE_HALF, 'side', yF); disc(X - EG_FORK_VAULT_CM, zc, 350, 'vault', yF); spot('vault', X - EG_FORK_VAULT_CM, zc); }
    road = EG_ROAD.high;
    const hiNot = (k) => law >= EG_BROKEN_LAW && k === 'drop', hiPieces = law >= EG_BROKEN_LAW ? pieces.filter((k) => !hiNot(k)) : pieces;
    run(hiNot(two[1]) ? hiPieces.find((k) => k !== two[0]) ?? hiPieces[0] : two[1], 3);
    decreeSections();
    const zCache = island();
    spot('hcache', X, zCache);
    run(hiPieces[between(r, 0, hiPieces.length - 1)], extra > 0 ? 2 : 3);
    crumbleTwo();
    y = yF - EG_FORK_DROP_CM;
    step('drop', gap());
    const zHi = edge, yLow = y;
    road = EG_ROAD.low;
    const LX = X + EG_LOW_X_CM;
    S.road(road, { x: LX, y: yF, z: zc, r: ISLE_R });
    lane(X + ISLE_R - 50, zc, LX - ISLE_R + 50, zc, BRIDGE_HALF, 'bridge', yF);
    edge = zc - ISLE_R; y = yF;
    disc(LX, zc, ISLE_R, 'island', yF); P.islands.push({ x: LX, y: yF, z: zc, r: ISLE_R, road });
    edge = zc + ISLE_R;
    y = yLow;
    step('drop', gap(), { x: EG_LOW_X_CM });
    xRoad = EG_LOW_X_CM; crumbleTwo(); xRoad = 0;
    cave(EG_PASSAGE_KITS[bnd][0], EG_LOW_X_CM);
    const zN = edge + 400;
    band(edge, zN + 300, BRIDGE_HALF + 100, 'cave', y, LX); flL(LX, edge, LX, zN + 300, BRIDGE_HALF + 100, y);
    spot('lniche', LX + BRIDGE_HALF, zN, { y });
    spot('niche', LX + BRIDGE_HALF, zN);
    edge = zN + 300;
    for (const g of ['harrier', 'harrier']) spot('lowfoe', LX, zN - 600, { k: g });
    const third = L8 && c >= 11 && r() < 0.5;
    xRoad = EG_LOW_X_CM;
    if (L6 && extra > 0) decreeSections();
    else if (third && (law >= EG_BROKEN_LAW ? edge - zStart + EG_FORK_THIRD_CM <= EG_FORK_COURSE_CM : L9 || edge + EG_FORK_THIRD_CM <= EG_HALL_LEN_MAX * 100)) cave(passageKit(), EG_LOW_X_CM);
    else run('still', 2);
    xRoad = 0;
    const zLo = edge;
    road = EG_ROAD.high;
    S.road(road);
    edge = zHi; y = yLow;
    for (let b = 0; edge < zLo; b++) step(law >= EG_BROKEN_LAW ? 'beat' : 'still', EG_GAP_MIN_CM, law >= EG_BROKEN_LAW ? { beat: (b % 2) * EG_BEAT_HALF_MS } : {});
    const zPlate = edge + gap() + PLATE_R;
    lane(LX, zLo, X + PLATE_R - 100, zPlate, BRIDGE_HALF, 'bridge', yLow);
    P.fork = { x: X, z: zF, lowX: LX, y: yF, yLow, plate: zPlate, hi: 0, lo: 0 };
    edge = zPlate - PLATE_R;
  }
  P.arrive = disc(X, 0, PLATE_R, 'arrive');
  edge = PLATE_R;

  let asc = null;
  if (L9) {
    const keys = Object.keys(P), tape = /** @type {ReturnType<typeof egTape>} */ (r);
    const snap = () => {
      const o = { X, y, edge, road, kitNow, xRoad, isleEdge, heroEnd, hc: hc ? { ...hc } : null, S: S.save(), tape: tape.mark(), P: {} };
      for (const k of keys) o.P[k] = Array.isArray(P[k]) ? P[k].length : k === 'spots' ? Object.fromEntries(Object.entries(P.spots).map(([q, v]) => [q, v.length])) : P[k];
      return o;
    };
    const back = (o) => {
      ({ X, y, edge, road, kitNow, xRoad, isleEdge, heroEnd } = o); hc = o.hc; S.load(o.S); tape.rewind(o.tape);
      for (const k of keys) {
        if (Array.isArray(P[k])) P[k].length = o.P[k];
        else if (k === 'spots') { for (const q of Object.keys(P.spots)) { if (!(q in o.P.spots)) delete P.spots[q]; else P.spots[q].length = o.P.spots[q]; } }
        else P[k] = o.P[k];
      }
    };
    asc = egAscentLay({
      seed, h, c, slot, kind, variant, twist, bnd, plain, gale, crumbling, law, r, P, S, pieces, between, lean: law >= EG_BROKEN_LAW && attempt > EG_RELAY_MAX,
      rp: sdRng(egSeed(seed, ASCENT_SALT + h + attempt * RELAY_SALT)),
      get: () => ({ X, y, edge, road, xRoad }), set: (o) => { ({ X = X, y = y, edge = edge, road = road, xRoad = xRoad } = o); if (o.edge != null) stepEdge = NaN; }, snap, undo: back,
      disc, band, lane, flD, flL, spot, island, run, gap, step, cave, shaft, setPiece, chamberAt, court, layGround, decreeSections, crumbleTwo, fork, polar, heroCourtAt, heroRifts, roomLay,
      back: () => (edge === heroEnd ? 0 : 50), setPieceOf: (cc, k, b) => egSetPieceOf(cc, k, b, egTubeCircle(seed)), lordGround: () => EG_LORDS[egBossOf(seed, c)].ground,
      meet: () => { const z = edge + PLATE_R; disc(X, z, PLATE_R, 'landing', y); edge = z + PLATE_R; },
      rampart: () => rampartWalk(), BRIDGE_HALF, ISLE_R, FRAG_KITS: EG_FRAG_KITS, SINK_LOW: EG_SINK_LOW_CM,
      sizes: EG_STEP, gapMin: EG_GAP_MIN_CM, gapMax: EG_GAP_MAX_CM, beatHalf: EG_BEAT_HALF_MS,
    });
    if (!asc) return null;
    X = 0; road = 0; xRoad = 0;
  } else if (kind === 'yard') {
    const R0 = between(r, 22, 26) * 100, H = heroCourtAt(edge + 400), R = H ? H.R : R0;
    const zc = court(R, 'court', H);
    if (c >= 2 && r() * 3 < 1) chamberAt(zc, R);
    const turn = between(r, -1, 1) * 5;
    if (variant === 'riftyard' || variant === 'wellmouth') {
      const ra = variant === 'riftyard' ? heroRifts(5) : null;
      if (ra) P.rifts.push(...ra);
      else for (const deg of [60, 240, 120, 300, 90]) { const [x, z] = polar(X, zc, R - 300, deg + turn); P.rifts.push({ x, z }); }
      if (variant === 'wellmouth') for (let k = 0; k < 5; k++) for (const off of [-35, 0, 35]) { const [x, z] = polar(X, zc, R - 300, [60, 240, 120, 300, 90][k] + turn + off); spot('socket', x, z, { k }); }
    } else if (variant === 'wellspring') {
      const [gx, gz] = polar(X, zc, Math.floor(R / 3), 0);
      P.rifts.push({ x: gx, z: gz });
      for (const deg of [60, 180, 300]) { const [x, z] = polar(X, zc, R - 400, deg + turn); spot('anchor', x, z); }
    } else if (variant === 'muster') {
      for (const deg of [0, 120, 240]) { const [x, z] = polar(X, zc, R - 500, deg + turn); spot('rally', x, z); }
    } else if (variant === 'holdfast') {
      spot('relic', X, zc, { r: 600 });
      const ra = heroRifts(5);
      if (ra) P.rifts.push(...ra);
      else for (const deg of [60, 180, 300, 120, 240]) { const [x, z] = polar(X, zc, R - 300, deg + turn); P.rifts.push({ x, z }); }
    }
    band(edge - back(), edge + 600, BRIDGE_HALF, 'bridge', y);
    edge += 600;
  } else if (kind === 'span' || kind === 'brink') {
    const extra = gale + crumbling;
    const two = c <= 1 ? ['drift', 'beat'] : [pieces[between(r, 0, pieces.length - 1)], pieces[between(r, 0, pieces.length - 1)]];
    const set = plain ? null : egSetPieceOf(c, kind, bnd, egTubeCircle(seed));
    if (kind === 'brink') {
      run('still', 2); island(); cave(EG_FRAG_KITS[Math.max(0, bnd - 1)]); island(between(r, 200, 260)); run(two[0], 3); island();
      if (set) setPiece(set); else cave(EG_FRAG_KITS[bnd]);
      if (L8 && set === 'sinking') y -= EG_SINK_LOW_CM;
      island(between(r, 200, 260)); run(two[1], 2);
    } else if (c >= EG_FORK_FROM_C && !plain && !set) fork(two, extra);
    else {
      const runN = L6 && extra >= 2 ? 2 : 3;
      if (!(L6 && set && extra >= 2)) run(two[0], set ? 2 : extra > 0 ? runN : c <= 1 ? 6 : between(r, 4, 5));
      if (L6) { crumbleTwo(); island(); }
      else if (crumbling < 1 || set) island();
      if (set) { setPiece(set, extra > 0); island(between(r, 200, 260)); }
      else if (c <= 2 || r() < 0.5) { cave(); island(between(r, 200, 260)); }
      if (!(set && extra > 0)) run(two[1], set ? 2 : extra > 0 ? runN : c <= 1 ? 6 : between(r, 4, 5));
      decreeSections();
      if (c >= 3 && extra < 2 && edge < 9000 && !set) { island(); run(pieces[between(r, 0, pieces.length - 1)], between(r, 3, 4)); }
      if (twist === 'vault') { const [vx, vz] = [X + 900, edge - 300]; lane(X, edge - 300, vx, vz, BRIDGE_HALF, 'side', y); disc(vx, vz, 350, 'vault', y); spot('vault', vx, vz); }
    }
    if (!P.fork) { downToPlate(); edge += gap(); }
  } else if (kind === 'proving') {
    const extra = L6 ? gale + crumbling : 0;
    run(c <= 1 ? 'still' : pieces[between(r, 0, 1)], extra >= 2 ? 3 : extra > 0 ? 4 : between(r, 5, 7));
    if (extra > 0) crumbleTwo();
    const g = gap(), H = heroCourtAt(edge + g), R = H ? H.R : 1400, zc = H ? H.zc : edge + g + R;
    if (!H) { disc(X, zc, R, 'court', y); flD(X, zc, R, y); }
    if (c >= 2 && r() * 3 < 1) chamberAt(zc, R);
    P.foe = { x: X, z: zc + 400 };
    for (const deg of [0, 120, 240]) { const [x, z] = polar(X, zc, 900, deg + 60); spot('standard', x, z); }
    edge = H ? H.z0 + H.L : zc + R;
    if (twist === 'vault') { const [vx, vz] = [X - 900, zc]; lane(X - R, zc, vx - 350, vz, BRIDGE_HALF, 'side', y); disc(vx - 700, vz, 350, 'vault', y); spot('vault', vx - 700, vz); }
    if (extra > 0) decreeSections();
    else run(c <= 1 ? 'drift' : pieces[between(r, 0, 2)], between(r, 4, 6));
    downToPlate();
    edge += gap();
  } else if (kind === 'rampart') {
    rampartWalk();
  } else if (kind === 'athenaeum') {
    run(c <= 1 ? 'still' : pieces[between(r, 0, 1)], between(r, 3, 5));
    const R = 1600, zc = edge + gap() + R;
    disc(X, zc, R, 'court', y); flD(X, zc, R, y);
    chamberAt(zc, R, null);
    spot('orrery', X, zc);
    for (const deg of [30, 90, 150, 210, 270, 330]) { const [x, z] = polar(X, zc, 1100, deg); spot('stone', x, z); }
    edge = zc + R;
    run('still', 2);
    edge += gap();
  } else if (kind === 'deepway') {
    cave();
    const H = heroCourtAt(edge + 400), R = H ? H.R : 1600, zc = H ? H.zc : edge + 400 + R;
    band(edge - back(), H ? H.z0 : edge + 450, BRIDGE_HALF, 'bridge', y);
    if (!H) { disc(X, zc, R, 'court', y); flD(X, zc, R, y); }
    chamberAt(zc, R);
    const obj = between(r, 0, 2);
    spot('chamber', X, zc, { obj });
    const ra = obj === 0 ? heroRifts(3) : null;
    if (ra) P.rifts.push(...ra);
    else if (obj === 0) for (const deg of [60, 180, 300]) { const [x, z] = polar(X, zc, R - 300, deg); P.rifts.push({ x, z }); }
    else if (obj === 1) P.foe = { x: X, z: zc + 400 };
    else spot('engine', X, zc);
    spot('niche', X + R - 200, zc);
    edge = H ? H.z0 + H.L : zc + R;
    band(edge - back(), edge + 300, BRIDGE_HALF, 'bridge', y);
    edge += 300;
    const set = plain ? null : egSetPieceOf(c, kind, bnd, egTubeCircle(seed));
    if (set) { setPiece(set); island(between(r, 200, 260)); }
    else if (law >= EG_SLAG_LAW) shaft();
    else for (let q = 0; q < 3; q++) { y -= 150; step('ledge', 150, { x: (q % 2 ? 1 : -1) * 80 }); }
    cave();
    edge += gap();
  } else if (kind === 'scriptorium') {
    run('still', 3);
    const R = 1200, zc = edge + gap() + R;
    disc(X, zc, R, 'court', y); chamberAt(zc, R, null);
    spot('niche', X, zc);
    edge = zc + R;
    run('still', 2);
    edge += gap();
  } else {
    const lord = egBossOf(seed, c);
    run(c <= 1 ? 'still' : pieces[between(r, 0, 1)], between(r, 3, 5));
    edge += gap();
    layGround(EG_LORDS[lord].ground);
  }
  function rampartWalk() {
    const L = between(r, 9, 12) * 1000, half = 250;
    const w = band(edge - 50, edge + L, half, variant === 'forgebridge' ? 'belt' : 'walk');
    flL(X, edge - 50, X, edge + L, half);
    P.walk = { x: X, z0: w.z0, z1: w.z1, halfW: half };
    let side = r() < 0.5 ? -1 : 1;
    const bastions = [];
    for (let z = edge + between(r, 30, 40) * 100; z < edge + L - 1500; z += between(r, 35, 45) * 100, side = -side) { disc(X + side * (half + 550), z, 600, 'bastion'); flD(X + side * (half + 550), z, 600); bastions.push([side, z]); }
    for (let z = edge + EG_WAYSTONE_EVERY_M * 100; z < edge + L; z += EG_WAYSTONE_EVERY_M * 100) P.waystones.push({ x: X, z });
    if (variant !== 'gauntlet') for (let z = edge + 2000; z < edge + L - 1400; z += between(r, 16, 22) * 100) P.vents.push({ x: X, z, d: 400, halfW: half + 100, cycle: between(r, 40, 60) * 100, phase: between(r, 0, 39) * 100 });
    const L10 = law >= EG_BROKEN_LAW, held = (sd, z) => bastions.some(([bs, bz]) => bs === sd && Math.abs(bz - z) < 600 + 300 + 200);
    for (let k = 0; k < 6; k++) {
      const s0 = k % 2 === 0 ? 1 : -1, z = edge + Math.floor(((k + 1) * L) / 7), out = between(r, 10, 18) * 100;
      const s = L10 && held(s0, z) && !held(-s0, z) ? -s0 : s0;
      disc(X + s * out, z, 300, 'pillar', EG_PILLAR_UP_CM);
      if (L8) P.ramps.push({ ax: X + s * half, az: z, bx: X + s * (out - 300), bz: z, hw: 150, y0: 0, y1: EG_PILLAR_UP_CM });
      else lane(X + s * half, z, X + s * (out - 300), z, 150, 'side');
      spot('pillar', X + s * out, z, { plate: L10 ? [X + s * (out - 150), z] : [X + s * (half + 300), z] });
    }
    const zg = edge + L - 300;
    P.gate = { x: X, z: zg, halfW: half, bearers: [{ x: X - 150, z: zg - 350 }, { x: X + 150, z: zg - 350 }] };
    if (variant === 'winch') for (const s of [-1, 1]) { const wx = X + s * (half + (law >= EG_BROKEN_LAW ? 250 : 400)); disc(wx, zg - 600, 250, 'winch'); spot('winch', wx, zg - 600); }
    edge += L;
  }
  function layGround(g) {
    const flat = (R) => { const zc = edge + R; disc(X, zc, R, 'court', y); flD(X, zc, R, y); P.foe = { x: X, z: zc }; P.ring = { x: X, z: zc, r: R - 100 }; edge = zc + R; return zc; };
    if (g === 'isles') {
      const zc = edge + 3100, isles = [[X, zc - 2000], polar(X, zc, 2000, 60), polar(X, zc, 2000, 300)];
      for (const [x, z] of isles) { disc(x, z, 1100, 'isle', y); flD(x, z, 1100, y); spot('isle', x, z); }
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
        const [ax, az] = isles[a], [bx, bz] = isles[b], d = lawIsqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az));
        const ox = Math.trunc(((bx - ax) * 1000) / d), oz = Math.trunc(((bz - az) * 1000) / d);
        const p0 = [ax + ox, az + oz], p1 = [bx - ox, bz - oz];
        lane(p0[0], p0[1], p1[0], p1[1], 300, 'bridge', y); flL(p0[0], p0[1], p1[0], p1[1], 300, y); spot('bridge', p0[0], p0[1], { bx: p1[0], bz: p1[1] });
      }
      P.deco.push({ t: 'magma', x: X, z: zc, r: 3600, y: y - 150 });
      P.foe = { x: isles[1][0], z: isles[1][1] }; P.ring = { x: isles[0][0], z: isles[0][1], r: 1000 };
      edge = zc + 2000 + 1100;
    } else if (g === 'disc18' || g === 'disc20' || g === 'disc22') {
      const R = g === 'disc18' ? 1800 : g === 'disc20' ? 2000 : 2200, zc = flat(R);
      if (g === 'disc18') {
        for (const deg of [45, 135, 225, 315]) { const [x, z] = polar(X, zc, R - 150, deg); spot('rune', x, z); }
        for (const deg of [0, 90, 180, 270]) { const [x, z] = polar(X, zc, 1300, deg); spot('haven', x, z); }
      }
      if (g === 'disc20') for (const deg of [0, 120, 240]) { const [x, z] = polar(X, zc, 900, deg + 30); spot('brazier', x, z); }
    } else if (g === 'rotunda') {
      const R = 2400, zc = flat(R);
      for (const deg of [0, 120, 240]) {
        const [x, z] = polar(X, zc, R + 300, deg); disc(x, z, 500, 'balcony', y + 400); flD(x, z, 500, y + 400); spot('balcony', x, z, L9 ? { y: y + 400 } : {});
        if (L8) for (const sd of [-1, 1]) {
          const [ax, az] = polar(X, zc, R - 600, deg), [bx, bz] = polar(X, zc, R + 50, deg), tx = sd * Math.trunc((250 * lawCos(deg)) / 10000), tz = -sd * Math.trunc((250 * lawSin(deg)) / 10000);
          P.ramps.push({ ax: ax + tx, az: az + tz, bx: bx + tx, bz: bz + tz, hw: 150, y0: y, y1: y + 400 });
        }
      }
      P.deco.push({ t: 'wall', x: X, z: zc, r: R + 900, h: 1200, y });
      edge = zc + R + 900;
    } else if (g === 'crypt') {
      const R = 1400, zc = flat(R);
      for (const deg of [45, 135, 225, 315]) { const [x, z] = polar(X, zc, R - 150, deg); spot('gem', x, z); }
      P.deco.push({ t: 'wall', x: X, z: zc, r: R + 150, h: 800, y });
    } else if (g === 'twins') {
      const zA = edge + 1400, zB = zA + 1400 + 2400 + 1400;
      disc(X, zA, 1400, 'court', y); flD(X, zA, 1400, y); disc(X, zB, 1400, 'court', y); flD(X, zB, 1400, y);
      band(zA + 1400, zB - 1400, 300, 'bridge', y); flL(X, zA + 1400, X, zB - 1400, 300, y);
      spot('court', X, zA); spot('court', X, zB);
      P.foe = { x: X, z: zA + 500 }; P.ring = { x: X, z: zA, r: 1300 };
      edge = zB + 1400;
    } else if (g === 'soulbridge') {
      const zA = edge + 1400, zB = zA + 1400 + 3000 + 1400;
      disc(X, zA, 1400, 'court', y); flD(X, zA, 1400, y); disc(X, zB, 1400, 'court', y); flD(X, zB, 1400, y);
      band(zA + 1400, zB - 1400, 300, 'bridge', y); flL(X, zA + 1400, X, zB - 1400, 300, y);
      spot('court', X, zA); spot('court', X, zB);
      P.foe = { x: X, z: (zA + zB) / 2 }; P.ring = { x: X, z: zA, r: 1300 };
      edge = zB + 1400;
    } else if (g === 'glade') {
      const R = 2200, zc = flat(R);
      for (const deg of [0, 120, 240]) { const [x, z] = polar(X, zc, R - 200, deg); spot('anchor', x, z); }
      for (const deg of [30, 90, 150, 210, 270, 330]) { const [x, z] = polar(X, zc, law >= EG_BROKEN_LAW ? R - 100 : R + 100, deg); spot('brazier', x, z); }
    } else if (g === 'vault') {
      const R = 2200, zc = flat(R);
      spot('shafts', X, zc, { r: 1200 });
      P.deco.push({ t: 'wall', x: X, z: zc, r: R + 150, h: 1100, y });
    } else if (g === 'forge') {
      const z0 = edge, z1 = z0 + 5500;
      band(z0, z1, 1000, 'court', y); flL(X, z0, X, z1, 1000, y);
      P.foe = { x: X, z: z0 + 800 }; P.ring = { x: X, z: z0 + 600, r: 900 };
      spot('route', X, z0 + 800, { z1: z1 - 800 });
      P.deco.push({ t: 'hall', x: X, z0, z1, hw: 1150, h: 1200, y });
      edge = z1;
    } else if (g === 'perches') {
      const R = 2200, zc = flat(R);
      for (const deg of [0, 120, 240]) {
        const [px, pz] = polar(X, zc, R + 800, deg), [ex, ez] = polar(X, zc, R - 50, deg), [fx, fz] = polar(X, zc, R + 450, deg);
        disc(px, pz, 350, 'perch', y + EG_PERCH_UP_CM); flD(px, pz, 350, y + EG_PERCH_UP_CM);
        if (L8) P.ramps.push({ ax: ex, az: ez, bx: fx, bz: fz, hw: 200, y0: y, y1: y + EG_PERCH_UP_CM });
        else { lane(ex, ez, fx, fz, 200, 'side', y); flL(ex, ez, fx, fz, 200, y); }
        spot('pillar', px, pz, L9 ? { y: y + EG_PERCH_UP_CM } : {});
      }
      edge = zc + R + 1200;
    } else {
      const R = 2200, zc = flat(R);
      P.deco.push({ t: 'tiers', x: X, z: zc, r: R + 200, h: 600, y });
      spot('pit', X, zc);
    }
  }
  if (!L9 && !['court'].includes(kind)) { const z = edge + PLATE_R; P.end = disc(X, z, PLATE_R, 'end', y); edge = z + PLATE_R; }
  const yPlate = L9 ? { y: 0 } : {};
  if (twist === 'sutler') spot('sutler', X + 300, 0, yPlate);
  if (twist === 'bargain') spot('shrine', X - 300, 0, yPlate);
  if (twist === 'captive') {
    const f0 = hc?.laid ? { t: 'd', x: law >= EG_BROKEN_LAW ? P.heroes.find((q) => !q.rec.room).x : X, z: hc.zc, r: hc.R } : P.fl[0];
    const yF0 = L9 ? { y: f0?.y ?? (hc?.laid ? P.heroes.find((q) => !q.rec.room).y : y) } : {};
    if (f0?.t === 'd') for (const deg of [0, 120, 240]) { const [x, z] = polar(f0.x, f0.z, Math.floor(f0.r / 2), deg); spot('chain', x, z, yF0); } else if (L9 && f0?.t === 'l') spot('chain', f0.ax, Math.floor((f0.az + f0.bz) / 2), yF0); else spot('chain', X, Math.floor(edge / 2), yF0);
  }
  if (slot === 3 || kind === 'scriptorium') spot('niche', X - 350, 0, yPlate);
  if (P.end && kind !== 'brink') spot('cache', P.end.x, P.end.z - 200, L9 ? { y: P.end.y } : {});
  P.steps = S.lay();
  const L10 = law >= EG_BROKEN_LAW;
  const courseOf = (x, z, gy = 0) => (asc ? (L10 ? egCourseHolding(asc.segs, x, gy, z, 50) : asc.segs.find((g) => x >= g.x0 && x <= g.x1 && z >= g.z0 && z <= g.z1)) ?? null : null);
  for (const s of P.steps) {
    if (s.hd) continue;
    const far = s.z + s.d / 2, next = P.steps.find((q) => q.road === s.road && q.i > s.i);
    if (next && !next.hd && Math.abs(next.z - next.d / 2 - next.gap - far) < 1) continue;
    let best = Infinity, bestY = s.y;
    const own = courseOf(s.x, s.z, s.y);
    const take = (dz, gy, gx = s.x, gz = far + dz) => { if (asc && courseOf(gx, gz, gy) !== own) return; if (dz < best) { best = dz; bestY = gy; } };
    for (const d of P.discs) if (Math.abs(d.x - s.x) <= d.r + s.w && d.z - d.r >= far - 1) take(d.z - d.r - far, d.y, d.x, d.z);
    for (const b of P.bands) if (Math.abs(b.x - s.x) <= b.halfW + s.w && b.z0 >= far - 1) take(b.z0 - far, b.y, b.x, b.z0 + 1);
    for (const l of P.lanes) { const lz = Math.min(l.az, l.bz); if (Math.abs(l.ax - s.x) <= l.hw + s.w && lz >= far - 1) take(lz - far, l.y, l.ax, lz + 1); }
    for (const q of P.heroes) for (const g of q.rec.floors) {
      const xs = g.poly.map((p) => q.x + p[0]), z0 = q.z + Math.min(...g.poly.map((p) => p[1]));
      if (Math.min(...xs) - s.w <= s.x && s.x <= Math.max(...xs) + s.w && z0 >= far - 1 && !q.rec.room) take(z0 - far, q.y + g.y, s.x, z0 + 1);
    }
    s.after = Number.isFinite(best) ? Math.max(0, best) : 0;
    if (L8) s.ya = bestY;
  }
  if (fit && P.heroes.some((q) => !q.rec.room)) fit.ok = !fit.why && heroFit(P, edge, kind, fit, L9);
  let fight = null;
  if (P.fl.length) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const f of P.fl) {
      if (f.t === 'd') { x0 = Math.min(x0, f.x - f.r); x1 = Math.max(x1, f.x + f.r); z0 = Math.min(z0, f.z - f.r); z1 = Math.max(z1, f.z + f.r); }
      else if (f.t === 'p') for (const [px, pz] of f.poly) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); }
      else { x0 = Math.min(x0, f.ax - f.hw, f.bx - f.hw); x1 = Math.max(x1, f.ax + f.hw, f.bx + f.hw); z0 = Math.min(z0, f.az, f.bz); z1 = Math.max(z1, f.az, f.bz); }
    }
    const cx = Math.round((x0 + x1) / 2), cz = Math.round((z0 + z1) / 2);
    fight = { x: cx, y: L9 ? P.fl[0].y ?? 0 : 0, z: cz, r: Math.ceil((lawIsqrt((x1 - x0) * (x1 - x0) + (z1 - z0) * (z1 - z0)) + 1) / 2), role: kind === 'rampart' ? 'walk' : 'court' };
  }
  const pt = (q) => (q ? { ...q, x: m(q.x), y: m(q.y ?? 0), z: m(q.z), ...(q.r != null ? { r: m(q.r) } : {}) } : null);
  const spots = {};
  for (const [k, v] of Object.entries(P.spots)) spots[k] = v.map((q) => { const o = { ...q, x: m(q.x), z: m(q.z) }; if (q.r != null) o.r = m(q.r); if (q.plate) o.plate = [m(q.plate[0]), m(q.plate[1])]; if (q.bx != null) { o.bx = m(q.bx); o.bz = m(q.bz); } if (q.z1 != null) o.z1 = m(q.z1); return o; });
  const lord = kind === 'court' ? egBossOf(seed, c) : null;
  return {
    v: law, ...(L9 ? { law } : {}), seed, h, c, slot, kind, variant, twist, band: bnd, geo, lord,
    champ: kind === 'proving' || (kind === 'deepway' && P.foe) ? EG_CHAMPIONS[bnd].key : null,
    name: kind === 'court' ? `${EG_LORDS[lord].name}, ${EG_LORDS[lord].epithet}` : EG_HALL_NAMES[variant ?? kind], objective: EG_OBJECTIVES[variant ?? kind],
    x0: (slot - 1) * EG_HALL_PITCH, len: L9 ? m(Math.max(...asc.vols.map((q) => q.b[5]))) : m(edge),
    arrive: pt(P.arrive), end: pt(P.end),
    discs: P.discs.map(pt),
    bands: P.bands.map((b) => ({ x: m(b.x), y: m(b.y), z0: m(b.z0), z1: m(b.z1), halfW: m(b.halfW), role: b.role })),
    lanes: P.lanes.map((l) => ({ ax: m(l.ax), az: m(l.az), bx: m(l.bx), bz: m(l.bz), hw: m(l.hw), role: l.role, y: m(l.y) })),
    steps: P.steps.map((s) => ({ i: s.i, kind: s.kind, span: s.span, x: m(s.x), y: m(s.y), z: m(s.z), w: m(s.w), d: m(s.d), amp: m(s.amp), period: s.period / 1000, phase: s.phase / 1000, beat: s.kind === 'moon' ? m(s.beat) : s.beat / 1000, gap: m(s.gap), road: s.road, kit: s.kit, after: m(s.after), ...(s.ya != null ? { ya: m(s.ya) } : {}), ...(s.hd ? { hd: s.hd } : {}) })),
    islands: P.islands.map(pt),
    caves: P.caves.map((q) => ({ x: m(q.x), y: m(q.y), yB: m(q.yB), z0: m(q.z0), z1: m(q.z1), zA: m(q.zA), zB: m(q.zB), halfW: m(q.halfW), height: m(q.height), kit: q.kit, open: q.open, road: q.road, tube: q.tube ?? 0, ...(q.shaft ? { shaft: 1 } : {}) })),
    frags: P.frags.map((q) => ({ ...q, x: m(q.x), y: m(q.y), z0: m(q.z0), z1: m(q.z1) })),
    hazards: P.hazards.map((q) => ({ kind: q.kind, i: q.i, x: m(q.x), z: m(q.z), y: m(q.y), period: q.period / 1000, phase: q.phase / 1000, w: m(q.w), r: m(q.r), ring: m(q.ring),
      sh: q.sh ? q.sh.map(m) : null, spots: q.spots ? q.spots.map((p) => p.map(m)) : null, lanes: q.lanes ? q.lanes.map((p) => p.map(m)) : null, path: q.path ? q.path.map(m) : null })),
    ramps: P.ramps.map((q) => ({ ax: m(q.ax), az: m(q.az), bx: m(q.bx), bz: m(q.bz), hw: m(q.hw), y0: m(q.y0), y1: m(q.y1) })),
    engines: P.engines.map((q) => ({ i: q.i, kind: q.kind, x: m(q.x), z: m(q.z), y: m(q.y) })),
    alcoves: P.alcoves.map((q) => ({ i: q.i, x: m(q.x), z: m(q.z), y: m(q.y), seal: q.seal, side: q.side, holds: q.holds })),
    vignettes: P.vignettes.map((q) => ({ t: q.t, x: m(q.x), z: m(q.z), y: m(q.y), yaw: q.yaw })),
    lights: P.lights.map((q) => [m(q[0]), m(q[1]), m(q[2]), q[3]]),
    tube: P.tube ? { x: m(P.tube.x), y: m(P.tube.y), z0: m(P.tube.z0), z1: m(P.tube.z1), halfW: m(P.tube.halfW), start: P.tube.start / 1000, mps: P.tube.mps } : null,
    fork: P.fork ? { x: m(P.fork.x), z: m(P.fork.z), lowX: m(P.fork.lowX), y: m(P.fork.y), yLow: m(P.fork.yLow), plate: m(P.fork.plate), hi: 0, lo: 0 } : null,
    fl: P.fl.map((f) => (f.t === 'd' ? { t: 'd', x: m(f.x), z: m(f.z), r: m(f.r), y: m(f.y) } : f.t === 'p' ? { t: 'p', poly: f.poly.map((p) => [m(p[0]), m(p[1])]), y: m(f.y) } : { t: 'l', ax: m(f.ax), az: m(f.az), bx: m(f.bx), bz: m(f.bz), hw: m(f.hw), y: m(f.y) })),
    fight: pt(fight), foe: P.foe ? { x: m(P.foe.x), z: m(P.foe.z), ...(L9 ? { y: m(P.foe.y ?? 0) } : {}) } : null, ring: pt(P.ring), spots, chamber: P.chamber,
    deco: P.deco.map((d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === 'number' ? m(v) : v]))),
    rifts: P.rifts.map((q) => ({ x: m(q.x), z: m(q.z), ...(L9 ? { y: m(q.y ?? 0) } : {}) })),
    vents: P.vents.map((q) => ({ x: m(q.x), z: m(q.z), d: m(q.d), halfW: m(q.halfW), cycle: q.cycle, phase: q.phase })),
    gate: P.gate ? { x: m(P.gate.x), z: m(P.gate.z), halfW: m(P.gate.halfW), bearers: P.gate.bearers.map((q) => ({ x: m(q.x), z: m(q.z) })) } : null,
    walk: P.walk ? { x: m(P.walk.x), z0: m(P.walk.z0), z1: m(P.walk.z1), halfW: m(P.walk.halfW) } : null,
    waystones: P.waystones.map((q) => ({ x: m(q.x), z: m(q.z) })),
    ...(P.heroes.length ? { heroes: P.heroes.map(heroSaid) } : {}),
    ...(L9 ? {
      route: {
        nodes: asc.nodes.map((q) => [m(q[0]), m(q[1]), m(q[2])]),
        links: asc.links.map((l) => ({ a: l.a, b: l.b, kind: l.kind, road: l.road, len: m(l.len), ...(l.one ? { one: 1 } : {}), ...(l.climb != null ? { climb: l.climb } : {}) })),
        main: asc.main,
        courses: asc.segs.map((g) => ({ x0: m(g.x0), x1: m(g.x1), z0: m(g.z0), z1: m(g.z1), y0: m(g.y0), y1: m(g.y1), ...(g.broken ? { b: 1 } : {}) })),
      },
      climbs: asc.climbs.map((q) => ({ x0: m(q.x0), z0: m(q.z0), x1: m(q.x1), z1: m(q.z1), y0: m(q.y0), y1: m(q.y1), ledges: q.ledges.map(m), face: q.face, d: m(q.d), road: q.road })),
      voids: asc.voids.map((q) => ({ poly: q.poly.map((p) => [m(p[0]), m(p[1])]), y0: m(q.y0), y1: m(q.y1) })),
      rooms: asc.rooms.map((q) => ({ k: q.k, h: q.hero })),
    } : {}),
  };
}
function heroSaid({ rec, f, x, y, z, exit, road }) {
  const at = (q) => [m(x + q[0]), m(z + q[1])], so = (s) => ({ x: m(x + s.x), y: m(y + s.y), z: m(z + s.z), w: m(s.w), h: m(s.h) });
  return {
    id: rec.id, kit: rec.kit, cls: rec.class, f, road, x: m(x), y: m(y), z: m(z), exit, box: egFragBoxAt(rec, x, y, z).map(m),
    sockets: { in: so(rec.sockets.in), out: rec.sockets.out.map(so) },
    floors: rec.floors.map((g) => ({ y: m(y + g.y), poly: g.poly.map(at), fight: g.fight ? 1 : 0 })),
    ramps: rec.ramps.map((q) => ({ poly: q.poly.map((p) => [m(x + p[0]), m(y + p[1]), m(z + p[2])]) })),
    open: rec.open.map((e) => [e[0], e[1]]),
    ceil: rec.ceil ? rec.ceil.map((c) => ({ y: m(y + c.y), poly: c.poly.map(at) })) : null,
    graph: { nodes: rec.graph.nodes.map((n) => [m(x + n[0]), m(y + n[1]), m(z + n[2]), m(n[3])]), edges: rec.graph.edges.map((e) => [e[0], e[1]]) },
    ...(rec.room ? { room: rec.room } : {}),
  };
}
/**
 * @param {any} P
 * @param {number} edge
 * @param {string} kind
 * @param {{ ok: boolean, why: string }} fit
 */
function heroFit(P, edge, kind, fit, l9 = false) {
  const no = (why) => { fit.why = why; return false; };
  const H = P.heroes.find((q) => !q.rec.room), rec = H.rec, hb = egFragBoxAt(rec, H.x, H.y, H.z);
  if (!l9 && edge > EG_HALL_LEN_MAX * 100) return no(`the hall runs ${edge} cm, past ${EG_HALL_LEN_MAX} m`);
  if (P.frags.length > (l9 ? EG_ASCENT_FRAGS_MAX : EG_FRAGS_MAX)) return no(`${P.frags.length} fragments, past the hall's cap`);
  for (const [i, g] of P.frags.entries()) {
    if (i === H.f) continue;
    const room = g.room ? P.heroes.find((q) => q.f === i) : null;
    if (room) { if (!apartOrJoined(hb, egFragBoxAt(room.rec, room.x, room.y, room.z))) return no(`its box meets room ${i}'s`); continue; }
    const q = P.caves.find((cv) => cv.z0 === g.z0 && cv.x === g.x);
    const gb = q ? [q.x - q.halfW, Math.min(q.y, q.yB), q.z0, q.x + q.halfW, Math.max(q.y, q.yB) + q.height, q.z1]
      : g.cls === 'chamber' ? [g.x - Math.floor((g.z1 - g.z0) / 2), g.y, g.z0, g.x + Math.floor((g.z1 - g.z0) / 2), g.y + EG_FRAG_HEADROOM_CM.chamber, g.z1]
        : [g.x - EG_STEP.still.w, g.y - EG_DROP_CM, g.z0, g.x + EG_STEP.still.w, g.y + EG_FRAG_HEADROOM_CM.passage, g.z1];
    if (!apartOrJoined(hb, gb)) return no(`its box meets fragment ${i}'s`);
  }
  for (const s of P.steps) {
    if (s.road === H.road && s.z >= hb[2] && s.z <= hb[5] && s.kit === rec.kit) continue;
    const sw = egFragSwept(s), sb = [sw[0], sw[1] - EG_HANG_CM, sw[2], sw[3], sw[4], sw[5]];
    if (!apartOrJoined(hb, sb)) return no(`its box meets step ${s.i}'s swept box`);
    if (sb[0] < hb[3] && hb[0] < sb[3] && sb[2] < hb[5] && hb[2] < sb[5] && sb[1] - hb[4] < EG_VAULT_UNDER_CM && sb[4] > hb[4]) return no(`its vault under step ${s.i}'s underside by under ${EG_VAULT_UNDER_CM} cm`);
  }
  if (rec.class === 'chamber') {
    const floors = P.fl.filter((g) => g.t === 'p');
    const inBox = (x, z) => x >= hb[0] && x <= hb[3] && z >= hb[2] && z <= hb[5];
    const on = (x, z) => floors.some((g) => egFragInPoly(g.poly, x, z));
    const places = [...Object.values(P.spots).flat().filter((q) => q.f !== H.f), ...P.rifts.filter((q) => !q.a), ...(P.foe ? [P.foe] : [])];
    for (const q of places) if (inBox(q.x, q.z) && !on(q.x, q.z)) return no(`its ${kind}'s place at (${q.x}, ${q.z}) stands on none of its fight floors`);
  }
  return true;
}

export function egTubeCircle(seed) {
  for (let c = 3; c <= 5; c++) if (egCirclePlan(seed, c)[1]?.kind === 'span') return c;
  return 0;
}
export const egCircleSpecs = (seed, c, geo = 0, law = _lawUnnamed) => [1, 2, 3, 4, 5].map((s) => egHallOf(seed, egFirstHallOf(c) + s - 1, geo, law));

export function egSpecDigest(spec) {
  const s = JSON.stringify(spec);
  let hsh = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { hsh ^= s.charCodeAt(i); hsh = Math.imul(hsh, 0x01000193); }
  return hsh >>> 0;
}

const segD = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  const t = L > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0;
  return { d: Math.hypot(px - (ax + dx * t), pz - (az + dz * t)), x: ax + dx * t, z: az + dz * t };
};
export function egOnFloor(spec, x, z, pad = 0, y = NaN) {
  const H = egFeetY(spec, y), on = (fy) => egBears(fy ?? 0, H);
  for (const d of spec.discs) if (on(d.y) && Math.hypot(x - d.x, z - d.z) <= d.r + pad) return true;
  for (const b of spec.bands) if (on(b.y) && z >= b.z0 - pad && z <= b.z1 + pad && Math.abs(x - b.x) <= b.halfW + pad) return true;
  for (const l of spec.lanes ?? []) if (on(l.y) && segD(x, z, l.ax, l.az, l.bx, l.bz).d <= l.hw + pad) return true;
  for (const s of spec.steps) if (on(s.y) && Math.abs(z - s.z) <= s.d / 2 + pad && Math.abs(x - s.x) <= s.w / 2 + s.amp + pad) return true;
  for (const q of spec.heroes ?? []) for (const g of [...q.floors, ...q.ramps]) {
    if (Number.isFinite(H) && !(g.y != null ? on(g.y) : on(Math.min(...g.poly.map((p) => p[1]))) || on(Math.max(...g.poly.map((p) => p[1]))) || (H >= Math.min(...g.poly.map((p) => p[1])) && H <= Math.max(...g.poly.map((p) => p[1]))))) continue;
    if (egPolyIn(g.poly.map((p) => (p.length > 2 ? [p[0], p[2]] : p)), x, z, pad)) return true;
  }
  return false;
}
export const egInHall = (spec, sx, z, pad = 40) => egRouteInHall(spec, sx, z, pad);
export const egLocalX = (spec, sx) => sx - spec.x0;
export const egSpireX = (spec, x) => x + spec.x0;
export function egSlotAt(x) {
  const s = Math.round(x / EG_HALL_PITCH) + 1;
  return s >= 1 && s <= 5 && Math.abs(x - (s - 1) * EG_HALL_PITCH) <= EG_HALL_PITCH / 2 ? s : 0;
}
export const egOnArrive = (spec, x, z, pad = 1, y = NaN) => !!spec.arrive && Math.hypot(x - spec.arrive.x, z - spec.arrive.z) <= spec.arrive.r + pad && egBears(spec.arrive.y ?? 0, egFeetY(spec, y));
export const egAtDoor = (spec, x, z, y = NaN, pad = 0) => !!spec.end && Math.hypot(x - spec.end.x, z - spec.end.z) <= EG_DOOR_REACH_M + pad && egBears(spec.end.y ?? 0, egFeetY(spec, y));
const onPiece = (f, x, z, pad) => (f.t === 'p' ? egPieceIn(f, x, z, pad) : f.t === 'd' ? Math.hypot(x - f.x, z - f.z) <= f.r + pad : segD(x, z, f.ax, f.az, f.bx, f.bz).d <= f.hw + pad);
export function egOnFight(spec, x, z, pad = 0, y = NaN) {
  const H = egFeetY(spec, y);
  for (const f of spec.fl ?? []) if (egBears(f.y ?? 0, H) && onPiece(f, x, z, pad)) return true;
  return false;
}
export function egFightPieceAt(spec, x, z, pad = 0, y = NaN) {
  const H = egFeetY(spec, y);
  if (!Number.isFinite(H)) return (spec.fl ?? []).find((f) => onPiece(f, x, z, pad)) ?? null;
  let best = null;
  for (const f of spec.fl ?? []) if (egBears(f.y ?? 0, H) && onPiece(f, x, z, pad) && (!best || (f.y ?? 0) > (best.y ?? 0))) best = f;
  return best;
}
export function egKeepOnFight(spec, x, z, inset = 0, y = NaN) {
  if (!spec.fl?.length) return [x, z];
  const H = egFeetY(spec, y), fl = Number.isFinite(H) && spec.fl.some((f) => egBears(f.y ?? 0, H)) ? spec.fl.filter((f) => egBears(f.y ?? 0, H)) : spec.fl;
  if (Number.isFinite(H)) {
    let on = null;
    for (const f of fl) if (onPiece(f, x, z, -inset) && (!on || (f.y ?? 0) > (on.y ?? 0))) on = f;
    if (on) return [x, z, on.y ?? 0];
  } else if (egOnFight(spec, x, z, -inset)) return [x, z];
  let best = null, bd = Infinity;
  for (const f of fl) {
    let px, pz, d;
    if (f.t === 'p') { [px, pz] = egPolyKeep(f.poly, x, z, inset); d = Math.hypot(px - x, pz - z); }
    else if (f.t === 'd') {
      const dx = x - f.x, dz = z - f.z, dd = Math.hypot(dx, dz), R = Math.max(0, f.r - inset);
      px = dd <= R ? x : f.x + (dx / (dd || 1)) * R; pz = dd <= R ? z : f.z + (dz / (dd || 1)) * R; d = Math.max(0, dd - R);
    } else {
      const s = segD(x, z, f.ax, f.az, f.bx, f.bz), W = Math.max(0, f.hw - inset);
      if (s.d <= W) { px = x; pz = z; d = 0; } else { px = s.x + ((x - s.x) / (s.d || 1)) * W; pz = s.z + ((z - s.z) / (s.d || 1)) * W; d = s.d - W; }
    }
    if (d < bd) { bd = d; best = Number.isFinite(H) ? [px, pz, f.y ?? 0] : [px, pz]; }
  }
  return best ?? [x, z];
}
export const EG_RIM_DISC_M = 8;
export const EG_RIM_IN_M = 3;
export const EG_RIM_OUT_M = 2;
export const EG_RIM_WAY_PAD_M = 1;
export const EG_RIM_WAY_IN_M = 0.5;
/** @param {any} spec */
export function egMoltenRim(spec) {
  const rings = [], ways = [], ends = [], byH = egByHeight(spec), ry = [], wy = [];
  for (const q of spec?.steps ?? []) if ((q.road ?? 0) === 0 && q.after > 0 && !q.hd) ends.push([q.x, q.z + q.d / 2 + q.after, q.w / 2, q.ya ?? NaN]);
  for (const l of spec?.lanes ?? []) ends.push([l.ax, l.az, l.hw, l.y ?? 0], [l.bx, l.bz, l.hw, l.y ?? 0]);
  for (const b of spec?.bands ?? []) ends.push([b.x, b.z0, b.halfW, b.y ?? 0], [b.x, b.z1, b.halfW, b.y ?? 0]);
  for (const q of spec?.ramps ?? []) ends.push([q.ax, q.az, q.hw, q.y0], [q.bx, q.bz, q.hw, q.y1]);
  for (const f of spec?.fl ?? []) {
    if (f.t !== 'd' || !(f.r > EG_RIM_DISC_M)) continue;
    const r0 = f.r - EG_RIM_IN_M, r1 = f.r + EG_RIM_OUT_M;
    rings.push(shRing(f.x, f.z, r0, r1));
    ry.push(f.y ?? 0);
    for (const [x, z, hw, ey] of ends) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (!(d > 0) || d < r0 - EG_RIM_WAY_IN_M || d > r1 + EG_RIM_WAY_IN_M) continue;
      if (byH && !egBears(f.y ?? 0, ey)) continue;
      const ux = (x - f.x) / d, uz = (z - f.z) / d, a = r0 - EG_RIM_WAY_IN_M, b = r1 + EG_RIM_WAY_IN_M;
      ways.push(shLane(f.x + ux * a, f.z + uz * a, f.x + ux * b, f.z + uz * b, 2 * hw + EG_RIM_WAY_PAD_M));
      wy.push(f.y ?? 0);
    }
  }
  return byH ? { rings, ways, ys: { rings: ry, ways: wy } } : { rings, ways };
}
export function egRimCastsBack(zones, x, z, t, y = NaN) {
  let magma = false;
  for (const q of zones ?? []) {
    if (!(t >= q.from && t < q.until) || !egInShape(q.s, x, z)) continue;
    if (Number.isFinite(q.y) && !egBears(q.y, y)) continue;
    if (q.kind === 'haven') return false;
    if (q.kind === 'void') magma = true;
  }
  return magma;
}
export const egFloorTest = (spec, y = NaN) => (x, z) => egOnFight(spec, x, z, 0, y);
/**
 * @param {any} spec
 * @param {any} s
 * @param {number} [y]
 * @param {number} [pad]
 */
export function egStampFloors(spec, s, y = NaN, pad = 1) {
  if (!s || s[0] === 'a' || s[0] === 'h') return null;
  const H = egFeetY(spec, y);
  const ys = (spec?.fl ?? []).filter((f) => egOneStorey(f.y ?? 0, H) && onPiece(f, s[1], s[2], pad)).map((f) => f.y ?? 0);
  return ys.length ? ys : null;
}
export const egWallFallenZ = (spec, wokeAt, now) => (spec.variant === 'fallingwall' && spec.walk && wokeAt > 0 ? spec.walk.z0 + Math.max(0, now - wokeAt - EG_WALL_FALL_AFTER_MS) * (EG_WALL_FALL_MPS / 1000) : -Infinity);
export const egWaystoneFor = (spec, z) => { let w = null; for (const s of spec.waystones ?? []) if (s.z <= z && (!w || s.z > w.z)) w = s; return w; };

export const EG_VENT_WARN_MS = 1000;
export const EG_VENT_FIRE_MS = 500;
export const EG_VENT_PCT = 0.2;
export function egVentAt(v, wokeAt, now) {
  if (!(wokeAt > 0) || now < wokeAt) return { st: 'quiet', at: 0, k: 0 };
  const t = now - wokeAt + v.phase, n = Math.floor(t / v.cycle), u = t - n * v.cycle;
  const fireAt = v.cycle - EG_VENT_FIRE_MS;
  const at = wokeAt - v.phase + n * v.cycle + fireAt;
  if (u >= fireAt) return { st: 'fire', at, k: (u - fireAt) / EG_VENT_FIRE_MS };
  if (u >= fireAt - EG_VENT_WARN_MS) return { st: 'warn', at, k: (u - (fireAt - EG_VENT_WARN_MS)) / EG_VENT_WARN_MS };
  return { st: 'quiet', at, k: 0 };
}
export const egInVent = (v, x, z) => Math.abs(z - v.z) <= v.d / 2 && Math.abs(x - v.x) <= v.halfW;

export const EG_TEXT = Object.freeze({
  name: 'Elite Breach',
  keyName: 'Weir Key',
  keyLine: "One of the Spire's portal keys, surrendered to the Kyn in 3E 398. Use it under open sky to open an Elite Breach.",
  cold: 'The key is cold. Go online to turn it.',
  sky: 'The key wants open sky.',
  near: 'Another breach stands near.',
  held: 'You hold a breach already.',
  shut: "The Spire's road is shut. Try again soon.",
  holds: Object.freeze({ busy: 'You cannot turn the key right now.', duel: 'You cannot open a breach in a duel.', siege: 'The wards of this battle hold the key cold.',
    enemies: 'You cannot open a breach with enemies nearby.', journey: 'You cannot open a breach while you travel.' }),
  water: 'The key will not turn in the water.',
  aboard: 'The key will not turn aboard a boat.',
  within: (place) => `You cannot open a breach within ${place}.`,
  room: 'There is no room for it here.',
  startHall: 'Hall 1',
  startRedoubt: (w, band) => `Redoubt ${w} - ${band}`,
  stake: (n) => `Weir Keys: ${n}. One will be staked.`,
  without: (names) => `Go without ${names}?`,
  questDue: 'A quest falls due before the breach can close.',
  notStart: (w) => `You have not taken Redoubt ${w} this season.`,
  wager: (names) => (names ? `The Wager: ${names}` : 'The Wager: none'),
  wagerDone: 'Done',
  wagerFamily: 'The Wager takes one decree from each family.',
  wagerFull: 'The Wager takes three decrees at most.',
  plaqueSub: 'The Battlespire',
  company: (opener) => `${opener}'s company`,
  sight: 'an Elite Breach',
  rust: 'The key turns to rust.',
  noKeys: 'You hold no Weir Key.',
  guest: 'Sign in to open an Elite Breach.',
  opening: 'The Weir Key turns. The Spire answers.',
  call: (opener) => `${opener} opens an Elite Breach.`,
  answer: (left) => `Answer the call: ${left}`,
  sealed: (left) => `The breach opens in ${left}.`,
  opens: 'The breach is open. Step through.',
  late: (opener) => `The breach has closed behind ${opener}'s company.`,
  outside: (opener) => `The breach answers only to ${opener}'s company.`,
  indoors: 'Answer from open ground.',
  gather: (k, n) => `${k} of ${n} here`,
  wakes: 'The hall wakes.',
  door: 'The way down opens.',
  pulled: 'The Spire pulls you down.',
  count: (left) => `The count: ${left}`,
  torn: 'The Covenant tears the breach shut.',
  falls: (who) => `${who} falls.`,
  fallen: 'The Spire will not take you back.',
  castBack: 'The void casts you back.',
  redoubt: (w) => `Redoubt ${w}`,
  redoubtSub: (band) => band,
  rest: 'The Redoubt holds the count.',
  descend: 'The stair down opens.',
  wayHome: 'The way home',
  walkHome: 'Walk home? The Redoubts you took are kept.',
  ended: 'The breach is over.',
  rehearsal: 'Rehearse: Halls 1-5, no key',
  rehearsalDone: 'The Rehearsal is over. The Spire waits for a key.',
  noSave: 'The Spire keeps no saves.',
  noMap: 'The Spire keeps no map.',
  noRest: 'You can rest only at a Redoubt.',
  noRecall: 'The Spire holds you.',
  noCompanions: 'Your companions cannot follow you into the Spire.',
});
