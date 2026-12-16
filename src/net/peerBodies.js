// @ts-check
// Other players drawn in the Morrowind body: each peer gets its own rig, fed a camera stub from its pose.
// Past BODIES_MAX the rest stay paperdolls; builds run one at a time, nearest peers first.
import { createFpArm } from '../combat/fpArm.js';
import { dfWornEquipment } from '../formats/mwItemMap.js';
import { werewolfSkinOf } from '../characters/werewolfSkin.js';
import { npcHintOf, npcKeyOf, withNpcPicks, npcFaceOf, WARDROBE_BEAST_RACES } from '../characters/wardrobe.js';
import { ownOutfitFor } from '../characters/ownClothingModels.js';
import { ARMOR_ENUM } from '../combat/enemyEquipment.js';
import { EQUIP_SLOTS } from '../characters/equip.js';
import { mwRaceId } from '../formats/mwNpc.js';
import { CAPSULE_HEIGHT } from '../player/motor.js';
import { dissolveShadowless } from '../render/dissolve.js';
import { peerStubEntity, lookKey } from './remotePlayers.js';
import { POSE_STRIKES } from './wire.js';
import { handDesc } from '../combat/playerWeapon.js';
import { handsModeOf, HANDS_MODE } from '../combat/twoHands/handsLaw.js';
import { spellHandOf } from '../combat/twoHands/spellHand.js';
import { HIT_FRAME_MELEE, MELEE_NUM_FRAMES } from '../characters/weaponStates.js';
import { wrapAngle } from '../world/mat4.js';
import { seatTopOf, SEAT_PELVIS_HEIGHT } from '../player/seatPose.js';
import { groundPoseCode, GROUND_POSES, GROUND_SIT_SHAPE } from './groundPoseLaw.js';   // RP5: ground poses
import { POSE_RIDE } from './wire.js';
import { HORSE_SEAT } from '../world/horseRig.js';
import { gaitShare } from '../world/horseModel.js';
import { JUMP_UNITS, stepPeerPace } from './peerPace.js'; import { peerBodyYaw, peerClimbing, peerMoving, PeerClimbTrack } from './peerClimb.js';
import { gatherActOf, peerGatherTool, peerGatherSwing, peerKneeling, GATHER_POSE_STRIKES } from './peerGather.js';
import { weaponGlowOn, glowFromWord } from '../combat/weaponGlow.js';
import { fieldOfView } from '../ui/viewSettings.js';
import { appearanceSig } from './appearanceLaw.js';


export const BODIES_MAX = 8;
export const BODY_GATE_STALL_MS = 20000;
/** @returns {{ busy: boolean, high: Array<() => Promise<any>>, low: Array<() => Promise<any>> }} */
export function createBuildGate() { return { busy: false, high: [], low: [] }; }
export const BODY_BUILD_GATE = createBuildGate();
/** @param {{ busy: boolean, high: Array<() => Promise<any>>, low: Array<() => Promise<any>> }} gate
 * @param {() => any} build
 * @param {boolean} [low]
 * @returns {Promise<void>} */
export function gateBuild(gate, build, low = false) {
  return new Promise((resolve) => {
    (low ? gate.low : gate.high).push(() => Promise.resolve().then(build).catch(() => null).then(() => resolve()));
    pumpGate(gate);
  });
}
/** @param {{ busy: boolean, high: Array<() => Promise<any>>, low: Array<() => Promise<any>> }} gate */
function pumpGate(gate) {
  if (gate.busy) return;
  const next = gate.high.shift() ?? gate.low.shift();
  if (!next) return;
  gate.busy = true;
  let done = false;
  const release = () => { if (done) return; done = true; clearTimeout(stall); gate.busy = false; pumpGate(gate); };
  const stall = setTimeout(release, BODY_GATE_STALL_MS);
  /** @type {any} */ (stall)?.unref?.();
  next().then(release, release);
}
export const BODY_RETRY_MS = 30000;
export const BODY_LINGER_MS = 15000;
export const BODY_RANGE = 120;
export { JUMP_UNITS };
export const SWAP_MARGIN = 1.25;
export const BODY_REBUILD_MS = 10000;
export const PENDING_FRAMES = 60;
export const PEER_BLOW_MIN_S = 0.3;
export const PEER_BLOW_MAX_S = 2.2;
export function peerBlowPace(pace, gapS) {
  if (!(gapS >= 0) || gapS > PEER_BLOW_MAX_S) return null;
  const g = Math.max(PEER_BLOW_MIN_S, gapS);
  return pace == null ? g : Math.min(pace, g);
}
export const peerBlow = (pace) => (pace == null ? null
  : { seconds: pace, hitAt: (pace * HIT_FRAME_MELEE) / MELEE_NUM_FRAMES.StrikeDown });
export const YAW_EASE = 12;
export const POSE_CADENCE = [[10, 1], [25, 2], [Infinity, 3]];
export const SKIN_BUDGET = 4;
export const SWAP_DWELL_MS = 2500;
export const SWAP_EVERY_MS = 4000;
export const SPARE_MS = 60000;
export const SPARE_MAX = 4;
export const BODY_SPHERE_SHARE = 0.75;
export const CULL_MARGIN_M = 2;
export const TURN_LEAD_FRAMES = 3;
export const TURN_LEAD_MAX = 1.2;
export const turnLeadMargin = (dist, turn) => CULL_MARGIN_M + (turn > 0 ? Math.max(0, dist) * Math.tan(Math.min(TURN_LEAD_MAX, turn * TURN_LEAD_FRAMES)) : 0);
export const EFFECTS_BANK_MAX_S = 0.1;
export function poseCadenceFor(d2) {
  for (const [within, every] of POSE_CADENCE) if (d2 <= within * within) return every;
  return POSE_CADENCE[POSE_CADENCE.length - 1][1];
}
export function lensOf(proj) {
  const m = proj?.[5] * Math.tan(fieldOfView() / 2);
  return m > 1 + 1e-6 ? m : 1;
}
export const cadenceD2 = (at, eye, lens = 1) => ((at[0] - eye[0]) ** 2 + (at[2] - eye[2]) ** 2) / (lens * lens);

