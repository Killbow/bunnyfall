// @ts-check
import { ladderPropK, ladderRockK, ladderDeep, ladderRung } from './mineLadder.js';
import { MINE_TIER_LAW, tierOfRegion, sealOpensFor } from './mineTiers.js';
import { mineLayout } from './mineLayout.js';
import { mineNextReset, mineIsCavern } from './mineResets.js';
import { contentOn } from '../../mods/contentOff.js';
import { ROCK_STAB_COST, ROCK_NOISE, rockDamage } from './mineRocks.js';
import { mineTraitKOf } from './mineTraits.js';
import { mineGasPockets, MINE_GAS } from './mineHazards.js';
import { mineSituationSpot, mineChartHalls, MINE_SIT, MINE_FIND_KINDS, MINE_SURVEYOR } from './mineSituations.js';
import { MINE_BIG, mineBigPayTier } from './mineBig.js';
import { gateHash } from '../gateLaw.js';
import { mineWidowFor, mineWidowKept, mineWidowAwake, mineDenAt, widowOp } from './mineWidowOps.js';
import { MINE_DRILL, MINE_ORE_RUNS, drillHopper, drillRunning, drillRuns, drillSecondsBetween, mineOreKey, oreRunsLeft } from './mineDrill.js';

/** @typedef {{ mine: number, reset: number, born: number, sealedUntil: number, stab: number[], cap: number[], warned: number[], weak: number[][][], walls: number[][], props: Array<{ s: number, c: number, w: number, wood: string, by: string }>, alarm?: number[], waves?: number, ticked?: number, drills?: import('./mineDrill.js').MineDrillState[], hauls?: number, oreWork?: Record<string, number>, lamps?: Array<{ s: number, c: number }>, rocks?: number[], reached?: number[], boss?: import('./mineWidowLaw.js').WidowState, blasts?: string[], sit?: { fix: number, until: number, took: string[], lead?: string, leadAt?: number, home?: number, lost?: number }, deep?: number, big?: { s: number, c: number, t: number, dead: number, took: string[] } }} MineState */

export const MINE_COST = Object.freeze({ strike: 0.6, weakMult: 1.5 });
export const MINE_PROP = Object.freeze({ cap: 4, fill: 6, capMax: 160 });
export const MINE_WOOD_STRENGTH = Object.freeze({ pine: 1, oak: 1.5, cherry: 1.75, teak: 2, mahogany: 2.25, ironwood: 3, ghostwood: 3 });
export const MINE_WARNINGS = Object.freeze([Object.freeze({ name: 'warn:dust', under: 50 }), Object.freeze({ name: 'warn:creak', under: 30 }), Object.freeze({ name: 'warn:rumble', under: 15 })]);
export const MINE_SEAL_S = 3600;
export const MINE_WEEK_S = 7 * 86400;
export const MINE_PROPS_MAX = 400;
export const MINE_ALARM = Object.freeze({ strike: 1, wave: 24, forgetPerMin: 6, first: 2, most: 5 });
export const MINE_STRAY = Object.freeze({ chance: 0.3, pair: 0.35 });
// the most creatures one wave calls, traits' extra ones included (one digit on the wire, eight stood at most: mineFoes.js)
export const MINE_WAVE_MAX = 8;
// BUNNYFALL (2026-12-12, mine traits batch B): an Abandoned dig's old shoring - the share of weak walls it stands on,
// the stability under which a section's rotten shoring gives way
// and the stability under which a section's rotten shoring gives way, each piece costing `drop` more
export const MINE_ROT = Object.freeze({ share: 0.6, under: 50, drop: 4 });
export const MINE_ROT_WOOD = 'rotten';

/**
 * @param {import('./mineLayout.js').MineLayout} layout
 * @param {number} nowS
 * @returns {MineState}
 */
export function createMineState(layout, nowS) {
  return {
    mine: layout.mineId, reset: layout.reset, born: nowS, sealedUntil: 0,
    stab: layout.sections.map(() => 100), cap: layout.sections.map(() => 100), warned: layout.sections.map(() => 0),
    weak: layout.sections.map((s) => s.chambers.map((c) => c.walls.map((w, k) => (w.weak ? k : -1)).filter((k) => k >= 0))),
    walls: layout.sections.map((s) => s.chambers.map((c) => c.walls.length)),
    // BUNNYFALL (2026-12-12, mine traits): an Orc-held mine's alarm starts part-way to a wave (mineTraits.js alarm0)
    props: oldShoring(layout), alarm: layout.sections.map(() => MINE_ALARM.wave * mineTraitKOf(layout.mineId, layout.reset).alarm0), waves: 0, ticked: nowS, drills: [], hauls: 0, lamps: [], oreWork: {},
    // BUNNYFALL (2026-12-03, deep caverns): each rock wall's hit points (none in a dome) and the halls anyone has reached
    rocks: (layout.rocks ?? []).map((r) => r.hp), reached: [],
    // BUNNYFALL (2026-12-03, cavern boss): Vaskarra asleep in a cavern's den (src/net/mine/mineWidowOps.js)
    ...(() => { const boss = mineWidowFor(layout); return boss ? { boss } : {}; })(),
  };
}

