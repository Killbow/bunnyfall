// @ts-check
import { EG_SPEC, EG_SEALED_MS, EG_GATHER_MS, EG_ARRIVE_MAX_MS, EG_CLOSING_FIGHT_MS, EG_CLOSING_SPAN_MS, EG_CLOSING_COUNT_MS, EG_REST_MS,
  EG_WAKE_RING_MS, EG_ABSENT_TRIAL_MS, EG_LAST_WORD_MS, EG_COUNT_CAP_MS, egHallOf, egCircleOfHall, egFirstHallOf, egStartHall, egTimes, egAdmits, egCountNew, egCountLeft, egCountRun, egCountHold,
  egInHall, egLocalX, egOnArrive, egAtDoor, egOnFight, egSpecDigest, egGeoOf, egSeed, egProclamationOf, egKeepOnFight, EG_VOID_Y, EG_CAST_BACK_LOSS, EG_CAST_BACK_FLOOR } from './egLaw.js';
import { EG_LATE_HALLS, EG_LATE_ARRIVE_MS, EG_TOLL_STEP, EG_TOLL_QUARTERS, EG_TOLL_WAIVE_MS, EG_TOLL_KINDS } from './egLaw.js';
import { egCountRedoubt, egRedoubtHold, egCountOver, EG_OPEN_ENDS } from './egLaw.js';
import { EG_ROLE, EG_FL, EG_GONE, EG_STATE_EVERY_MS, egFightNew, egFightBind, egCarry, egMovesOut, egHpOut, egBlowsStep, egHitBody, egGone, egHas, egSetFl, egBodiesOf, egBodyById, egHpTeam, egRaise, egWalk, egAim, egTethersOut, egMarksOut, egStruck, egMark, egUnmark, egMarkOf, egBodyAt } from './egBodies.js';
import { egStruckOff } from './egBodies.js';
import { EG_KIND, EG_LEGION_KINDS, EG_DIVER_WAIT_R, egIsleAhead, egAirY, egLegionStep, egLegionRaise, egWaveKinds, egWaveSize, egAddSlain, egSquad } from './egLegion.js';
import { egLegionRoom, egLegionCapOf, egEscortOf, egLurkerWake } from './egLegion.js';
import { egLegionSummon, egBinderBroken, egSpotted } from './egLegion.js';
import { egShieldTurns, egShieldSoak } from './egLegion.js';
import { EG_OBJ, egLordsWake, egLordsAwake, egLordsFell, egLordsOf, egObjBroken, egObjsOf, zoneOut, egStun, egZonesKeep, EG_ZONE_FIGHT_MS } from './egLords.js';
import { EG_SEAM, egLordsFight } from './egLords.js';
import { egLordsStand } from './egLords.js';
import { egPieceIn, egPolyEdgeDist } from './egShape.js';
import { egAsk, egVote, egAskResult, egAsksDue, egDecreesAsk, egDecreesChosen, egDecreeRanks, egDecreesInForce, egBargainDecree, egTideOf, egStratumAt, egStrataTo, egOffers, egPick, egPicksClose, egSurplus,
  egLoseNewest, egCacheDraw, egGive, egBuy, egVestigeX, egThreatX, egFadeOn, egMarkFoe, egRunOf, EG_CANTRIPS, EG_LUMEN_ADD, EG_LUMEN_RIFT } from './egRun.js';
import { egVOf, egRankOf, EG_MASTERIES, EG_AURA_EXTRA, EG_AURA_EXTRA_MAX, EG_DR_MAX } from './egVestige.js';
import { egHymnOf, EG_HYMN_MS } from './egVestige.js';
import { egResonance, egAccordMates, EG_STORM_N, EG_STORM_M, EG_FAR_M, EG_KINDLED_M, EG_WALL_X, EG_ECHO_Q } from './egVestige.js';
import { EG_M_ID, EG_SWEEP_M, EG_SPILL_M, EG_COUNTER_M } from './egVestige.js';
import { egSpirebridge } from './egVestige.js';
import { egEchoShare, egCompanyAt } from './egRun.js';
import { egBargainOpen, egFrayOf } from './egRun.js';
import { shDisc, shLane, egInShape } from './egShape.js';
import { egBlowNear } from './egFloor.js';
import { EG_ENGINES, EG_ENGINE_REACH_M, EG_ENGINE_CD_MS, EG_ENGINE_PCT, EG_ENGINE_TELL_MS, EG_ALCOVE_REACH_M, EG_NICHE_HEAL, EG_MIRROR_REACH_M, EG_MIRROR_LIT_R, EG_HAZARDS, egWispAt } from './egFragLaw.js';
import { EG_BODY_R } from './egSpanLaw.js';
import { EG_BALCONY_OUT_CM, EG_BALCONY_R_CM } from './egFragLaw.js';
import { egAnnalsNext, egAnnalsLordPage } from './egAnnals.js';
import { egFeatBits } from './egFeats.js';
import { arenaWeekOf } from '../arenaLaw.js';
import { EG_HERALD_TELL_MAX } from './egHerald.js';
import { orreryOf, orreryFresh, orreryJudge, orreryShortest, SD_STONES, SD_HOURS } from '../sdBrain.js';
import { BUCKET_DEPTH_X, GATE_HIT_HZ_MAX, HIT_KINDS,  dpsRef, clampLv } from '../gateBrain.js';
import { HIT_CAP_X, spendPurse } from '../gateBrain.js';
import { SAP_HEAL, SAP_FEEDS_MAX } from '../gateBrain.js';
import { EG_LORDS } from './egLaw.js';
import { egMoltenRim } from './egLaw.js';
import { egFightPieceAt } from './egLaw.js';
import { egLawOf, EG_BROKEN_LAW } from './egLaw.js';
import { egFairNew, egFairPose, egFairOk, EG_FAIR_WORDS, egFairRefuses, egFairCross, egRideHolds, egRideAt, egCrossMinMs, egFallenAt, egTrailAt, egFightFloorAt, EG_POSE_NEAR_MS, EG_SUPPORT_UP_M, EG_SUPPORT_DOWN_M, EG_TS_LAG_MAX_MS } from './egFair.js';
import { egCompanyTag, EG_SHARE_WHOLE, EG_MEASURES, EG_MEASURE_MAX } from './egReceipt.js';
import { judgePlace } from '../bossRef.js';
import { bodyStruck, bodySaid, bodyHealed, bodyLife } from '../bossBody.js';
import { egFightView, egGroundAt, egAirKeep, EG_STRIKE_PAD_M } from './egWalkGraph.js';
import { egByHeight, egFeetY, egBears } from './egWalkGraph.js';
import { egTallyWake, egTallyBlow, egTallyFall, egTallyHeal, egChartOf, egTalliesOf } from './egTally.js';
import { healRef } from '../gateBrain.js';
import { BRAIN_TICK_MS } from '../gateBrain.js';
import { EG_TRAIL_MS } from './egFair.js';
import { egTubeAtMouth } from './egFair.js';
import { egRouteAlong, egRouteAlongAt, egRouteRoad, egRouteRoadAt, egRouteAhead } from './egRoute.js';
import { egRouteOf } from './egRoute.js';
import { egRouteSolved, EG_WAIT_MAX } from './egSpanLaw.js';
import { egRouted } from './egRouteProof.js';
import { egFeetAt, EG_GROUND_UNDER_M } from './egWalkGraph.js';

export const EG_RIFT_TEAM_S = 36;
export const EG_SPRING_S = 30;
export const EG_ANCHOR_S = 4;
export const EG_GATE_TEAM_S = 12;
export const EG_STANDARD_S = 20;
export const EG_CHAIN_S = 4;
export const EG_HOLD_MS = 75_000;
export const EG_RELIC_MAX = 100;
export const EG_REL_LUMEN = 20;
export const EG_WINCH_MS = 60_000;
export const EG_SILENCE_MS = 3000;
export const EG_ENGINE_HOLD_MS = 45_000;
export const EG_PING_MS = 3000;
export const EG_HORN_FIRST_MS = 20_000;
export const EG_HORN_AGAIN_MS = 40_000;
export const EG_HORN_RING_M = 6;
export const EG_ASHFALL_EVERY_MS = 6000;
export const EG_HCACHE_REACH_M = 2.5;
export const EG_SCRIPTORIUM_MS = 30_000;
export const EG_VIGIL_NONE = Object.freeze(['proving', 'court', 'scriptorium', 'span', 'brink']);
export const egWaveEveryMs = (c) => Math.max(9000, 20_000 - 500 * (c - 1));
export const EG_MARCH_EVERY_MS = 12_000;
export const EG_GATE_HOLD_M = 20;
export const EG_ESCORT_EVERY_MS = 25_000;
export const EG_SQUAD_HOLD_MS = 30_000;
export const EG_SQUAD_RING_M = 6;
export const EG_LOCK_EVERY_MS = 15_000;
export const EG_ORRERY_REACH = SD_STONES.length * (SD_HOURS / 2);
export function egOrreryTurns(c) {
  const k = Math.max(0, Math.min(Math.floor((c - 1) / 5), (EG_ORRERY_REACH - 28) / 2));
  return { turnsMin: 16 + 2 * k, turnsMax: 28 + 2 * k };
}
export const EG_STILL_MS = 10_000;
export const egStillHolds = (spec) => !(spec.kind === 'scriptorium' || spec.kind === 'brink' || (spec.kind === 'rampart' && spec.variant === 'gauntlet') || (spec.kind === 'deepway' && (spec.spots?.chamber?.[0]?.obj ?? 0) === 1));
export const egRiftsFor = (n) => Math.max(3, Math.min(5, 2 + Math.ceil(n / 3)));
export { egLegionCap, EG_STANDING_MAX } from './egLegion.js';
export const EG_RESPITE_BUDGET_MS = 900_000;
export const EG_RESPITE_VALK_MS = 600_000;
export const EG_RESPITE_STEP_MS = 120_000;
export const EG_RESPITE_MIN_MS = 30_000;
export const EG_READY_MS = 3000;
export const EG_SURPLUS_MS = 300_000;
export const EG_SURPLUS_MAX = 3;
export const EG_GOLD_RUN_MS = 60_000;
export const EG_MEMENTO_REACH = 2;
export const EG_MEMENTO_PCT = 0.5;
export const EG_RD_RECALL_MS = 4500;
export const EG_RD_WINDOW_MS = 6000;
export const EG_TOUCH_M = 2.5;
export const EG_ACTIVE_SHARE = 1 / 8;
export const EG_ERRAND_STAND_MS = 1500;
export const EG_ERRAND_MARKS = Object.freeze(['rune', 'gem', 'isle', 'umbra', 'relic', 'stone', 'engine']);
export const EG_HUNT_AFTER_MS = 6000;
export const EG_HUNT_MARK_MS = 30_000;
export const EG_HUNT_RAISE = 2;
export const EG_HUNT_KINDS = Object.freeze(['yard', 'rampart', 'proving', 'athenaeum', 'court']);
export const EG_SHADOW_SIDE_M = 5;
export const EG_SHADOW_AHEAD_M = 6;
export const EG_SPAN_GROUND_PAD_M = 0.5;
export const EG_OATH_DR = Object.freeze([0.05, 0.10, 0.15]);
export const EG_FEATHER_CAST = Object.freeze([0.08, 0.06, 0.04]);
export const EG_IMMOVABLE_MS = 1000;
export const EG_IMMOVABLE_M = 0.2;
export const EG_IMMOVABLE_DR = 0.25;
export const EG_BASTION_M = 6;
export const EG_STEADFAST_M = 8;
export const EG_STEADFAST_N = 3;
export const EG_DRAIN_TICK_MS = 1000;
export const EG_WISP_AGAIN_MS = 6000;
export const EG_LIFELINE_UNDER = 0.3;
export const EG_LIFELINE_MS = 3000;
export const EG_LIFELINE_MIN = 0.05;
export const egLifelineMin = (lv) => EG_LIFELINE_MIN * healRef(clampLv(lv));
// Equal to EG_HEAL_SEND_MS in src/systems/eliteGates/egClient.js; the relay bundle does not carry the client.
export const EG_HEAL_WORD_MS = 1000;
export const EG_LIFELINE_LOOK_MS = EG_HEAL_WORD_MS + BRAIN_TICK_MS;
export const EG_HEAL_CAST_MS = 5000;
export const EG_FOE_NAMES = Object.freeze({ champion: 'The Kynreeve', lord: 'The Lord of the Court' });

const secs = (ms) => Math.max(0, Math.floor(ms / 1000));
const purseOf = (lv, now) => ({ lv, rate: GATE_HIT_HZ_MAX, rateAt: now, bucket: BUCKET_DEPTH_X * dpsRef(lv), bucketAt: now, clipped: 0, dealt: 0, bq: null, bqAt: 0, bqWho: [] });
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/** @param {ReturnType<typeof import('../wire.js').validEgOpenTell>} t */
export function egBreachNew(t) {
  return {
    v: 2, b: t.b, ez: t.ez, s: t.s, o: t.o, ew: t.ew, rh: t.rh, seed: t.seed >>> 0, egv: EG_SPEC, op: t.op, site: t.site,
    wg: Array.isArray(t.wg) ? t.wg.slice(0, 3) : [], pr: t.pr ?? egProclamationOf(arenaWeekOf(t.op / 1000)),
    co: t.co.map(([sub, name, n]) => ({ sub, name, n })),
    /** @type {Record<string, any>} */
    mem: {},
    h: 0, sg: 'wait', sa: t.op, su: t.op + EG_SEALED_MS, hw: 0, dn: 0, pulledAt: 0, gatherAt: 0, cleared: 0, rdAt: 0,
    wk: 0, cnt: egCountNew(), rd: 0, end: null, endAt: 0,
    dc: [], bargainDc: [], next: null, asks: [], tide: null, strata: [],
    resp: EG_RESPITE_BUDGET_MS, sur: 0, surAcc: 0, gold: 0, covenant: 0, warned: 0,
    cache: null, mementos: [], log: [],
    /** @type {any} */
    F: null,
    /** @type {any[]} */
    owe: [],
    /** @type {string[]} */
    zs: [],
    lastStateAt: 0,
  };
}
const clockRec = (B) => ({ openedAt: B.op, wokeAt: B.wk, endAt: B.endAt, why: B.end });
const living = (B) => Object.entries(B.mem).filter(([, m]) => m.in && m.alive && !m.home);
export const egPosedHere = (B) => living(B).filter(([, m]) => m.pose?.h === B.h).map(([sub, m]) => ({ sub, x: m.pose.x, z: m.pose.z }));
const memberName = (B, sub) => B.mem[sub]?.name ?? B.co.find((c) => c.sub === sub)?.name ?? '';
export const egGeo = (B) => egGeoOf(egDecreesInForce(B));
const specOf = (B) => { const spec = egHallOf(B.seed, B.h, egGeo(B), B.egv); if (B.F) egFightBind(B.F, egFightView(spec)); return spec; };
const fairKey = (B, m) => `${B.h}:${m.falls ?? 0}`;
const fairOfMember = (B, sub) => { const m = B.mem[sub], A = m?.fair; return A && A.k === fairKey(B, m) ? A : null; };
const fairOf = (B, sub) => B.mem[sub]?.hereH === B.h && egFairOk(fairOfMember(B, sub));
function doorOpener(B, spec, inHall) {
  const at = inHall.filter((b) => egAtDoor(spec, b.x, b.z, b.y) && B.mem[b.sub]?.hereH === B.h);
  const fair = at.find((b) => fairOf(B, b.sub));
  if (fair || !at.length) return fair ?? null;
  if (!(B.fwake > 0 && B.hw > 0 && B.hw < B.fwake)) return null;
  const A = fairOfMember(B, at[0].sub);
  if (A) A.wake = 1;
  return at[0];
}
function doorWord(B, spec, inHall, out) {
  for (const b of inHall) {
    const m = B.mem[b.sub];
    if (!m || m.hereH !== B.h || m.downH === B.h || m.fairSaid === B.h || !egAtDoor(spec, b.x, b.z, b.y) || fairOf(B, b.sub)) continue;
    const A = fairOfMember(B, b.sub);
    m.fairSaid = B.h;
    out.push({ k: 'efair', w: A && A.brk > 0 && EG_FAIR_WORDS.includes(A.why) ? A.why : 'blind', to: b.sub });
  }
}
export function egFairWoke(B, now) { if (B && !B.end) B.fwake = now; }

export function egAdmitWord(B, sub, now) {
  if (!B.co.some((c) => c.sub === sub)) return 'the breach answers only to its company';
  if (B.end) return 'the breach is closed';
  const m = B.mem[sub];
  if (m?.forsaken) return 'you have fallen';
  if (m?.home) return 'you went home';
  if (m?.in) return null;
  return egAdmits(clockRec(B), now) ? null : 'the breach is closed';
}
export function egEnter(B, sub, ez, lv, now) {
  const no = egAdmitWord(B, sub, now);
  if (no) return no;
  if (B.mem[sub]?.in) { B.mem[sub].seenAt = now; return null; }
  if (B.zs.includes(ez)) return 'the order is spent';
  B.zs = [...B.zs, ez].slice(-64);
  const c = B.co.find((x) => x.sub === sub);
  if (!B.mem[sub]) B.mem[sub] = { name: c.name, n: c.n, in: 1, lv: clampLv(lv), alive: 1, home: 0, fellAt: 0, falls: 0, recall: B.rh ? 0 : 1, wit: 0, forsaken: 0, hereH: 0, downH: 0, dh: 0, dc: 0, act: 0, seenAt: now,
    vs: [], mast: -1, shards: 0, tonics: 0, cant: [], lumen: 0, rel: [], kinds: [0, 0, 0], offer: null, picks: 0, newestV: null, bequest: null, x: 0, ...purseOf(clampLv(lv), now) };
  else B.mem[sub].seenAt = now;
  return null;
}