const _stubSlots = new WeakMap();
export const heldWeaponKey = (/** @type {any} */ it) => (it ? `${it.templateIndex}|${it.material ?? ''}|${it.equipSlot}|${appearanceSig(it)}` : '');
export function peerWeaponOf(look, shown = null) {
  return stubSlotsOf(look)[shown?.lh ? EQUIP_SLOTS.LeftHand : EQUIP_SLOTS.RightHand] ?? null;
}
function stubSlotsOf(look) {
  let slots = look && typeof look === 'object' ? _stubSlots.get(look) : null;
  if (!slots) { slots = peerStubEntity(look).equip.slots; if (look && typeof look === 'object') _stubSlots.set(look, slots); }
  return slots;
}

/** @returns {{ dual: boolean, lead: 'R'|'L', right: any, left: any, spellHand: boolean }} */
export function peerHandsOf(look, shown) {
  const slots = stubSlotsOf(look);
  const R = slots[EQUIP_SLOTS.RightHand] ?? null, L = slots[EQUIP_SLOTS.LeftHand] ?? null;
  const right = handDesc(R), left = handDesc(L), lead = shown?.lh ? 'L' : 'R';
  const leftBusy = (shown?.lt | 0) > 1 && !shown?.hl;
  const dual = handsModeOf({ right, left, leftBusy }) === HANDS_MODE.Dual;
  return { dual, lead, right: R, left: L, spellHand: !!shown?.wd && !!shown?.sr && !!spellHandOf({ lead, right, left, leftBusy }) };
}

export const peerIsWolf = (shown) => (shown?.wb | 0) === 1;

const _wolfLookKeys = new WeakMap();
function wolfLookKey(look) {
  if (!look || typeof look !== 'object') return 'breton|male';
  let k = _wolfLookKeys.get(look);
  if (k === undefined) { const s = peerStubEntity(look); k = `${mwRaceId(s.race)}|${s.gender}`; _wolfLookKeys.set(look, k); }
  return k;
}

export function peerBodyKey(look, shown = null, glyphs = null) {
  if (look?.creature) return `crea|${look.creature}${look.flies ? '|flies' : ''}`;
  if (look?.vampire && !peerIsWolf(shown)) return `vamp|${bodyLookKey(look)}`;
  return peerIsWolf(shown) ? `wolf|${wolfLookKey(look)}|${werewolfSkinOf(glyphs) ?? ''}` : bodyLookKey(look);
}

// The body key leaves out weapons in hand, which the rig swaps live, so drawing another sword rebuilds nothing.
const _bodyLookKeys = new WeakMap();
function bodyLookKey(look) {
  if (!look || typeof look !== 'object') return lookKey(look);
  let k = _bodyLookKeys.get(look);
  if (k === undefined) {
    const items = Array.isArray(look.items) ? look.items : [];
    k = (items.some((it) => it?.group === 'Weapons') ? lookKey({ ...look, items: items.filter((it) => it?.group !== 'Weapons') }) : lookKey(look)) + npcKeyOf(look) + outfitKeyOf(look);
    _bodyLookKeys.set(look, k);
  }
  return k;
}

const lookOutfit = (look) => (typeof look?.outfit === 'string' && !WARDROBE_BEAST_RACES.includes(look.race) ? ownOutfitFor(look.outfit) : null);
export const outfitKeyOf = (look) => { const o = lookOutfit(look); return o ? `|outfit:${o.id}` : ''; };

export function peerBuildOpts(look, shown = null, glyphs = null) {
  if (look?.creature) return { creature: look.creature, reachSweep: false, ...(look.flies ? { flies: true } : {}) };
  const stub = peerStubEntity(look);
  const wolf = peerIsWolf(shown);
  const skin = wolf ? werewolfSkinOf(glyphs) : null;
  const npc = wolf ? null : npcHintOf(look);
  const worn = dfWornEquipment(stub.equip.slots, EQUIP_SLOTS, ARMOR_ENUM);
  return {
    race: mwRaceId(stub.race),
    female: stub.gender === 'female',
    faceIndex: stub.faceIndex | 0,
    armor: [...(npc ? withNpcPicks(worn, npc) : worn), ...outfitPiece(look, wolf)],
    weapon: wolf ? null : stub.equip.slots[shown?.lh ? EQUIP_SLOTS.LeftHand : EQUIP_SLOTS.RightHand] ?? null,
    hasAmmo: false,
    reachSweep: false,
    ...(wolf ? { werewolf: true, ...(skin ? { skin } : {}) } : {}),
    ...(look?.vampire && !wolf ? { vampire: true } : {}),
    ...(npc ? { npcFace: npcFaceOf(npc) } : {}),
  };
}

export const playerBuildOpts = (look, shown = null, glyphs = null) => ({ ...peerBuildOpts(look, shown, glyphs), ownHeads: true });