/**
 * BUNNYFALL (2026-12-12, mine traits batch B): an Abandoned dig's rotten shoring, on MINE_ROT.share of its weak walls.
 * @param {import('./mineLayout.js').MineLayout} layout
 */
function oldShoring(layout) {
  if (!mineTraitKOf(layout.mineId, layout.reset).rot) return [];
  /** @type {MineState['props']} */
  const out = [];
  layout.sections.forEach((sec, s) => sec.chambers.forEach((ch, c) => ch.walls.forEach((w, k) => {
    if (w.weak && gateHash(layout.mineId, layout.reset, 53, s, c, k) / 4294967296 < MINE_ROT.share) out.push({ s, c, w: k, wood: MINE_ROT_WOOD, by: '' });
  })));
  return out;
}

/**
 * BUNNYFALL (2026-12-12, mine traits batch B): section `s` fell under MINE_ROT.under - its rotten shoring gives way.
 * @param {MineState} st a copy @param {number} s @param {string[]} events
 */
function rotted(st, s, events) {
  const gone = st.stab[s] < MINE_ROT.under ? st.props.filter((p) => p.s === s && p.wood === MINE_ROT_WOOD).length : 0;
  if (!gone) return;
  st.props = st.props.filter((p) => !(p.s === s && p.wood === MINE_ROT_WOOD));
  st.stab[s] = Math.max(0, st.stab[s] - MINE_ROT.drop * gone);
  events.push(`rot:${s}`);
}

/**
 * BUNNYFALL (2026-12-03, cavern boss): while Vaskarra is awake the den is hers: no stray and no alarm wave is called
 * into it (her spiderlings take their place).
 * @param {MineState} st @param {string[]} events
 */
function denCalm(st, events) {
  // BUNNYFALL (2026-12-12, mine traits): in an Infested or Haunted mine a lit chamber gets no wave either (`ward`)
  if (mineTraitKOf(st.mine, st.reset).ward && st.lamps?.length) {
    const lit = new Set(st.lamps.map((l) => `wave:${l.s}:${l.c}:`));
    events = events.filter((e) => !e.startsWith('wave:') || !lit.has(e.slice(0, e.lastIndexOf(':') + 1)));
  }
  if (!mineWidowAwake(st)) return events;
  const d = mineDenAt(st);
  return d ? events.filter((e) => !e.startsWith(`stray:${d[0]}:${d[1]}:`) && !e.startsWith(`wave:${d[0]}:${d[1]}:`)) : events;
}

const copy = (/** @type {MineState} */ st) => ({ ...st, stab: [...st.stab], cap: [...st.cap], warned: [...st.warned], props: [...st.props], alarm: st.alarm ? [...st.alarm] : st.stab.map(() => 0), waves: st.waves ?? 0, drills: (st.drills ?? []).map((d) => ({ ...d })), hauls: st.hauls ?? 0, lamps: [...(st.lamps ?? [])], oreWork: { ...st.oreWork }, rocks: [...(st.rocks ?? [])], reached: [...(st.reached ?? [])], ...(st.sit ? { sit: { ...st.sit, took: [...st.sit.took] } } : {}), ...(st.big ? { big: { ...st.big, took: [...st.big.took] } } : {}) });

// BUNNYFALL (2026-12-03, deep caverns): a cavern's rocks (with the chamber each one's tunnel opens into, for the
// alarm's wave and the weak-wall wear) and its hall count.
const _rocks = new Map();
function cavernOf(/** @type {MineState} */ st) {
  const key = `${st.mine}:${st.reset}`;
  let r = _rocks.get(key);
  if (!r) {
    const L = mineLayout(st.mine, st.reset), at = new Map();
    L.sections.forEach((s, si) => s.chambers.forEach((c, ci) => at.set(c.id, [si, ci])));
    const rocks = (L.rocks ?? []).map((/** @type {any} */ q) => {
      const t = L.tunnels[q.tunnel], ends = [at.get(t?.to), at.get(t?.from)].filter((e) => e && e[0] === q.s);
      return { s: q.s, c: ends[0]?.[1] ?? 0, seal: q.seal ?? 0, hp: q.hp };
    });
    // BUNNYFALL (2026-12-12, mine situations): where its situation stands, and the halls its survey asks for
    r = { rocks, halls: (L.halls ?? []).length, sit: mineSituationSpot(L), chart: mineChartHalls(L) };
    _rocks.clear(); _rocks.set(key, r);
  }
  return r;
}

