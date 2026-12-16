// @ts-check
import { composePaperDollPixels } from '../ui/paperDoll.js';
import { skinShownFor } from '../characters/skinHide.js';
import { skinArtOf, skinArtState, lookSkinId } from '../characters/customSkins.js';
import { equipTableOf } from '../characters/equip.js';
import { createEquipTable } from '../characters/equipTable.js';
import { CAPSULE_HEIGHT } from '../player/motor.js';
import { drawText, measureText } from '../ui/text.js';
import { titleBadge, glyphMarks, gradientAt } from '../ui/playerBadge.js';
import { projectToScreen } from '../player/tapRay.js'; import { multiply } from '../world/mat4.js';
import { LOOK_ITEM_FIELDS, LOOK_GROUPS, LOOK_GLOW_SLOTS, lookGlowOk } from './wire.js';
import { appearanceOf, validWireAppearance } from './appearanceLaw.js';
import { meshGlow, glowWord } from '../combat/weaponGlow.js';
import { renownText } from './renown.js';
import { guildTagText } from './guildLaw.js';
import { ribbonRgba } from './heraldryLaw.js';
const _ribbonTints = new Map();
export function ribbonTints(rb) {
  const k = Array.isArray(rb) && Number.isInteger(rb[0]) && Number.isInteger(rb[1]) && rb[0] >= 0 && rb[1] >= 0 && rb[0] < 256 && rb[1] < 256 ? rb[0] * 256 + rb[1] : -1;
  if (k < 0) return ribbonRgba(rb);
  let t = _ribbonTints.get(k);
  if (t === undefined) { t = ribbonRgba(rb); _ribbonTints.set(k, t); }
  return t;
}
import { MobileUnit } from '../characters/mobileUnit.js';
import { ENEMY_BASICS, ENEMY_NAMES } from '../characters/enemyBasics.js';
import { MOBILE_TYPES } from '../characters/mobileTypes.js';
import { mobileBillboardSize } from '../world/rmbFlats.js';
import { quadHalfDiagonal } from '../render/bounds.js';
import { LAYERED_OWN } from '../player/layeredArmor.js';
import { modSetting, storedModSetting } from '../mods/modSettings.js';
import { getPref } from '../ui/uiPrefs.js';
import { CLASS_CAREERS } from '../characters/chargen.js';
import { EQUIP_SLOTS } from '../characters/paperdoll.js';
import { FootstepMachine, FOOTSTEP_CLIP_SETS } from '../audio/footsteps.js';
import { RidingAnimator, RIDING_VOLUME_SCALE, nextNeighDelay } from '../travel/riding.js';
import { hoofClipFor, installHorseSounds } from '../travel/horseVoice.js';
import { enhancedSoundsOn } from '../audio/enhancedSounds.js';
import { TRANSPORT_MODES } from '../travel/transport.js';
import { horseVolume } from '../audio/animalVolume.js';
import { swingSoundFor, SOUND } from '../audio/soundClips.js';
import { billboardSize } from '../world/rmbFlats.js';
import { raceGenderPain3Sound, CLASSIC_PLAYER_DEATH_SOUND } from '../player/playerDeath.js';
import { SEAT_HIP_DROP } from '../player/seatPose.js';
import { groundSink } from './groundPoseLaw.js';   // RP5: a ground pose lowers the 2D body
import { RACES, artRaceOf } from '../characters/races.js'; import { dollRaceOf } from '../characters/raceDolls.js'; import { PeerClimbSounds, peerBodyYaw, peerMoving } from './peerClimb.js';
import { shownEquipTable } from '../characters/lookHidden.js';
import { peerHeard } from './peerFx.js';
import { PeerGatherSounds, peerGatherSwing, peerKneeling } from './peerGather.js';
import { skinSeatOrigin } from './skinRiders.js';
import { palOut } from '../world/critters/pals.js';   // BUNNYFALL: critter friends, the look's `pa`

export const CORPSE_MS = 60_000;
export const CORPSES_MAX = 32;
export const CORPSE_SAME_M = 2.5;
export function corpseTextureFor(look) {
  const t = classMobileType(look?.class) ?? THIEF_MOBILE_TYPE;
  return ENEMY_BASICS[t]?.corpseTexture ?? ENEMY_BASICS[THIEF_MOBILE_TYPE]?.corpseTexture ?? null;
}
export function peerDeathSound(look) {
  const clip = raceGenderPain3Sound(RACES[look?.race] ?? RACES.Breton, look?.gender === 'female' ? 'female' : 'male');
  return clip >= 0 ? clip : CLASSIC_PLAYER_DEATH_SOUND;
}

function careerName(entity) {
  return entity?.career?.name || (Number.isInteger(entity?.careerIndex) ? CLASS_CAREERS[entity.careerIndex] : null) || null;
}

const THIEF_MOBILE_TYPE = 138;

export function classMobileType(name) {
  if (typeof name !== 'string' || !name) return THIEF_MOBILE_TYPE;
  const i = ENEMY_NAMES.indexOf(name);
  return i >= 43 ? 128 + (i - 43) : THIEF_MOBILE_TYPE;
}

export { LOOK_ITEM_FIELDS, LOOK_GROUPS };

export const PEER_ARCHIVE = 900000;
export const PEER_HEIGHT = CAPSULE_HEIGHT;
export const NAME_RANGE = 60;

export const NAME_GAP_PX = 5;
export const NAME_SCALE_REF = 18;
export const NAME_SCALE_MIN = 0.55;
export const NAME_SCALE_MAX = 1.5;
export const NAME_BASE_PX = 16;
export const NAME_REF_H = 900;
export const NAME_REF_FOV = Math.PI / 3;
export const NAME_REF_FOCAL = 1 / Math.tan(NAME_REF_FOV / 2);
export const NAME_PX_MIN = 9;
export const NAME_PX_MAX = 30;

/** @param {ArrayLike<number>|null|undefined} proj */
export function nameLensScale(proj) {
  const f = Number(proj?.[5]);
  if (!Number.isFinite(f) || f <= 0) return 1;
  return f / NAME_REF_FOCAL;
}

export function nameViewportScale(h) {
  if (!Number.isFinite(h) || h <= 0) return 1;
  return h / NAME_REF_H;
}

export function namePixelSize(scale, viewport = 1, hudScale = 1) {
  const s = Number.isFinite(scale) ? scale : 1;
  const v = Number.isFinite(viewport) && viewport > 0 ? viewport : 1;
  const hud = Number.isFinite(hudScale) && hudScale > 0 ? hudScale : 1;
  return Math.max(NAME_PX_MIN, Math.min(NAME_PX_MAX, NAME_BASE_PX * s * v)) * hud;
}
export const NAME_SIGHT_SKIN = 0.2;

/** @param {number} depth */
export function nameScaleFor(depth) {
  if (!Number.isFinite(depth) || depth <= 0) return NAME_SCALE_MAX;
  return Math.min(NAME_SCALE_MAX, Math.max(NAME_SCALE_MIN, NAME_SCALE_REF / depth));
}