function outfitPiece(look, wolf) {
  const o = wolf ? null : lookOutfit(look);
  return o ? [{ kind: 'outfit', id: o.id }] : [];
}

export function seatFor(b, f, yaw, st) {
  const key = `${f[0].toFixed(2)},${f[1].toFixed(2)},${f[2].toFixed(2)},${yaw.toFixed(3)},${st}`;
  if (b.seatKey !== key) { b.seatKey = key; b.seatSpec = { feet: [f[0], f[1], f[2]], yaw, top: seatTopOf(st) }; }
  return b.seatSpec;
}

/** RP5: a peer sat on the ground is seated by the same solver with the ground's shape (net/groundPoseLaw.js). */
export function groundSeatFor(b, f, yaw, shown) {
  if (groundPoseCode(shown?.gp) !== GROUND_POSES.sit) return null;
  const key = `g${f[0].toFixed(2)},${f[1].toFixed(2)},${f[2].toFixed(2)},${yaw.toFixed(3)}`;
  if (b.seatKey !== key) { b.seatKey = key; b.seatSpec = { feet: [f[0], f[1], f[2]], yaw, top: GROUND_SIT_SHAPE.top, shape: GROUND_SIT_SHAPE }; }
  return b.seatSpec;
}

export function peerCamera(shown, feet, speed = 0, cam = null, yaw = peerBodyYaw(shown), travel = null) {
  const c = cam ?? { pos: [0, 0, 0], yaw: 0, pitch: 0, sneaking: false, bob: [0, 0], move: { forward: 0, strafe: 0, running: false, speed: 0, grounded: true, jumping: false, swimming: false, levitating: false } };
  const moving = peerMoving(shown);
  c.move.grounded = !peerClimbing(shown);
  c.pos[0] = feet[0]; c.pos[1] = feet[1]; c.pos[2] = feet[2];
  c.yaw = yaw; c.pitch = 0;
  c.move.forward = moving ? 1 : 0;
  c.move.running = shown.mv === 2;
  c.move.speed = moving ? speed : 0;
  c.move.travel = travel;
  c.sneaking = peerKneeling(shown) || groundPoseCode(shown.gp) === GROUND_POSES.kneel;   // RP5: a kneel is the crouch idle
  return c;
}

const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[2] - b[2]) ** 2;
const horseFeetUnder = (feet, yaw, grow = 1) => [feet[0] - Math.sin(yaw) * HORSE_SEAT[1] * grow, feet[1], feet[2] - Math.cos(yaw) * HORSE_SEAT[1] * grow];
const saddleLift = (b) => { const s = b?.cam?.saddle; return s?.seat && b.feet ? Math.max(0, s.seat[1] - b.feet[1] - SEAT_PELVIS_HEIGHT * (b.rig.raceHeightScale?.() ?? 1)) : 0; };
const seedOf = (id) => { let h = 0; for (const c of String(id)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return (h >>> 0) % 65536 || 1; };

const _rows = new Float64Array(16);
const SIDES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1]];
/** @param {ArrayLike<number>|null|undefined} proj
 * @param {ArrayLike<number>|null|undefined} view
 * @param {Float64Array} [out] */
export function viewPlanes(proj, view, out = new Float64Array(20)) {
  if (proj?.length !== 16 || view?.length !== 16) return null;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) _rows[r * 4 + c] = proj[r] * view[c * 4] + proj[4 + r] * view[c * 4 + 1] + proj[8 + r] * view[c * 4 + 2] + proj[12 + r] * view[c * 4 + 3];
  }
  for (let i = 0; i < SIDES.length; i++) {
    const [row, sign] = SIDES[i];
    const a = _rows[12] + sign * _rows[row * 4], b = _rows[13] + sign * _rows[row * 4 + 1];
    const c = _rows[14] + sign * _rows[row * 4 + 2], d = _rows[15] + sign * _rows[row * 4 + 3];
    const l = Math.hypot(a, b, c) || 1;
    out[i * 4] = a / l; out[i * 4 + 1] = b / l; out[i * 4 + 2] = c / l; out[i * 4 + 3] = d / l;
  }
  return out;
}
export function sphereInView(planes, x, y, z, r) {
  for (let i = 0; i < 20; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] < -r) return false;
  return true;
}
const bySkinRank = (a, b) => b.rank - a.rank || a.posedAt - b.posedAt || a.d2 - b.d2;

export class PeerBodies {
  /** @param {object} p
   * @param {import('../render/contract.js').RendererLike} p.renderer
   * @param {() => boolean} [p.enabled]
   * @param {Function} [p.createRig]
   * @param {Function} [p.buildOpts]
   * @param {Function} [p.now]
   * @param {() => number} [p.generation]
   * @param {(m: string) => void} [p.warn]
   * @param {() => any} [p.collider]
   * @param {{max?: number, range?: number, skinBudget?: number, spareMax?: number, buildInRange?: boolean, hysteresis?: number}} [p.limits]
   * @param {ReturnType<typeof createBuildGate>|null} [p.gate]
   * @param {boolean} [p.casts]
   * @param {() => any} [p.horses] */
  constructor({ renderer, enabled = () => true, createRig = createFpArm, buildOpts = peerBuildOpts, now = () => Date.now(), generation = () => 0, warn = (m) => console.warn(m), collider = () => null, limits = null, gate = null, casts = false, horses = () => null }) {
    this.renderer = renderer;
    this._casts = !!casts;
    this._horses = horses;
    this._max = limits?.max ?? BODIES_MAX;
    this._range = limits?.range ?? BODY_RANGE;
    this._skinBudget = limits?.skinBudget ?? SKIN_BUDGET;
    this._spareMax = limits?.spareMax ?? SPARE_MAX;
    this._buildInRange = !!limits?.buildInRange;
    this._hyst = limits?.hysteresis > 1 ? limits.hysteresis : 1;
    this._collider = collider;
    this.enabled = enabled;
    this._generation = generation;
    this._gen = generation();
    this._warn = warn;
    this._createRig = createRig;
    this._buildOpts = buildOpts;
    this._now = now;
    this._bodies = new Map();
    this._failed = new Map();
    this._wolfRefused = null;
    this._formWait = new Map();
    this._flipped = new Set();
    this._queue = Promise.resolve();
    this._gate = gate;
    this._phase = 0;
    this._frame = 0;
    this._cam = null;
    this._planes = new Float64Array(20);
    this._planesOk = false;
    this._turn = 0; this._lastFwd = null;
    this._live = new Map();
    this._want = []; this._wantPool = [];
    this._due = [];
    this._wantSince = new Map();
    this._swappedAt = -Infinity;
    this._spares = [];
  }