// BUNNYFALL (2026-12-12, depth tiers): what section `s`'s tier adds (mineTiers.js); a dome is all Upper
// (from the state's own section count, so no plan is built on every word)
const tierLaw = (/** @type {MineState} */ st, /** @type {number} */ s) => MINE_TIER_LAW[mineIsCavern(st.reset) ? tierOfRegion(s, st.stab.length) : 0];

const _holes = new Map();
function holesOf(/** @type {MineState} */ st) {
  const key = `${st.mine}:${st.reset}`;
  let h = _holes.get(key);
  if (!h) { h = mineLayout(st.mine, st.reset).sections.map((s) => s.chambers.map((c) => c.holes)); _holes.clear(); _holes.set(key, h); }
  return h;
}

function noise(/** @type {MineState} */ st, /** @type {number} */ s, /** @type {number} */ c, /** @type {number} */ amount, /** @type {string[]} */ out) {
  const alarm = /** @type {number[]} */ (st.alarm), k = mineTraitKOf(st.mine, st.reset);
  alarm[s] += amount * k.alarm;
  while (alarm[s] >= MINE_ALARM.wave) {
    alarm[s] -= MINE_ALARM.wave;
    st.waves = (st.waves ?? 0) + 1;
    out.push(`wave:${s}:${c}:${Math.min(MINE_WAVE_MAX, k.wave + tierLaw(st, s).wave + Math.min(MINE_ALARM.most, MINE_ALARM.first + Math.floor((st.waves - 1) / 2)))}`);
    // BUNNYFALL (2026-12-12, something big wakes): a wave in the Deep counts 1, in the Abyss 2 (mineBig.js)
    const t = mineIsCavern(st.reset) ? tierOfRegion(s, st.stab.length) : 0;
    if (t > 0 && contentOn('mineBigWakes')) {
      st.deep = (st.deep ?? 0) + t;
      if (!st.big && st.deep >= MINE_BIG.wakeAt) { st.big = { s, c, t, dead: 0, took: [] }; out.push(`big:${s}:${c}:${t}`); }
    }
  }
}
// BUNNYFALL (2026-12-12, depth tiers): the rocks' hit points, a newer plan's extra rocks (kept last) at their full
// hit points, so a state saved under an older plan still answers for every rock
function rocksOf(/** @type {MineState} */ st) {
  const have = st.rocks ?? [], L = cavernOf(st).rocks;
  return have.length >= L.length ? have : [...have, ...L.slice(have.length).map((q) => q.hp)];
}
const valid = (/** @type {any} */ st, /** @type {any} */ s, /** @type {any} */ c) => Number.isSafeInteger(s) && Number.isSafeInteger(c) && s >= 0 && s < st.stab.length && c >= 0 && c < st.weak[s].length;
const propped = (/** @type {MineState} */ st, /** @type {number} */ s, /** @type {number} */ c, /** @type {number} */ w) => st.props.some((p) => p.s === s && p.c === c && p.w === w);

// BUNNYFALL (2026-12-12, mine traits): a Brittle mine wears faster, a Settled one slower (mineTraits.js wear)
const rockWear = (/** @type {MineState} */ st, /** @type {number} */ s, /** @type {number} */ c) =>
  mineTraitKOf(st.mine, st.reset).wear * tierLaw(st, s).wear * MINE_COST.weakMult ** st.weak[s][c].filter((w) => !propped(st, s, c, w)).length;

function warningsOf(/** @type {number} */ level, /** @type {number} */ to) {
  const events = [];
  let at = level;
  MINE_WARNINGS.forEach(({ name, under }, i) => { if (to < under && at <= i) { events.push(name); at = i + 1; } });
  while (at > 0 && to >= MINE_WARNINGS[at - 1].under) at--;
  return { events, at };
}

/** The seconds of the Society drill's run (it runs MINE_SIT.drillS up to `sit.until`) between `fromS` and `toS`. */
export const drillHumS = (/** @type {{ until: number } | undefined} */ sit, /** @type {number} */ fromS, /** @type {number} */ toS) =>
  (sit && sit.until > 0 ? Math.max(0, Math.min(toS, sit.until) - Math.max(fromS, sit.until - MINE_SIT.drillS)) : 0);