const countWord = (B, now) => ({ cl: Math.round(B.cnt.at > 0 ? B.cnt.left : egCountLeft(B.cnt, now)), ca: B.cnt.at });
export const egTubeMouthOf = (B) => (B.tm && B.hw > 0 && B.tm.hw === B.hw ? B.tm.at : 0);
export const egStageWord = (B, now) => { const tm = egTubeMouthOf(B); return { k: 'sg', h: B.h, sg: B.sg, sa: B.sa, su: B.su, ...countWord(B, now), hw: B.hw, dn: B.dn, ...(tm ? { tm } : {}) }; };
function tubeSaid(B, now, out) {
  if (!B.tm || B.tm.said || !egTubeMouthOf(B)) return;
  B.tm.said = 1;
  out.push(egStageWord(B, now));
}
export const egCompanyOf = (B) => B.co.map((c) => { const m = B.mem[c.sub]; return [c.sub, c.name, c.n, m ? m.alive : 1, m?.home ? 1 : 0, m?.in ? 1 : 0, m?.wit ? 1 : 0, m?.forsaken ? 1 : 0, m?.falls ?? 0, m ? m.recall : B.rh ? 0 : 1, m && B.h > 0 && m.hereH === B.h ? 1 : 0]; });
export const egNextOf = (B) => (B.sg === 'rest' && B.next?.c === egCircleOfHall(B.h) + 1 ? (B.next.dc ?? []).map((p) => [...p]) : []);
export function egStateOf(B, now) {
  const spec = B.h > 0 ? specOf(B) : null;
  return { ...egStageWord(B, now), k: 'st', b: B.b, seed: B.seed, egv: B.egv, op: B.op, wk: B.wk, co: egCompanyOf(B), rd: B.rd, rh: B.rh,
    dg: spec ? egSpecDigest(spec) : 0, end: B.end,
    dc: egDecreesInForce(B), pr: B.pr ?? '', wg: [...(B.wg ?? [])], td: B.tide ?? '', sr: [...(B.strata ?? [])], geo: egGeo(B),
    ms: Object.entries(B.mem).filter(([, m]) => m.in).map(([sub, m]) => egRunOf(sub, m)),
    ca2: B.cache ? B.cache.k : '', mm: B.mementos.map((q) => [q.s, q.h, Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100, q.by ?? '']),
    rp: Math.round(B.resp), sp: B.sur, as: (B.asks ?? []).map((a) => [a.q, [...a.o], a.until]),
    nx: egNextOf(B),
    ds: egTalliesOf(B),
    ...(B.site ? { site: B.site } : {}) };
}
export function egFightStateOf(B, now = Date.now()) { return B.F ? EG_SEAM.stateOf(egLordsFight(B.F, null, {}, now)) : null; }

const local = (spec, b) => (b && egInHall(spec, b.sx, b.z) ? { sub: b.sub, x: egLocalX(spec, b.sx), z: b.z, ...(Number.isFinite(b.y) ? { y: b.y } : {}) } : null);

function owe(B, sub, claims) { B.owe.push({ sub, claims: { b: B.b, s: sub, z: B.ez, ...claims } }); }
const companyOf = (B) => { const E = entrants(B).map(([sub]) => sub); return egCompanyTag(E.length ? E : [B.s]); };
function oweEnd(B, sub, why, now) {
  const m = B.mem[sub];
  if (m?.x) return;
  if (m) m.x = 1;
  const good = EG_OPEN_ENDS.includes(why);
  owe(B, sub, { q: 'x', h: B.cleared, t: B.wk ? secs(now - B.wk) : 0, n: Object.values(B.mem).filter((x) => x.in).length, ew: B.ew, l: m?.lv ?? 1, why,
    ...(good && m?.rel?.length ? { rl: m.rel.slice(0, 64) } : {}), fl: m?.falls ?? 0, ...(B.rh ? { rh: 1 } : {}),
    ...(B.wg?.length ? { wg: [...B.wg] } : {}), ...(m?.pages ? { an: m.pages } : {}),
    ...(B.cleared > 0 ? { td: B.td ?? 0 } : {}), co: companyOf(B), ...(!(B.rd > 0) && !B.rh && (B.end || !living(B).length) ? { nr: 1 } : {}) });
}
/**
 * @param {any} m
 * @param {any} A
 */
function measureFold(m, A) {
  if (!m || !A || A.mzd || !(A.span > 0)) return;
  A.mzd = 1;
  const z = (m.mz ??= new Array(EG_MEASURES).fill(0));
  if (A.cross > 0) {
    z[0]++;
    if (A.cmin > 0) { const pct = Math.round((100 * A.cross) / A.cmin); z[1] = z[1] > 0 ? Math.min(z[1], pct) : pct; }
    if (A.wake) z[5]++;
  }
  z[2] = Math.max(z[2], Math.round(100 * (A.cross > 0 ? A.cblind : A.blind / A.span)));
  z[3] += A.brks; z[4] = Math.max(z[4], A.fast);
}
function measuresOut(m) {
  const z = (m.mz ?? new Array(EG_MEASURES).fill(0)).map((n) => Math.max(0, Math.min(EG_MEASURE_MAX, Math.round(n))));
  m.mz = null;
  return z;
}
function clearHall(B, now) {
  if (B.h <= B.cleared) return;
  B.cleared = B.h;
  B.td = B.wk ? secs(now - B.wk) : 0;
}
function heraldOwe(B, now, ev) {
  B.hn = (B.hn ?? 0) + 1;
  B.hq = [...(B.hq ?? []), { i: B.hn, at: now, ...ev }].slice(-EG_HERALD_TELL_MAX);
}
const entrants = (B) => B.co.map((c) => [c.sub, B.mem[c.sub]]).filter(([, m]) => m?.in);
const heraldCompany = (B) => { const E = entrants(B), opener = E.some(([sub]) => sub === B.s); return { n: E.length, o: opener || !E.length ? B.o ?? '' : E[0][1].name ?? '' }; };

export function egFall(B, sub, now, out, at = null) {
  const m = B.mem[sub];
  if (!m || (!m.alive && !m.down) || m.home || B.end) return;
  if (m.down && !at && m.downAt?.h === B.h) at = { x: m.downAt.x, z: m.downAt.z };
  m.down = 0;
  m.alive = 0; m.fellAt = now; m.falls = (m.falls ?? 0) + 1; m.wit = 1; m.rel = [];
  const final = !(m.recall > 0) || m.falls >= 2;
  const last = !living(B).length;
  const where = at ?? (m.pose && m.pose.h === B.h ? m.pose : null);
  if (final) oweEnd(B, sub, 'fall', now);
  else if (where && !last) B.mementos.push({ s: sub, h: B.h, x: where.x, z: where.z, by: null });
  for (const q of B.mementos) if (q.by === sub) { q.by = null; if (at) { q.x = at.x; q.z = at.z; q.h = B.h; } }
  if (B.F) B.F.fellThisHall = (B.F.fellThisHall ?? 0) + 1;
  if (B.F) EG_SEAM.join(egLordsFight(B.F, null, {}, now), sub, m.name, m.lv, now, null, { admits: false });
  egTallyFall(B.F, sub);
  B.log.push({ h: B.h, fall: m.name });
  out.push({ k: 'fall', s: sub, n: m.name, at: now, fin: final || last ? 1 : 0 }, { k: 'co', co: egCompanyOf(B) });
}
export const EG_DOWN_MS = 60_000;
// RESURRECT_REACH (src/magic/resurrect.js) is 6 m; the rest allows pose lag. EG_REZ_PCT is RESURRECT_HEALTH_PCT.
export const EG_REZ_REACH_M = 10;
export const EG_REZ_PCT = 0.3;
export function egLayDown(B, sub, now, out, at = null) {
  const m = B.mem[sub];
  if (!m || !m.alive || m.home || B.end) return;
  const where = at ?? (m.pose && m.pose.h === B.h ? m.pose : null);
  if ((B.sg !== 'trial' && B.sg !== 'closing') || !where || !living(B).some(([s]) => s !== sub)) { egFall(B, sub, now, out, at); return; }
  m.alive = 0; m.down = now; m.downAt = { h: B.h, x: where.x, z: where.z };
  out.push({ k: 'down', s: sub, n: m.name, until: now + EG_DOWN_MS }, { k: 'co', co: egCompanyOf(B) });
}
export function egRezMember(B, sub, to, now, out, at = null) {
  const c = B.mem[sub], m = B.mem[to];
  if (!c || !c.in || !c.alive || c.home || !m || !m.down || m.home || B.end || now - m.down >= EG_DOWN_MS || sub === to) return false;
  if (!at || m.downAt?.h !== B.h || Math.hypot(at.x - m.downAt.x, at.z - m.downAt.z) > EG_REZ_REACH_M) return false;
  m.alive = 1; m.down = 0; m.seenAt = now; m.hereH = B.h; delete m.bd;
  out.push({ k: 'rise', to, s: to, p: EG_REZ_PCT, x: m.downAt.x, z: m.downAt.z, h: B.h, by: c.name }, { k: 'co', co: egCompanyOf(B) }, { k: 'esay', w: 'rezzed', n: m.name, t: c.name });
  return true;
}
export function egForsake(B, sub, now, out) {
  const m = B.mem[sub];
  if (m?.down) egFall(B, sub, now, out, null);
  if (!m || m.alive || m.forsaken || B.end) return false;
  m.forsaken = 1; m.recall = 0;
  B.mementos = B.mementos.filter((q) => q.s !== sub);
  oweEnd(B, sub, 'forsake', now);
  out.push({ k: 'co', co: egCompanyOf(B) });
  return true;
}
function recall(B, sub, pct, at, now, out) {
  const m = B.mem[sub];
  if (!m || m.alive || m.down || m.forsaken || !(m.recall > 0)) return false;
  m.alive = 1; m.wit = 0; m.recall = 0; m.seenAt = now; m.roseH = B.h; m.hereH = B.h;
  egLoseNewest(m);
  B.mementos = B.mementos.filter((q) => q.s !== sub);
  out.push({ k: 'rise', to: sub, s: sub, p: pct, x: at[0], z: at[1], h: B.h }, { k: 'co', co: egCompanyOf(B) }, { k: 'esay', w: 'recalled', n: m.name });
  return true;
}
export function egHome(B, sub, now, out) {
  const m = B.mem[sub];
  if (!m || !m.alive || m.home || B.end || B.sg !== 'rest' || now < B.rdAt + EG_RD_WINDOW_MS) return false;
  m.home = now;
  oweEnd(B, sub, 'home', now);
  out.push({ k: 'co', co: egCompanyOf(B) }, { k: 'esay', w: 'home', n: m.name });
  return true;
}
export function egEnd(B, why, now, out) {
  if (B.end) return;
  if (!(B.wk > 0) && !(why === 'empty' && B.called)) why = 'void';
  B.end = why; B.endAt = now; B.sg = 'end'; B.sa = now; B.su = 0;
  B.cnt = egCountHold(B.cnt, now);
  const dm = B.F && egLordsFell(B.F) ? egChartOf(B) : [];
  if (B.F) egGone(B.F, egBodiesOf(B.F, EG_ROLE.add), EG_GONE.crumbled, '', now, out);
  B.F = null;
  B.asks = [];
  for (const [sub, m] of Object.entries(B.mem)) if (m.in && !m.home && !m.x && (m.alive || !m.forsaken)) oweEnd(B, sub, m.alive ? why : (why === 'home' ? 'fall' : why), now);
  if (why === 'empty' && !B.mem[B.s]) oweEnd(B, B.s, 'empty', now);
  if (why === 'void' && !B.mem[B.s]?.in) owe(B, B.s, { q: 'v' });
  if (!B.rh && !B.ew && !(B.wg ?? []).length && B.cleared > 0) {
    const E = entrants(B);
    heraldOwe(B, now, { k: 'dc', h: B.cleared, td: B.td ?? 0, n: E.length, o: B.o ?? '', by: E.map(([, m]) => m.name ?? '') });
  }
  out.push({ k: 'end', why, at: now, ds: egTalliesOf(B), ...(dm.length ? { dm } : {}) }, egStageWord(B, now));
}

function wake(B, now, rng, out) {
  const spec = specOf(B);
  B.sg = 'trial'; B.sa = now; B.su = 0; B.hw = now; B.dn = 0; B.gatherAt = 0; B.gold = 0;
  const first = !B.wk;
  if (!B.wk) { B.wk = now; B.cnt = { left: egCountNew().left, at: now }; } else B.cnt = egCountRun(B.cnt, now);
  if (first && !B.mem[B.s]?.in) oweEnd(B, B.s, 'empty', now);
  for (const [, m] of living(B)) { m.downH = 0; m.dh = 0; m.late = m.hereH === B.h ? 0 : (m.late ?? 0) + 1; }
  B.cache = spec.end && spec.kind !== 'brink' ? egCacheDraw(rng, spec.twist === 'mimic') : null;
  B.F = standFight(B, spec, now, rng, out);
  if (B.F && egTrialAwaits(spec)) B.F.await = now;
  egTallyWake(B.F, spec.kind);
  out.push(egStageWord(B, now), egStateOf(B, now));
  if (B.F) out.push(EG_SEAM.stateOf(egLordsFight(B.F, spec, {}, now)));
}
export const EG_AWAIT_CLOCKS = Object.freeze(['waveAt', 'packAt', 'wanderAt', 'escortAt', 'ashAt', 'sparkAt', 'ventAt', 'quietUntil']);
export const egTrialAwaits = (/** @type {any} */ spec) => egLawOf(spec) >= EG_BROKEN_LAW && ['yard', 'athenaeum', 'deepway', 'scriptorium'].includes(spec?.kind);
export const egOnTrialGround = (/** @type {any} */ spec, /** @type {{x: number, y: number, z: number}} */ b) => {
  const g = spec?.route?.courses?.find((/** @type {any} */ q) => !q.b);
  return !!g && b.x >= g.x0 - 1 && b.x <= g.x1 + 1 && b.z >= g.z0 - 1 && b.z <= g.z1 + 1 && (!Number.isFinite(b.y) || (b.y >= g.y0 - 1 && b.y <= g.y1 + 3));
};
export const EG_TWIN_COURT_LORDS = Object.freeze(['hound', 'cairnkeeper', 'dusk', 'colossus']);
export const EG_PAIR_HP = 0.6;
export const EG_MASTERS_LESSON_R = 17;
export const EG_MASTERS_RUNE_R = 16;
/**
 * @param {string[]|null|undefined} strata
 * @param {string} key
 * @param {number} c
 */