  _standing(b) { return !!(b && b.state === 'ok' && b.goneAt == null && !b.far && b.feet && (b.rig.thirdActive?.() ?? true)); }

  /** @param {{ range?: number, skinBudget?: number }} o */
  setLimits(o) { if (o.range >= 0) this._range = o.range; if (o.skinBudget >= 0) this._skinBudget = o.skinBudget; }

  /** @param {string} id */
  holds(id) { const b = this._bodies.get(id); return !!b && b.goneAt == null && !b.far; }

  has(id) { return this._standing(this._bodies.get(id)); }

  heightOf(id) { const b = this._bodies.get(id); return this._standing(b) ? ((b.rig.bodyHeight?.() ?? CAPSULE_HEIGHT * (b.rig.raceHeightScale?.() ?? 1)) + saddleLift(b)) * (this._cam?.grow && b.feet ? Math.max(1, this._cam.grow(b.feet)) : 1) * this._scaleOf(b) : 0; }

  _scaleOf(b) { const s = this._cam?.scaleOf ? this._cam.scaleOf(b.id) : 1; return s > 0 ? s : 1; }

  failureOf(look, shown = null, glyphs = null) {
    if (peerIsWolf(shown) && this._wolfRefused) return this._wolfRefused.reason;
    const f = this._failed.get(peerBodyKey(look, shown, glyphs));
    return f ? f.reason : null;
  }

  bonesOf(id, names) {
    const b = this._bodies.get(id);
    if (!this._standing(b)) return null;
    let bones = null; try { bones = b.rig.thirdBones?.(names) ?? null; } catch (e) { console.error('[peerBodies] bonesOf', e); }
    return bones ? { feet: b.feet, yaw: b.yaw, bones } : null;
  }

  wolfStands(id) { const b = this._bodies.get(id); return !!b?.wolf && this._standing(b); }