const turnedOver = (/** @type {MineState} */ st, /** @type {number} */ nowS) => createMineState(mineLayout(st.mine, mineNextReset(st.reset, contentOn('deepCaverns'))), nowS);

/**
 * @param {MineState} state
 * @param {any} op
 * @param {number} nowS
 * @returns {{ state: MineState, events: string[], error?: string, haul?: { s: number, c: number, k: number, ore: string, n: number, by: string, seq: number }, paid?: string[], find?: { k: number, d: number, by: string } }}
 */
export function stepMine(state, op, nowS) {
  const none = (/** @type {string} */ error) => ({ state, events: [], error });
  if (op?.op === 'tick') {
    if (state.sealedUntil > 0 ? nowS >= state.sealedUntil : nowS >= state.born + MINE_WEEK_S) return { state: turnedOver(state, nowS), events: ['reset'] };
    if (state.sealedUntil > 0) return { state, events: [] };
    const st = copy(state), mins = Math.max(0, nowS - (state.ticked ?? nowS)) / 60, events = [];
    st.ticked = nowS;
    { const boss = mineWidowKept(st, mineLayout(st.mine, st.reset)); if (boss) st.boss = boss; else delete st.boss; }
    const tk = mineTraitKOf(st.mine, st.reset);
    st.alarm = /** @type {number[]} */ (st.alarm).map((a) => Math.max(0, a - MINE_ALARM.forgetPerMin * tk.forget * mins));
    const from = state.ticked ?? nowS, worn = new Set();
    const oreWork = /** @type {Record<string, number>} */ (st.oreWork);
    let depleted = false;
    if (Array.isArray(op.here)) for (const d of /** @type {any[]} */ (st.drills)) if (d.until > nowS && !op.here.includes(d.by)) d.until = Math.max(d.from, nowS);
    for (const d of /** @type {any[]} */ (st.drills)) {
      const secs = drillSecondsBetween(d, from, nowS);
      if (secs <= 0) continue;
      noise(st, d.s, d.c, MINE_DRILL.noisePerS * secs, events);
      const key = mineOreKey(d.s, d.c, d.k);
      const runs = drillRuns(d, nowS) - drillRuns(d, from);
      if (runs > 0 && oreRunsLeft(oreWork, key) > 0) {
        oreWork[key] = Math.min(MINE_ORE_RUNS, (oreWork[key] ?? 0) + runs);
        depleted ||= oreWork[key] === MINE_ORE_RUNS;
      }
      st.stab[d.s] = Math.max(0, st.stab[d.s] - MINE_DRILL.wearPerS * secs * rockWear(st, d.s, d.c));
      worn.add(d.s);
    }
    for (const s of worn) {
      rotted(st, s, events);
      const w = warningsOf(st.warned[s], st.stab[s]);
      st.warned[s] = w.at;
      events.push(...w.events);
      if (st.stab[s] <= 0) { st.sealedUntil = nowS + MINE_SEAL_S; return { state: st, events: [...events.filter((e) => !e.startsWith('wave:')), 'collapse'] }; }
    }
    if (depleted) events.push('ore-depleted');
    // BUNNYFALL (2026-12-12, mine situations): the old Society drill, running, keeps calling the crowds -
    // MINE_SIT.drillTickAlarm a minute, by the share of its run since the last tick. The relay ticks before every word
    // as well as once a minute, so a flat amount a tick called a wave on every press, strike or hello while it ran.
    { const spot = cavernOf(st).sit, hum = drillHumS(st.sit, from, nowS); if (spot?.kind === 'societyDrill' && hum > 0) { noise(st, spot.s, spot.c, (MINE_SIT.drillTickAlarm * hum) / 60, events); events.push('sit:hum'); } }
    const stray = Math.min(1, MINE_STRAY.chance * tk.stray);
    if (op.present && Number(op.roll) < stray) {
      const slots = st.walls.flatMap((cs, s) => cs.map((_, c) => [s, c]));
      const [s, c] = slots[Math.min(slots.length - 1, Math.floor(Math.max(0, Number(op.pick) || 0) * slots.length))];
      if (!/** @type {any[]} */ (st.lamps).some((l) => l.s === s && l.c === c)) events.push(`stray:${s}:${c}:${(Number(op.roll) < stray * MINE_STRAY.pair ? 2 : 1) + tierLaw(st, s).stray}`);
    }
    return { state: st, events: denCalm(st, events) };
  }
  if (op?.op === 'den' || op?.op === 'widow' || op?.op === 'bp') return widowOp(state, op, none);
  if (op?.op === 'smash' || op?.op === 'reach') return state.sealedUntil > 0 ? none('sealed') : op.op === 'smash' ? smashOp(state, op, nowS, none) : reachOp(state, op, none);
  if (op?.op === 'blast') return state.sealedUntil > 0 ? none('sealed') : blastOp(state, op, nowS, none);
  if (op?.op === 'sit') return state.sealedUntil > 0 ? none('sealed') : sitOp(state, op, nowS, none);
  if (op?.op === 'big') return bigOp(state, op, none);
  if (!['strike', 'prop', 'drill', 'take', 'stop', 'lamp'].includes(op?.op)) return none('bad');
  if (state.sealedUntil > 0) return none('sealed');
  const { s, c } = op;
  if (!valid(state, s, c)) return none('bad');
  if (op.op === 'drill' || op.op === 'take' || op.op === 'stop') return drillOp(state, op, nowS, none);
  if (op.op === 'lamp') {
    if ((state.lamps ?? []).some((l) => l.s === s && l.c === c)) return none('lit');
    const st = copy(state);
    /** @type {any[]} */ (st.lamps).push({ s, c });
    return { state: st, events: [`lamp:${s}:${c}`] };
  }
  const st = copy(state), waveEvents = [];
  if (op.op === 'strike') {
    st.stab[s] = Math.max(0, st.stab[s] - MINE_COST.strike * rockWear(st, s, c));
    noise(st, s, c, MINE_ALARM.strike, waveEvents);
  } else {
    const strength = MINE_WOOD_STRENGTH[/** @type {keyof typeof MINE_WOOD_STRENGTH} */ (op.wood)];
    if (typeof op.wood !== 'string' || !strength) return none('wood');
    const walls = state.walls[s][c];
    if (!Number.isSafeInteger(op.w) || op.w < 0 || op.w >= walls) return none('bad');
    // BUNNYFALL (2026-12-12, mine traits batch B): rotten old shoring may be replaced with a sound plank
    if (st.props.some((p) => p.s === s && p.c === c && p.w === op.w && p.wood === MINE_ROT_WOOD)) st.props = st.props.filter((p) => !(p.s === s && p.c === c && p.w === op.w));
    if (propped(st, s, c, op.w)) return none('taken');
    if (st.props.filter((p) => p.wood !== MINE_ROT_WOOD).length >= MINE_PROPS_MAX) return none('full');
    // BUNNYFALL (2026-12-04, kit ladder): Iron braces (the setter's rung, `mk`) make a plank shore 1.5x
    // BUNNYFALL (2026-12-12, mine traits): a plank shores less in a Brittle mine (mineTraits.js prop)
    const k = strength * (st.weak[s][c].includes(op.w) ? 2 : 1) * ladderPropK(op.mk) * mineTraitKOf(st.mine, st.reset).prop;
    st.cap[s] = Math.min(MINE_PROP.capMax, st.cap[s] + MINE_PROP.cap * k);
    st.stab[s] = Math.min(st.cap[s], st.stab[s] + MINE_PROP.fill * k);
    st.props.push({ s, c, w: op.w, wood: op.wood, by: String(op.by ?? '').slice(0, 64) });
  }
  const rot = /** @type {string[]} */ ([]);
  rotted(st, s, rot);
  const w = warningsOf(st.warned[s], st.stab[s]);
  st.warned[s] = w.at;
  const events = [...rot, ...w.events];
  if (st.stab[s] <= 0) { st.sealedUntil = nowS + MINE_SEAL_S; events.push('collapse'); }
  else events.push(...waveEvents);
  return { state: st, events: denCalm(st, events) };
}