export function egStrataSecond(strata, key, c) {
  const S = strata ?? [];
  if (S.includes('oldmasters')) return key === 'spellmaster' ? 'armsmaster' : key === 'armsmaster' ? 'spellmaster' : c % 2 ? 'spellmaster' : 'armsmaster';
  if (!S.includes('twincourt')) return null;
  const band = EG_LORDS[key]?.band ?? -1, open = EG_TWIN_COURT_LORDS.filter((k) => k !== key && EG_LORDS[k]?.band !== band);
  return open[((c % open.length) + open.length) % open.length] ?? null;
}
function provingEscort(F, spec, rng, now, out) {
  const k = egEscortOf(F.n);
  egLegionRaise(F, egWaveKinds(F, rng, k), ringSpots(spec, spec.foe.x, spec.foe.z, 5, k, rng, spec.foe.y), now, out, { wave: 1 });
}
function squadTwist(F, spots, now, still, out) {
  egSquad(F, spots, now, out);
  F.waveAt = now + EG_SQUAD_HOLD_MS + still;
}
function ringSpots(spec, x, z, r, k, rng, y = NaN) {
  const out = [];
  for (let i = 0; i < k; i++) { const a = (i / Math.max(1, k)) * Math.PI * 2 + rng(); out.push(egKeepOnFight(spec, x + Math.sin(a) * r, z + Math.cos(a) * r, 1, y)); }
  return out;
}
/** @param {any} spec */
export function egCasterStands(spec) {
  const view = egFightView(spec), out = [], pad = (EG_BALCONY_OUT_CM + EG_BALCONY_R_CM) / 100;
  for (const q of spec?.spots?.caster ?? []) {
    const f = spec.frags?.[q.f];
    if (f?.cls !== 'chamber') continue;
    const ov = spotY(spec, q), y = egFeetAt(view, q.x, q.z, ov), R = (f.z1 - f.z0) / 2, fy = f.y ?? 0;
    const H = (spec.heroes ?? []).find((g) => q.x >= g.box[0] && q.x <= g.box[3] && q.z >= g.box[2] && q.z <= g.box[5] && y >= g.box[1] - EG_GROUND_UNDER_M && y <= g.box[4]);
    const box = H ? [H.box[0], H.box[1] - 1, H.box[2], H.box[3], H.box[4], H.box[5]] : [f.x - R - pad, fy - 1, f.z0 - pad, f.x + R + pad, fy + 5, f.z1 + pad];
    out.push([q.x, q.z, y, ov, box]);
  }
  return out;
}
const pieceDisc = (f) => {
  if (f.t === 'd') return { x: f.x, z: f.z, r: f.r };
  if (f.t === 'l') return { x: (f.ax + f.bx) / 2, z: (f.az + f.bz) / 2, r: f.hw };
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [px, pz] of f.poly) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz); }
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.min(x1 - x0, z1 - z0) / 2 };
};
const boxArea = (f) => { const xs = f.poly.map((p) => p[0]), zs = f.poly.map((p) => p[1]); return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs)); };
const spotY = (spec, q) => (egByHeight(spec) && Number.isFinite(q?.y) ? q.y / 100 : NaN);
function standFight(B, spec, now, rng, out) {
  const L = living(B), lvs = L.map(([, m]) => m.lv), subs = L.map(([sub]) => sub);
  const still = B.still && egStillHolds(spec) ? EG_STILL_MS : 0;
  if (still) B.still = 0;
  if (spec.kind === 'span' || spec.kind === 'brink') {
    const F = egFightNew(spec, now, lvs, subs);
    F.D = egDecreeRanks(B);
    if ((B.strata ?? []).includes('mingled')) F.mingled = 1;
    if (spec.kind === 'span') { F.waveAt = now + 4000 + still; F.packAt = now + 30_000; }
    spanTwist(B, F, spec, now, out); fragStand(B, F, spec, now, out);
    return F;
  }
  const F = egFightNew(spec, now, lvs, subs);
  F.D = egDecreeRanks(B);
  if ((B.strata ?? []).includes('mingled')) F.mingled = 1;
  const n = F.n, P = F.pg;
  F.waveAt = now + 4000 + still;
  F.still = still;
  F.stands = egCasterStands(spec);
  const v = spec.variant;
  if (spec.kind === 'yard') {
    if (v === 'wellspring') {
      const g = spec.rifts[0];
      const spring = egRaiseObj(F, 'rift', g.x, g.z, egHpTeam(F, EG_SPRING_S), now, out, { r: 2.2, great: 1 });
      egSetFl(F, spring, EG_FL.ward, true, out);
      for (const a of spec.spots.anchor ?? []) egRaiseObj(F, 'anchor', a.x, a.z, egHpTeam(F, EG_ANCHOR_S), now, out, { r: 0.9, y: spotY(spec, a) });
      P.obj = 'wellspring';
    } else if (v === 'muster') {
      const pts = (spec.spots.rally ?? []).map((q) => [q.x, q.z]);
      F.rally = pts;
      const [s] = egLegionRaise(F, [EG_KIND.standard], [pts[0] ?? [spec.fight.x, spec.fight.z]], now, out, { hpX: 1 });
      if (s) { s.hp = s.max = egHpTeam(F, EG_STANDARD_S); }
      P.obj = 'muster';
    } else if (v === 'holdfast') {
      const r = spec.spots.relic?.[0];
      if (r) egRaiseObj(F, 'relic', r.x, r.z, 0, now, out, { r: r.r ?? 6, y: spotY(spec, r) });
      F.relic = EG_RELIC_MAX; F.holdMs = 0; F.holdNeed = EG_HOLD_MS;
      F.riftSpots = spec.rifts.slice(0, 3);
      for (const q of F.riftSpots) { const o = egRaiseObj(F, 'rift', q.x, q.z, 1, now, out, { r: 1.3 }); egSetFl(F, o, EG_FL.ward, true, out); }
      P.obj = 'holdfast'; P.hold = 0; P.relic = EG_RELIC_MAX;
    } else {
      const k = Math.min(egRiftsFor(n), spec.rifts.length);
      for (const q of spec.rifts.slice(0, k)) egRaiseObj(F, 'rift', q.x, q.z, egHpTeam(F, EG_RIFT_TEAM_S, k), now, out, { r: 1.3 });
      if (v === 'wellmouth') { F.wander = 1; F.wanderAt = now + 20_000; }
      P.obj = 'rifts';
    }
    if (spec.twist === 'deserter') { egLegionRaise(F, [EG_KIND.deserter], [egKeepOnFight(spec, spec.fight.x, spec.fight.z - spec.fight.r + 3, 1)], now, out); F.desClosed = 0; F.coClosed = 0; }
    if (spec.twist === 'squad') squadTwist(F, ringSpots(spec, spec.fight.x, spec.fight.z, EG_SQUAD_RING_M, 4, () => 0), now, still, out);
  } else if (spec.kind === 'rampart') {
    const pillars = spec.spots.pillar ?? [];
    const onPillar = (p) => [p.x, p.z, spec.discs.find((d) => d.role === 'pillar' && Math.hypot(d.x - p.x, d.z - p.z) < 0.01)?.y];
    if (v === 'gauntlet') {
      const k = Math.min(pillars.length, 2 + Math.ceil(n / 2));
      F.gauntlet = pillars.slice(0, k).map((p) => ({ p, stood: 0, at: 0, done: 0 }));
      for (const g of F.gauntlet) { const [c] = egLegionRaise(F, [EG_KIND.caster], [onPillar(g.p)], now, out); if (c) { c.pinned = 1; g.i = c.i; } }
      P.obj = 'gauntlet'; P.left = F.gauntlet.length; P.silenced = F.gauntlet.map((g) => g.done);
    } else {
      if (v !== 'winch') egLegionRaise(F, [EG_KIND.bearer, EG_KIND.bearer], spec.gate.bearers.map((q) => [q.x, q.z]), now, out);
      const k = Math.min(pillars.length, 1 + Math.ceil(n / 3));
      for (const p of pillars.slice(0, k)) { const [c] = egLegionRaise(F, [EG_KIND.caster], [onPillar(p)], now, out); if (c) c.pinned = 1; }
      F.waveAt = now + 6000 + still;
      if (v === 'winch') { F.winch = 0; P.obj = 'winch'; P.winch = 0; } else P.obj = 'wards';
    }
    if (spec.twist === 'squad') squadTwist(F, [[spec.walk.x, spec.walk.z0 + 30], [spec.walk.x + 1.5, spec.walk.z0 + 32], [spec.walk.x - 1.5, spec.walk.z0 + 34], [spec.walk.x, spec.walk.z0 + 36]], now, still, out);
  } else if (spec.kind === 'athenaeum') {
    const s = (egSeed(B.seed, 0x0a7e + spec.h) % 2147483646) + 1;
    F.orrery = orreryOf(s, { ...egOrreryTurns(spec.c), ...(F.D.fraying ? { fray: egFrayOf(spec.c, F.D.fraying) } : {}) });
    F.lock = orreryFresh(F.orrery); F.lockLast = [0, 0, 0, 0, 0, 0]; F.turns = 0; F.best = orreryShortest(F.orrery, F.lock.st);
    for (const [j, st] of (spec.spots.stone ?? []).entries()) egRaiseObj(F, 'stone', st.x, st.z, 0, now, out, { r: 1, pt: j, y: spotY(spec, st) });
    F.waveAt = now + EG_LOCK_EVERY_MS + still;
    P.obj = 'orrery'; P.st = [...F.lock.st]; P.lit = 0; P.f = 0;
  } else if (spec.kind === 'proving') {
    const key = spec.champ ?? 'kynreeve';
    EG_SEAM.new({ F, spec, key, now, out, decrees: F.D, n });
    if (still) F.escortAt = now + still; else provingEscort(F, spec, rng, now, out);
    P.obj = 'champion';
  } else if (spec.kind === 'deepway') {
    const ch = spec.spots.chamber?.[0];
    F.chamber = ch?.obj ?? 0;
    if (F.chamber === 0) { const k = Math.min(egRiftsFor(n), spec.rifts.length); for (const q of spec.rifts.slice(0, k)) egRaiseObj(F, 'rift', q.x, q.z, egHpTeam(F, EG_RIFT_TEAM_S, k), now, out, { r: 1.3 }); F.halfCap = 1; P.obj = 'rifts'; }
    else if (F.chamber === 1) { EG_SEAM.new({ F, spec, key: spec.champ ?? 'kynreeve', now, out, decrees: F.D, n }); P.obj = 'champion'; }
    else { const e = spec.spots.engine?.[0]; if (e) egRaiseObj(F, 'engine', e.x, e.z, 0, now, out, { r: 3, y: spotY(spec, e) }); F.engineHeld = 0; P.obj = 'engine'; P.hold = 0; }
  } else if (spec.kind === 'scriptorium') {
    out.push({ k: 'eheal', p: 0.3 });
    F.quietUntil = now + EG_SCRIPTORIUM_MS;
    P.obj = 'quiet';
  } else if (spec.kind === 'court') {
    const key = spec.lord;
    const sev = B.sever ? 1 : 0;
    B.sever = 0;
    const [main] = EG_SEAM.new({ F, spec, key, now, out, decrees: F.D, n }).stood;
    if (F.D.feud && spec.foe) { const champ = ['kynreeve', 'kynmarcher', 'markynaz', 'markynaz'][spec.band]; EG_SEAM.new({ F, spec, key: champ, now, out, decrees: F.D, n, at: [spec.foe.x + 6, spec.foe.z] }); }
    const second = egStrataSecond(B.strata, key, spec.c);
    if (second && spec.foe) {
      const [b] = EG_SEAM.new({ F, spec, key: second, now, out, decrees: F.D, n, at: [spec.foe.x - 6, spec.foe.z] }).stood;
      if (b) { for (const a of egLordsOf(F)) if (!a.champ) { a.hp = a.max = Math.round(a.max * EG_PAIR_HP); } }
      if ((B.strata ?? []).includes('oldmasters')) F.mem.oldMasters = 1;
      if ([key, second].includes('spellmaster') && [key, second].includes('armsmaster')) { F.mem.lessonMin = EG_MASTERS_LESSON_R; F.mem.runeR = EG_MASTERS_RUNE_R; }
    }
    F.sever = sev;
    F.ringAt = 0;
    if ((B.strata ?? []).includes('moltenrim')) { const M = egMoltenRim(spec); for (const k of ['void', 'haven']) { const list = k === 'void' ? M.rings : M.ways, ys = k === 'void' ? M.ys?.rings : M.ys?.ways; for (const [j, s] of list.entries()) zoneOut(F, k, s, now, now + EG_ZONE_FIGHT_MS, out, { whole: true, y: ys?.[j] }); } }
    P.obj = 'lord';
  }
  if (spec.twist === 'vault') vaultStand(F, spec, now, out);
  if (spec.twist === 'ghost' && spec.fight) egLegionRaise(F, [EG_KIND.ghost], [[spec.arrive.x + 2, spec.arrive.z + 2]], now, out);
  if (spec.twist === 'captive') captiveStand(F, spec, now, out);
  if (spec.twist === 'bargain' && egBargainOpen(B)) egAsk(B, 'bargain', [1], now, out);
  if (F.D.vigil && !EG_VIGIL_NONE.includes(spec.kind) && spec.arrive && !egLordsOf(F).length) {
    const champ = ['kynreeve', 'kynmarcher', 'markynaz', 'markynaz'][spec.band], at = [spec.arrive.x, spec.arrive.z + 3], k = egEscortOf(n) * (F.D.vigil >= 2 ? 2 : 1);
    EG_SEAM.new({ F, spec, key: champ, now, out, decrees: F.D, n, at }); egLordsWake(F, spec, now, out, { n });
    egLegionRaise(F, egWaveKinds(F, rng, k), ringSpots(spec, at[0], at[1], 5, k, rng, spec.arrive.y), now, out, { wave: 1 });
  }
  if ((F.D.warband || B.tide === 'warband') && spec.fight && spec.kind !== 'court') egSquad(F, ringSpots(spec, spec.fight.x, spec.fight.z, 6, 4, rng), now, out);
  F.sparkAt = now + 20_000; F.ashAt = now + 12_000; F.packAt = now + 30_000;
  fragStand(B, F, spec, now, out);
  egLordsStand(F, L.filter(([, m]) => m.hereH === B.h).map(([sub]) => sub));
  return F;
}

function fragStand(B, F, spec, now, out) {
  F.alc = {}; F.engCd = {}; F.engUsed = {}; F.engHits = []; F.engStun = {}; F.lowUp = 0; F.took = {}; F.lit = [];
  F.horn = spec.spots.horn?.length ? { at: now + EG_HORN_FIRST_MS, kv: 0, sub: '', foul: 0, ashAt: 0, ash: 0 } : null;
  for (const a of spec.alcoves ?? []) {
    if (a.seal !== 'seam') { F.alc[a.i] = 1; continue; }
    const o = egRaiseObj(F, 'fwall', a.x, a.z, 1, now, out, { r: 1.0, pt: a.i, y: a.y });
    if (o) o.alc = a.i;
  }
  const lurks = [], firstOf = new Set();
  for (const q of spec.spots.lurker ?? []) {
    const f = spec.frags?.[q.f], low = q.road === 1;
    if (!f) continue;
    if (low || (!firstOf.has(q.f) && ((f.cls === 'passage' && spec.c >= 3) || (f.cls === 'chamber' && spec.c >= 4)))) { lurks.push([q.x, q.z]); firstOf.add(q.f); }
  }
  if (lurks.length) egLegionRaise(F, lurks.map(() => EG_KIND.lurker), lurks, now, out, { wave: 0 });
}
const onLowRoad = (spec, b) => !!spec.fork && egRouteRoad(spec, b) === 1;
function fragStep(B, F, spec, now, inHall, here, rng, out) {
  if (!F.alc) return;
  const reachable = (b, list, cm = true) => (egByHeight(spec) ? (list ?? []).filter((q) => { const oy = cm ? spotY(spec, q) : q.y; return !Number.isFinite(oy) || egBears(oy, egFeetY(spec, b.y)); }) : list ?? []);
  for (const b of inHall) {
    const mm = B.mem[b.sub];
    if (!mm) continue;
    const took = (F.took[b.sub] ??= {});
    for (const a of reachable(b, spec.alcoves, false)) {
      if (!F.alc[a.i] || took[`a${a.i}`] || dist(b.x, b.z, a.x, a.z) > EG_ALCOVE_REACH_M) continue;
      took[`a${a.i}`] = 1;
      if (a.holds === 'page') {
        const p = egAnnalsNext(mm.pages ?? 0, (B.seed + spec.h * 7 + a.i) % 17);
        if (p >= 0) { mm.pages = (mm.pages ?? 0) | (1 << p); out.push({ k: 'egot', to: b.sub, w: 'page', p }); }
        else { egGive(mm, 'lumen'); out.push({ k: 'egot', to: b.sub, w: 'lumen' }); }
      } else { egGive(mm, a.holds); out.push({ k: 'egot', to: b.sub, w: a.holds }); }
      out.push({ k: 'run', r: egRunOf(b.sub, mm) });
    }
    for (const q of reachable(b, spec.spots.hcache)) if (!took.hc && dist(b.x, b.z, q.x, q.z) <= EG_HCACHE_REACH_M && fairOf(B, b.sub)) { took.hc = 1; egGive(mm, 'rel', egCircleOfHall(B.h)); out.push({ k: 'egot', to: b.sub, w: 'rel' }, { k: 'esay', w: 'hcache', n: mm.name }, { k: 'run', r: egRunOf(b.sub, mm) }); }
    for (const q of reachable(b, spec.spots.lniche)) if (!took.ln && dist(b.x, b.z, q.x, q.z) <= EG_ALCOVE_REACH_M && fairOf(B, b.sub)) { took.ln = 1; egGive(mm, 'shard'); out.push({ k: 'eheal', p: EG_NICHE_HEAL, why: 'niche', to: b.sub }, { k: 'egot', to: b.sub, w: 'shard' }, { k: 'esay', w: 'niche', n: mm.name }, { k: 'run', r: egRunOf(b.sub, mm) }); }
    if (!F.lowUp && B.sg === 'trial' && onLowRoad(spec, b)) {
      F.lowUp = 1;
      const foes = spec.spots.lowfoe ?? [];
      if (foes.length) egLegionSummon(F, foes.map(() => EG_KIND.harrier), foes.map((q) => (Number.isFinite(spotY(spec, q)) ? [q.x, q.z, spotY(spec, q)] : [q.x, q.z])), now, out, { wave: 0 });
      out.push({ k: 'esay', w: 'lowroad', n: mm.name });
    }
  }
  if (F.engHits.length) {
    const due = F.engHits.filter((h) => now >= h.at);
    F.engHits = F.engHits.filter((h) => now < h.at || now < (h.until ?? 0));
    for (const h of due) engineLands(B, F, spec, h, now, out);
  }
  if (F.lit?.length) F.lit = F.lit.filter((q) => now < q.until);
  if (F.horn && B.sg === 'trial') hornStep(B, F, spec, now, inHall, rng, out);
}
function engineWork(B, F, spec, e, mm, now, out) {
  const E = EG_ENGINES[e.kind];
  if (!E) return false;
  const adds = egBodiesOf(F, EG_ROLE.add).filter((a) => !egHas(a, EG_FL.friend) && a.hp > 0);
  let tx = spec.fight?.x ?? e.x, tz = spec.fight?.z ?? e.z, best = -1;
  for (const a of adds) { const n = adds.filter((q) => dist(q.x, q.z, a.x, a.z) <= 3).length; if (n > best) { best = n; tx = a.x; tz = a.z; } }
  const yaw = Math.atan2(tx - e.x, tz - e.z), far = Math.max(8, dist(e.x, e.z, tx, tz) + 6);
  const stamp = e.kind === 'sluice' ? shLane(e.x, e.z, e.x + Math.sin(yaw) * Math.max(far, 2 * (spec.fight?.r ?? 12)), e.z + Math.cos(yaw) * Math.max(far, 2 * (spec.fight?.r ?? 12)), 4)
    : e.kind === 'shelf' ? shLane(e.x, e.z, e.x + Math.sin(yaw) * 12, e.z + Math.cos(yaw) * 12, 4)
      : e.kind === 'hammer' ? shDisc(tx, tz, 3) : shDisc(e.x, e.z, 8);
  const at = now + EG_ENGINE_TELL_MS;
  if (E.flood) zoneOut(F, 'burn', stamp, at, at + E.flood, out, { p: EG_ENGINE_PCT, b: 0, el: 'fire', y: e.y });
  if (E.pct > 0) {
    const here = egPosedHere(B);
    egAim(F, spec, { o: 0, s: [stamp], at, wu: EG_ENGINE_TELL_MS, p: E.flood ? 0 : EG_ENGINE_PCT, b: 0, el: E.flood ? 'fire' : null, nm: E.name, y: e.y }, here, now, out);
  }
  F.engHits.push({ at, until: E.flood ? at + E.flood : 0, kind: e.kind, s: stamp, i: e.i, got: [] });
  const br = E.lit ? moonNear(spec, e) : null;
  if (br) { (F.lit ??= []).push({ i: br.i, from: at, until: at + E.lit }); zoneOut(F, 'haven', shDisc(br.x, br.z, EG_MIRROR_LIT_R), at, at + E.lit, out, { y: br.y }); }
  if (E.once) F.engUsed[e.i] = 1;
  out.push({ k: 'esay', w: 'engine', n: mm.name, t: E.name.replace(/^the /, '') });
  return true;
}
function moonNear(spec, e) {
  let best = null, bd = EG_MIRROR_REACH_M;
  for (const s of spec.steps ?? []) if (s.kind === 'moon' && dist(s.x, s.z, e.x, e.z) <= bd) { bd = dist(s.x, s.z, e.x, e.z); best = s; }
  return best;
}
function engineLands(B, F, spec, h, now, out) {
  const E = EG_ENGINES[h.kind];
  for (const a of egBodiesOf(F, EG_ROLE.add)) {
    if (egHas(a, EG_FL.friend) || !(a.hp > 0) || !egInShape(h.s, a.x, a.z)) continue;
    if (h.got) { if (h.got.includes(a.i)) continue; h.got.push(a.i); }
    if (E.stun) {
      const k = /** @type {number[]} */ (h.kind === 'soulbell' ? [EG_KIND.wraith, EG_KIND.binder] : [EG_KIND.diver]);
      if (k.includes(a.k)) { egSetFl(F, a, EG_FL.stun, true, out); a.stunUntil = now + E.stun; }
      continue;
    }
    a.hp -= a.max * E.pct;
    if (a.hp <= 0) { a.hp = 0; egGone(F, [a], EG_GONE.slain, E.name, now, out); }
  }
  if (E.lordStun) for (const L of egLordsOf(F)) if (egInShape(h.s, L.x, L.z) && F.engStun[L.i] !== L.ph) { F.engStun[L.i] = L.ph; egStun(F, L, E.lordStun, now, out); }
}
function hornStep(B, F, spec, now, inHall, rng, out) {
  const H = F.horn, at = spec.spots.horn[0];
  if (H.ash && now >= H.ashAt) {
    H.ashAt = now + EG_ASHFALL_EVERY_MS;
    const pit = egFightPieceAt(spec, at.x, at.z, 0, spotY(spec, at)), c = pit ? pieceDisc(pit) : spec.fight ?? at;
    for (let k = 0; k < 3; k++) {
      const a = rng() * Math.PI * 2, r = rng() * Math.max(2, (c.r ?? 12) - 3), [x, z] = pit ? egKeepOnFight({ fl: [pit] }, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, 1) : [c.x + Math.sin(a) * r, c.z + Math.cos(a) * r];
      zoneOut(F, 'burn', shDisc(x, z, 3), now + 1500, now + 7500, out, { y: spotY(spec, at), p: 0.06, b: 2, el: 'fire' });
    }
  }
  if (!H.kv) {
    if (now < H.at || !inHall.length) return;
    const callee = inHall[Math.floor(rng() * inHall.length)];
    const [k] = egLegionSummon(F, [EG_KIND.kynval], [Number.isFinite(spotY(spec, at)) ? [at.x, at.z, spotY(spec, at)] : [at.x, at.z]], now, out, { need: 1, wave: 0 });
    if (!k) { H.at = now + EG_HORN_AGAIN_MS; return; }
    H.kv = k.i; H.sub = callee.sub; H.foul = inHall.length <= 1 ? 0 : H.foul;
    out.push({ k: 'esay', w: 'horn', n: memberName(B, callee.sub) });
    return;
  }
  const k = egBodyById(F, H.kv);
  if (!k || !(k.hp > 0)) {
    if (!H.foul) { for (const [s2, m2] of living(B)) { egGive(m2, 'rel', egCircleOfHall(B.h)); out.push({ k: 'egot', to: s2, w: 'rel' }); } out.push({ k: 'esay', w: 'hornwon', n: memberName(B, H.sub) }); }
    H.kv = 0; H.sub = ''; H.foul = 0; H.at = now + EG_HORN_AGAIN_MS;
    return;
  }
  if (!H.foul && inHall.length > 1 && inHall.some((b) => b.sub !== H.sub && dist(b.x, b.z, k.x, k.z) <= EG_HORN_RING_M)) {
    H.foul = 1;
    if (!H.ash) { H.ash = 1; H.ashAt = now; }
    out.push({ k: 'esay', w: 'hornfoul' });
  }
}
function spanTwist(B, F, spec, now, out) {
  if (spec.twist === 'vault') vaultStand(F, spec, now, out);
  if (spec.twist === 'bargain' && egBargainOpen(B)) egAsk(B, 'bargain', [1], now, out);
  if (spec.twist === 'ghost' && spec.arrive) egLegionRaise(F, [EG_KIND.ghost], [[spec.arrive.x + 2, spec.arrive.z + 2]], now, out);
  if (spec.twist === 'captive') captiveStand(F, spec, now, out);
  F.pg.obj = 'cross';
}
export const EG_CHAINS = 3;
/**
 * @param {any} spec
 * @returns {Array<[number, number]>}
 */