  sync(peers, toScene, dt, near = null, { priority = null, conceal = null } = {}) {
    if (!this.enabled()) { if (this._bodies.size || this._spares.length) this.destroy(); return; }
    const gen = this._generation();
    if (gen !== this._gen) { this._gen = gen; this._failed.clear(); this._wolfRefused = null; this.destroy(); }
    const now = this._now();
    this._frame++;
    if (this._failed.size) for (const [k, f] of this._failed) if (now >= f.until) this._failed.delete(k);
    if (this._formWait.size) for (const [k, t] of this._formWait) if (now >= t) this._formWait.delete(k);
    if (this._spares.length) this._expireSpares(now);
    const live = this._live;
    live.clear();
    for (const peer of peers) if (peer?.shown && !(this._wolfRefused && peerIsWolf(peer.shown))) live.set(peer.id, peer);
    if (this._flipped.size) for (const id of this._flipped) if (!live.has(id)) this._flipped.delete(id);
    for (const [id, b] of this._bodies) {
      if (live.has(id)) { b.goneAt = null; continue; }
      if (b.goneAt == null) { b.goneAt = now; b.hit = null; b.dead = null; b.swing = null; b.pending = null; b.posed = false; }
      else if (now - b.goneAt > BODY_LINGER_MS) this._release(id);
    }
    const due = this._due;
    due.length = 0;
    for (const [id, b] of this._bodies) {
      const peer = live.get(id);
      if (!peer) continue;
      const key = peerBodyKey(peer.look, peer.shown, peer.glyphs);
      if (b.key !== key && (!!b.wolf !== peerIsWolf(peer.shown) || now - b.builtAt >= BODY_REBUILD_MS)) {
        // A form-change body holds the next one back for BODY_REBUILD_MS, so a flipped `wb` cannot flood builds.
        if (!!b.wolf !== peerIsWolf(peer.shown)) {
          if (b.byForm && now - b.born < BODY_REBUILD_MS) this._formWait.set(id, b.born + BODY_REBUILD_MS);
          this._flipped.add(id);
        }
        this._release(id);
        continue;
      }
      b.veil = conceal ? (conceal(id) ?? null) : null;
      this._place(b, peer, toScene, dt, near);
      if (b.state === 'ok' && !b.far && dt > 0) { b.peer = peer; due.push(b); } else {
        if (b.far || dt > 0 || !this._buildInRange) { b.posed = false; b.stale = false; b.owed = false; }
        if (b.swing != null) { b.swing = peer.shown.an | 0; b.cast = peer.shown.cn | 0; b.pending = null; }
        if (b.hit != null) { b.hit = peer.shown.ht | 0; if ((peer.shown.dd | 0) !== b.dead) b.dead = null; }
        if (b.gather) peerGatherSwing(b.gather, peer.shown);
      }
    }
    this._stepDue(dt);
    const want = this._want;
    let n = 0;
    for (const [id, peer] of live) {
      if (this._bodies.has(id)) continue;
      // A peer the relay has not told about yet takes no rig, so look-less default bodies are not built twice.
      if (peer.told === false) continue;
      const fw = this._formWait.get(id);
      if (fw != null && now < fw) continue;
      const fkey = peerBodyKey(peer.look, peer.shown, peer.glyphs);
      const f = this._failed.get(fkey);
      if (f) { if (now < f.until) continue; this._failed.delete(fkey); }
      const p = toScene(peer.shown);
      const d2 = near ? dist2(p, near) : 0;
      if (this._buildInRange && d2 > this._range * this._range) continue;
      const w = this._wantPool[n] ?? (this._wantPool[n] = { peer: null, key: '', d2: 0, pri: false, since: 0 });
      w.peer = peer; w.key = fkey; w.d2 = d2; w.pri = priority ? !!priority(peer.id) : false;
      w.since = this._wanted(id, now);
      want[n++] = w;
    }
    want.length = n;
    if (this._wantSince.size) for (const [id, s] of this._wantSince) if (s.frame !== this._frame) this._wantSince.delete(id);
    want.sort((a, b) => (a.pri === b.pri ? a.d2 - b.d2 : a.pri ? -1 : 1));
    for (const [id, b] of this._bodies) b.pri = priority ? !!priority(id) : false;
    for (const w of want) {
      if (this._bodies.size >= this._max) {
        if (!this._maySwap(w, now) || !this._yield(w.d2, w.pri, w.key)) break;
      }
      const peer = w.peer;
      const spare = this._takeSpare(w.key);
      const look = peer.look, shown = { ...peer.shown }, glyphs = peer.glyphs;
      const b = { id: peer.id, key: w.key, wolf: peerIsWolf(shown), rig: spare ? spare.rig : this._createRig(), state: spare ? 'ok' : 'building', cam: null, feet: null, yaw: peerBodyYaw(shown), speed: 0, goneAt: null, far: false, d2: w.d2, pri: w.pri, builtAt: now, born: now, byForm: this._flipped.delete(peer.id), swing: null, cast: null, pending: null, held: false, ammo: spare ? spare.ammo : null, weapon: spare ? spare.weapon : null,
        posed: false, phase: this._phase++, bank: 0,
        posedAt: 0, rank: 0, inView: true, stale: false, owed: false, peer: null,
        veil: conceal ? (conceal(peer.id) ?? null) : null };
      this._bodies.set(peer.id, b);
      this._wantSince.delete(peer.id);
      b.rig.attach(this.renderer, () => b.cam);
      this._place(b, peer, toScene, dt, near);
      if (!spare) {
        const build = () => this._build(b, look, shown, glyphs);
        if (this._gate) this._queue = gateBuild(this._gate, build, this._buildInRange);
        else this._queue = this._queue.then(build).catch(() => null);
      }
      else {
        b.posed = true; b.stale = true;
        if (!b.far && dt > 0) { b.peer = peer; this._step(b, dt, b.inView); }
      }
    }
  }

  _wanted(id, now) {
    let s = this._wantSince.get(id);
    if (!s) this._wantSince.set(id, s = { since: now, frame: 0 });
    s.frame = this._frame;
    return s.since;
  }

  _maySwap(w, now) {
    if (w.pri) return true;
    for (const b of this._bodies.values()) if (b.goneAt != null || (this._buildInRange && b.far)) return true;
    if (now - w.since < SWAP_DWELL_MS || now - this._swappedAt < SWAP_EVERY_MS) return false;
    if (this._hasSpare(w.key)) return true;
    for (const b of this._bodies.values()) if (b.state === 'building') return false;
    return true;
  }

  _yield(d2, pri = false, key = null) {
    let victim = null, stranger = null;
    for (const b of this._bodies.values()) {
      if (b.goneAt != null || (this._buildInRange && b.far)) { victim = b; break; }
      if (b.pri && !pri) continue;
      if (!victim || b.d2 > victim.d2) victim = b;
      if (!b.pri && (!stranger || b.d2 > stranger.d2)) stranger = b;
    }
    if (!victim) return false;
    const unseen = victim.goneAt != null || (this._buildInRange && victim.far);
    if (pri && stranger && !unseen) { this._release(stranger.id, true, key); this._swappedAt = this._now(); return true; }
    if (!unseen && !(victim.d2 > d2 * SWAP_MARGIN * SWAP_MARGIN)) return false;
    if (!unseen) this._swappedAt = this._now();
    this._release(victim.id, true, key);
    return true;
  }