/**
 * @param {MineState} state
 * @param {any} op
 * @param {number} nowS
 * @param {(e: string) => any} none
 */
function drillOp(state, op, nowS, none) {
  const { s, c } = op, by = String(op.by ?? '').slice(0, 64);
  const hole = holesOf(state)[s]?.[c]?.[op.k];
  if (!Number.isSafeInteger(op.k) || !hole || !by) return none('bad');
  const st = copy(state), drills = /** @type {import('./mineDrill.js').MineDrillState[]} */ (st.drills);
  const live = (/** @type {any} */ d) => drillRunning(d, nowS) || drillHopper(d, nowS) > 0;
  st.drills = drills.filter((d) => live(d));
  const here = /** @type {any[]} */ (st.drills).find((d) => d.s === s && d.c === c && d.k === op.k);
  if (op.op === 'drill') {
    const remaining = oreRunsLeft(st.oreWork, mineOreKey(s, c, op.k));
    if (remaining <= 0) return none('depleted');
    if (here) return none('taken');
    if (/** @type {any[]} */ (st.drills).some((d) => d.by === by)) return none('one-each');
    if (/** @type {any[]} */ (st.drills).length >= MINE_DRILL.most) return none('full');
    const crew = Array.isArray(op.crew) ? [...new Set(op.crew.filter((/** @type {any} */ x) => typeof x === 'string' && x && x.length <= 64 && x !== by))].slice(0, MINE_DRILL.crewMax) : [];
    /** @type {any[]} */ (st.drills).push({ s, c, k: op.k, by, crew, from: nowS, until: nowS + remaining * MINE_DRILL.perOreS, took: 0, rich: Math.max(1, Math.min(3, hole.rich | 0)), ...(ladderDeep(op.mk) ? { dh: 1 } : {}) });
    return { state: st, events: [`drill:${s}:${c}:${op.k}`] };
  }
  if (!here) return none('no-drill');
  if (op.op === 'stop') return here.by === by ? stopped(st, here, hole, nowS, by) : none('not-yours');
  if (here.by !== by && !(here.crew ?? []).includes(by)) return none('not-yours');
  const n = drillHopper(here, nowS);
  if (n <= 0) return none('empty');
  here.took += n;
  st.hauls = (st.hauls ?? 0) + 1;
  if (!drillRunning(here, nowS)) st.drills = /** @type {any[]} */ (st.drills).filter((d) => d !== here);
  return { state: st, events: [], haul: { s, c, k: op.k, ore: hole.ore, n, by, seq: st.hauls } };
}