/** @param {{raycast?: (o: number[], d: number[], m: number) => number}|null|undefined} collider
 * @param {number[]} eye
 * @param {number[]} head
 * @param {number} [skin]
 * @returns {boolean} */
export function sightBlockedBy(collider, eye, head, skin = NAME_SIGHT_SKIN) {
  if (typeof collider?.raycast !== 'function' || !eye || !head) return false;
  const dx = head[0] - eye[0], dy = head[1] - eye[1], dz = head[2] - eye[2];
  const d = Math.hypot(dx, dy, dz);
  const reach = d - skin;
  if (!(reach > 0)) return false;
  const hit = collider.raycast([eye[0], eye[1], eye[2]], [dx / d, dy / d, dz / d], reach);
  return Number.isFinite(hit) && hit < reach;
}

export const NAME_SIGHT_MS = 150;
export const NAME_SIGHT_HOLD_MS = 150;
export const NAME_SIGHT_TTL_MS = 5000;

/** @param {{now?: () => number, every?: number, hold?: number, ttl?: number, cast?: (c: any, eye: number[], head: number[]) => boolean}} [opts] */
export function createSightCache({ now = () => Date.now(), every = NAME_SIGHT_MS, hold = NAME_SIGHT_HOLD_MS,
  ttl = NAME_SIGHT_TTL_MS, cast = sightBlockedBy } = {}) {
  const seen = new Map();
  let rays = 0;
  let sweptAt = -Infinity;
  const blocked = (collider, eye, id, head) => {
    const t = now();
    if (typeof id !== 'string' || !id) { rays++; return cast(collider, eye, head); }
    let e = seen.get(id);
    if (!e) { e = { at: -Infinity, raw: false, since: null, touched: t }; seen.set(id, e); }
    e.touched = t;
    if (!(t - e.at < every)) {
      e.at = t;
      rays++;
      const raw = !!cast(collider, eye, head);
      e.since = raw ? (e.raw ? e.since : t) : null;
      e.raw = raw;
    }
    if (t - sweptAt >= ttl) { sweptAt = t; for (const [k, v] of seen) if (t - v.touched >= ttl) seen.delete(k); }
    return e.raw && e.since !== null && t - e.since >= hold;
  };
  return {
    blocked,
    rays: () => rays,
    size: () => seen.size,
    drop: (id) => seen.delete(id),
    clear: () => { seen.clear(); sweptAt = -Infinity; },
  };
}

export const DOLLS_MAX = 64;
export const DOLL_BACK_IN = -0.35;
export const DOLL_BACK_OUT = -0.15;
export function dollSeenFromBehind(yaw, feet, eye, was = false) {
  if (!Number.isFinite(yaw) || !eye || eye.length !== 3 || !feet) return false;
  const dx = eye[0] - feet[0], dz = eye[2] - feet[2];
  const l = Math.hypot(dx, dz);
  if (l < 0.3) return was;
  const dot = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / l;
  return was ? dot < DOLL_BACK_OUT : dot < DOLL_BACK_IN;
}
export const DOLL_RETRY_MS = 5000;
export const MOBILE_RETRY_MS = 1000;
export const WARM_AFTER_FRAMES = 30;

export function ownEotbSet() {
  try {
    if (!modSetting('eye-of-the-beholder', 'Enabled')) return null;
    if (storedModSetting('eye-of-the-beholder', 'Graphics.OnFoot') === undefined) return null;
    return modSetting('eye-of-the-beholder', 'Graphics.OnFoot');
  } catch { return null; }
}

export function ownLayeredGear(entity = null) {
  try {
    if (!modSetting('eye-of-the-beholder', 'Enabled')) return null;
    const v = modSetting('eye-of-the-beholder', 'Graphics.LayeredGear');
    if (v === LAYERED_OWN) return entity?.gender === 'female' ? 1 : 2;
    return v === 1 || v === 2 ? v : null;
  } catch { return null; }
}

export function composeLook(entity, { eotbSet = ownEotbSet(), layered = ownLayeredGear(entity), skin = lookSkinId(), pal = palOut() } = {}) {
  const items = [];
  const table = entity ? shownEquipTable(equipTableOf(entity)) : [];
  for (let slot = 0; slot < table.length; slot++) {
    const it = table[slot];
    if (!it) continue;
    const o = {};
    for (const k of LOOK_ITEM_FIELDS) if (it[k] != null) o[k] = it[k];
    if (o.equipSlot == null) o.equipSlot = slot;
    if (it.group === 'Weapons' && entity?.isPlayer === true && LOOK_GLOW_SLOTS.includes(o.equipSlot)) { const g = glowWord(meshGlow(it, { on: true })); if (g) o.glow = g; }
    const worn = appearanceOf(it);
    if (worn) o.ap = [worn.t, worn.m, worn.v];
    items.push(o);
  }
  // Optional look fields (glow, ap, class, eo, lg) are omitted, never null, when absent,
  // so a look without them keeps the serialized bytes the cache key and hello already used.
  const klass = careerName(entity);
  const dr = dollRaceOf(entity);
  return { race: artRaceOf(entity), gender: entity?.gender ?? 'male', faceIndex: entity?.faceIndex ?? 0, ...(dr !== artRaceOf(entity) ? { dr } : {}), ...(klass ? { class: klass } : {}), ...(Number.isInteger(eotbSet) ? { eo: eotbSet } : {}), ...(layered === 1 || layered === 2 ? { lg: layered } : {}), ...(skin ? { sk: skin } : {}), ...(pal ? { pa: pal } : {}), items };
}

const _keyOf = new WeakMap();
const _computeLookKey = (look) => `${look?.sk ? `${look.sk}|` : ''}${look?.dr ? `${look.dr}|` : ''}${look?.race ?? 'Breton'}|${look?.gender ?? 'male'}|${look?.faceIndex ?? 0}|${JSON.stringify((look?.items ?? []).map((it) => { const row = LOOK_ITEM_FIELDS.map((k) => it[k] ?? null); return Array.isArray(it.ap) ? [...row, it.ap] : row; }))}`;
const NULL_LOOK_KEY = _computeLookKey(null);
export const lookKey = (look) => {
  if (!look || typeof look !== 'object') return NULL_LOOK_KEY;
  let k = _keyOf.get(look);
  if (k === undefined) { k = _computeLookKey(look); _keyOf.set(look, k); }
  return k;
};

const uint = (v, max = 1e6) => (Number.isFinite(v) && v >= 0 ? Math.min(max, Math.floor(v)) : null);