  _place(b, peer, toScene, dt, near) {
    const f = toScene(peer.shown);
    if (!(Number.isFinite(f?.[0]) && Number.isFinite(f[1]) && Number.isFinite(f[2]))) { this._notFinite('place', peer.shown); return; }
    const on = peer.shown.deckKey ?? null, at = on ? peer.shown.deck : f;
    b.speed = stepPeerPace(b.speed, b.paceKey === on ? b.paceAt : null, at, dt);
    const prev = b.feet;
    if (!on && b.paceKey === on && prev && Math.hypot(f[0] - prev[0], f[2] - prev[2]) <= JUMP_UNITS) {
      b.travel ??= [0, 0, 0];
      b.travel[0] += f[0] - prev[0]; b.travel[1] += f[1] - prev[1]; b.travel[2] += f[2] - prev[2];
    } else if (on) b.travel = null;
    b.paceAt = at; b.paceKey = on;
    b.feet = f;
    const want = peerBodyYaw(peer.shown);
    if (!Number.isFinite(want)) this._notFinite('yaw', peer.shown);
    else b.yaw = Number.isFinite(b.yaw) ? b.yaw + wrapAngle(want - b.yaw) * (dt > 0 ? Math.min(1, dt * YAW_EASE) : 1) : want;
    b.d2 = near ? dist2(f, near) : 0;
    b.far = !!near && b.d2 > this._range * this._range * (b.far ? 1 : this._hyst * this._hyst);
    b.cam = peerCamera(peer.shown, f, b.speed, b.cam, b.yaw, b.travel ?? null);
    b.cam.climb = (b.climbTrack ??= new PeerClimbTrack()).input(peer.shown, f, b.yaw, this._now(), this._collider());
    b.cam.seat = peer.shown.st ? seatFor(b, f, b.yaw, peer.shown.st) : groundSeatFor(b, f, b.yaw, peer.shown);   // RP5: or on the ground
    b.cam.saddle = this._saddle(b, peer.shown, f, dt);
    b.inView = !this._planesOk || this._sees(b, turnLeadMargin(Math.sqrt(b.d2), this._turn));
  }

  _saddle(b, shown, f, dt) {
    const rig = this._horses();
    if (!rig?.ready() || shown.rd !== POSE_RIDE.Horse || peerIsWolf(shown) || shown.wb) { this._unhorse(b); return null; }
    b.horse ??= rig.horse(seedOf(b.id));
    if (!b.horse) return null;
    rig.step(b.horse, { feet: horseFeetUnder(f, b.yaw), yaw: b.yaw, speed: b.speed ?? 0, dt, look: shown.rc | 0, gallops: !shown.hs, pose: false });
    const seat = rig.seat(b.horse);
    return seat ? { feet: [f[0], f[1], f[2]], seat, yaw: b.yaw, lean: gaitShare(b.horse.gait, 'gallop') } : null;
  }
  _poseHorse(b) {
    const rig = b.horse && b.cam?.saddle ? this._horses() : null;
    if (!rig?.pose(b.horse)) return;
    const seat = rig.seat(b.horse);
    if (seat) b.cam.saddle.seat = seat;
  }
  _unhorse(b) {
    if (b?.horse) { this._horses()?.release(b.horse); b.horse = null; }
  }

  _sees(b, margin, grow = 1) {
    const h = (b.rig.bodyHeight?.() ?? CAPSULE_HEIGHT * (b.rig.raceHeightScale?.() ?? 1)) * grow;
    return sphereInView(this._planes, b.feet[0], b.feet[1] + h / 2, b.feet[2], h * BODY_SPHERE_SHARE + margin);
  }

  _stepDue(dt) {
    const due = this._due;
    const eye = this._cam?.eye ?? null, lens = this._cam?.lens ?? 1;
    for (const b of due) {
      const must = !b.posed || !(b.rig.thirdActive?.() ?? true);
      b.rank = must ? 3 : !b.inView ? 0 : (b.owed || b.stale) ? 2 : (this._frame + b.phase) % poseCadenceFor(eye && b.feet ? cadenceD2(b.feet, eye, lens) : b.d2) === 0 ? 1 : 0;
    }
    if (due.length > 1) due.sort(bySkinRank);
    let skins = 0;
    for (const b of due) {
      const pose = b.rank === 3 || (b.rank > 0 && skins < this._skinBudget);
      if (pose) skins++;
      else if (b.rank > 0) b.owed = true;
      else if (!b.inView) b.stale = true;
      this._step(b, dt, pose);
    }
    due.length = 0;
  }

  _step(b, dt, pose) {
    const peer = b.peer;
    b.peer = null;
    try {
      this._arm(b, peer.shown, peer.look);
      b.bank = Math.min(EFFECTS_BANK_MAX_S, b.bank + dt);
      if (pose) this._poseHorse(b);
      if (pose) { b.rig.update(dt, { pose: true, effectsDt: b.bank }); b.bank = 0; b.posed = true; b.owed = false; b.stale = false; b.posedAt = this._frame; }
      else b.rig.update(dt, { pose: false });
    } catch (e) { this._fail(b, `update threw: ${e?.message ?? e}`); }
  }