export function egCaptiveSpots(spec) {
  const law = spec.spots?.chain ?? [], three = law.slice(0, EG_CHAINS);
  if (law.length >= EG_CHAINS && three.every((q) => egOnFight(spec, q.x, q.z, 0, spotY(spec, q)))) return three.map((q) => [q.x, q.z]);
  const about = (d) => [0, 120, 240].map((deg) => /** @type {[number, number]} */ ([d.x + Math.sin((deg * Math.PI) / 180) * (d.r / 2), d.z + Math.cos((deg * Math.PI) / 180) * (d.r / 2)]));
  if (spec.kind === 'span' || spec.kind === 'brink') {
    const fl = egFightView(spec).fl, by = (a, b) => egRouteAlong(spec, a) - egRouteAlong(spec, b);
    const isles = fl.filter((f) => f.g === 'island').sort(by);
    const ground = isles.length >= EG_CHAINS ? isles : [...isles, ...fl.filter((f) => f.g === 'plate').sort(by)];
    if (ground.length >= EG_CHAINS) return [0, 1, 2].map((j) => { const d = ground[Math.round((j * (ground.length - 1)) / 2)]; return [d.x, d.z]; });
    if (ground.length) return about(ground[0]);
  }
  const ch = spec.spots?.chamber?.[0], disc = ch ? (spec.fl ?? []).find((f) => f.t === 'd' && Math.hypot(f.x - ch.x, f.z - ch.z) <= f.r) : null;
  if (disc) return about(disc);
  if (law.length >= EG_CHAINS) {
    const polys = (spec.fl ?? []).filter((f) => f.t === 'p'), under = ch ? egFightPieceAt(spec, ch.x, ch.z, 0, spotY(spec, ch)) : null;
    const poly = under?.t === 'p' ? under : polys.reduce((a, f) => (!a || boxArea(f) > boxArea(a) ? f : a), null);
    if (poly) return about(pieceDisc(poly)).map(([x, z]) => /** @type {[number, number]} */ (egKeepOnFight({ fl: [poly] }, x, z, 1)));
  }
  const lane = (spec.fl ?? []).find((f) => f.t === 'l');
  if (lane) return [0.25, 0.5, 0.75].map((t) => [lane.ax + (lane.bx - lane.ax) * t, lane.az + (lane.bz - lane.az) * t]);
  return law.map((q) => [q.x, q.z]);
}
function captiveStand(F, spec, now, out) {
  for (const [x, z] of egCaptiveSpots(spec)) egRaiseObj(F, 'chain', x, z, egHpTeam(F, EG_CHAIN_S), now, out, { r: 0.8 });
  F.captive = 1;
}
function captiveStep(B, F, rng, out) {
  if (!F.captive || egObjsOf(F, 'chain').length) return;
  F.captive = 0;
  for (const [sub, m] of living(B)) { egGive(m, 'cant', 1, rng); out.push({ k: 'egot', to: sub, w: 'cant' }); }
  out.push({ k: 'esay', w: 'freed' });
}
function vaultStand(F, spec, now, out) {
  for (const q of spec.spots.vault ?? []) egRaiseObj(F, 'vault', q.x, q.z, 0, now, out, { r: 3, y: spotY(spec, q) });
}
function vaultStep(B, spec, inHall, out) {
  if (spec.twist !== 'vault' || !B.F) return;
  for (const b of inHall) for (const o of egObjsOf(B.F, 'vault')) if (dist(b.x, b.z, o.x, o.z) <= 3 && (!egByHeight(spec) || egBears(o.y ?? 0, egFeetY(spec, b.y))) && fairOf(B, b.sub) && !(o.took ??= {})[b.sub]) { o.took[b.sub] = 1; egGive(B.mem[b.sub], 'rel', egCircleOfHall(B.h)); out.push({ k: 'egot', to: b.sub, w: 'rel' }); }
}
function egRaiseObj(F, t, x, z, hp, now, out, o = {}) {
  const b = egRaise(F, EG_ROLE.obj, EG_OBJ[t] ?? 0, [[x, z, o.y]], hp > 0 ? hp : 1, now, out, { r: o.r ?? 1.2, pt: o.pt ?? 0 })[0];
  if (!b) return null;
  b.t = t; b.st = 0; b.great = o.great ?? 0;
  if (!(hp > 0)) egSetFl(F, b, EG_FL.ward, true, out);
  return b;
}

export const EG_CLOSING_WALK_X = 1.25;
const ARRIVAL_DOORS = Object.freeze(['span', 'deepway', 'brink']);
/** @param {any} spec */
export function egTrialEndAt(spec) {
  const R = egRouteOf(spec), g = spec?.route?.courses?.find((q) => !q.b), P = R.paths[0], pad = 0.5;
  let k0 = 0;
  if (g) P.forEach((n, k) => { const p = R.nodes[n]; if (p[0] >= g.x0 - pad && p[0] <= g.x1 + pad && p[2] >= g.z0 - pad && p[2] <= g.z1 + pad && p[1] >= g.y0 - pad && p[1] <= g.y1 + pad) k0 = k; });
  return k0;
}
/** @param {any} spec */
export function egClosingWalk(spec) {
  let t = 0, owed = 0, since = 0;
  for (const L of egRouteSolved(spec, 0).slice(egTrialEndAt(spec))) {
    if (L.g.kind === 'climb' && owed - (t - since) > 0) t += owed - (t - since);
    t += L.span + L.pairs.length * EG_WAIT_MAX;
    if (L.g.kind === 'climb') { owed = L.owed; since = t; }
  }
  return t;
}
/** @param {any} spec */
export function egClosingMs(spec) {
  if (ARRIVAL_DOORS.includes(spec?.kind)) return EG_CLOSING_SPAN_MS;
  if (!egRouted(spec)) return spec?.kind === 'proving' ? EG_CLOSING_SPAN_MS : EG_CLOSING_FIGHT_MS;
  return EG_CLOSING_FIGHT_MS + Math.ceil(egClosingWalk(spec) * EG_CLOSING_WALK_X) * 1000;
}
function door(B, spec, now, out, inHall = [], by = '') {
  clearHall(B, now);
  if (B.F) { egGone(B.F, egBodiesOf(B.F, EG_ROLE.add), EG_GONE.crumbled, '', now, out); egGone(B.F, egObjsOf(B.F, 'spark'), EG_GONE.crumbled, '', now, out); }
  if (B.F?.marks?.some((q) => q[1] === 7)) { B.F.marks = B.F.marks.filter((q) => q[1] !== 7); egMarksOut(B.F, out); }
  B.sg = 'closing'; B.sa = now; B.dn = now;
  B.su = now + egClosingMs(spec);
  if (spec.fork) { B.lw = 0; forkClosing(B, spec, inHall, now); }
  const rally = Math.max(0, ...living(B).map(([, m]) => egVOf(m.vs, 'rally')));
  if (rally > 0) { out.push({ k: 'eheal', p: B.tide === 'hungering' ? rally / 3 : rally, why: 'rally' }); egHymnStep(B, now); }
  out.push(egStageWord(B, now), { k: 'esay', w: 'door', ...(by ? { s: [by] } : {}) });
}
function forkClosing(B, spec, inHall, now) {
  const low = (b) => onLowRoad(spec, b) || fairOfMember(B, b.sub)?.road === 1;
  if (!B.lw && inHall.some((b) => low(b) && egAtDoor(spec, b.x, b.z, b.y))) B.lw = now;
  const away = inHall.some((b) => low(b) && !egAtDoor(spec, b.x, b.z, b.y) && B.mem[b.sub]?.downH !== B.h);
  const lowFrom = Math.min(B.lw || Infinity, B.dn + Math.max(0, Math.round((spec.fork.lo - spec.fork.hi) * 1000)));
  const su = B.dn + EG_CLOSING_SPAN_MS + (B.lw || away ? Math.max(0, lowFrom - B.dn) : 0);
  if (su === B.su) return false;
  B.su = su;
  return true;
}
/**
 * @param {any} m
 * @param {{ h: number, n: number, dealt: number, took: number, crossed: boolean }} hall
 */
export function egActiveIn(m, { h, n, dealt, took, crossed }) {
  const even = EG_ACTIVE_SHARE / Math.max(1, n);
  return (m.dh > 0 && m.dh >= even * dealt) || (m.hh > 0 && took > 0 && m.hh >= even * took) || m.erH === h || crossed;
}
function countPart(B) {
  const L = living(B), spec = specOf(B), crossHall = EG_TOLL_KINDS.includes(spec.kind);
  const dealt = Object.values(B.mem).reduce((a, m) => a + (m.in && m.dh > 0 ? m.dh : 0), 0), took = B.ctk ?? 0;
  for (const [sub, m] of L) {
    const crossed = crossHall && (m.downH === B.h || !!fairOfMember(B, sub)?.atEnd);
    if (egActiveIn(m, { h: B.h, n: L.length, dealt, took, crossed })) m.act++;
  }
  for (const m of Object.values(B.mem)) { m.dh = 0; m.hh = 0; m.erAt = 0; }
  B.ctk = 0;
}
function errandStep(B, F, spec, now, inHall) {
  const marks = F.bodies.filter((o) => o.role === EG_ROLE.obj && EG_ERRAND_MARKS.includes(o.t)).map((o) => [o.x, o.z, Math.max(o.r ?? 1.2, EG_TOUCH_M)]);
  for (const q of spec.spots.winch ?? []) marks.push([q.x, q.z, EG_TOUCH_M]);
  for (const g of F.gauntlet ?? []) if (!g.done && g.p?.plate) marks.push([g.p.plate[0], g.p.plate[1], EG_TOUCH_M]);
  for (const b of inHall) {
    const m = B.mem[b.sub];
    if (!m) continue;
    if (!marks.some(([x, z, r]) => dist(b.x, b.z, x, z) <= r)) { m.erAt = 0; continue; }
    if (!(m.erAt > 0)) m.erAt = now;
    if (now - m.erAt >= EG_ERRAND_STAND_MS) m.erH = B.h;
  }
}
function pull(B, now, out) {
  countPart(B);
  tollStep(B, now, out);
  B.h += 1; B.F = null; B.cache = null;
  B.sg = 'arrive'; B.sa = now; B.pulledAt = now; B.hw = 0; B.dn = 0; B.gatherAt = 0;
  B.su = now + arriveWait(B);
  B.cnt = egCountHold(B.cnt, now);
  out.push(egStageWord(B, now), egStateOf(B, now));
}
/**
 * @param {any} spec
 * @param {any} m
 * @param {any} A
 * @param {number} h
 * @param {number} now
 */
export function egTollOf(spec, m, A, h, now) {
  if (!EG_TOLL_KINDS.includes(spec?.kind) || !spec.arrive || !spec.end || m?.downH === h || A?.atEnd) return 0;
  if (A?.fnew > 0 && now - A.fnew <= EG_TOLL_WAIVE_MS) return 0;
  const a = egRouteAlong(spec, spec.arrive), e = egRouteAlong(spec, spec.end), road = Math.round((e - a) * 100);
  if (!(road > 0)) return 0;
  const ahead = Math.max(0, Math.round((e - (A?.far ?? a)) * 100));
  return Math.min(EG_TOLL_QUARTERS, Math.ceil((EG_TOLL_QUARTERS * ahead) / road));
}
function tollStep(B, now, out) {
  const spec = specOf(B);
  for (const [sub, m] of living(B)) {
    const q = egTollOf(spec, m, fairOfMember(B, sub), B.h, now);
    if (q > 0) out.push({ k: 'toll', to: sub, q, h: B.h });
  }
}
function arriveWait(B) {
  const owed = living(B).filter(([, m]) => m.hereH !== B.h);
  return owed.length && owed.every(([, m]) => (m.late ?? 0) >= EG_LATE_HALLS) ? EG_LATE_ARRIVE_MS : EG_ARRIVE_MAX_MS;
}
function surplusBank(B, over) {
  if (!(over > 0)) return;
  B.surAcc += over;
  while (B.surAcc >= EG_SURPLUS_MS && B.sur < EG_SURPLUS_MAX) { B.surAcc -= EG_SURPLUS_MS; B.sur++; }
}
function redoubtGain(B, now) {
  const hold = egRedoubtHold(egDecreeRanks(B).press ?? 0), before = egCountLeft(B.cnt, now);
  surplusBank(B, egCountOver(B.cnt, now, hold));
  B.cnt = egCountRedoubt(egCountHold(B.cnt, now), now, Math.max(0, B.op + EG_LAST_WORD_MS - now), hold);
  return B.cnt.left - before;
}
function redoubt(B, now, rng, out) {
  for (const [sub, m] of Object.entries(B.mem)) if (m.down) egFall(B, sub, now, out, null);
  clearHall(B, now);
  countPart(B);
  if (B.F) egGone(B.F, egBodiesOf(B.F, EG_ROLE.add), EG_GONE.crumbled, '', now, out);
  const page = egAnnalsLordPage(specOf(B).lord ?? '');
  if (page >= 0) for (const [sub, m] of living(B)) if (!((m.pages ?? 0) & (2 ** page))) { m.pages = (m.pages ?? 0) + 2 ** page; out.push({ k: 'egot', to: sub, w: 'page', p: page }); }
  if (B.rh) { egEnd(B, 'rehearsal', now, out); return; }
  const dm = egChartOf(B);
  const w = egCircleOfHall(B.h), L = living(B), total = L.reduce((s, [, m]) => s + m.dc, 0), n = Math.max(1, L.length);
  const earned = egLordsFight(B.F, specOf(B), { co: L }, now), earners = L.filter(([sub]) => EG_SEAM.earned(earned, sub));
  const valk = w % 5 === 0;
  B.rd = w; B.rdAt = now;
  const lone = L.length === 1 && Object.values(B.mem).filter((m) => m.in).length >= 4;
  const gain = B.covenant ? 0 : redoubtGain(B, now);
  if (B.covenant) B.cnt = egCountHold(B.cnt, now);
  const lk = specOf(B).lord ?? '', ft = B.F ? egFeatBits(lk, B.F, { covenant: B.covenant, now }) : 0;
  const co = companyOf(B);
  for (const [sub, m] of earners) {
    measureFold(m, fairOfMember(B, sub));
    owe(B, sub, { q: 'w', w, h: B.h, t: secs(now - B.wk), n: earners.length, ew: B.ew, l: m.lv, vs: (m.vs ?? []).slice(0, 32), fl: m.falls ?? 0, ...(lone ? { lb: 1 } : {}), ...(B.wg?.length ? { wg: B.wg } : {}), ...(lk ? { lk, ft } : {}),
      sh: total > 0 ? Math.max(0, Math.min(EG_SHARE_WHOLE, Math.round((EG_SHARE_WHOLE * m.dc) / total))) : 0, m: measuresOut(m), co });
    m.rel = [...(m.rel ?? []), w];
  }
  for (const m of Object.values(B.mem)) { m.mz = null; if (m.fair) m.fair.mzd = 1; }
  if (valk) heraldOwe(B, now, { k: 'rd', w, h: B.h, t: secs(now - B.wk), ew: B.ew ?? 0, ...heraldCompany(B), by: earners.map(([, m]) => m.name ?? '') });
  if (lone && !L[0][1].lbSaid) { L[0][1].lbSaid = 1; heraldOwe(B, now, { k: 'lb', n: L[0][1].name ?? '', lk, c: entrants(B).length }); }
  if (valk) B.resp += EG_RESPITE_VALK_MS;
  for (const m of Object.values(B.mem)) { m.dc = 0; m.act = 0; }
  B.log.push({ h: B.h, rd: w, lord: specOf(B).lord });
  egStratumAt(B, w);
  B.F = null;
  B.sg = 'rest'; B.sa = now; B.su = now + EG_RD_WINDOW_MS + EG_REST_MS; B.hw = 0; B.dn = 0;
  B.rdSeq = { recalled: 0, window: 0, valk };
  out.push({ k: 'rd', w, h: B.h, at: now, cl: Math.round(egCountLeft(B.cnt, now)), g: Math.round(gain), v: valk ? 1 : 0, cov: B.covenant ? 1 : 0, ...(dm.length ? { dm } : {}) }, egStageWord(B, now));
}
function restStep(B, now, rng, out) {
  const S = B.rdSeq ?? {};
  if (!S.recalled && now >= B.rdAt + EG_RD_RECALL_MS) {
    S.recalled = 1;
    const spec = specOf(B), c = spec.fight ?? spec.arrive;
    for (const [sub, m] of Object.entries(B.mem)) if (m.in && !m.alive && !m.forsaken && m.recall > 0) recall(B, sub, 1, [c.x, c.z], now, out);
  }
  if (!S.window && now >= B.rdAt + EG_RD_WINDOW_MS) {
    S.window = 1;
    const ash = egDecreeRanks(B).ashen ?? 0;
    out.push({ k: 'eheal', p: ash >= 2 ? 0.25 : ash || B.tide === 'hungering' ? 0.5 : 1, why: 'rest' });
    out.push(...egOffers(B, B.rd, S.valk, rng, now));
    if (B.covenant) out.push({ k: 'esay', w: 'covenantrest' });
    else {
      egDecreesAsk(B, egCircleOfHall(B.h) + 1, rng, now, out);
      egAsk(B, 'ready', [1], now, out);
      if (B.resp >= EG_RESPITE_MIN_MS) egAsk(B, 'respite', [1], now, out);
    }
    out.push(egStateOf(B, now));
  }
}
function nextCircle(B, now, rng, out) {
  egPicksClose(B);
  const due = egAsksDue(B, now, true);
  if (B.covenant) { egEnd(B, 'home', now, out); return; }
  if (!living(B).length) { egEnd(B, 'gone', now, out); return; }
  const c = egCircleOfHall(B.h) + 1;
  B.dc = [...(B.next?.c === c ? B.next.dc ?? [] : []), ...egDecreesChosen(B, due)];
  B.bargainDc = [];
  B.tide = egTideOf(c, rng);
  B.h = egFirstHallOf(c);
  B.sg = 'arrive'; B.sa = now; B.pulledAt = now; B.hw = 0; B.dn = 0; B.gatherAt = 0;
  for (const [, m] of living(B)) m.hereH = 0;
  B.su = now + arriveWait(B);
  out.push(egStageWord(B, now), egStateOf(B, now));
}
function asksStep(B, now, rng, out) {
  if (!(B.asks ?? []).length) return;
  const due = egAsksDue(B, now).sort((a, b) => (a.q === 'respite' ? 1 : 0) - (b.q === 'respite' ? 1 : 0));
  const dec = due.filter((a) => a.q.startsWith('dec:'));
  if (dec.length && B.next) B.next.dc = [...(B.next.dc ?? []), ...egDecreesChosen(B, dec)];
  let again = false;
  for (const a of due) {
    const yes = egAskResult(a) === 1;
    if (a.q === 'bargain' && yes) {
      const D = egBargainDecree(B, rng);
      if (D) { for (const [sub, y] of Object.entries(a.v)) if (y === 1 && B.mem[sub]?.alive) egGive(B.mem[sub], 'rel', egCircleOfHall(B.h)); out.push({ k: 'esay', w: 'bargain', t: D.name }, egStateOf(B, now)); }
    } else if (a.q === 'respite' && yes && B.sg === 'rest') {
      const add = Math.min(EG_RESPITE_STEP_MS, B.resp);
      B.resp -= add; B.su += add; again = true;
      out.push(egStageWord(B, now), { k: 'esay', w: 'respite', t: String(Math.round(add / 1000)) });
    } else if (a.q === 'ready' && yes && B.sg === 'rest') {
      B.su = Math.min(B.su, now + EG_READY_MS);
      out.push(egStageWord(B, now), { k: 'esay', w: 'ready' });
    }
    out.push({ k: 'asked', q: a.q, r: egAskResult(a, a.q.startsWith('dec:')) });
  }
  if (again) { egAsk(B, 'ready', [1], now, out); if (B.resp >= EG_RESPITE_MIN_MS) egAsk(B, 'respite', [1], now, out); }
  if (dec.length) out.push(egStateOf(B, now));
}