export const SKIN_HOLD_MS = 8000;
export function peerLook(peer) {
  const look = peer?.look;
  const c = peer?._skinLook;
  if (!look?.sk) {
    // The plain look is remembered too, so a later skin never falls back to one worn before it.
    if (!look || c?.from === look) return look;
    if (c?.out?.sk) peer._skinSwapAt = Date.now();
    peer._skinLook = { from: look, mode: 0, out: look, pending: false, heldSince: 0 };
    return look;
  }
  const art = skinArtOf(look.sk);
  const shown = !!peer.sub && skinShownFor(peer.sub);
  const ok = !!art && shown && art.owner === peer.sub;
  // While new art loads the peer keeps the skin it already wore, so a swap never shows the plain body.
  const now = Date.now();
  const since = c?.mode === 2 && c.from.sk === look.sk ? c.heldSince : now;
  const held = !ok && shown && !art && skinArtState(look.sk) === 'loading' && now - since < SKIN_HOLD_MS && !!c?.out?.sk && skinArtState(c.out.sk) === 'ready';
  const mode = ok ? 1 : held ? 2 : 0;
  if (c && c.from === look && c.mode === mode) return c.out;
  let out = look;
  if (held) out = { ...look, sk: c.out.sk };
  else if (!ok) { const { sk, ...rest } = look; out = rest; }
  const pending = !!c && (c.pending || c.from.sk !== look.sk);
  let swapped = false;
  if (c && pending && c.out?.sk !== out.sk) { peer._skinSwapAt = Date.now(); swapped = true; }
  peer._skinLook = { from: look, mode, out, pending: pending && !swapped, heldSince: held ? since : 0 };
  return out;
}
export const peerWearsSkin = (peer) => !!peerLook(peer)?.sk;
const dollReady = (d) => !!d && typeof d.rec === 'string';

export function peerStubEntity(look) {
  const entity = { race: typeof look?.race === 'string' ? look.race.slice(0, 16) : 'Breton', gender: look?.gender === 'female' ? 'female' : 'male', faceIndex: uint(look?.faceIndex, 9) ?? 0, class: typeof look?.class === 'string' ? look.class.slice(0, 20) : null, items: [], activeEffects: [], equip: createEquipTable() };
  if (typeof look?.dr === 'string') entity.dollRace = look.dr.slice(0, 16);
  if (look?.sk) { const a = skinArtOf(look.sk); if (a) entity.skinArt = a; }
  const slots = entity.equip.slots.length;
  for (const it of look?.items ?? []) {
    if (!it || typeof it !== 'object' || entity.items.length >= slots) continue;
    const templateIndex = uint(it.templateIndex, 65535);
    const slot = uint(it.equipSlot);
    if (templateIndex == null || slot == null || slot >= slots || !LOOK_GROUPS.includes(it.group)) continue;
    const item = { templateIndex, group: it.group, equipSlot: slot };
    for (const k of ['material', 'dye', 'variant']) { const v = uint(it[k], 4095); if (v != null) item[k] = v; }
    if (lookGlowOk({ ...item, glow: it.glow })) item.glow = it.glow;
    const ap = validWireAppearance(item, it.ap);
    if (ap) item.appearance = { t: ap[0], m: ap[1], v: ap[2] };
    entity.items.push(item);
    if (!entity.equip.slots[slot]) entity.equip.slots[slot] = item;
  }
  return entity;
}