  _arm(b, shown, look = null) {
    if (this._react(b, shown)) { b.swing = shown.an | 0; b.cast = shown.cn | 0; b.pending = null; b.held = false; peerGatherSwing(b.gather ??= {}, shown); return; }
    const act = gatherActOf(shown);
    const tool = act ? peerGatherTool(shown) : null;
    const drawn = act ? !!tool : !!shown.wd;
    b.rig.setSheathed?.(!drawn);
    const hands = look && !look.creature && !b.wolf && !tool ? peerHandsOf(look, shown) : null;
    if (look && !look.creature) {
      const want = b.wolf ? null : tool ?? (hands?.dual ? hands.right : peerWeaponOf(look, shown));
      if (want !== b.weapon && heldWeaponKey(want) !== heldWeaponKey(b.weapon)
        && (b.rig.upperBodyReady?.() ?? true) && b.rig.setWeapon?.(want, { hasAmmo: !!shown.am }) !== false) { b.weapon = want; b.ammo = shown.am ? 1 : 0; }
    }
    const am = shown.am ? 1 : 0;
    if (b.weapon && b.ammo !== am && (b.rig.upperBodyReady?.() ?? true) && b.rig.setWeapon?.(b.weapon, { hasAmmo: !!am }) !== false) b.ammo = am;
    const heldNow = hands ? (hands.dual ? hands.right : peerWeaponOf(look, shown)) : null;
    b.rig.setWeaponGlow?.(heldNow && weaponGlowOn() ? glowFromWord(heldNow.glow) : null, heldNow);
    b.rig.setHands?.({ mode: hands?.dual ? HANDS_MODE.Dual : HANDS_MODE.Single, lead: hands?.lead ?? 'R' });
    const offNow = hands?.dual ? hands.left : null;
    b.rig.setOffWeapon?.(offNow);
    b.rig.setOffWeaponGlow?.(offNow && weaponGlowOn() ? glowFromWord(offNow.glow) : null, offNow);
    b.rig.setSpellHand?.(!!hands?.spellHand);
    b.rig.readySpell?.(!b.wolf && !!shown.sr);
    b.rig.setHipLight?.(!b.wolf && !!shown.hl);
    const an = shown.an | 0, cn = shown.cn | 0;
    const acted = peerGatherSwing(b.gather ??= {}, shown);
    if (b.swing == null) { b.swing = an; b.cast = cn; }
    else {
      if (acted === 'blow' && tool && GATHER_POSE_STRIKES[/** @type {keyof typeof GATHER_POSE_STRIKES} */ (act)]) b.pending = { strike: GATHER_POSE_STRIKES[/** @type {keyof typeof GATHER_POSE_STRIKES} */ (act)], hold: false, left: PENDING_FRAMES, blow: null };
      if (an !== b.swing) {
        b.swing = an;
        if (b.held) {
          if (shown.wd === 2) { b.rig.release?.(); b.held = false; b.pending = { strike: 'StrikeUp', hold: true, left: PENDING_FRAMES }; }
          else b.pending = null;
        } else {
          const at = this._now();
          b.blowPace = peerBlowPace(b.swingAt == null ? null : b.blowPace, b.swingAt == null ? -1 : (at - b.swingAt) / 1000);
          b.swingAt = at;
          b.pending = drawn ? { strike: POSE_STRIKES[shown.as | 0] ?? 'StrikeDown', hold: shown.wd === 2, left: PENDING_FRAMES, blow: peerBlow(b.blowPace), hand: hands?.dual ? (shown.ah ? 'L' : 'R') : null } : null;
        }
      }
      if (b.pending && b.pending.left-- > 0) {
        if (b.rig.attack?.(b.pending.strike, { hold: b.pending.hold, blow: b.pending.blow ?? null, roll: b.swing, hand: b.pending.hand ?? null })) { b.held = b.pending.hold; b.pending = null; }
      } else b.pending = null;
      if (cn !== b.cast) { b.cast = cn; b.rig.castSpell?.(shown.cr | 0); }
    }
    if (shown.wd !== 2) { b.rig.release?.(); b.held = false; }
  }

  _react(b, shown) {
    const ht = shown.ht | 0, dd = shown.dd | 0;
    if (b.dead == null) { b.dead = dd; if (dd) b.rig.die?.(dd - 1, { startPoint: 1 }); else b.rig.revive?.(); }
    else if (dd !== b.dead) { b.dead = dd; b.posedAt = 0; if (dd) b.rig.die?.(dd - 1); else b.rig.revive?.(); }
    if (b.hit == null || dd) b.hit = ht;
    else if (ht !== b.hit) { b.hit = ht; b.rig.hurt?.(ht); }
    return dd > 0;
  }

  _notFinite(what, shown) {
    if (this._notFiniteSaid) return;
    this._notFiniteSaid = true;
    console.warn(`[online] a body's drawn pose is not finite (${what}: x ${shown?.x} y ${shown?.y} z ${shown?.z} yaw ${shown?.yaw}${shown?.cl ? ` cw ${shown.cw}` : ''}) - it stands where it last stood`);
  }

  _fail(b, reason) {
    this._failed.set(b.key, { until: this._now() + BODY_RETRY_MS, reason });
    try { this._warn(`[online] a peer's Morrowind body stands down - ${reason}`); } catch { }
    this._release(b.id);
  }

  async _build(b, look, shown = null, glyphs = null) {
    if (this._bodies.get(b.id) !== b) return;
    if (this._buildInRange && b.far) { this._release(b.id); return; }
    let res = null, reason = 'threw';
    try { const opts = this._buildOpts(look, b.wolf ? { ...shown, wb: 1 } : null, glyphs); b.weapon = opts.weapon ?? null; res = await b.rig.build(opts); } catch (e) { res = null; reason = `threw: ${e?.message ?? e}`; }
    if (this._bodies.get(b.id) !== b) { try { b.rig.unload(); } catch { } return; }
    if (res && res.ok && b.rig.canThirdPerson() && b.rig.setViewMode('third')) { b.state = 'ok'; b.builtAt = this._now(); this._failed.delete(b.key); return; }
    if (res) reason = res.ok ? 'no third-person body' : `${res.stage}: ${res.error}`;
    if (b.wolf && res && !res.ok && res.stage === 'skeleton') this._wolfRefused = { reason };
    this._fail(b, reason);
  }