/**
 * BUNNYFALL (2026-12-09): a drill taken up by its setter before its shift ends. It stops now and leaves the mine; the
 * whole runs it made are hauled from its hopper to the setter (the cycle's own rule, as when a setter leaves the mine:
 * the run under way is lost, the fuel is spent) and the runs it never reached stay in the seam. Only the setter takes
 * a drill up; a crewman still only empties the hopper. Once taken up there is no drill to stop or empty again.
 * @param {MineState} st a copy, the drill `here` in it @param {import('./mineDrill.js').MineDrillState} here
 * @param {{ ore: string }} hole @param {number} nowS @param {string} by the setter
 */
function stopped(st, here, hole, nowS, by) {
  // the runs since the last tick, kept against the seam as the tick would (the relay ticks before every word, so there
  // it is none): a drill gone from the mine is never ticked again
  const key = mineOreKey(here.s, here.c, here.k), work = /** @type {Record<string, number>} */ (st.oreWork);
  const runs = drillRuns(here, nowS) - drillRuns(here, Math.min(nowS, st.ticked ?? nowS));
  if (runs > 0 && oreRunsLeft(work, key) > 0) work[key] = Math.min(MINE_ORE_RUNS, (work[key] ?? 0) + runs);
  const n = drillHopper(here, nowS);
  st.drills = /** @type {any[]} */ (st.drills).filter((d) => d !== here);
  if (n <= 0) return { state: st, events: [] };
  st.hauls = (st.hauls ?? 0) + 1;
  return { state: st, events: [], haul: { s: here.s, c: here.c, k: here.k, ore: hole.ore, n, by, seq: st.hauls } };
}

/**
 * BUNNYFALL (2026-12-03, deep caverns): a melee hit on rock wall `op.r` with a weapon of material `op.m`.
 * @param {MineState} state
 * @param {any} op
 * @param {number} nowS
 * @param {(e: string) => any} none
 */
function smashOp(state, op, nowS, none) {
  const rocks = rocksOf(state), r = op.r;
  if (!Number.isSafeInteger(r) || r < 0 || r >= rocks.length) return none('no-rock');
  if (rocks[r] <= 0) return none('broken');
  const where = cavernOf(state).rocks[r];
  if (!where || where.s >= state.stab.length) return none('no-rock');
  const { s, c } = where;
  // BUNNYFALL (2026-12-12, depth tiers): a Society seal opens at once for a miner with its tier's rung, then for
  // everyone; nobody else can wear it down (mineTiers.js)
  if (where.seal) {
    if (!sealOpensFor(where.seal, ladderRung(op.mk), contentOn('kitLadder'))) return none('seal');
    const st = copy(state);
    st.rocks = [...rocks];
    st.rocks[r] = 0;
    return { state: st, events: [`rock:${r}`, `seal:${r}:${where.seal}`] };
  }
  const st = copy(state), waves = /** @type {string[]} */ ([]);
  st.rocks = [...rocks];
  // BUNNYFALL (2026-12-04, kit ladder): Rockbreaker (the swinger's rung, `mk`) does 1.5x
  /** @type {number[]} */ (st.rocks)[r] = Math.max(0, rocks[r] - Math.round(rockDamage(op.m) * ladderRockK(op.mk)));
  st.stab[s] = Math.max(0, st.stab[s] - ROCK_STAB_COST * rockWear(st, s, c));
  noise(st, s, c, ROCK_NOISE, waves);
  const rot = /** @type {string[]} */ ([]);
  rotted(st, s, rot);
  const w = warningsOf(st.warned[s], st.stab[s]);
  st.warned[s] = w.at;
  const events = [...rot, ...w.events];
  if (/** @type {number[]} */ (st.rocks)[r] === 0) events.push(`rock:${r}`);
  if (st.stab[s] <= 0) { st.sealedUntil = nowS + MINE_SEAL_S; events.push('collapse'); }
  else events.push(...waves);
  return { state: st, events: denCalm(st, events) };
}