export function alphaBounds(rgba, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (rgba[(y * w + x) * 4 + 3] === 0) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

export function cropRgba(rgba, w, r, { bottomUp = false } = {}) {
  const out = new Uint8Array(r.w * r.h * 4);
  for (let y = 0; y < r.h; y++) {
    const dst = bottomUp ? r.h - 1 - y : y;
    out.set(rgba.subarray(((r.y + y) * w + r.x) * 4, ((r.y + y) * w + r.x + r.w) * 4), dst * r.w * 4);
  }
  return out;
}

let _dollSeq = 0;

export const PEER_SOUND_PROFILE = Object.freeze({ refDistance: 6, maxDistance: 30, distanceModel: 'linear' });
export const peerInEarshot = (f, eye) => !(eye && eye.length === 3) || Math.hypot(f[0] - eye[0], f[1] - eye[1], f[2] - eye[2]) < PEER_SOUND_PROFILE.maxDistance;
function peerSound(audio, clip, at, volume) {
  peerHeard(() => {
    if (audio.play3d) audio.play3d(clip, at, volume, PEER_SOUND_PROFILE);
    else audio.playOneShot?.(clip, volume);
  });
}
export const ridingLoopName = (id) => `peerRide:${id}`;
export const PEER_RIDE_STALE_MS = 1000;

/** @param {any} shown */
export const seatedSink = (shown) => (Number.isInteger(shown?.st) && shown.st > 0 ? SEAT_HIP_DROP : groundSink(shown));   // RP5: or sat on the ground, or kneeling

export class RemotePlayers {
  /** @param {object} p
   * @param {import('../render/contract.js').RendererLike} p.renderer
   * @param {{fetchBytes: Function, palette: object, getTexture?: Function, uploadRecordFrame?: Function, audio?: {playOneShot: Function, play3d?: Function, setLoop3d?: Function, moveLoop3d?: Function}|null}|null} p.deps
   * @param {Function} [p.compose]
   * @param {Function} [p.now] */
  constructor({ renderer, deps, compose = composePaperDollPixels, now = () => Date.now() }) {
    this.renderer = renderer;
    this.deps = deps;
    this._compose = compose;
    /** @type {(() => any[]) | null} WRITTEN WORLD: more billboards drawn with the peers' (src/written/writtenWorld.js) */
    this.extras = null;
    this._warmedArchives = new Set();
    this._destroyed = false;
    this._now = now;
    this._skinKeyed = new Set();
    this._dolls = new Map();
    this._footsteps = new Map();
    this._attackAn = new Map();
    this._climbSounds = new PeerClimbSounds({ audio: deps?.audio ?? null, profile: PEER_SOUND_PROFILE });
    this._gatherSounds = new PeerGatherSounds({ audio: deps?.audio ?? null, profile: PEER_SOUND_PROFILE });
    this._riding = new Map();
    this._onFoot = new Set();
    this._batches = new Map();
    this._shown = [];
    this._wanted = new Set();
    this._live = new Set(); this._seen = new Set(); this._inRoom = new Set();
    this._queue = Promise.resolve();
    this._mobiles = new Map();
    this._corpses = [];
    this._told = new Map();
    this._lastEye = null;
    this._lastToScene = null;
    /** @type {((id: any) => number[]|null)|null} */ this._seatOf = null;
  }

  addCorpse(peer, pose, room = null, { until = null, quiet = false } = {}) {
    if (!pose) return;
    const ct = corpseTextureFor(peer?.look);
    const c = { id: peer?.id ?? null, acct: peer?.acct ?? null, pose: { x: pose.x, y: pose.y, z: pose.z }, room, until: until ?? this._now() + CORPSE_MS, ct, batch: null, building: false };
    this._corpses.push(c);
    while (this._corpses.length > CORPSES_MAX) this._dropCorpse(this._corpses.shift());
    const audio = this.deps?.audio;
    if (audio?.playOneShot && !quiet) {
      let falloff = 1;
      const eye = this._lastEye;
      if (eye && this._lastToScene) {
        const f = this._lastToScene(c.pose);
        const d = Math.hypot(f[0] - eye[0], f[1] - eye[1], f[2] - eye[2]);
        falloff = d <= 8 ? 1 : d >= 45 ? 0 : 1 - (d - 8) / 37;
      }
      if (falloff > 0) peerHeard(() => audio.playOneShot(peerDeathSound(peer?.look), falloff));
    }
  }

  peerDeath(peer, pose, room = null, how = undefined) {
    if (!pose) return;
    if (how?.intro && this._corpseNear(peer, pose)) return;
    this.addCorpse(peer, pose, room, { quiet: !!how?.intro });
  }
  _corpseNear(peer, pose) {
    const toScene = this._lastToScene ?? ((p) => [p.x, p.y, p.z]);
    const b = toScene(pose);
    return this._corpses.some((c) => {
      if (c.dead || !((peer?.acct && c.acct === peer.acct) || (peer?.id && c.id === peer.id))) return false;
      const a = toScene(c.pose);
      return Math.hypot(a[0] - b[0], a[2] - b[2]) < CORPSE_SAME_M;
    });
  }

  keepCorpses(keep) {
    for (const c of [...this._corpses]) if (!keep(c.room)) this._dropCorpse(c);
  }

  corpseMarks(toScene = (p) => [p.x, p.y, p.z]) {
    return this._corpses.filter((c) => !c.dead && (c.id || c.acct)).map((c) => ({ id: c.id, acct: c.acct, feet: toScene(c.pose), height: 0.9 }));
  }
  holdCorpse(id, ms) { for (const c of this._corpses) if (!c.dead && id && c.id === id) c.until = Math.max(c.until, this._now() + ms); }
  hasCorpseOf(acct, id = null) { return this._corpses.some((c) => !c.dead && ((acct && c.acct === acct) || (id && c.id === id))); }
  dropCorpseOf(acct) { for (const c of [...this._corpses]) if (acct && c.acct === acct) this._dropCorpse(c); }

  partyBody(acct, id, look, dd, here) {
    if (!acct || !dd) return;
    let e = this._told.get(acct);
    if (!e || e.at !== dd.at) this._told.set(acct, e = { at: dd.at, until: this._now() + CORPSE_MS, cried: false });
    if (this.hasCorpseOf(acct, id)) { e.cried = true; return; }
    if (!here || this._now() >= e.until) return;
    this.addCorpse({ id, acct, look }, dd, dd.k, { until: e.until, quiet: e.cried });
    e.cried = true;
  }
  partyRose(acct) { this._told.delete(acct); this.dropCorpseOf(acct); }
  partyForget(acct) { this._told.delete(acct); }

  _dropCorpse(c) {
    if (!c) return;
    const i = this._corpses.indexOf(c);
    if (i >= 0) this._corpses.splice(i, 1);
    c.dead = true;
    if (c.batch) this.renderer.destroyBillboardBatch?.(c.batch);
    c.batch = null;
  }

  _syncCorpses(toScene) {
    const now = this._now();
    for (const c of [...this._corpses]) {
      if (now >= c.until) { this._dropCorpse(c); continue; }
      if (!c.batch) {
        if (c.building || !c.ct || !this.deps?.getTexture || !this.deps?.uploadRecordFrame) continue;
        c.building = true;
        Promise.resolve(this.deps.getTexture(c.ct.archive)).then((tex) => {
          c.building = false;
          if (c.dead || !tex || c.ct.record >= (tex.recordCount ?? Infinity)) return;
          try {
            this.deps.uploadRecordFrame(c.ct.archive, c.ct.record, 0);
            const batch = this.renderer.createBillboardBatch(c.ct.archive, `${c.ct.record}#0`, billboardSize(tex, c.ct.record), [[0, 0, 0]]);
            batch.origin = [0, 0, 0];
            c.batch = batch;
          } catch { c.ct = null; }
        }, () => { c.building = false; });
        continue;
      }
      const f = toScene(c.pose);
      c.batch.origin[0] = f[0]; c.batch.origin[1] = f[1]; c.batch.origin[2] = f[2];
    }
  }

  dollFor(look) {
    if (look?.sk && !skinArtOf(look.sk)) return null;
    const key = lookKey(look);
    const have = this._dolls.get(key);
    if (have && have.failedUntil != null) {
      if (this._now() < have.failedUntil) return null;
      this._dolls.delete(key);
    } else if (have) return have;
    const p = (this._queue = this._queue.then(() => this._composeDoll(look)).catch(() => null));
    this._dolls.set(key, p);
    p.then((doll) => {
      if (this._dolls.get(key) !== p) { if (doll && typeof doll.rec === 'string') { this.renderer.releaseTexture?.(PEER_ARCHIVE, doll.rec); if (doll.backRec) this.renderer.releaseTexture?.(PEER_ARCHIVE, doll.backRec); } return; }
      if (doll) { this._dolls.set(key, doll); } else this._dolls.set(key, { failedUntil: this._now() + DOLL_RETRY_MS });
      this._evict();
    });
    return p;
  }

  /** RP7: a look's doll pixels for the inspect window's portrait (rp/rpPortrait.js), front only. */
  portrait(look) {
    return this.deps ? this._compose(this.deps, peerStubEntity(look), { context: 'town', background: false }) : Promise.resolve(null);
  }

  async _composeDoll(look) {
    const { deps, renderer } = this;
    if (!deps || !renderer) return null;
    const px = await this._compose(deps, peerStubEntity(look), { context: 'town', background: false, back: true });
    if (!px?.rgba) return null;
    let r = alphaBounds(px.rgba, px.width, px.height);
    if (!r) return null;
    if (px.skinBack) { const rb0 = alphaBounds(px.back, px.width, px.height); if (rb0) { const x0 = Math.min(r.x, rb0.x), y0 = Math.min(r.y, rb0.y), x1 = Math.max(r.x + r.w, rb0.x + rb0.w), y1 = Math.max(r.y + r.h, rb0.y + rb0.h); r = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; } }
    const crop = cropRgba(px.rgba, px.width, r, { bottomUp: true });
    const rec = `doll_${++_dollSeq}`;
    renderer.uploadTexture(PEER_ARCHIVE, rec, { width: r.w, height: r.h, colors: new Uint32Array(crop.buffer) });
    let backRec = null;
    if (px.back) {
      const rb = px.skinBack ? r : { ...r, x: px.width - r.x - r.w };
      const cb = cropRgba(px.back, px.width, rb, { bottomUp: true });
      backRec = `${rec}_back`;
      renderer.uploadTexture(PEER_ARCHIVE, backRec, { width: rb.w, height: rb.h, colors: new Uint32Array(cb.buffer) });
    }
    const hs = px.heightScale ?? 1;
    return { rec, backRec, w: PEER_HEIGHT * hs * (r.w / r.h), h: PEER_HEIGHT * hs };
  }

  _mobileFor(peerId, mobileType, gender) {
    const have = this._mobiles.get(peerId);
    if (have && have.failedUntil != null) {
      if (this._now() < have.failedUntil) return null;
      this._mobiles.delete(peerId);
    } else if (have) {
      if (have.mobileType === mobileType && have.gender === gender) return have;
    }
    const p = Object.assign(this._buildMobile(mobileType, gender).catch(() => null), { mobileType, gender });
    this._mobiles.set(peerId, p);
    p.then((bundle) => {
      if (this._mobiles.get(peerId) !== p) return;
      if (bundle) this._mobiles.set(peerId, bundle);
      else this._mobiles.set(peerId, { failedUntil: this._now() + MOBILE_RETRY_MS });
    });
    return p;
  }

  _warmArchive(bundle) {
    const idle = globalThis.requestIdleCallback;
    const { archive, tex } = bundle ?? {};
    if (typeof idle !== 'function' || !tex || typeof this.deps?.uploadRecordFrame !== 'function') return;
    const warmed = this._warmedArchives;
    if (warmed.has(archive)) return;
    warmed.add(archive);
    const todo = [];
    const records = Number(tex.recordCount) || 0;
    for (let r = 0; r < records; r++) { const n = tex.getFrameCount(r); for (let f = 0; f < n; f++) todo.push([r, f]); }
    const step = (deadline) => {
      if (this._destroyed) return;
      while (todo.length && (deadline?.timeRemaining?.() ?? 0) > 2) {
        const [r, f] = todo.shift();
        if (this.renderer.textures?.has?.(`${archive}_${r}#${f}`)) continue;
        try { this.deps.uploadRecordFrame(archive, r, f); } catch { }
      }
      if (todo.length) idle(step, { timeout: 2000 });
    };
    idle(step, { timeout: 2000 });
  }

  async _buildMobile(mobileType, gender) {
    const { deps } = this;
    const basics = ENEMY_BASICS[mobileType];
    if (!deps?.getTexture || !deps?.uploadRecordFrame || !basics?.maleTexture) {
      if (!this._warnedMissing) this._warnedMissing = new Set();
      if (!this._warnedMissing.has(mobileType)) {
        this._warnedMissing.add(mobileType);
        console.warn(`[remotePlayers] class sprite ${mobileType} unavailable - `
          + `getTexture:${!!deps?.getTexture} uploadRecordFrame:${!!deps?.uploadRecordFrame} `
          + `maleTexture:${basics?.maleTexture ?? 'none'} - falling back to the paperdoll for this peer.`);
      }
      return null;
    }
    const archive = gender === 'female' && basics.femaleTexture ? basics.femaleTexture : basics.maleTexture;
    const tex = await deps.getTexture(archive);
    if (!tex) {
      if (!this._warnedMissing) this._warnedMissing = new Set();
      const key = `tex${archive}`;
      if (!this._warnedMissing.has(key)) {
        this._warnedMissing.add(key);
        console.warn(`[remotePlayers] getTexture(${archive}) returned nothing for class sprite ${mobileType} - falling back to the paperdoll.`);
      }
      return null;
    }
    const mobileUnit = new MobileUnit(mobileType, basics, (rec) => tex.getFrameCount(rec), Math.random, gender);
    return { mobileType, gender, mobileUnit, archive, tex, height: 0, lastAn: null, lastCn: null };
  }

  _needed() { return this._wanted; }

  _touch(key) {
    const v = this._dolls.get(key);
    if (v === undefined) return;
    this._dolls.delete(key);
    this._dolls.set(key, v);
  }

  _evict() {
    const now = this._now();
    for (const [k, v] of [...this._dolls]) if (v && v.failedUntil != null && now >= v.failedUntil) this._dolls.delete(k);
    const needed = this._needed();
    while (true) {
      let spare = 0, oldest = null;
      for (const [k, v] of this._dolls) if (v && typeof v.rec === 'string' && !needed.has(k)) { spare++; if (!oldest) oldest = k; }
      if (spare <= DOLLS_MAX || !oldest) return;
      this._release(oldest);
    }
  }

  _release(key) {
    const doll = this._dolls.get(key);
    this._dolls.delete(key);
    if (!doll || typeof doll.rec !== 'string') return;
    for (const [id, e] of this._batches) {
      if (e.key !== key) continue;
      this.renderer.destroyBillboardBatch?.(e.batch);
      this._batches.delete(id);
    }
    this.renderer.releaseTexture?.(PEER_ARCHIVE, doll.rec);
    if (doll.backRec) this.renderer.releaseTexture?.(PEER_ARCHIVE, doll.backRec);
  }

  /** @param {Iterable<any>} peers
   * @param {(p: any) => number[]} [toScene]
   * @param {{bodyHeight?: (id: any) => number, dt?: number, eye?: number[]|null, poseAgeMs?: ((peer: any) => number)|null, conceal?: (id: any) => object|null, hidden?: (id: any) => boolean, grow?: ((feet: number[]) => number)|null, room?: Iterable<any>|null, seat?: ((id: any) => number[]|null)|null}} [opts] */
  sync(peers, toScene = (p) => [p.x, p.y, p.z], { bodyHeight = () => 0, dt = 0, eye = null, poseAgeMs = null, conceal = () => null, hidden = () => false, grow = null, room = null, seat = null } = {}) {
    const live = this._live;
    live.clear();
    this._grow = grow;
    this._seatOf = seat;
    if (eye && eye.length === 3) this._lastEye = [eye[0], eye[1], eye[2]];
    this._lastToScene = toScene;
    this._syncCorpses(toScene);
    this._shown.length = 0;
    this._wanted.clear();
    const spritesOn = getPref('peerClassSprites');
    const seen = this._seen;
    seen.clear();
    for (const peer of peers) {
      if (!peer?.shown) continue;
      seen.add(peer.id);
      this._fFor = null;
      this._syncFootsteps(peer, toScene, eye);
      this._syncClimbSound(peer, toScene, eye);
      this._syncAttackSound(peer, toScene, eye);
      this._syncGatherSound(peer, toScene, eye);
      this._syncRidingSound(peer, toScene, dt, eye, poseAgeMs);
      if (hidden(peer.id)) continue;
      const veil = conceal(peer.id) ?? null;
      if (!(peer.shown.wb | 0) && peerWearsSkin(peer)) {
        const sk = lookKey(peerLook(peer));
        if (!this._skinKeyed.has(sk)) { this._skinKeyed.add(sk); this._dolls.delete(sk); }
        live.add(peer.id); this._syncDollPeer(peer, toScene, veil, eye); continue;
      }
      const bodyH = bodyHeight(peer.id);
      if (bodyH > 0) { if (!veil || /** @type {any} */ (veil).named) this._shown.push({ peer, height: bodyH }); continue; }
      live.add(peer.id);
      const beast = peer.shown.wb | 0;
      // A peer with no look yet keeps the doll path until the look arrives, so no Thief sprite is drawn first.
      const mobileType = beast ? (beast === 2 ? MOBILE_TYPES.Wereboar : MOBILE_TYPES.Werewolf) : spritesOn && peer.look ? classMobileType(peer.look.class) : null;
      const bundle = mobileType != null && ENEMY_BASICS[mobileType] ? this._mobileFor(peer.id, mobileType, peer.look?.gender === 'female' ? 'female' : 'male') : null;
      if (bundle && typeof bundle.then !== 'function') { this._syncMobilePeer(peer, bundle, toScene, dt, eye, veil); continue; }
      // A beast is never drawn as the human doll, so nothing is drawn until the beast art is ready.
      if (beast) { this._dropDoll(peer.id); continue; }
      this._syncDollPeer(peer, toScene, veil, eye);
    }
    this._fFor = null;
    for (const [id, entry] of this._batches) {
      if (live.has(id)) continue;
      this.renderer.destroyBillboardBatch?.(entry.batch);
      this._batches.delete(id);
      this._footsteps?.delete(id);
      this._attackAn?.delete(id);
    }
    if (this._corpses.length) {
      const up = new Map();
      for (const peer of room ?? peers) if (peer?.shown && peer.id) up.set(peer.id, peer.shown);
      for (const c of [...this._corpses]) {
        const s = up.get(c.id);
        if (!s) continue;
        if (this._now() - (c.until - CORPSE_MS) < 2000) continue;
        const a = toScene(s), b = toScene(c.pose);
        if (Math.hypot(a[0] - b[0], a[2] - b[2]) < CORPSE_SAME_M) this._dropCorpse(c);
      }
    }
    for (const id of this._footsteps.keys()) if (!seen.has(id)) this._footsteps.delete(id);
    for (const id of this._climbSounds.peers.keys()) if (!seen.has(id)) this._climbSounds.forget(id);
    for (const id of this._gatherSounds.peers.keys()) if (!seen.has(id)) this._gatherSounds.forget(id);
    for (const id of this._attackAn.keys()) if (!seen.has(id)) this._attackAn.delete(id);
    for (const id of this._riding.keys()) if (!seen.has(id)) this._stopRidingSound(id);
    for (const id of this._onFoot) if (!seen.has(id)) this._onFoot.delete(id);
    let inRoom = null;
    if (room) { inRoom = this._inRoom; inRoom.clear(); for (const peer of room) if (peer?.id) inRoom.add(peer.id); }
    for (const id of this._mobiles.keys()) if (!live.has(id) && !inRoom?.has(id)) this._mobiles.delete(id);
  }

  _feet(peer, toScene) {
    if (this._fFor !== peer || this._fTo !== toScene) { this._fFor = peer; this._fTo = toScene; this._fAt = toScene(peer.shown); }
    return this._fAt;
  }

  _syncFootsteps(peer, toScene, eye) {
    if (!this.deps?.audio?.playOneShot || getPref('peerFootsteps') === false) return;
    let fm = this._footsteps.get(peer.id);
    if (!fm) { fm = new FootstepMachine(); this._footsteps.set(peer.id, fm); }
    const shown = peer.shown;
    const f = this._feet(peer, toScene);
    const set = FOOTSTEP_CLIP_SETS[shown.fk ?? 0] ?? FOOTSTEP_CLIP_SETS[0];
    // The stride is in scene units, and src/scenes/frame/streamFrame.js calls rebaseFootsteps on a recenter.
    const step = fm.update(f, { grounded: true, swimming: false, levitating: false, onFoot: !shown.rd, standingStill: !peerMoving(shown), halfSpeed: false }, set);
    if (!step) return;
    if (!peerInEarshot(f, eye)) return;
    peerSound(this.deps.audio, step.clip, f, step.volume);
  }

  _syncClimbSound(peer, toScene, eye) {
    if (!this.deps?.audio?.play3d) return;
    const f = this._feet(peer, toScene);
    this._climbSounds.update(peer.id, peer.shown, f, getPref('peerFootsteps') !== false && peerInEarshot(f, eye));
  }

  rebaseFootsteps() {
    for (const fm of this._footsteps.values()) fm.rebase();
    this._climbSounds.rebase();
  }

  _syncAttackSound(peer, toScene, eye) {
    if (!this.deps?.audio?.playOneShot || getPref('peerAttackSounds') === false) return;
    const an = peer.shown.an | 0;
    const last = this._attackAn.get(peer.id);
    this._attackAn.set(peer.id, an);
    if (last == null || an === last) return;
    const f = this._feet(peer, toScene);
    if (!peerInEarshot(f, eye)) return;
    const hand = peer.shown.lh ? EQUIP_SLOTS.LeftHand : EQUIP_SLOTS.RightHand;
    const weapon = peer.shown.wd && !peer.shown.wb ? ((peer.look?.items ?? []).find((it) => it?.group === 'Weapons' && it.equipSlot === hand) ?? null) : null;
    peerSound(this.deps.audio, swingSoundFor(weapon), f, 1.1);
  }

  _syncGatherSound(peer, toScene, eye) {
    if (!this.deps?.audio?.play3d) return;
    const f = this._feet(peer, toScene);
    this._gatherSounds.update(peer.id, peer.shown, f, getPref('peerAttackSounds') !== false && peerInEarshot(f, eye));
  }

  _syncRidingSound(peer, toScene, dt, eye = null, poseAgeMs = null) {
    const audio = this.deps?.audio;
    const rd = (peer.shown?.rd | 0) || (peer.shown?.bench === 2 ? 2 : 0);
    if (!audio?.setLoop3d || !rd || getPref('peerFootsteps') === false) {
      this._stopRidingSound(peer.id);
      if (!rd) this._onFoot.add(peer.id);
      return;
    }
    const mode = rd === 2 ? TRANSPORT_MODES.Cart : TRANSPORT_MODES.Horse;
    let r = this._riding.get(peer.id);
    if (!r || r.rd !== rd) {
      const mounted = !!r || this._onFoot.has(peer.id);
      if (r) this._stopRidingSound(peer.id);
      r = { anim: new RidingAnimator(), rd, at: null };
      r.anim.mount(mode);
      if (!mounted) r.anim.neighTime = r.anim.now + nextNeighDelay();
      this._riding.set(peer.id, r);
    }
    this._onFoot.delete(peer.id);
    const stale = typeof poseAgeMs === 'function' && poseAgeMs(peer) > PEER_RIDE_STALE_MS;
    const moving = !!peer.shown.mv && !stale;
    const out = r.anim.update(Math.max(0, dt), { mode, standingStill: !moving, movingLessThanHalfSpeed: !moving, walking: !!peer.shown.hs, running: peer.shown.mv === 2 });
    const at = this._feet(peer, toScene);
    r.at = at;
    const heard = peerInEarshot(at, eye);
    const horse = horseVolume();
    const voiced = heard && enhancedSoundsOn();
    if (voiced) installHorseSounds(audio);
    const clop = out.playing && heard ? SOUND[out.clip] : null;
    audio.setLoop3d(ridingLoopName(peer.id), clop != null && voiced ? hoofClipFor(out.clip, peer.shown.fk) : clop, at, { volume: out.volume * horse, pitch: out.pitch, ...PEER_SOUND_PROFILE });
    if (out.neigh && heard && audio.play3d) audio.play3d(SOUND.AnimalHorse, at, RIDING_VOLUME_SCALE * horse, PEER_SOUND_PROFILE);
  }
  rebaseSounds(offset) {
    if (!offset) return;
    this._gatherSounds.rebase(offset);
    for (const [id, r] of this._riding) {
      if (!r.at) continue;
      r.at = [r.at[0] + offset[0], r.at[1] + offset[1], r.at[2] + offset[2]];
      this.deps?.audio?.moveLoop3d?.(ridingLoopName(id), r.at);
    }
  }
  _stopRidingSound(id) {
    if (!this._riding.has(id)) return;
    this._riding.delete(id);
    this.deps?.audio?.setLoop3d?.(ridingLoopName(id), null);
  }

  _dropDoll(id) {
    const entry = this._batches.get(id);
    if (entry?.kind !== 'doll') return;
    this.renderer.destroyBillboardBatch?.(entry.batch);
    this._batches.delete(id);
  }

  _syncDollPeer(peer, toScene, veil = null, eye = null) {
    const look = peerLook(peer);
    const want = lookKey(look);
    let key = want;
    let entry = this._batches.get(peer.id);
    // While the new look's doll composes, the peer keeps wearing its old one, so it is never drawn by nothing.
    if (entry?.kind === 'doll' && entry.key !== want && !dollReady(this._dolls.get(want)) && dollReady(this._dolls.get(entry.key))) { this.dollFor(look); this._wanted.add(want); key = entry.key; }
    this._wanted.add(key); this._touch(key);
    const f = this._feet(peer, toScene);
    const doll0 = this._dolls.get(key);
    const was = entry?.kind === 'doll' && entry.key === key ? !!entry.backSide : false;
    const backSide = getPref('graphics.paperdollback') !== false && !!doll0?.backRec && dollSeenFromBehind(peerBodyYaw(peer.shown), f, eye, was);
    if (entry && (entry.kind === 'mobile' || entry.key !== key || !!entry.backSide !== backSide)) { this.renderer.destroyBillboardBatch?.(entry.batch); this._batches.delete(peer.id); entry = null; }
    if (!entry) {
      const doll = this._dolls.get(key);
      if (!dollReady(doll)) { this.dollFor(look); return; }
      const batch = this.renderer.createBillboardBatch(PEER_ARCHIVE, backSide ? doll.backRec : doll.rec, { w: doll.w, h: doll.h }, [[0, 0, 0]]);
      batch.origin = [0, 0, 0];
      entry = { kind: 'doll', batch, key, doll, peer, backSide };
      this._batches.set(peer.id, entry);
    }
    const g = this._growAt(f);
    // A skinned rider's doll is lifted onto its horse's seat (src/net/skinRiders.js).
    const seat = this._seatOf?.(peer.id) ?? null;
    const at = seat ? skinSeatOrigin(seat, entry.doll.h, g) : [f[0], f[1] - seatedSink(peer.shown), f[2]];
    entry.batch.origin[0] = at[0]; entry.batch.origin[1] = at[1]; entry.batch.origin[2] = at[2];
    entry.batch.conceal = veil;
    entry.peer = peer;
    if (entry.g !== g) { entry.g = g; this._sizeBatch(entry.batch, { w: entry.doll.w * g, h: entry.doll.h * g }, g); }
    if (!veil || veil.named) this._shown.push({ peer, height: entry.doll.h * g + at[1] - f[1] });
  }

  _syncMobilePeer(peer, bundle, toScene, dt, eye, veil = null) {
    let entry = this._batches.get(peer.id);
    if (entry && (entry.kind !== 'mobile' || entry.mobileUnit !== bundle.mobileUnit)) { this.renderer.destroyBillboardBatch?.(entry.batch); this._batches.delete(peer.id); entry = null; }
    const shown = peer.shown;
    const f = this._feet(peer, toScene);
    const moving = peerMoving(shown);
    const an = shown.an | 0;
    const gather = entry?.gather ?? {};
    const acted = peerGatherSwing(gather, shown);
    const striking = (entry != null && entry.lastAn != null && an !== entry.lastAn) || acted != null;
    const face = peerBodyYaw(shown);
    const yaw = Number.isFinite(face) ? face : 0;
    const viewer = eye && eye.length === 3 ? eye : f;
    const stepped = bundle.mobileUnit.update(dt, { moving, striking }, yaw, f, viewer);
    const out = peerKneeling(shown) && !moving && !bundle.mobileUnit.isPlayingOneShot() ? bundle.mobileUnit.heldPose('hurt', -1, yaw, f, viewer) : stepped;
    const rkey = `${out.record}#${out.frame}`;
    if (!this.renderer.textures?.has?.(`${bundle.archive}_${rkey}`)) this.deps.uploadRecordFrame(bundle.archive, out.record, out.frame);
    const sz = mobileBillboardSize(bundle.tex, out.record);
    const g = this._growAt(f);
    const size = { w: (out.flip ? -sz.w : sz.w) * g, h: sz.h * g };
    if (!entry) {
      const batch = this.renderer.createBillboardBatch(bundle.archive, rkey, size, [[0, 0, 0]]);
      batch.origin = [0, 0, 0];
      entry = { kind: 'mobile', batch, mobileUnit: bundle.mobileUnit, archive: bundle.archive, tex: bundle.tex, height: sz.h * g, lastAn: an, gather, peer, g: 1, drawnFrames: 0 };
      this._batches.set(peer.id, entry);
    } else {
      entry.batch.record = rkey;
      entry.batch.size = size;
      entry.height = sz.h * g;
      entry.lastAn = an;
      entry.peer = peer;
    }
    if (++entry.drawnFrames === WARM_AFTER_FRAMES) this._warmArchive(bundle);
    if (entry.g !== g) { entry.g = g; this._sizeBatch(entry.batch, size, g); }
    const sink = seatedSink(shown);
    entry.batch.origin[0] = f[0]; entry.batch.origin[1] = f[1] - sink; entry.batch.origin[2] = f[2];
    entry.batch.conceal = veil;
    if (!veil || veil.named) this._shown.push({ peer, height: entry.height - sink });
  }

  _growAt(f) { const g = this._grow ? this._grow(f) : 1; return g > 1 ? g : 1; }

  _sizeBatch(batch, size, g) {
    batch.size = size;
    if (batch.bounds) batch.bounds[3] = quadHalfDiagonal(size);
    batch.noShadow = g > 1;
  }

  batchOf(id) { return this._batches.get(id)?.batch ?? null; }

  batches() {
    const out = [];
    for (const e of this._batches.values()) out.push(e.batch);
    for (const c of this._corpses) if (c.batch) out.push(c.batch);
    if (this.extras) for (const b of this.extras()) out.push(b);   // WRITTEN WORLD
    return out;
  }

  /** @param {((head: number[], id: string) => boolean)|null} [blocked] */
  namePoints(proj, view, w, h, eye, toScene = (p) => [p.x, p.y, p.z], rect = null, blocked = null) {
    const out = [];
    const lens = nameLensScale(proj);
    let pv = null;
    for (const e of this._shown ?? []) {
      const f = toScene(e.peer.shown);
      if (eye) { const dx = f[0] - eye[0], dz = f[2] - eye[2]; if (dx * dx + dz * dz > NAME_RANGE * NAME_RANGE) continue; }
      const head = [f[0], f[1] + e.height, f[2]];
      const s = projectToScreen(head, w, h, proj, view, rect, false, pv ??= multiply(proj, view));
      if (!s.front || s.x < -200 || s.x > w + 200 || s.y < -50 || s.y > h + 50) continue;
      if (blocked && blocked(head, e.peer.id)) continue;
      out.push({ id: e.peer.id, name: e.peer.name ?? '', x: s.x, y: s.y,
        title: e.peer.title ?? null, glyphs: Array.isArray(e.peer.glyphs) ? e.peer.glyphs : [], lv: e.peer.lv ?? null, gt: e.peer.gt ?? null,
        rb: e.peer.rb ?? null,
        house: e.peer.house ?? null,
        scale: nameScaleFor(s.depth) * lens, depth: s.depth, lens });
    }
    return out;
  }

  /** @param {((id: string) => number[]|null)|null} colorOf */
  /** @param {((id: string) => number[]|null)|null} colorOf
   * @param {((head: number[], id: string) => boolean)|null} [blocked] */
  drawNames(renderer, font, proj, view, w, h, eye, scale = 1, toScene = (p) => [p.x, p.y, p.z], rect = null, colorOf = null, blocked = null) {
    return this.drawNamePoints(renderer, font, this.namePoints(proj, view, w, h, eye, toScene, rect, blocked), scale, colorOf);
  }

  drawNamePoints(renderer, font, points, scale = 1, colorOf = null) {
    if (!font) return 0;
    let drawn = 0;
    for (const n of points) {
      const s = scale * n.scale;
      const marks = glyphMarks(n);
      const lead = renownText(n.lv);
      const named = guildTagText(n.gt) ? `${n.name} ${guildTagText(n.gt)}` : n.name;
      const run = `${lead ? `[${lead}] ` : ''}${marks ? `${named} ${marks}` : named}`;
      const tw = measureText(font.fnt, run) * s;
      const top = n.y - NAME_GAP_PX * scale - font.fnt.fixedHeight * s;
      drawText(renderer, font, run, Math.round(n.x - tw / 2), Math.round(top), s, colorOf?.(n.id) ?? [1, 1, 1, 1]);
      drawn++;
      const band = ribbonTints(n.rb);
      if (band && renderer.drawScreenQuad) {
        const bx = Math.round(n.x - tw / 2), by = Math.round(top + font.fnt.fixedHeight * s + s), bw = Math.round(tw);
        const bh = Math.max(2, Math.round(2 * s)), eh = Math.max(1, Math.round(s));
        renderer.drawScreenQuad(null, { x: bx, y: by, w: bw, h: bh }, undefined, band.field);
        renderer.drawScreenQuad(null, { x: bx, y: by + bh, w: bw, h: eh }, undefined, band.border);
      }
      const title = titleBadge(n);
      if (title) {
        const tt = measureText(font.fnt, title.text) * s;
        const tx = Math.round(n.x - tt / 2), ty = Math.round(top - font.fnt.fixedHeight * s);
        if (title.gradient) {
          drawText(renderer, font, title.text, tx + Math.max(1, Math.round(s)), ty + Math.max(1, Math.round(s)), s, title.edge ?? title.rgba ?? [1, 1, 1, 1]);
          const letters = [...title.text];
          let cx = tx;
          letters.forEach((ch, i) => {
            const adv = drawText(renderer, font, ch, cx, ty, s, gradientAt(title.gradient, letters.length > 1 ? i / (letters.length - 1) : 0));
            cx += adv ?? measureText(font.fnt, ch) * s;
          });
        } else drawText(renderer, font, title.text, tx, ty, s, title.rgba ?? [1, 1, 1, 1]);
        drawn++;
      }
    }
    return drawn;
  }

  /** @param {{proj?: any, view?: any, w?: number, h?: number, eye?: number[]|null, toScene?: (p: any) => number[], rect?: any, covered?: boolean, layer?: any, log?: any, colorOf?: ((id: string) => number[]|null)|null, blocked?: ((head: number[], id: string) => boolean)|null, renderer?: any, font?: any, scale?: number, hudScale?: number, extra?: ((o: {proj: any, view: any, w: number, h: number, eye: any, rect: any, blocked: any}) => any[])|null, mask?: ((p: any) => any)|null}} [opts]
   * @returns {number} */
  nameFrame({
    proj, view, w, h, eye, toScene = (p) => [p.x, p.y, p.z], rect = null, covered = false,
    layer = null, log = null, colorOf = null, blocked = null,
    renderer = null, font = null, scale = 1, hudScale = 1, extra = null, mask = null,
  } = {}) {
    let points = covered ? [] : this.namePoints(proj, view, w, h, eye, toScene, rect, blocked);
    if (typeof mask === 'function' && points.length) {
      points = points.map((p) => { try { return mask(p); } catch { return p; } }).filter(Boolean);
      const tints = new Map(points.filter((p) => p.tint).map((p) => [p.id, p.tint]));
      if (tints.size) { const base = colorOf; colorOf = (id) => tints.get(id) ?? base?.(id) ?? null; }
    }
    if (!covered && typeof extra === 'function') {
      try { points.push(...(extra({ proj, view, w, h, eye, rect, blocked }) ?? [])); } catch { }
    }
    if (layer) {
      layer.render({ points, log, covered, colorOf, viewport: (Number.isFinite(rect?.h) ? rect.h : 1) * h, hudScale });
      return points.length;
    }
    if (covered) return 0;
    return this.drawNamePoints(renderer, font, points, scale, colorOf);
  }

  destroy() {
    this._destroyed = true;
    for (const id of [...this._riding.keys()]) this._stopRidingSound(id);
    for (const e of this._batches.values()) this.renderer.destroyBillboardBatch?.(e.batch);
    this._batches.clear();
    this._wanted.clear();
    for (const key of [...this._dolls.keys()]) this._release(key);
    this._mobiles.clear();
    for (const c of [...this._corpses]) this._dropCorpse(c);
    this._told.clear();
  }
}