  draw(canvas, { proj, view, eye, flashOf = null, grow = null, up = null, fxOf = null, scaleOf = null, anchoredOf = null }) {
    const c = this._cam ?? (this._cam = { canvas: null, proj: null, view: null, eye: null, flashOf: null, grow: null, up: null, fxOf: null, scaleOf: null, anchoredOf: null });
    c.scaleOf = scaleOf;
    c.anchoredOf = anchoredOf;
    c.canvas = canvas; c.proj = proj; c.view = view; c.eye = eye; c.flashOf = flashOf;
    c.lens = lensOf(proj);
    c.fxOf = fxOf;
    c.grow = grow; c.up = up;
    this._planesOk = !!viewPlanes(proj, view, this._planes);
    if (this._planesOk) {
      const fx = -view[2], fy = -view[6], fz = -view[10], l = this._lastFwd;
      this._turn = l ? Math.acos(Math.max(-1, Math.min(1, fx * l[0] + fy * l[1] + fz * l[2]))) : 0;
      const k = this._lastFwd ?? (this._lastFwd = new Float64Array(3));
      k[0] = fx; k[1] = fy; k[2] = fz;
    }
    return this._drawBodies(canvas, proj, view, eye, false, flashOf);
  }

  drawVeiled() {
    const c = this._cam;
    if (!c) return 0;
    const r = this.renderer, own = !!r?.beginCharacterSpriteBatch && !r.characterSpriteBatchOpen;
    if (own) r.beginCharacterSpriteBatch();
    try { return this._drawBodies(c.canvas, c.proj, c.view, c.eye, true, c.flashOf); } finally { if (own) r.flushCharacterSpriteBatch(); }
  }

  _drawBodies(canvas, proj, view, eye, veiled, flashOf = null) {
    let drawn = 0;
    for (const b of this._bodies.values()) {
      if (!this._standing(b) || !b.veil !== !veiled) continue;
      const ow = this._cam?.grow ? Math.max(1, this._cam.grow(b.feet)) : 1;
      const g = ow * this._scaleOf(b);
      const fx = this._cam?.fxOf ? this._cam.fxOf(b.id) : null;
      const cast = this._casts && !veiled && !(ow > 1) && !dissolveShadowless(fx?.dissolve) && !fx?.noShadow;
      const anchored = cast && !!this._cam?.anchoredOf?.(b.id);
      if (this._planesOk) {
        if (!this._sees(b, 0, g)) {
          if (cast && b.posedAt > 0) { try { b.rig.castThird?.({ feet: b.feet, yaw: b.yaw, grow: g, anchored }); } catch (e) { this._fail(b, `cast threw: ${e?.message ?? e}`); } }
          continue;
        }
      } else if (view && view.length === 16) {
        const f = b.feet, vz = view[2] * f[0] + view[6] * f[1] + view[10] * f[2] + view[14];
        if (vz > CAPSULE_HEIGHT) continue;
      }
      if (b.stale) {
        try { this._poseHorse(b); b.rig.update(0, { pose: true, effectsDt: b.bank }); b.bank = 0; b.stale = false; b.owed = false; b.posedAt = this._frame; } catch (e) { this._fail(b, `update threw: ${e?.message ?? e}`); continue; }
      }
      const horse = b.horse && b.cam?.saddle ? this._horses()?.picture(b.horse, horseFeetUnder(b.feet, b.yaw, g), b.yaw, g) ?? null : null;
      try { if (b.rig.drawThird(canvas, { proj, view, eye, feet: b.feet, yaw: b.yaw, hitFlash: flashOf ? flashOf(b.id) : 0, conceal: b.veil ?? null, grow: g, up: this._cam?.up ?? null, fx, cast, anchored, horse })) drawn++; } catch (e) { this._fail(b, `draw threw: ${e?.message ?? e}`); }
    }
    return drawn;
  }

  offsetAll(offset) {
    for (const b of this._bodies.values()) {
      if (!b.feet) continue;
      b.feet[0] += offset[0]; b.feet[1] += offset[1]; b.feet[2] += offset[2];
      if (b.cam) { b.cam.pos[0] += offset[0]; b.cam.pos[1] += offset[1]; b.cam.pos[2] += offset[2]; }
    }
  }

  _release(id, spare = false, keep = null) {
    const b = this._bodies.get(id);
    if (!b) return;
    this._bodies.delete(id);
    this._unhorse(b);
    if (spare && b.state === 'ok' && (b.rig.thirdActive?.() ?? false)) { this._keepSpare(b, keep); return; }
    try { b.rig.unload(); } catch { }
  }

  _keepSpare(b, keep = null) {
    b.rig.attach(this.renderer, null);
    this._spares.push({ key: b.key, rig: b.rig, weapon: b.weapon, ammo: b.ammo, at: this._now() });
    while (this._spares.length > this._spareMax) {
      const i = this._spares.findIndex((x) => x.key !== keep);
      this._unloadSpare(this._spares.splice(Math.max(0, i), 1)[0]);
    }
  }
  _takeSpare(key) {
    for (let i = this._spares.length - 1; i >= 0; i--) if (this._spares[i].key === key) return this._spares.splice(i, 1)[0];
    return null;
  }
  _hasSpare(key) { for (const s of this._spares) if (s.key === key) return true; return false; }
  _expireSpares(now) {
    for (let i = this._spares.length - 1; i >= 0; i--) if (now - this._spares[i].at > SPARE_MS) this._unloadSpare(this._spares.splice(i, 1)[0]);
  }
  _unloadSpare(s) { try { s.rig.unload(); } catch { } }

  destroy() {
    for (const id of this._bodies.keys()) this._release(id);
    for (const s of this._spares) this._unloadSpare(s);
    this._spares.length = 0;
    this._wantSince.clear();
    this._cam = null; this._planesOk = false;
  }
}