/**
 * @param {any} B
 * @param {number} now
 * @param {{sub: string, sx: number, z: number, dead: boolean, at?: number}[]} bodies
 * @param {() => number} rng
 */
export function egStep(B, now, bodies, rng) {
  const out = [];
  if (B.end) return out;
  if (now >= B.op + EG_LAST_WORD_MS) { egEnd(B, 'last', now, out); return out; }
  const spec0 = B.h > 0 ? specOf(B) : null;
  for (const b of bodies) {
    const m = B.mem[b.sub];
    if (!m || !m.in || !m.alive || m.home) continue;
    m.seenAt = Math.max(m.seenAt, b.at ?? now);
    if (b.dead) egLayDown(B, b.sub, now, out, spec0 ? local(spec0, b) : null);
  }
  for (const [sub, m] of Object.entries(B.mem)) if (m.down && (now - m.down >= EG_DOWN_MS || !living(B).length)) egFall(B, sub, now, out, null);
  if (B.sg === 'trial') for (const [sub, m] of living(B)) if (now - Math.max(m.seenAt, B.hw) > EG_ABSENT_TRIAL_MS) egFall(B, sub, now, out, null);
  if (B.wk && !living(B).length) { egEnd(B, B.sg === 'rest' ? 'gone' : 'wipe', now, out); return out; }
  asksStep(B, now, rng, out);
  const T = egTimes(clockRec(B)), alive = bodies.filter((b) => { const m = B.mem[b.sub]; return m && m.in && m.alive && !m.home && !b.dead; });
  if (B.sg === 'wait') {
    if (now >= B.su) { B.h = egStartHall(B.ew); egStrataTo(B, B.ew); B.sg = 'arrive'; B.sa = now; B.su = T.admitUntil; B.pulledAt = now; out.push(egStageWord(B, now)); }
    return out;
  }
  const spec = specOf(B);
  const inHall = alive.map((b) => local(spec, b)).filter(Boolean);
  for (const b of inHall) B.mem[b.sub].pose = { x: b.x, z: b.z, h: B.h };
  mementoStep(B, spec, inHall, now, out);
  let heard = false;
  if (B.sg === 'trial' || B.sg === 'closing') for (const b of inHall) { const m = B.mem[b.sub]; if (m.hereH !== B.h && m.downH !== B.h && egOnArrive(spec, b.x, b.z, 1.5, b.y)) { m.hereH = B.h; heard = true; } }
  if (B.sg === 'arrive') for (const b of inHall) if (B.mem[b.sub].hereH !== B.h && egOnArrive(spec, b.x, b.z, 1.5, b.y)) { B.mem[b.sub].hereH = B.h; heard = true; }
  if (heard) out.push({ k: 'co', co: egCompanyOf(B) });
  tubeSaid(B, now, out);
  if (B.sg === 'arrive') {
    const L = living(B);
    const all = B.wk ? L.length > 0 && L.every(([, m]) => m.hereH === B.h) : B.co.every((c) => B.mem[c.sub]?.in && B.mem[c.sub].alive && B.mem[c.sub].hereH === B.h);
    if (all && !B.gatherAt) { B.gatherAt = now; B.su = now + EG_GATHER_MS; out.push(egStageWord(B, now)); }
    if (B.gatherAt && now >= B.gatherAt + EG_GATHER_MS) { wake(B, now, rng, out); return out; }
    if (!B.wk && !B.gatherAt && now >= T.admitUntil) { if (L.length) wake(B, now, rng, out); else egEnd(B, 'empty', now, out); return out; }
    const wait = B.wk ? arriveWait(B) : 0;
    if (B.wk && !B.gatherAt && B.su !== B.pulledAt + wait) { B.su = B.pulledAt + wait; out.push(egStageWord(B, now)); }
    if (B.wk && !B.gatherAt && now >= B.pulledAt + wait) { wake(B, now, rng, out); return out; }
    return out;
  }
  if (B.sg === 'rest') { restStep(B, now, rng, out); if (now >= B.su) nextCircle(B, now, rng, out); return out; }
  if (B.sg === 'closing') {
    if (B.cnt.at > 0 && now >= B.dn + EG_CLOSING_COUNT_MS) { B.cnt = egCountHold(B.cnt, now); out.push(egStageWord(B, now)); }
    if (B.cnt.at > 0 && egCountLeft(B.cnt, now) <= 0) { egEnd(B, 'tear', now, out); return out; }
    cacheStep(B, spec, inHall, now, rng, out);
    vaultStep(B, spec, inHall, out);
    if (B.F) fragStep(B, B.F, spec, now, inHall, inHall, rng, out);
    if (spec.fork && forkClosing(B, spec, inHall, now)) out.push(egStageWord(B, now));
    goldRun(B, spec, now, out);
    doorWord(B, spec, inHall, out);
    const L = living(B);
    if (now >= B.su || (L.length && L.every(([, m]) => m.downH === B.h))) pull(B, now, out);
    return out;
  }
  if (egCountLeft(B.cnt, now) <= 0) {
    if (spec.kind === 'court' && B.F && (egLordsFell(B.F) || egLordsAwake(B.F))) { if (!egLordsFell(B.F) && !B.covenant) { B.covenant = 1; out.push({ k: 'esay', w: 'covenant' }); } }
    else { egEnd(B, 'tear', now, out); return out; }
  }
  trial(B, spec, now, inHall, rng, out);
  return out;
}

function goldRun(B, spec, now, out) {
  if (B.gold || !(spec.kind === 'span' || spec.kind === 'deepway' || spec.kind === 'brink')) return;
  const L = living(B);
  if (L.length < 2 || now > B.dn + EG_CLOSING_COUNT_MS) return;
  if (!L.every(([, m]) => m.downH === B.h || m.atEndH === B.h)) return;
  B.gold = 1;
  const want = egCountLeft(B.cnt, now) + EG_GOLD_RUN_MS;
  surplusBank(B, egCountOver(B.cnt, now, EG_GOLD_RUN_MS));
  B.cnt = { left: Math.min(want, EG_COUNT_CAP_MS), at: B.cnt.at > 0 ? now : 0 };
  out.push(egStageWord(B, now), { k: 'esay', w: 'goldrun' });
}
function cacheStep(B, spec, inHall, now, rng, out) {
  const C = B.cache, at = spec.spots.cache?.[0];
  if (!C || !at || C.lost) return;
  for (const b of inHall) {
    const m = B.mem[b.sub];
    if (!m || C.took[b.sub] || dist(b.x, b.z, at.x, at.z) > EG_TOUCH_M || !fairOf(B, b.sub)) continue;
    if (b.x != null) m.atEndH = B.h;
    if (C.mimic) { C.mimic = 0; C.lost = 1; if (!B.F) B.F = egFightNew(spec, now, living(B).map(([, x]) => x.lv)); const [lk] = egLegionRaise(B.F, [EG_KIND.lurker], [[at.x, at.z]], now, out); if (lk) egSetFl(B.F, lk, EG_FL.dormant, false, out); out.push({ k: 'esay', w: 'mimic' }); return; }
    C.took[b.sub] = 1;
    egGive(m, C.k, 1, rng);
    out.push({ k: 'egot', to: b.sub, w: C.k }, { k: 'run', r: egRunOf(b.sub, m) });
  }
}
function mementoStep(B, spec, inHall, now, out) {
  if (!B.mementos.length) return;
  const niches = (spec.spots.niche ?? []).map((q) => [q.x, q.z]);
  for (const q of B.mementos) {
    if (!q.by) {
      if (q.h !== B.h) continue;
      const c = inHall.find((b) => dist(b.x, b.z, q.x, q.z) <= EG_MEMENTO_REACH && fairOf(B, b.sub));
      if (c) { q.by = c.sub; out.push({ k: 'esay', w: 'memento', n: memberName(B, c.sub), t: memberName(B, q.s) }, egStateOf(B, now)); }
      continue;
    }
    const c = inHall.find((b) => b.sub === q.by);
    if (!c) continue;
    q.x = c.x; q.z = c.z; q.h = B.h;
    const niche = niches.find(([x, z]) => dist(c.x, c.z, x, z) <= EG_MEMENTO_REACH + 0.5);
    if (niche && fairOf(B, q.by)) recall(B, q.s, EG_MEMENTO_PCT, [niche[0], niche[1] + 1.5], now, out);
  }
}