/**
 * BUNNYFALL (2026-12-12, mine traits batch B): fire went off in a Gassy cavern's pocket at chamber (s, c). Each pocket
 * goes up once a reset: the section loses MINE_GAS.stab (by the mine's wear), and every page hurts its own player there.
 * @param {MineState} state @param {any} op @param {number} nowS @param {(e: string) => any} none
 */
function blastOp(state, op, nowS, none) {
  const { s, c } = op;
  if (!valid(state, s, c)) return none('bad');
  if (!mineGasPockets(mineLayout(state.mine, state.reset)).some((p) => p.s === s && p.c === c)) return none('no-gas');
  if ((state.blasts ?? []).includes(`${s}:${c}`)) return none('spent');
  const st = copy(state);
  st.blasts = [...(state.blasts ?? []), `${s}:${c}`];
  // the trait's and the tier's wear, not the chamber's unshored walls: those multiply a strike's small cost, and on a
  // blast's they could bring a whole section down from full at once
  st.stab[s] = Math.max(0, st.stab[s] - MINE_GAS.stab * mineTraitKOf(st.mine, st.reset).wear * tierLaw(st, s).wear);
  const rot = /** @type {string[]} */ ([]);
  rotted(st, s, rot);
  const w = warningsOf(st.warned[s], st.stab[s]);
  st.warned[s] = w.at;
  const events = [`blast:${s}:${c}`, ...rot, ...w.events];
  if (st.stab[s] <= 0) { st.sealedUntil = nowS + MINE_SEAL_S; events.push('collapse'); }
  return { state: st, events };
}

/**
 * BUNNYFALL (2026-12-12, something big wakes): `slain`: a page saw what woke die (once); `take`: an account's share of
 * its kill, once - returned as `find` (the `beast` kind), which the relay signs for that socket.
 * @param {MineState} state @param {any} op @param {(e: string) => any} none
 */
function bigOp(state, op, none) {
  const big = state.big;
  if (!big) return none('no-big');
  if (op.a === 'slain') {
    if (big.dead) return { state, events: [] };
    const st = copy(state);
    st.big = { ...big, took: [...big.took], dead: 1 };
    return { state: st, events: ['big:dead'] };
  }
  if (op.a !== 'take') return none('bad');
  if (!big.dead) return none('alive');
  const by = typeof op.by === 'string' && op.by ? op.by.slice(0, 64) : '';
  if (!by) return none('guest');
  if (big.took.includes(by)) return none('took');
  if (big.took.length >= MINE_BIG.tookMax) return none('full');
  const st = copy(state);
  st.big = { ...big, took: [...big.took, by] };
  return { state: st, events: [], find: { k: MINE_FIND_KINDS.indexOf('beast'), d: mineBigPayTier(big.t), by } };
}

/**
 * BUNNYFALL (2026-12-12, mine situations): a press at the cavern's situation (mineSituations.js). `fix`: a plank into
 * the old Society drill (the page spent it); the last one starts its run, loud. `take`: an account's share of a find,
 * once a reset - the drill once its run is over, a geode at any time, the survey once every hall but the den is reached.
 * A share taken returns `find`, which the relay signs for that socket (mineFindReceipt.js).
 * @param {MineState} state @param {any} op @param {number} nowS @param {(e: string) => any} none
 */