function trial(B, spec, now, inHall, rng, out) {
  const F = B.F;
  if (!F) return;
  egCarry(F, now);
  const view = egFightView(spec), span = spec.kind === 'span';
  const here = span ? inHall.filter((b) => egGroundAt(view, b.x, b.y, b.z, EG_SPAN_GROUND_PAD_M)) : inHall.filter((b) => egOnFight(view, b.x, b.z, 4, b.y));
  const D = F.D ?? {};
  const wave = (spots, k = egWaveSize(F.n), src = null, only = null) => {
    if (!spots.length) return [];
    const grow = (F.mem.grow ??= {}), size = k + (src != null && grow[src] ? 1 : 0), room = egLegionRoom(F);
    if (src != null) {
      if (room < Math.min(size + (D.swarm ?? 0), egLegionCapOf(F))) { grow[src] = 1; return []; }
      delete grow[src];
    }
    if (Math.min(size, room) <= 0) return [];
    F.waveNo = (F.waveNo ?? 0) + 1;
    const kinds = egWaveKinds(F, rng, size, { swarm: D.swarm ?? 0, waveNo: F.waveNo, sky: !spec.chamber, room, only });
    return egLegionRaise(F, kinds, spots, now, out, { wave: F.waveNo });
  };
  fragStep(B, F, spec, now, inHall, here, rng, out);
  errandStep(B, F, spec, now, inHall);
  if (egLordsOf(F).length) { const lf = egLordsFight(F, spec, {}, now); for (const b of inHall) { const mm = B.mem[b.sub]; EG_SEAM.join(lf, b.sub, mm.name, mm.lv, now, null, { admits: mm.alive && mm.in && !mm.home }); } }
  const lordCtx = { decrees: D, n: F.n, covenant: B.covenant, nums: Object.fromEntries(B.co.map((c) => [c.sub, c.n])) };
  const legionCtx = {
    decrees: D,
    anchor: spec.kind === 'court' ? (() => { const L0 = egLordsOf(F)[0]; return L0 ? [L0.x, L0.z] : null; })() : null,
    fadeOf: (sub, t) => (B.mem[sub]?.fadeUntil ?? 0) > t,
    pool: poolTo(F, out),
    rally: F.rally,
    sapGoal: (a) => sapperGoal(F, spec, a),
    sapAt: (a) => sapperReach(F, spec, a, now, out),
    ghostHit: (g, t) => { t.hp -= Math.max(1, F.mean * 1.5); if (t.hp <= 0) { egGone(F, [t], EG_GONE.slain, "A Battlemage's Ghost", now, out); egAddSlain(F, spec, t, null, now, here, out, legionCtx); } },
    deserterGoal: () => { if (F.await != null) return null;
      const r = egObjsOf(F, 'rift').filter((o) => o.hp > 0 && !egHas(o, EG_FL.ward)); return r[0] ? [r[0].x, r[0].z] : null; },
    deserterHit: () => { const r = egObjsOf(F, 'rift').filter((o) => o.hp > 0 && !egHas(o, EG_FL.ward))[0]; if (r) { r.hp -= F.mean * 2; if (r.hp <= 0) { r.hp = 0; F.desClosed = (F.desClosed ?? 0) + 1; riftClosed(B, F, spec, r, 'The Deserter', now, out); } } },
  };
  Object.defineProperty(F, 'legionCtx', { value: legionCtx, enumerable: false, writable: true, configurable: true });
  vaultStep(B, spec, inHall, out);
  if (spec.kind === 'span' || spec.kind === 'brink') {
    if (span) spanLegion(F, view, now, inHall, egLegionRoom(F), out);
    if (egBodiesOf(F, EG_ROLE.add).length) egLegionStep(F, view, now, here, rng, out, span ? { ...legionCtx, span: 1, shadow: inHall, isles: view.fl.filter((f) => f.g === 'island' || f.g === 'plate') } : legionCtx);
    captiveStep(B, F, rng, out);
    const first = doorOpener(B, spec, inHall);
    if (first) door(B, spec, now, out, inHall, first.sub);
    else doorWord(B, spec, inHall, out);
    if (span) { egBlowsStep(F, view, now, here, out, egWatchOf(B)); fightTail(F, now, out); }
    else egMovesOut(F, out);
    return;
  }
  if (F.await != null) {
    if ((spec.kind === 'scriptorium' ? inHall.filter((b) => egOnTrialGround(spec, b)) : here).length) delete F.await;
    else { const dt = now - F.await; F.await = now; for (const k of EG_AWAIT_CLOCKS) if (F[k] > 0) F[k] += dt; }
  }
  const kind = spec.kind, v = spec.variant;
  if (kind === 'yard' || (kind === 'deepway' && F.chamber === 0)) {
    const rifts = egObjsOf(F, 'rift');
    if (v === 'wellspring') {
      const spring = rifts.find((o) => o.great);
      const anchors = egObjsOf(F, 'anchor');
      if (spring) egSetFl(F, spring, EG_FL.ward, anchors.length > 0, out);
      F.pg.anchors = anchors.length;
      if (!spring) { door(B, spec, now, out); return; }
      if (now >= F.waveAt) {
        F.waveAt = now + egWaveEveryMs(F.c); wave(ringSpots(spec, spring.x, spring.z, 3, egWaveSize(F.n), rng, spring.y), egWaveSize(F.n), spring.i);
        if (F.brokenAnchors?.length && egLegionRoom(F) > 0) egLegionRaise(F, [EG_KIND.sapper], [[spring.x, spring.z]], now, out, { wave: F.waveNo });
      }
    } else if (v === 'muster') {
      const std = egBodiesOf(F, EG_ROLE.add, EG_KIND.standard)[0];
      if (!std) { door(B, spec, now, out); return; }
      if (now >= F.waveAt) { F.waveAt = now + egWaveEveryMs(F.c); for (const p of F.rally ?? []) wave([p], Math.ceil(egWaveSize(F.n) / 2)); }
    } else if (v === 'holdfast') {
      const relic = egObjsOf(F, 'relic')[0];
      const onIt = relic && here.some((b) => dist(b.x, b.z, relic.x, relic.z) <= (relic.r ?? 6));
      if (onIt) F.holdMs += 250;
      for (const a of egBodiesOf(F, EG_ROLE.add)) if (relic && !egHas(a, EG_FL.friend) && dist(a.x, a.z, relic.x, relic.z) <= 2.5) { egGone(F, [a], EG_GONE.fed, '', now, out); F.relic -= 4; }
      if (F.relic <= 0 && relic) {
        F.relic = EG_RELIC_MAX; F.holdMs = Math.floor(F.holdMs / 2);
        for (const q of spec.rifts.slice(3, 5)) { if (F.riftSpots.length >= 5) break; F.riftSpots.push(q); const o = egRaiseObj(F, 'rift', q.x, q.z, 1, now, out, { r: 1.3 }); egSetFl(F, o, EG_FL.ward, true, out); }
        out.push({ k: 'esay', w: 'relicbroken' });
      }
      F.pg.hold = Math.min(F.holdNeed, F.holdMs); F.pg.relic = F.relic;
      if (F.holdMs >= F.holdNeed) { door(B, spec, now, out); return; }
      if (now >= F.waveAt) { F.waveAt = now + egWaveEveryMs(F.c); for (const [j, q] of F.riftSpots.entries()) wave([[q.x, q.z]], Math.ceil(egWaveSize(F.n) / 2), `h${j}`); }
    } else {
      const standing = rifts.filter((o) => o.hp > 0);
      F.pg.rifts = [standing.length, rifts.length + (F.closed ?? 0)];
      if (!standing.length) {
        if (spec.twist === 'deserter' && (F.desClosed ?? 0) >= (F.coClosed ?? 0) && B.cache) { B.cache.lost = 1; out.push({ k: 'esay', w: 'desertertook' }); }
        else if (spec.twist === 'deserter') for (const [sub, m] of living(B)) { egGive(m, 'shard', 1, rng); out.push({ k: 'egot', to: sub, w: 'shard' }); }
        if (kind === 'deepway') F.chamberDone = 1; else { door(B, spec, now, out); return; }
      }
      if (F.wander && now >= F.wanderAt) {
        F.wanderAt = now + 20_000;
        for (const [j, o] of standing.entries()) { const socks = (spec.spots.socket ?? []).filter((s) => s.k === j); const to = socks[Math.floor(rng() * socks.length)]; if (to) egWalk(F, o, to.x, to.z, 0, 2.0, now, spec, 0, true); }
      }
      if (now >= F.waveAt && standing.length) {
        F.waveAt = now + egWaveEveryMs(F.c);
        for (const q of standing) { const toward = Math.atan2(spec.fight.x - q.x, spec.fight.z - q.z), k = Math.max(1, Math.ceil(egWaveSize(F.n) / 2)), spots = []; for (let i = 0; i < k; i++) { const a = toward + (i - (k - 1) / 2) * 0.6; spots.push([q.x + Math.sin(a) * 2.2, q.z + Math.cos(a) * 2.2]); } wave(spots, k, q.i); }
        if (F.closedSpots?.length && egLegionRoom(F) > 0) { const [s] = egLegionRaise(F, [EG_KIND.sapper], [[standing[0].x, standing[0].z]], now, out, { wave: F.waveNo }); if (s) s.goal = nearestClosed(F, s); }
      }
    }
  } else if (kind === 'rampart') {
    if (v === 'gauntlet') {
      for (const g of F.gauntlet) {
        if (g.done) continue;
        if (g.i && !egBodyById(F, g.i)) { g.done = 1; out.push({ k: 'esay', w: 'silenced' }); continue; }
        const pl = g.p.plate, on = pl && here.concat(inHall).some((b) => dist(b.x, b.z, pl[0], pl[1]) <= EG_TOUCH_M);
        if (on) { g.stood = g.stood ? g.stood : now; if (now - g.stood >= EG_SILENCE_MS) { g.done = 1; const c = egBodyById(F, g.i); if (c) egGone(F, [c], EG_GONE.crumbled, '', now, out); out.push({ k: 'esay', w: 'silenced' }); } } else g.stood = 0;
      }
      F.pg.left = F.gauntlet.filter((g) => !g.done).length;
      F.pg.silenced = F.gauntlet.map((g) => g.done);
      if (!F.pg.left) { door(B, spec, now, out); return; }
    } else if (v === 'winch') {
      const plates = spec.spots.winch ?? [], need = Math.min(2, living(B).length);
      const on = inHall.filter((b) => plates.some((p) => dist(b.x, b.z, p.x, p.z) <= EG_TOUCH_M)).length;
      if (on >= need) F.winch += 250;
      F.pg.winch = Math.min(EG_WINCH_MS, F.winch);
      if (F.winch >= EG_WINCH_MS) { door(B, spec, now, out); return; }
    } else {
      const bearers = egBodiesOf(F, EG_ROLE.add, EG_KIND.bearer);
      if (!bearers.length) { door(B, spec, now, out); return; }
      const gx = (spec.gate.bearers ?? []).reduce((a, q, j, all) => a + q.x / all.length, 0), held = egBodiesOf(F, EG_ROLE.add).some((a) => a.march && dist(a.x, a.z, gx, spec.gate.z) <= EG_GATE_HOLD_M);
      for (const b of bearers) egSetFl(F, b, EG_FL.ward, held, out);
      if (held && !F.gateSaid) { F.gateSaid = 1; out.push({ k: 'esay', w: 'gateheld' }); }
    }
    if (v !== 'gauntlet' && now >= F.waveAt) {
      F.waveAt = now + EG_MARCH_EVERY_MS;
      const k = egWaveSize(F.n), spots = [];
      for (let i = 0; i < k; i++) spots.push([(i - (k - 1) / 2) * 1.4, spec.gate.z - 8 - (i % 2) * 1.5]);
      for (const a of wave(spots, k)) a.march = 1;
      const bast = spec.discs.filter((d) => d.role === 'bastion');
      if (bast.length && egLegionRoom(F) > 0) { const d = bast[Math.floor(rng() * bast.length)]; egLegionRaise(F, [EG_KIND.breaker], [[d.x, d.z]], now, out, { wave: F.waveNo }); }
    }
  } else if (kind === 'athenaeum') {
    F.pg.st = [...F.lock.st]; F.pg.f = F.lock.f; F.pg.lit = F.lock.lit ?? 0;
    if (F.lock.ok) {
      if (F.turns <= F.best) { for (const [, m] of living(B)) m.athFree = 1; out.push({ k: 'esay', w: 'orrerytrue' }); }
      door(B, spec, now, out); return;
    }
    if (now >= F.waveAt) { F.waveAt = now + EG_LOCK_EVERY_MS; const k = Math.ceil(F.n / 4); wave(ringSpots(spec, spec.fight.x, spec.fight.z, spec.fight.r - 3, k, rng), k, null, EG_KIND.harrier); }
  } else if (kind === 'proving' || (kind === 'deepway' && F.chamber === 1)) {
    if (F.escortAt > 0 && now >= F.escortAt) { F.escortAt = 0; provingEscort(F, spec, rng, now, out); }
    if (egLordsFell(F)) { if (kind === 'deepway') F.chamberDone = 1; else { door(B, spec, now, out); return; } }
    else if (!egLordsAwake(F)) ringWake(F, spec, champRing(spec), inHall, now, out, lordCtx);
  } else if (kind === 'deepway' && F.chamber === 2) {
    const e = egObjsOf(F, 'engine')[0];
    if (e && here.some((b) => dist(b.x, b.z, e.x, e.z) <= 3)) F.engineHeld += 250;
    F.pg.hold = Math.min(EG_ENGINE_HOLD_MS, F.engineHeld);
    if (F.engineHeld >= EG_ENGINE_HOLD_MS) F.chamberDone = 1;
    if (!F.chamberDone && now >= F.waveAt && e) { F.waveAt = now + egWaveEveryMs(F.c); wave(ringSpots(spec, e.x, e.z, 10, egWaveSize(F.n), rng, spotY(spec, e))); }
  } else if (kind === 'scriptorium') {
    F.pg.quiet = Math.max(0, F.quietUntil - now);
    if (now >= F.quietUntil) { door(B, spec, now, out); return; }
  } else if (kind === 'court') {
    const lords = egLordsOf(F);
    egZonesKeep(F, now, out);
    if (egLordsFell(F)) { redoubt(B, now, rng, out); return; }
    if (!egLordsAwake(F)) {
      if (ringWake(F, spec, spec.ring, inHall, now, out, lordCtx)) { F.waveAt = now + EG_ESCORT_EVERY_MS + (F.still ?? 0); F.lordAt = now; }
    } else {
      if (now >= F.waveAt) {
        F.waveAt = now + EG_ESCORT_EVERY_MS;
        const L0 = lords[0];
        if (L0) {
          wave(ringSpots(spec, L0.x, L0.z, 12, egWaveSize(F.n), rng, L0.y));
          if (!(F.sever && L0.ph === 1) && egLegionRoom(F) > 0) { const [s] = egLegionRaise(F, [EG_KIND.sapper], ringSpots(spec, L0.x, L0.z, 16, 1, rng, L0.y), now, out, { wave: F.waveNo }); if (s) s.lordGoal = L0.i; }
        }
      }
    }
    const said0 = out.length;
    out.push(...EG_SEAM.step(egLordsFight(F, spec, lordCtx, now), now, here, rng));
    tallySays(F, out, said0);
    rallyingCry(B, F, out, said0, now);
  }
  if (kind !== 'court' && egLordsOf(F).length) out.push(...EG_SEAM.step(egLordsFight(F, spec, lordCtx, now), now, here, rng));
  if (kind === 'deepway' && F.chamberDone && !F.saidDone) { F.saidDone = 1; out.push({ k: 'esay', w: 'chamberdone' }); }
  if (kind === 'deepway' && F.chamberDone && doorOpener(B, spec, inHall)) { door(B, spec, now, out); return; }
  if (kind === 'deepway' && F.chamberDone) doorWord(B, spec, inHall, out);
  captiveStep(B, F, rng, out);
  hazards(B, F, spec, now, here, rng, out);
  legionCtx.hunted = huntStep(B, F, view, spec, now, inHall, out);
  egLegionStep(F, view, now, here, rng, out, legionCtx);
  egBlowsStep(F, view, now, here, out, egWatchOf(B));
  for (const bl of F.blows) {
    if (bl.counted || now < bl.at) continue;
    bl.counted = 1;
    for (const m of egStruck(bl, here)) { const mm = B.mem[m.sub]; if (mm) mm.struck = (mm.struck ?? 0) + 1; }
    if (bl.o && egLordsOf(F).some((L) => L.i === bl.o)) for (const m of here) if (B.mem[m.sub] && egBlowNear(bl, m.x, m.z) <= EG_COUNTER_M) B.mem[m.sub].lordLandedAt = bl.at;
  }
  fightTail(F, now, out);
}
function ringWake(F, spec, ring, inHall, now, out, ctx) {
  const H = egByHeight(spec) && Number.isFinite(ring.y) ? ring.y : NaN;
  const inRing = inHall.filter((b) => dist(b.x, b.z, ring.x, ring.z) <= ring.r && (!Number.isFinite(H) || egBears(H, egFeetY(spec, b.y))));
  if (inRing.length && !F.ringAt) F.ringAt = now;
  if (!((inRing.length && inRing.length === inHall.length) || (F.ringAt && now >= F.ringAt + EG_WAKE_RING_MS))) return false;
  egLordsWake(F, spec, now, out, ctx);
  return true;
}
/** @param {any} spec */
export function champRing(spec) {
  const ch = spec.kind === 'deepway' ? spec.spots?.chamber?.[0] : null, fx = ch?.x ?? spec.foe?.x ?? 0, fz = ch?.z ?? spec.foe?.z ?? 0;
  const fy = egFeetY(spec, ch ? spotY(spec, ch) : spec.foe?.y), f = Number.isFinite(fy) ? egFightPieceAt(spec, fx, fz, 0, fy) : (spec.fl ?? []).find((q) => egPieceIn(q, fx, fz));
  const [x, z] = f?.t === 'd' && !ch ? [f.x, f.z] : [fx, fz];
  const edge = !f ? EG_CHAMP_RING_M + 1 : f.t === 'd' ? f.r - Math.hypot(x - f.x, z - f.z) : f.t === 'p' ? egPolyEdgeDist(f.poly, x, z) : f.hw;
  return Number.isFinite(fy) ? { x, z, r: Math.max(EG_CHAMP_RING_MIN_M, edge - 1), y: f?.y ?? fy } : { x, z, r: Math.max(EG_CHAMP_RING_MIN_M, edge - 1) };
}
export const EG_CHAMP_RING_M = 13;
export const EG_CHAMP_RING_MIN_M = 4;
function fightTail(F, now, out) {
  egMovesOut(F, out);
  egHpOut(F, now, out);
  if (F.mem.txDirty) { F.mem.txDirty = 0; egTethersOut(F, out); }
  if (F.mem.mkDirty) { F.mem.mkDirty = 0; egMarksOut(F, out); }
  if (now - F.stateAt >= EG_STATE_EVERY_MS) { F.stateAt = now; out.push(EG_SEAM.stateOf(egLordsFight(F, null, {}, now))); }
}
const _ahead = [0, 0];
function spanLegion(F, view, now, inHall, cap, out) {
  if (!inHall.length) return;
  const D = F.D ?? {};
  let due = 0, room = cap;
  if (now >= F.waveAt) { F.waveAt = now + egWaveEveryMs(F.c); due++; }
  if (D.pack && now >= F.packAt) { F.packAt = now + (D.pack >= 2 ? 20_000 : 30_000); due++; }
  const isles = view.fl.filter((f) => f.g === 'island' || f.g === 'plate');
  for (; due > 0; due--) {
    const n = Math.min(egWaveSize(F.n), room);
    if (n <= 0) return;
    room -= n;
    F.waveNo = (F.waveNo ?? 0) + 1;
    let la = egRouteAlong(view, inHall[0]);
    for (const q of inHall) la = Math.max(la, egRouteAlong(view, q));
    const isle = egIsleAhead(isles, la, view);
    const divers = F.band >= 2 && isle && F.waveNo % 2 === 1 ? Math.ceil(n / 2) : 0;
    const kinds = [], spots = [];
    for (let j = 0; j < n; j++) {
      if (j < divers) { const a = (j / divers) * Math.PI * 2; kinds.push(EG_KIND.diver); spots.push([...egAirKeep(view, isle.x + Math.sin(a) * EG_DIVER_WAIT_R, isle.z + Math.cos(a) * EG_DIVER_WAIT_R), isle.y ?? 0]); continue; }
      const m = inHall[j % inHall.length], s = j % 2 ? 1 : -1;
      const [hx, hz] = egRouteAhead(view, m, EG_SHADOW_AHEAD_M, s * EG_SHADOW_SIDE_M, _ahead);
      kinds.push(EG_KIND.harrier); spots.push([...egAirKeep(view, hx, hz), egAirY(view, m, {})]);
    }
    egLegionRaise(F, kinds, spots, now, out, { wave: F.waveNo });
  }
}
function huntStep(B, F, view, spec, now, inHall, out) {
  const hunted = [];
  if (!EG_HUNT_KINDS.includes(spec.kind)) return hunted;
  for (const b of inHall) {
    const m = B.mem[b.sub];
    if (!m) continue;
    if (egGroundAt(view, b.x, b.y, b.z, EG_STRIKE_PAD_M)) {
      m.flH = B.h; m.offAt = 0;
      if (egMarkOf(F, b.sub, 7)) { egUnmark(F, b.sub, 7); F.mem.mkDirty = 1; }
      if (F.hunt) delete F.hunt[b.sub];
      continue;
    }
    if (m.flH !== B.h) continue;
    if (!m.offAt) m.offAt = now;
    if (now - m.offAt <= EG_HUNT_AFTER_MS) continue;
    hunted.push(b);
    const mk = egMarkOf(F, b.sub, 7);
    if (!mk || mk[2] <= now) { egMark(F, b.sub, 7, now + EG_HUNT_MARK_MS); F.mem.mkDirty = 1; }
    if ((F.hunt ??= {})[b.sub]) continue;
    F.hunt[b.sub] = now;
    const stand = egBodiesOf(F, EG_ROLE.add).filter((a) => !egHas(a, EG_FL.friend));
    const room = egLegionRoom(F);
    if (stand.some((a) => a.k === EG_KIND.harrier) || room <= 0) continue;
    egLegionRaise(F, Array(Math.min(EG_HUNT_RAISE, room)).fill(EG_KIND.harrier), [egKeepOnFight(view, b.x, b.z, 1, b.y)], now, out, { wave: 0 });
  }
  return hunted;
}
function hazards(B, F, spec, now, here, rng, out) {
  const D = F.D ?? {};
  if (D.ashfall && now >= F.ashAt && here.length) {
    F.ashAt = now + (D.ashfall >= 2 ? 8000 : 12_000);
    const m = here[Math.floor(rng() * here.length)];
    egAim(F, spec, { o: 0, s: [shDisc(m.x, m.z, 4)], at: now + 1800, wu: 1800, p: 0.15, b: 4, el: 'fire', nm: 'Ashfall', y: m.y }, here, now, out);
  }
  if (D.sparks && spec.fight && now >= F.sparkAt) {
    F.sparkAt = now + 20_000;
    const k = D.sparks >= 2 ? F.n : Math.ceil(F.n / 2);
    for (const [x, z] of ringSpots(spec, spec.fight.x, spec.fight.z, spec.fight.r * 0.6, k, rng)) { const o = egRaiseObj(F, 'spark', x, z, 1, now, out, { r: 0.6 }); if (o) o.burst = now + 8000; }
  }
  for (const o of egObjsOf(F, 'spark')) if (now >= o.burst) { egGone(F, [o], EG_GONE.crumbled, '', now, out); egAim(F, spec, { o: 0, s: [shDisc(o.x, o.z, 2.5)], at: now + 1200, wu: 1200, p: 0.15, b: 4, el: 'shock', nm: 'Spark', y: o.y }, here, now, out); }
  if (D.pack && now >= F.packAt && spec.fight) {
    F.packAt = now + (D.pack >= 2 ? 20_000 : 30_000);
    const spots = ringSpots(spec, spec.fight.x, spec.fight.z, spec.fight.r - 2, egWaveSize(F.n), rng).slice(0, egLegionRoom(F));
    if (spots.length) egLegionRaise(F, spots.map(() => EG_KIND.harrier), spots, now, out, { wave: 900 + (F.waveNo ?? 0) });
  }
  if (D.soulpools) for (const z of (F.zones ?? []).filter((q) => q.kind === 'soul' && q.until > now)) {
    const s = z.s, holds = (x, zz) => Math.hypot(x - s[1], zz - s[2]) <= s[3];
    if (here.some((m) => holds(m.x, m.z))) continue;
    for (const a of egBodiesOf(F, EG_ROLE.add)) if (holds(a.x, a.z)) a.hp = Math.min(a.max, a.hp + a.max * 0.0075);
  }
  if (B.tide === 'erupts' && spec.kind === 'court' && now >= (F.ventAt ?? 0) && here.length) {
    F.ventAt = now + 9000;
    const m = here[Math.floor(rng() * here.length)];
    egAim(F, spec, { o: 0, s: [shDisc(m.x + (rng() - 0.5) * 6, m.z + (rng() - 0.5) * 6, 3)], at: now + 1500, wu: 1500, p: 0.2, b: 4, el: 'fire', nm: 'Wellhead Vent', y: m.y }, here, now, out);
  }
}
function sapperGoal(F, spec, a) {
  if (a.lordGoal) { const L = egBodyById(F, a.lordGoal); return L ? [L.x, L.z, L.r + 0.6] : null; }
  if (a.goal) { if (!(F.closedSpots ?? []).includes(a.goal)) a.goal = nearestClosed(F, a); return a.goal ? [a.goal[0], a.goal[1], 1.6] : null; }
  const broken = F.brokenAnchors?.[0];
  return broken ? [broken[0], broken[1], 1.6] : null;
}
const nearestClosed = (F, a) => (F.closedSpots ?? []).reduce((b, q) => (!b || dist(q[0], q[1], a.x, a.z) < dist(b[0], b[1], a.x, a.z) ? q : b), null);
function sapperReach(F, spec, a, now, out) {
  const L = a.lordGoal ? egBodyById(F, a.lordGoal) : null, feeds = !!L && L.hp > 0 && (F.mem.fed ?? 0) < SAP_FEEDS_MAX;
  egGone(F, [a], a.lordGoal && !feeds ? EG_GONE.crumbled : EG_GONE.fed, '', now, out);
  if (a.lordGoal) { if (feeds) { F.mem.fed = (F.mem.fed ?? 0) + 1; L.hp = Math.min(L.max, L.hp + L.max * SAP_HEAL); out.push({ k: 'esay', w: 'sapperfed' }); } return; }
  if (a.goal) { if (!(F.closedSpots ?? []).includes(a.goal)) return; F.closedSpots = F.closedSpots.filter((q) => q !== a.goal); egRaiseObj(F, 'rift', a.goal[0], a.goal[1], Math.round((a.goal[2] ?? egHpTeam(F, EG_RIFT_TEAM_S, 5)) / 3), now, out, { r: 1.3 }); out.push({ k: 'esay', w: 'reopened' }); return; }
  const b = F.brokenAnchors?.shift();
  if (b) { egRaiseObj(F, 'anchor', b[0], b[1], Math.round(egHpTeam(F, EG_ANCHOR_S) / 3), now, out, { r: 0.9 }); out.push({ k: 'esay', w: 'relit' }); }
}
function riftClosed(B, F, spec, o, name, now, out) {
  egObjBroken(F, spec, o, name, now, out);
  F.closed = (F.closed ?? 0) + 1;
  (F.closedSpots ??= []).push([o.x, o.z, o.max]);
  for (const [, m] of living(B)) m.lumen = (m.lumen ?? 0) + EG_LUMEN_RIFT;
}

export function egBlow(B, sub, m, pose, now) {
  const out = [];
  const mm = B.mem[sub], F = B.F;
  if (!mm || !mm.in || !mm.alive || mm.home || B.sg !== 'trial' || !F || !pose || m.k !== 'hit') return out;
  const spec = specOf(B), p = local(spec, { sub, sx: pose.sx, y: pose.y, z: pose.z, dead: false });
  const body = p ? egBodyById(F, m.i) : null;
  if (!body) return out;
  const land = (d) => { out.push({ k: 'eland', i: m.i, d: Math.max(0, Math.round(d)), to: sub }); return out; };
  if (egFairRefuses(fairOfMember(B, sub), now)) return land(0);
  const view = egFightView(spec);
  if (egStruckOff(view, body, p.x, p.y, p.z)) return land(0);
  const here = egPosedHere(B);
  mm.pose = { x: p.x, z: p.z, h: B.h };
  for (const bl of F.blows) if (!bl.counted && bl.at <= now && bl.o && egLordsOf(F).some((L) => L.i === bl.o) && egBlowNear(bl, p.x, p.z) <= EG_COUNTER_M) mm.lordLandedAt = Math.max(mm.lordLandedAt ?? -Infinity, bl.at);
  const far = Math.hypot(p.x - body.x, p.z - body.z);
  const vx = egVestigeX(B, sub, p, body, m.r, now, here);
  let mult = vx.x;
  const dm = m.q >= EG_ECHO_Q && m.q < 2 * EG_ECHO_Q ? m.d * egEchoShare(B, sub, p, here) : m.d;
  if (egShieldTurns(body, p.x, p.z)) mult = 0;
  if (body.role === EG_ROLE.obj && body.t === 'heart' && egHas(body, EG_FL.ward)) mult = 0;
  const said0 = out.length, lf = body.role === EG_ROLE.lord ? egLordsFight(F, spec, {}, now) : null;
  if (lf && !EG_SEAM.join(lf, sub, mm.name, mm.lv, now, null, { admits: mm.alive && mm.in && !mm.home })) return land(0);
  const r = lf ? EG_SEAM.hit(lf, sub, dm, m.r, p, now, m.q, { i: m.i, p: mm, x: mult, bx: vx.bx, name: mm.name, here, out, threatX: egThreatX(mm) }) : egHitBody(F, spec, mm, m.i, dm, m.r, p, now, m.q, mult, vx.bx);
  const got = r.got;
  land(got);
  if (got) egShieldSoak(F, body, got, out);
  if (!got || !r.b) return out;
  if (r.b.role === EG_ROLE.add) egLurkerWake(F, r.b, now, out);
  mm.dh += got; mm.dc += got;
  egTallyBlow(mm, F, sub, got, r.b.role === EG_ROLE.lord);
  if (m.r >= 0 && m.r <= 2) mm.kinds[m.r] = (mm.kinds[m.r] ?? 0) + 1;
  if (egMarkFoe(mm, body, m.r, now, sub, far)) egSpotted(F, body, now, out);
  mm.amb = 0;
  egFadeOn(mm, now);
  const b = r.b;
  if (b.role === EG_ROLE.lord) {
    if (b.hp <= 0 && Object.values(B.mem).filter((x) => x.in).length >= 4 && living(B).length === 1) B.loneBeacon = sub;
  } else if (b.role === EG_ROLE.add) {
    if (b.k === EG_KIND.binder && b.cast && (b.cast.dmg += got) >= b.cast.max) egBinderBroken(F, b, out);
    if (b.hp <= 0) addDied(B, F, spec, b, sub, mm, now, here, out);
  } else if (b.role === EG_ROLE.obj && b.hp <= 0) {
    if (b.t === 'fwall') { egGone(F, [b], EG_GONE.slain, mm.name, now, out); if (F.alc) F.alc[b.alc] = 1; out.push({ k: 'esay', w: 'seam', n: mm.name }); }
    else if (b.t === 'rift') { riftClosed(B, F, spec, b, mm.name, now, out); F.coClosed = (F.coClosed ?? 0) + 1; }
    else if (b.t === 'anchor') { egObjBroken(F, spec, b, mm.name, now, out); (F.brokenAnchors ??= []).push([b.x, b.z]); }
    else egObjBroken(F, spec, b, mm.name, now, out);
  }
  hostHits(B, F, spec, sub, mm, { r: m.r, q: m.q, bx: vx.bx, d: dm * mult }, b, got, p, now, here, out);
  if (spec.kind === 'court') tallySays(F, out, said0);
  return out;
}
function hostHits(B, F, spec, sub, mm, w, b, got, p, now, here, out) {
  const r = w.r, foes = () => F.bodies.filter((a) => a !== b && (a.role === EG_ROLE.add || a.role === EG_ROLE.lord));
  const sweep = r === HIT_KINDS.Melee ? egVOf(mm.vs, 'sweeping') : 0;
  if (sweep > 0) {
    const [bx, bz] = egBodyAt(b, now);
    for (const a of F.bodies.filter((q) => q !== b && q.role === EG_ROLE.add)) { const [ax, az] = egBodyAt(a, now); if (dist(ax, az, bx, bz) <= EG_SWEEP_M) hostStrike(B, F, spec, a, got * sweep, w, sub, mm, p, now, here, out); }
  }
  if (r === HIT_KINDS.Spell && mm.mast === EG_M_ID.spillover && b.role === EG_ROLE.add && !(b.hp > 0) && w.d > got) {
    const [bx, bz] = egBodyAt(b, now);
    let to = null, bd = Infinity;
    for (const a of F.bodies.filter((q) => q !== b && q.role === EG_ROLE.add && q.hp > 0 && !egHas(q, EG_FL.friend) && !egHas(q, EG_FL.ward) && !egHas(q, EG_FL.hidden))) {
      const [ax, az] = egBodyAt(a, now), d = dist(ax, az, bx, bz);
      if (d <= EG_SPILL_M && d < bd) { bd = d; to = a; }
    }
    const left = to ? Math.min(w.d, HIT_CAP_X * dpsRef(mm.lv) * (w.bx ?? 1)) - got : 0;
    if (left > 0) hostStrike(B, F, spec, to, spendPurse(mm, left, to.hp, now, w.bx ?? 1), w, sub, mm, p, now, here, out);
  }
  if (r === HIT_KINDS.Melee && egResonance(mm.vs).includes('blade') && (mm.storm = (mm.storm ?? 0) + 1) % EG_STORM_N === 0) {
    let n = 0;
    for (const a of foes()) { const [ax, az] = egBodyAt(a, now); if (dist(ax, az, p.x, p.z) <= EG_STORM_M) n += hostStrike(B, F, spec, a, got, w, sub, mm, p, now, here, out) > 0 ? 1 : 0; }
    if (n) out.push({ k: 'esay', w: 'storm', n: mm.name, s: [sub] });
  }
  if (r === HIT_KINDS.Shaft && egResonance(mm.vs).includes('hunt')) {
    const [bx, bz] = egBodyAt(b, now), a = dist(bx, bz, p.x, p.z) > EG_FAR_M ? egBehind(F, b, p, now) : null;
    if (a && hostStrike(B, F, spec, a, got, w, sub, mm, p, now, here, out) > 0) out.push({ k: 'esay', w: 'deadeye', n: mm.name, s: [sub] });
  }
  const fire = r === HIT_KINDS.Melee ? egVOf(mm.vs, 'searing') : 0;
  if (fire > 0 && egAccordMates(egCompanyAt(B, sub, p, here), sub, 'kindled', 'a').length) {
    const [bx, bz] = egBodyAt(b, now);
    for (const a of foes()) { const [ax, az] = egBodyAt(a, now); if (dist(ax, az, bx, bz) <= EG_KINDLED_M) hostStrike(B, F, spec, a, fire, w, sub, mm, p, now, here, out); }
  }
}
function hostStrike(B, F, spec, a, n, w, sub, mm, p, now, here, out) {
  if (!(n > 0) || !(a.hp > 0) || egHas(a, EG_FL.friend) || egHas(a, EG_FL.ward) || egHas(a, EG_FL.hidden)) return 0;
  if (egShieldTurns(a, p.x, p.z)) return 0;
  let got = 0;
  if (a.role === EG_ROLE.add) { got = Math.min(n, a.hp); a.hp -= n; egShieldSoak(F, a, got, out); }
  else got = EG_SEAM.hit(egLordsFight(F, spec, {}, now), sub, n, w.r, p, now, w.q, { i: a.i, p: mm, x: 1, bx: w.bx, name: mm.name, here, out, threatX: egThreatX(mm) }).got;
  if (got > 0) { mm.dh += got; mm.dc += got; egTallyBlow(mm, F, sub, got, a.role === EG_ROLE.lord); }
  if (a.role === EG_ROLE.add && a.hp <= 0) addDied(B, F, spec, a, sub, mm, now, here, out);
  return a.role === EG_ROLE.add ? n : got;
}
/**
 * @param {any} F
 * @param {any} b
 * @param {{ x: number, z: number }} p
 * @param {number} now
 */
export function egBehind(F, b, p, now) {
  const [bx, bz] = egBodyAt(b, now), L = dist(bx, bz, p.x, p.z);
  if (!(L > 0)) return null;
  const ux = (bx - p.x) / L, uz = (bz - p.z) / L;
  let best = null, bestT = Infinity;
  for (const a of F.bodies) {
    if (a === b || a.role !== EG_ROLE.add || !(a.hp > 0) || egHas(a, EG_FL.friend) || egHas(a, EG_FL.ward) || egHas(a, EG_FL.hidden)) continue;
    const [ax, az] = egBodyAt(a, now), t = (ax - p.x) * ux + (az - p.z) * uz, off = Math.abs((ax - p.x) * uz - (az - p.z) * ux);
    if (t > L && off <= (a.r ?? 0.6) && t < bestT) { best = a; bestT = t; }
  }
  return best;
}
function rallyingCry(B, F, out, from, now) {
  let ph = 0;
  for (let k = from; k < out.length; k++) { const f = out[k]; if (f?.k === 'eph') { const L = egBodyById(F, f.i); if (L && !L.champ && !egHas(L, EG_FL.mirror)) ph = Math.max(ph, f.ph); } }
  if (!(ph > (F.mem.cried ?? 1))) return;
  F.mem.cried = ph;
  if (!living(B).some(([, m]) => egResonance(m.vs).includes('fellowship'))) return;
  const rally = Math.max(0, ...living(B).map(([, m]) => egVOf(m.vs, 'rally')));
  out.push({ k: 'eheal', p: B.tide === 'hungering' ? rally / 3 : rally, why: 'cry' });
  if (rally > 0) egHymnStep(B, now);
}
function tallySays(F, out, from) {
  if (!F) return;
  for (let k = from; k < out.length; k++) if (out[k]?.k === 'esay') { F.said ??= {}; F.said[out[k].w] = (F.said[out[k].w] ?? 0) + 1; }
}
function addDied(B, F, spec, a, sub, mm, now, here, out) {
  if (!F.bodies.includes(a)) return;
  egGone(F, [a], EG_GONE.slain, mm.name, now, out);
  mm.lumen = (mm.lumen ?? 0) + EG_LUMEN_ADD;
  egAddSlain(F, spec, a, sub, now, here, out, { ...(F.legionCtx ?? { decrees: F.D }), pool: poolTo(F, out) });
}
const poolTo = (F, out) => (x, z, r, from, ms, p, b, el, kind = 'burn', y = NaN) => zoneOut(F, kind, shDisc(x, z, r), from, from + ms, out, { p, b, el, y });
export function egDown(B, sub, h, pose, now) {
  const mm = B.mem[sub];
  if (!mm || !mm.in || !mm.alive || mm.home || B.sg !== 'closing' || h !== B.h || !pose) return false;
  const spec = specOf(B), p = local(spec, { sub, sx: pose.sx, y: pose.y, z: pose.z, dead: false });
  if (!p || !egAtDoor(spec, p.x, p.z, p.y) || !fairOf(B, sub)) return false;
  mm.downH = h;
  return true;
}
/**
 * @param {any} B
 * @param {string} sub
 * @param {any} m
 * @param {{sx: number, z: number}|null} pose
 * @param {number} now
 * @param {() => number} rng
 */
export function egWord(B, sub, m, pose, now, rng) {
  const out = [];
  const mm = B.mem[sub];
  if (!mm || !mm.in || B.end) return out;
  const spec = B.h > 0 ? specOf(B) : null;
  const p = spec && pose ? local(spec, { sub, sx: pose.sx, z: pose.z, dead: false }) : null;
  switch (m.k) {
    case 'pick': if (mm.alive && B.sg === 'rest' && egPick(B, sub, m.v)) out.push({ k: 'run', r: egRunOf(sub, mm) }, { k: 'offer', to: sub, v: mm.offer ?? [], n: mm.picks ?? 0 }); break;
    case 'surplus': { const o = B.sg === 'rest' ? egSurplus(B, sub, m.use === 1 ? 'reroll' : 'card', rng, B.rd, B.rd % 5 === 0) : null; if (o) out.push(o, egStateOf(B, now)); break; }
    case 'vote': if (egVote(B, sub, m.q, m.y)) { const a = B.asks.find((x) => x.q === m.q); out.push({ k: 'tally', q: m.q, v: Object.values(a.v) }); } break;
    case 'cant': {
      const i = m.i, id = mm.cant?.[i];
      if (!mm.alive || id == null || !EG_CANTRIPS[id]) break;
      if (B.F && egLordsOf(B.F).some((L) => L.ward > now || egHas(L, EG_FL.ward))) break;
      if (EG_CANTRIPS[id].key === 'sight' && !B.F) break;
      mm.cant = mm.cant.filter((_, j) => j !== i);
      const C = EG_CANTRIPS[id];
      if (C.key === 'mending') out.push({ k: 'eheal', p: 0.15, why: 'mending' });
      else if (C.key === 'stillness') B.still = 1;
      else if (C.key === 'severance') B.sever = 1;
      else if (C.key === 'sight' && B.F) B.F.pg.sight = 1;
      out.push({ k: 'esay', w: 'cantrip', n: mm.name, t: C.name }, { k: 'run', r: egRunOf(sub, mm) });
      if (C.key === 'longstep') out.push({ k: 'egot', to: sub, w: 'longstep' });
      break;
    }
    case 'buy': {
      if (!mm.alive || !spec || spec.twist !== 'sutler' || !p) break;
      const at = spec.spots.sutler?.[0];
      if (!at || dist(p.x, p.z, at.x, at.z) > 4) break;
      const got = egBuy(mm, m.i, rng);
      if (got) out.push({ k: 'egot', to: sub, w: got }, { k: 'run', r: egRunOf(sub, mm) });
      break;
    }
    case 'mast': { const w = egSpirebridge(B, sub, spec, p, now); if (w) out.push(w); break; }
    case 'lping': if (mm.alive && now - (mm.pingAt ?? 0) >= EG_PING_MS) { mm.pingAt = now; out.push({ k: 'eping', s: sub, x: m.x, z: m.z, w: m.w, wit: 0 }); } break;
    case 'ping': if (!mm.alive && now - (mm.pingAt ?? 0) >= EG_PING_MS) { mm.pingAt = now; out.push({ k: 'eping', s: sub, x: m.x, z: m.z, w: m.w, wit: 1 }); } break;
    case 'bequest': if (!mm.alive && (mm.vs ?? []).some((q) => q[0] === m.v)) mm.bequest = m.v; break;
    case 'forsake': egForsake(B, sub, now, out); break;
    case 'wkpaid': {
      const k = (mm.rel ?? []).filter((w) => w === m.w).length;
      if (!k || !(m.w <= B.rd)) break;
      mm.rel = mm.rel.filter((w) => w !== m.w);
      mm.lumen = (mm.lumen ?? 0) + EG_REL_LUMEN * k;
      out.push({ k: 'run', r: egRunOf(sub, mm) });
      break;
    }
    case 'fell': if (mm.alive && B.h > 0) egLayDown(B, sub, now, out, p); break;
    case 'yield': if (mm.down) egFall(B, sub, now, out, null); break;
    case 'rz': egRezMember(B, sub, m.to, now, out, p); break;
    case 'tonic': if (mm.alive && (mm.tonics ?? 0) > 0) { mm.tonics--; out.push({ k: 'eheal', p: 0.25, why: 'tonic', to: sub }, { k: 'run', r: egRunOf(sub, mm) }); } break;
    case 'use': {
      const F = B.F, e = (spec?.engines ?? [])[m.i];
      if (!mm.alive || !F?.engCd || B.sg !== 'trial' || !p || !e || dist(p.x, p.z, e.x, e.z) > EG_ENGINE_REACH_M + 0.5) break;
      if (now < (F.engCd[e.i] ?? 0) || F.engUsed[e.i]) break;
      if (engineWork(B, F, spec, e, mm, now, out)) F.engCd[e.i] = now + EG_ENGINE_CD_MS;
      break;
    }
    case 'pz': {
      const F = B.F;
      if (!mm.alive || !F?.orrery || B.sg !== 'trial' || !p) break;
      const stone = egObjsOf(F, 'stone').find((o) => o.pt === m.i);
      if (!stone || dist(p.x, p.z, stone.x, stone.z) > 3.5) break;
      const res = orreryJudge(F.orrery, F.lock, F.lockLast, m.i, m.a === -1 ? -1 : 1, now);
      if (!res) break;
      F.lock = { st: res.st, f: res.f, ok: res.ok, lit: res.lit }; F.lockLast[m.i] = now; F.turns++;
      if (res.x) { for (const [s2] of living(B)) out.push({ k: 'eheal', p: -0.25, why: 'fray', to: s2 }); F.turns = 0; }
      out.push({ k: 'pz', st: res.st, f: res.f, lit: res.lit, ok: res.ok ? 1 : 0, x: res.x ? 1 : 0, by: mm.name });
      break;
    }
    default: break;
  }
  return out;
}
export function egWatchOf(B) {
  const L = living(B).filter(([, m]) => m.pose?.h === B.h), out = [];
  const ms = L.map(([sub, m]) => ({ sub, vs: m.vs ?? [], x: m.pose.x, z: m.pose.z }));
  for (const [sub, m] of L) {
    const v = egVOf(m.vs, 'watchfire');
    if (!(v > 0)) continue;
    const mates = egAccordMates(ms, sub, 'farwatch', 'b'), ls = ms.filter((q) => mates.includes(q.sub)).map((q) => [q.x, q.z]);
    out.push({ sub, x: m.pose.x, z: m.pose.z, lead: Math.round(v * 1000), ls });
  }
  return out;
}
/**
 * @param {any} B
 * @param {string} sub
 * @param {{sx: number, y: number, z: number, pl?: number[]|null, cl?: number}} p
 * @param {number} t
 */