function sitOp(state, op, nowS, none) {
  const spot = cavernOf(state).sit, sit = state.sit ?? { fix: 0, until: 0, took: [] };
  if (!spot || spot.kind === 'rivals') return none('no-sit');
  if (spot.kind === 'surveyor' && op.a !== 'take') return surveyorOp(state, spot, sit, op, nowS, none);
  if (op.a === 'fix') {
    if (spot.kind !== 'societyDrill') return none('no-sit');
    if (sit.fix >= MINE_SIT.fixes) return none('mended');
    const st = copy(state), events = /** @type {string[]} */ ([]);
    st.sit = { ...sit, took: [...sit.took], fix: sit.fix + 1 };
    if (st.sit.fix === MINE_SIT.fixes) {
      st.sit.until = nowS + MINE_SIT.drillS;
      events.push('sit:run');
      noise(st, spot.s, spot.c, MINE_SIT.drillAlarm, events);
    } else events.push(`sit:fix:${st.sit.fix}`);
    return { state: st, events: denCalm(st, events) };
  }
  if (op.a !== 'take') return none('bad');
  const by = typeof op.by === 'string' && op.by ? op.by.slice(0, 64) : '';
  if (!by) return none('guest');
  if (sit.took.includes(by)) return none('took');
  if (sit.took.length >= MINE_SIT.tookMax) return none('full');
  if (spot.kind === 'societyDrill' && !(sit.until > 0 && nowS >= sit.until)) return none(sit.until > 0 ? 'running' : 'unmended');
  if (spot.kind === 'surveyor' && !sit.home) return none(sit.lost ? 'lost' : 'away');
  if (spot.kind === 'charting' && !cavernOf(state).chart.every((h) => (state.reached ?? []).includes(h))) return none('uncharted');
  const st = copy(state);
  st.sit = { ...sit, took: [...sit.took, by] };
  return { state: st, events: [`sit:took:${st.sit.took.length}`], find: { k: MINE_FIND_KINDS.indexOf(spot.kind), d: spot.d, by } };
}

/**
 * BUNNYFALL (2026-12-12, surveyor escort): the trapped surveyor's presses. `fix`: a plank into the cave-in (noise each;
 * the last frees them, `sit:free`); `lead`: an account takes (or its page renews) the lead, which another may take once
 * it has gone MINE_SURVEYOR.staleS without word; `home`/`lost`: the leader's page says they reached the mouth or fell.
 * @param {MineState} state @param {any} spot @param {any} sit @param {any} op @param {number} nowS @param {(e: string) => any} none
 */
function surveyorOp(state, spot, sit, op, nowS, none) {
  if (sit.home || sit.lost) return none(sit.home ? 'home' : 'lost');
  const st = copy(state), events = /** @type {string[]} */ ([]);
  if (op.a === 'fix') {
    if (sit.fix >= MINE_SIT.fixes) return none('freed');
    st.sit = { ...sit, took: [...sit.took], fix: sit.fix + 1 };
    events.push(st.sit.fix === MINE_SIT.fixes ? 'sit:free' : `sit:fix:${st.sit.fix}`);
    noise(st, spot.s, spot.c, MINE_SURVEYOR.digAlarm, events);
    return { state: st, events: denCalm(st, events) };
  }
  const by = typeof op.by === 'string' && op.by ? op.by.slice(0, 64) : '';
  if (!by) return none('guest');
  if (sit.fix < MINE_SIT.fixes) return none('buried');
  if (op.a === 'lead') {
    if (sit.lead && sit.lead !== by && nowS - (sit.leadAt ?? 0) < MINE_SURVEYOR.staleS) return none('led');
    st.sit = { ...sit, took: [...sit.took], lead: by, leadAt: nowS };
    return { state: st, events: sit.lead === by ? [] : ['sit:lead'] };
  }
  if (op.a !== 'home' && op.a !== 'lost') return none('bad');
  if (sit.lead !== by) return none('not-lead');
  st.sit = { ...sit, took: [...sit.took], [op.a]: 1 };
  return { state: st, events: [`sit:${op.a}`] };
}

/**
 * BUNNYFALL (2026-12-03, deep caverns): somebody reached hall `op.h` - its rope from the mouth is down for the reset.
 * @param {MineState} state
 * @param {any} op
 * @param {(e: string) => any} none
 */
function reachOp(state, op, none) {
  const h = op.h;
  if (!Number.isSafeInteger(h) || h < 0 || h >= cavernOf(state).halls) return none('no-hall');
  if ((state.reached ?? []).includes(h)) return { state, events: [] };
  const st = copy(state);
  st.reached = [.../** @type {number[]} */ (st.reached), h].sort((a, b) => a - b);
  // BUNNYFALL (2026-12-12, mine situations): rival prospectors set upon whoever first reaches their hall
  const sit = cavernOf(state).sit, events = [`hall:${h}`];
  if (sit?.kind === 'rivals' && sit.h === h) events.push(`rivals:${sit.s}:${sit.c}:${MINE_SIT.rivalsBase + tierLaw(st, sit.s).wave}`);
  return { state: st, events };
}