export function egPoseIn(B, sub, p, t) {
  const m = B.mem[sub];
  if (!m || !m.in || !m.alive || m.home || B.end || !(B.h > 0) || B.sg === 'wait' || B.sg === 'rest') return null;
  const spec = specOf(B);
  if (!egInHall(spec, p.sx, p.z, 4)) return null;
  let x = egLocalX(spec, p.sx), y = p.y, z = p.z, ride = false;
  if (Array.isArray(p.pl) && egRideHolds(spec, p.pl, x, y, z, t / 1000)) { const q = egRideAt(spec, p.pl, t / 1000); if (q) { [x, y, z] = q; ride = true; } }
  if (!ride && litOn(B.F, spec, x, y, z, t)) ride = true;
  if ((B.sg === 'trial' || B.sg === 'closing') && m.hereH === B.h && m.downH !== B.h) {
    const k = fairKey(B, m);
    if (m.fair?.k !== k) { measureFold(m, m.fair); m.fair = { ...egFairNew(B.h, B.hw), k, cbHeld: 0 }; if (!egOnArrive(spec, x, z, 2, y) && m.roseH !== B.h) { m.fair.brk = 1; m.fair.brks = 1; m.fair.why = 'start'; } }
    const A = m.fair;
    A.tm = egTubeMouthOf(B);
    egFairPose(A, spec, { x, y, z, ride, cl: !!p.cl }, t, B.sb);
    if (!A.tm && egFairOk(A) && egTubeAtMouth(spec, x, y, z)) { B.tm = { hw: B.hw, at: Math.max(1, Math.round(t)), said: 0 }; A.tm = B.tm.at; }
    if (egRouteRoadAt(spec, x, y, z) === 1) A.road = 1;
    if (egAtDoor(spec, x, z, y)) { egFairCross(A, t, A.road); if (A.cross > 0 && A.cmin == null) A.cmin = egCrossMinMs(spec, A.road); if (egFairOk(A)) A.atEnd = 1; }
    if ((A.sup && y < A.sup[2] + EG_VOID_Y) || A.vz || egFallenAt(spec, A.hw ?? 0, x, y, z, t, A.tm ?? 0)) { if (!A.cbHeld) { A.cbHeld = 1; m.cbOwe = (m.cbOwe ?? 0) + 1; } }
    else if (A.sup && A.sup[0] === t) A.cbHeld = 0;
  }
  return { x, y, z, h: B.h };
}
function litOn(F, spec, x, y, z, t) {
  for (const q of F?.lit ?? []) {
    const s = t >= q.from && t < q.until ? spec.steps?.[q.i] : null;
    if (s && Math.abs(x - s.x) <= s.w / 2 + EG_BODY_R && Math.abs(z - s.z) <= s.d / 2 + EG_BODY_R && y <= s.y + EG_SUPPORT_UP_M && y >= s.y - EG_SUPPORT_DOWN_M) return true;
  }
  return false;
}
export const EG_BODY_ENFORCE = true;
/**
 * @param {any} B
 * @param {number} now
 * @param {Array<{sub: string, tr?: number[][]}>} bodies
 * @param {{depth: number, perS: number}} line
 * @param {boolean} [enforce]
 */
export function egCount(B, now, bodies, line, enforce = EG_BODY_ENFORCE) {
  const out = [];
  if (B.end || !(B.h > 0) || (B.sg !== 'trial' && B.sg !== 'closing')) return out;
  const spec = specOf(B), F = B.F, view = egFightView(spec);
  const live = bodies.filter((b) => { const m = B.mem[b.sub]; return m && m.in && m.alive && !m.home; });
  const hits = [...EG_SEAM.judge(egLordsFight(F, view, {}, now), live, now), ...judgePlace(F, view, B.hw, live, now), ...censusDrains(F, view, live, now)];
  for (const b of live) {
    const m = B.mem[b.sub];
    for (; (m.cbOwe ?? 0) > 0; m.cbOwe--) hits.push({ sub: b.sub, share: Math.min(egCastBackCost(m.vs), Math.max(0, (m.bd?.v ?? 1) * egCountWhole(m.vs) - EG_CAST_BACK_FLOOR)), i: 0, k: 2 });
  }
  for (const h of hits) {
    const m = B.mem[h.sub];
    if (!m?.alive) continue;
    if (h.k === 0 && h.share > 0) h.share *= 1 - egCensusDr(B, F, view, h, live);
    if (F && h.nm) { const c = ((F.cg ??= {})[h.nm] ??= []); if (!c.includes(h.sub)) c.push(h.sub); }
    const cs = (m.cs ??= [0, 0, 0, 0]);
    cs[h.k]++; cs[3] += Math.round(h.share * 1000);
    if (h.share > 0) B.ctk = (B.ctk ?? 0) + h.share;
    if (!(h.share > 0) || !bodyStruck(m, h.share / egCountWhole(m.vs), now, line) || !enforce) continue;
    const tr = live.find((b) => b.sub === h.sub)?.tr, at = tr?.length ? tr[tr.length - 1] : null;
    egLayDown(B, h.sub, now, out, at && at[4] === B.h ? { x: at[1], z: at[3] } : null);
    out.push({ k: 'bd', to: h.sub });
  }
  for (const b of live) { const m = B.mem[b.sub]; if (m.bd && m.bd.v < EG_LIFELINE_UNDER) m.lowAt = now; }
  return out;
}
export const egCastBackCost = (vs) => { const r = egRankOf(vs, 'featherstep'); return r ? EG_FEATHER_CAST[r - 1] : EG_CAST_BACK_LOSS; };
export const egCountWhole = (vs) => 1 + egVOf(vs, 'stoneskin');
export function egWallOf(B, sub) {
  const ms = living(B).filter(([, q]) => q.pose?.h === B.h).map(([s, q]) => ({ sub: s, vs: q.vs ?? [], x: q.pose.x, z: q.pose.z }));
  return egAccordMates(ms, sub, 'livingwall', 'a').length > 0;
}
/**
 * @param {any} B
 * @param {number} now
 */
export function egHymnStep(B, now) {
  const hy = egHymnOf(living(B).filter(([, m]) => m.pose?.h === B.h).map(([sub, m]) => ({ sub, vs: m.vs ?? [], x: m.pose.x, z: m.pose.z })));
  if (hy.length) B.hy = [now, now + EG_HYMN_MS, hy];
  return B.hy ?? null;
}
const IMMOVABLE_ID = EG_MASTERIES.find((M) => M.key === 'immovable')?.id ?? -1;
/**
 * @param {any} B
 * @param {any} F
 * @param {any} view
 * @param {{sub: string, at?: number, o?: number}} h
 * @param {Array<{sub: string, tr?: number[][]}>} bodies
 */
export function egCensusDr(B, F, view, h, bodies) {
  const m = B.mem[h.sub];
  if (!m) return 0;
  const t = h.at ?? 0;
  const trOf = (sub) => bodies.find((b) => b.sub === sub)?.tr ?? null;
  const posOf = (sub) => { const e = egTrailAt(trOf(sub), t); return e && e[4] === B.h ? e : null; };
  let dr = 0;
  const oath = egRankOf(m.vs, 'oath');
  if (oath && h.o && F && egLordsOf(F).some((L) => L.i === h.o)) dr += EG_OATH_DR[oath - 1];
  let ll = 0;
  for (const w of m.ll ?? []) if (t >= w[0] && t <= w[1] && w[2] > ll) ll = w[2];
  dr += ll;
  const me = posOf(h.sub);
  const near = (r) => (me ? living(B).filter(([s]) => s !== h.sub).map(([s, x]) => [x, posOf(s)]).filter(([, p]) => p && Math.hypot(p[1] - me[1], p[3] - me[3]) <= r).map(([x]) => x) : []);
  const hymn = B.hy && t >= B.hy[0] && t <= B.hy[1] ? living(B).filter(([s]) => s !== h.sub && B.hy[2].includes(s)).map(([, x]) => x) : [];
  const bast = [...new Set([...near(EG_BASTION_M), ...hymn])].map((x) => egVOf(x.vs, 'bastion')).filter((v) => v > 0).sort((a, b) => b - a);
  if (bast.length) dr += Math.min(bast[0] + EG_AURA_EXTRA * (bast.length - 1), bast[0] + EG_AURA_EXTRA_MAX);
  if (me) {
    const sf = egVOf(m.vs, 'steadfast');
    if (sf > 0 && near(EG_STEADFAST_M).length >= EG_STEADFAST_N) dr += sf;
    if (m.mast === IMMOVABLE_ID && egFightFloorAt(view, me[1], me[2], me[3])) {
      const tr = trOf(h.sub), from = egTrailAt(tr, t - EG_IMMOVABLE_MS);
      if (from && from[4] === B.h && tr.every((e) => e[0] < from[0] || e[0] > t || Math.hypot(e[1] - me[1], e[3] - me[3]) <= EG_IMMOVABLE_M)) dr += EG_IMMOVABLE_DR;
    }
  }
  return Math.min(EG_DR_MAX, dr);
}
/**
 * @param {any} F
 * @param {any} view
 * @param {Array<{sub: string, tr?: number[][]}>} bodies
 * @param {number} now
 */
function censusDrains(F, view, bodies, now) {
  const out = [];
  if (!F) return out;
  const H = (F.drn ??= {});
  const fresh = (b) => { const e = egTrailAt(b.tr, now); return e && now - e[0] <= EG_POSE_NEAR_MS + (e[5] === 1 ? EG_TS_LAG_MAX_MS : 0) && e[4] === F.h ? e : null; };
  const L = EG_HAZARDS.wisp;
  for (const hz of view?.hazards ?? []) {
    if (hz.kind !== 'wisp') continue;
    const [wx, wz] = egWispAt(hz, now / 1000);
    for (const b of bodies) {
      const e = fresh(b), q = (H[`w${hz.i}:${b.sub}`] ??= { from: 0, tick: 0, free: 0 });
      const d = e && egFightFloorAt(view, e[1], e[2], e[3]) && Math.abs(e[2] - (hz.y ?? 0)) < 3 ? Math.hypot(e[1] - wx, e[3] - wz) : Infinity;
      if (!q.from) { if (d <= L.r && now >= q.free) { q.from = now; q.tick = now + EG_DRAIN_TICK_MS; } continue; }
      if (d > L.brk || now - q.from >= L.live) { q.from = 0; q.free = now + EG_WISP_AGAIN_MS; continue; }
      if (now >= q.tick) { q.tick += EG_DRAIN_TICK_MS; out.push({ sub: b.sub, share: L.pct, i: 0, k: 1, nm: L.name, at: now }); }
    }
  }
  const W = EG_LEGION_KINDS[EG_KIND.wraith], seen = new Set();
  for (const t of F.tethers ?? []) {
    const b = t[2] === 0 ? bodies.find((x) => x.sub === t[1]) : null, a = b ? egBodyById(F, t[0]) : null;
    if (!a) continue;
    const key = `t${t[0]}:${t[1]}`, q = (H[key] ??= { tick: now + EG_DRAIN_TICK_MS }), e = fresh(b), [ax, az] = egBodyAt(a, now);
    seen.add(key);
    if (now < q.tick) continue;
    q.tick += EG_DRAIN_TICK_MS;
    if (e && Math.hypot(e[1] - ax, e[3] - az) <= W.drain.r) out.push({ sub: b.sub, share: W.drain.pct, i: 0, k: 1, nm: W.name, at: now });
  }
  for (const k of Object.keys(H)) if (k[0] === 't' && !seen.has(k)) delete H[k];
  return out;
}
/**
 * @param {any} B
 * @param {any[]} frames
 * @param {number} now
 * @param {{depth: number, perS: number}} line
 * @param {boolean} [enforce]
 */
export function egCountHeals(B, frames, now, line, enforce = EG_BODY_ENFORCE) {
  for (const f of frames) {
    if (f.k === 'rise' && B.mem[f.s]) { const m = B.mem[f.s]; bodyLife(m, now, line); m.bd.v = Math.max(0.01, Math.min(1, f.p)); continue; }
    if (f.k === 'toll') {
      const m = B.mem[f.to];
      if (!m?.in || !m.alive || m.home || !(f.q > 0)) continue;
      const W = egCountWhole(m.vs), share = Math.min(f.q * EG_TOLL_STEP, Math.max(0, (m.bd?.v ?? 1) * W - 0.01));
      if (!(share > 0)) continue;
      bodyStruck(m, share / W, now, line);
      (m.cs ??= [0, 0, 0, 0])[3] += Math.round(share * 1000);
      continue;
    }
    if (f.k !== 'eheal' || !Number.isFinite(f.p)) continue;
    for (const [sub, m] of living(B)) {
      if (f.to && f.to !== sub) continue;
      if (f.why === 'rest' && f.p >= 1) bodyLife(m, now, line);
      else if (f.p > 0) bodyHealed(m, f.p * (egWallOf(B, sub) ? 1 + EG_WALL_X : 1), now, line, { enforce });
      else if (f.p < 0 && m.bd) m.bd.v = Math.max(0.01, m.bd.v + f.p / egCountWhole(m.vs));
    }
  }
}
export function egBodyWord(B, sub, v, now, line, enforce = EG_BODY_ENFORCE) {
  const m = B.mem[sub];
  if (!m || !m.in || !m.alive || m.home || B.end) return false;
  if (v < EG_LIFELINE_UNDER * 1000) m.lowAt = now;
  return bodySaid(m, v / 1000, now, line, { enforce });
}
/**
 * @param {any} B
 * @param {string} sub
 * @param {Array<[string, number]>} pairs
 * @param {number} now
 * @param {{depth: number, perS: number}} line
 * @param {boolean} [enforce]
 * @param {(by: string) => boolean} [cast]
 */
export function egHeal(B, sub, pairs, now, line, enforce = EG_BODY_ENFORCE, cast = () => false) {
  const m = B.mem[sub], list = Array.isArray(pairs) ? pairs : [];
  const under = !!m && ((m.bd?.v ?? 1) < EG_LIFELINE_UNDER || now - (m.lowAt ?? -Infinity) <= EG_LIFELINE_LOOK_MS);
  const had = list.map(([by]) => B.mem[by]?.ht ?? 0);
  const got = egTallyHeal(B, sub, pairs, now);
  const seen = new Set(), backed = list.reduce((a, [by], i) => { const d = (B.mem[by]?.ht ?? 0) - had[i]; if (seen.has(by) || !(d > 0) || !cast(by)) return a; seen.add(by); return a + d; }, 0);
  if (backed > 0) bodyHealed(B.mem[sub], backed / healRef(B.mem[sub].lv) / egCountWhole(B.mem[sub].vs), now, line, { enforce });
  if (got > 0) list.forEach(([by], i) => { const q = B.mem[by], d = (q?.ht ?? 0) - had[i]; if (d > 0 && cast(by)) q.hh = (q.hh ?? 0) + d / healRef(B.mem[sub].lv); });
  if (under && got > 0) {
    let v = 0;
    const min = egLifelineMin(m.lv);
    list.forEach(([by], i) => { const q = B.mem[by]; if (q && (q.ht ?? 0) - had[i] >= min && cast(by)) v = Math.max(v, egVOf(q.vs, 'lifeline')); });
    if (v > 0) m.ll = [...(m.ll ?? []).filter((w) => w[1] >= now - EG_TRAIL_MS), [now - EG_HEAL_WORD_MS, now + EG_LIFELINE_MS, v]].slice(-4);
  }
  return got;
}
export const egLive = (B, now) => !!B && !B.end && now < B.op + EG_LAST_WORD_MS;
