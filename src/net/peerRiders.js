// @ts-check
// A pose with a mount (`rd`) or beast form (`wb`) is drawn here, and the other layers draw nothing for it.
// Until the art is up, `isRiding` stays false and the peer keeps its doll or body.
import { orientationFor, portrayedYaw, frameCount, frameTime, chooseTable, speedMod, LYCAN_TICK, meleeAnimTickTime, meleeStrokeFrames, forwardFrames, RANGED_TICK, SPELL_TICK } from '../player/eotbBillboard.js';
import { getMeleeWeaponAnimTime } from '../characters/weaponStates.js';
import { EOTB_FOOT_SET_COUNT } from '../player/classSkins.js';
import { spriteFor, eotbSpriteUrl, spriteSize, spriteOffset, flipRows, worldOrderColors, lookedPixels } from '../player/eotbSprite.js';
import { decodePng } from '../render/textureReplacement.js';
import { isLayeredKey, decodeLayered, outfitOfItems, layeredGenderOf, LAYERED_OWN } from '../player/layeredArmor.js';
import { modSetting } from '../mods/modSettings.js';
import { POSE_RIDE } from './wire.js';
import {
  isRearView, createLanternArt, loadLanternArt, createSpriteLantern, stepSpriteLantern, spriteStride, hangSpriteLantern,
  mintSpriteLantern, dropSpriteLantern,
} from '../player/eotbLantern.js';
import { quadHalfDiagonal } from '../render/bounds.js';
import { stepPeerPace } from './peerPace.js';
import { peerBodyYaw, peerMoving } from './peerClimb.js';
import { gatherActOf, peerGatherTool, peerGatherSwing } from './peerGather.js';

export const rideTable = (mv) => (mv === 2 ? 'GallopHorse' : mv === 1 ? 'MoveHorse' : 'IdleHorse');
export const beastTable = (pose) => chooseTable({ transformed: true, riding: !!pose?.rd, stopped: !peerMoving(pose), sheathed: !pose?.wd });
export const CLAW_TABLE = 'AttackMeleeLycan';
export const RIDER_RETRY_MS = 30000;
export const RIDER_LOOKS_KEPT = 12;
export const RIDER_LOOK_IDLE_MS = 2000;
export const RIDER_PIXELS_KEPT = 64;
/** @param {{ horse?: any, key?: string }} s */
export function spriteLookOf(s) {
  if (s?.horse) return s.horse;
  if (!isLayeredKey(s?.key)) return null;
  const p = /** @type {string} */ (s.key).split(':');
  return p.length >= 5 ? `${p[0]}:${p[1]}:${p[2]}:${p.slice(4).join(':')}` : null;
}

async function decodeUrl(url) {
  if (isLayeredKey(url)) return worldOrderColors(await decodeLayered(url, decodePng), { owned: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return worldOrderColors(await decodePng(new Uint8Array(await res.arrayBuffer())), { owned: true });
}

export function createEotbArt({ renderer = null, urlFor = eotbSpriteUrl, decode = decodeUrl, clock = () => Date.now(), loadLantern = loadLanternArt } = {}) {
  const tex = new Map();
  const pixels = new Map();
  const looks = new Map();
  let frame = 0;
  function noteLook(s, k) {
    const code = spriteLookOf(s);
    if (!code) return;
    let l = looks.get(code);
    if (!l) { l = { keys: new Set(), used: 0, frame }; looks.set(code, l); }
    l.keys.add(k); l.used = clock(); l.frame = frame;
  }
  function sweep() {
    const was = frame++;
    if (looks.size <= RIDER_LOOKS_KEPT) return;
    const now = clock(), idle = (l) => was - l.frame >= 2 && now - l.used > RIDER_LOOK_IDLE_MS;
    let any = false;
    for (const l of looks.values()) if (idle(l)) { any = true; break; }
    if (!any) return;
    const old = [...looks].filter(([, l]) => idle(l)).sort((a, b) => a[1].used - b[1].used);
    for (const [code, l] of old.slice(0, looks.size - RIDER_LOOKS_KEPT)) {
      looks.delete(code);
      for (const key of l.keys) { tex.delete(key); renderer?.evictTexture?.(key.replace(':', '_')); }
    }
  }
  function ensure(s) {
    const k = `${s.archive}:${s.rec}`;
    noteLook(s, k);
    let have = tex.get(k);
    // A texture let go by another store is uploaded again: the renderer's cache is shared by every store.
    if (have && !(have instanceof Promise) && !('failedAt' in have) && renderer?.textures?.has && !renderer.textures.has(k.replace(':', '_'))) { tex.delete(k); have = undefined; }
    if (have && !(have instanceof Promise) && !('failedAt' in have)) return have;
    if (have && 'failedAt' in have && clock() - have.failedAt >= RIDER_RETRY_MS) tex.delete(k);
    else if (have !== undefined || !renderer?.uploadTexture) return null;
    const url = urlFor(s.key);
    if (!url) { tex.set(k, null); return null; }
    let img = pixels.get(s.key);
    if (img) pixels.delete(s.key);
    else { img = decode(url); img.catch(() => { if (pixels.get(s.key) === img) pixels.delete(s.key); }); }
    pixels.set(s.key, img);
    if (pixels.size > RIDER_PIXELS_KEPT) pixels.delete(pixels.keys().next().value);
    const p = img.then((raw) => {
      if (tex.get(k) !== p) return null;
      const { width, height, colors } = lookedPixels(s, raw);
      renderer.uploadTexture(s.archive, s.rec, { width, height, colors: s.mirror ? flipRows(colors, width, height) : colors });
      return { w: width, h: height };
    });
    tex.set(k, p);
    p.then((r) => { if (tex.get(k) === p) tex.set(k, r); }, () => { if (tex.get(k) === p) tex.set(k, { failedAt: clock() }); });
    return null;
  }
  return { ensure, sweep, renderer, lantern: createLanternArt(() => renderer?.uploadTexture ? renderer : null, loadLantern) };
}

function figureLayer(art) {
  const renderer = art.renderer;
  const figs = new Map();
  function drop(id) {
    const r = figs.get(id);
    if (r?.batch) renderer?.destroyBillboardBatch?.(r.batch);
    if (r?.lantern) dropSpriteLantern(r.lantern, renderer);
    figs.delete(id);
  }
  function place(r, s, feet, right, mode, grow = 1) {
    const up = art.ensure(s);
    const g = grow > 1 ? grow : 1;
    if (up) {
      const xml = spriteOffset(s.archive, s.record);
      const own = spriteSize(up.w, up.h, mode, xml.scale);
      const size = g > 1 ? { w: own.w * g, h: own.h * g } : own;
      const key = `${s.archive}:${s.rec}`;
      if (!r.batch) {
        r.batch = renderer.createBillboardBatch(s.archive, s.rec, size, [[0, 0, 0]]);
        r.batch.origin = [0, 0, 0];
        r.batch.conceal = r.veil ?? null;
        r.batchKey = key;
      } else if (r.batchKey !== key || r.g !== g) {
        // A new frame is written through the standing batch; remaking it leaves the shadow replay a dead batch.
        r.batch.archive = s.archive; r.batch.record = s.rec; r.batch.size = size;
        if (r.batch.bounds) r.batch.bounds[3] = quadHalfDiagonal(size);
        r.batchKey = key;
      }
      r.size = size; r.xml = xml; r.mirror = s.mirror; r.g = g; r.px = up.h; r.form = mode?.riding ? 'rider' : mode?.transformed ? 'beast' : 'walker';
      if (r.batch) r.batch.noShadow = g > 1;
    }
    if (r.batch && r.xml) {
      const x = (r.xml.x / r.xml.scale) * (r.mirror ? -1 : 1) * (r.g ?? 1);
      const y = (r.xml.y / r.xml.scale) * (r.g ?? 1);
      r.batch.origin[0] = feet[0] + right[0] * x; r.batch.origin[1] = feet[1] + y; r.batch.origin[2] = feet[2] + right[2] * x;
    }
  }
  function veil(r, v) {
    r.veil = v ?? null;
    if (r.batch) r.batch.conceal = r.veil;
  }
  return {
    figs, drop, place, veil,
    sweep(seen) { for (const id of [...figs.keys()]) if (!seen.has(id)) drop(id); },
    isDrawn: (id) => !!figs.get(id)?.batch,
    batchOf: (id) => figs.get(id)?.batch ?? null,
    heightOf: (id) => { const r = figs.get(id); return r?.batch && r.size && r.xml ? r.size.h + (r.xml.y / r.xml.scale) * (r.g ?? 1) : 0; },
    figureOf: (id) => { const r = figs.get(id); return r?.batch && r.size && r.xml && r.px > 0 && r.form !== 'rider' ? { base: (r.xml.y / r.xml.scale) * (r.g ?? 1), mpp: r.size.h / r.px, beast: r.form === 'beast' } : null; },
    faceOf: (id) => { const r = figs.get(id); return r?.batch && r.face && r.face.yaw !== null ? r.face : null; },
    batches: () => [...figs.values()].map((r) => r.batch).filter(Boolean),
    offsetAll(offset) {
      for (const r of figs.values()) {
        for (const o of [r.batch?.origin, r.lantern?.batch?.origin, r.paceFeet]) if (o) { o[0] += offset[0]; o[1] += offset[1]; o[2] += offset[2]; }
      }
    },
    destroy() { for (const id of [...figs.keys()]) drop(id); },
  };
}

const viewOf = (yaw, feet, eye) => orientationFor([Math.sin(yaw), 0, Math.cos(yaw)], eye ? [eye[0] - feet[0], 0, eye[2] - feet[2]] : [0, 0, 0]);
function faceDrawn(r, view, yaw, feet, eye) {
  const f = r.face ?? (r.face = { yaw: null, turn: 0 });
  f.yaw = eye ? portrayedYaw(view, [eye[0] - feet[0], 0, eye[2] - feet[2]]) : null;
  f.turn = yaw;
}

export function createPeerRiders({ renderer = null, urlFor = eotbSpriteUrl, decode = decodeUrl, enabled = () => true, clock = () => Date.now(), art = null } = {}) {
  const store = art ?? createEotbArt({ renderer, urlFor, decode, clock });
  const layer = figureLayer(store);
  const riders = layer.figs;
  const deferred = [];
  let hScene = null, hEye = null, hRight = null, hDt = 0;
  /** @type {(id: string) => object|null} */
  let hConceal = () => null;
  let hGrow = null;

  /**
   * @param {Array<any>} peers
   * @param {(p: any) => number[]} toScene
   * @param {{eye?: number[]|Float32Array|null, right?: number[], dt?: number, defer?: (peer: any) => boolean, yields?: (peer: any) => boolean, conceal?: (id: string) => object|null, grow?: ((feet: number[]) => number)|null}} [opts]
   */
  function sync(peers, toScene, { eye = null, right = [1, 0, 0], dt = 0, defer = () => false, yields = () => false, conceal = () => null, grow = null } = {}) {
    const on = enabled();
    const seen = new Set();
    deferred.length = 0;
    hScene = toScene; hEye = eye; hRight = right; hDt = dt; hConceal = conceal; hGrow = grow;
    for (const peer of on ? peers ?? [] : []) {
      // The shown pose, not the latest word, drives the rider, so its body and name agree.
      const pose = peer?.shown;
      if (!pose) continue;
      const beast = pose.wb | 0;
      const riding = pose.rd === POSE_RIDE.Horse || pose.rd === POSE_RIDE.Cart;
      if (!beast && !riding) continue;
      seen.add(peer.id);
      if (riding && !beast && yields(peer)) { deferred.push(peer); continue; }
      if (beast && !riding && defer(peer)) { deferred.push(peer); continue; }
      one(peer, pose, beast, riding, toScene, eye, right, dt);
    }
    layer.sweep(seen);
  }

  /**
   * @param {(id: string) => boolean} [stands]
   * @param {(id: string) => boolean} [seated]
   */
  function settle(stands = () => false, seated = () => false) {
    for (const peer of deferred) {
      const beast = peer.shown.wb | 0;
      if (beast ? stands(peer.id) : seated(peer.id)) { layer.drop(peer.id); continue; }
      one(peer, peer.shown, beast, !beast, hScene, hEye, hRight, hDt);
    }
    deferred.length = 0;
    store.sweep();
  }

  function one(peer, pose, beast, riding, toScene, eye, right, dt) {
    let r = riders.get(peer.id);
    if (!r) { r = { table: null, frame: 0, clock: 0, batch: null, batchKey: null, size: null, xml: null, mirror: false, an: null, claw: null, veil: null }; riders.set(peer.id, r); }
    layer.veil(r, hConceal(peer.id));
    // The first swing count seen is no swing, and a swing never restarts a claw that is playing.
    const an = pose.an | 0;
    if (r.claw) {
      r.claw.t += Math.max(0, dt);
      while (r.claw && r.claw.t >= LYCAN_TICK) { r.claw.t -= LYCAN_TICK; r.claw.i++; if (r.claw.i >= frameCount(CLAW_TABLE)) r.claw = null; }
    }
    if (!beast) r.claw = null;
    else if (r.an != null && an !== r.an && !riding && !r.claw) r.claw = { i: 0, t: 0 };
    r.an = an;
    const table = r.claw ? CLAW_TABLE : beast ? beastTable(pose) : rideTable(pose.mv | 0);
    if (table !== r.table) { r.table = table; r.frame = 0; r.clock = 0; }
    const n = frameCount(table);
    if (r.claw) r.frame = r.claw.i;
    else if (n > 1) { r.clock += Math.max(0, dt); const ft = frameTime(riding) * (beast && !riding ? speedMod({ running: pose.mv === 2 && peerMoving(pose) }) : 1); while (r.clock >= ft) { r.clock -= ft; r.frame = (r.frame + 1) % n; } }
    const feet = toScene(pose);
    const yaw = peerBodyYaw(pose), view = viewOf(yaw, feet, eye);
    const s = spriteFor(table, view, r.frame, { onHorse: pose.rv | 0, lycanthropyType: beast, horse: pose.rc | 0 });
    if (!s) return;
    faceDrawn(r, view, yaw, feet, eye);
    layer.place(r, s, feet, right, beast ? { transformed: true } : { riding: true }, hGrow ? hGrow(feet) : 1);
  }

  return {
    sync,
    settle,
    isRiding: layer.isDrawn,
    batchOf: layer.batchOf,
    heightOf: layer.heightOf,
    figureOf: layer.figureOf,
    faceOf: layer.faceOf,
    batches: layer.batches,
    offsetAll: layer.offsetAll,
    destroy: layer.destroy,
    get riders() { return riders; },
  };
}

// A peer's Speed is not on the wire, so the on-foot swing is timed at a middle Speed.
export const PEER_SWING_SPEED = 50;
export const WALK_ONE_SHOTS = Object.freeze([
  Object.freeze({ field: 'an', table: 'AttackMelee', frames: (n) => meleeStrokeFrames(frameCount('AttackMelee'), n), tick: (frames) => meleeAnimTickTime(getMeleeWeaponAnimTime(PEER_SWING_SPEED), frames.length) }),
  Object.freeze({ field: 'ar', table: 'AttackRanged', frames: () => forwardFrames(frameCount('AttackRanged')), tick: () => RANGED_TICK }),
  Object.freeze({ field: 'cn', table: 'AttackSpell', frames: () => forwardFrames(frameCount('AttackSpell')), tick: () => SPELL_TICK }),
]);
export const WALK_GATHER_STROKES = Object.freeze({ blow: 1, throw: 0 });
export const walkerHands = (pose) => (gatherActOf(pose)
  ? { sheathed: !peerGatherTool(pose), spellcasting: false, usingBow: false }
  : { sheathed: !pose.wd, spellcasting: !!pose.sr, usingBow: pose.wd === 2 });

export function viewerLayered() {
  try { return !!modSetting('eye-of-the-beholder', 'Enabled') && (modSetting('eye-of-the-beholder', 'Graphics.LayeredGear') ?? 0) > 0; } catch { return false; }
}

export function createPeerWalkers({ renderer = null, urlFor = eotbSpriteUrl, decode = decodeUrl, enabled = () => true, clock = () => Date.now(), art = null, layeredAll = viewerLayered } = {}) {
  const store = art ?? createEotbArt({ renderer, urlFor, decode, clock });
  const layer = figureLayer(store);
  const walkers = layer.figs;
  const lit = [];

  const standing = (pose) => chooseTable({ stopped: !peerMoving(pose), ...walkerHands(pose) });

  /**
   * @param {Array<any>} peers
   * @param {(p: any) => number[]} toScene
   * @param {{eye?: number[]|Float32Array|null, right?: number[], dt?: number, skip?: (id: string) => boolean, hurt?: (id: string) => boolean, conceal?: (id: string) => object|null, grow?: ((feet: number[]) => number)|null}} [opts]
   */
  function sync(peers, toScene, { eye = null, right = [1, 0, 0], dt = 0, skip = () => false, hurt = () => false, conceal = () => null, grow = null } = {}) {
    const on = enabled();
    const all = on && layeredAll();
    const seen = new Set();
    lit.length = 0;
    for (const peer of on ? peers ?? [] : []) {
      const pose = peer?.shown;
      const set = peer?.look?.eo;
      const lgBody = layeredGenderOf(peer?.look?.lg) ?? (all ? layeredGenderOf(LAYERED_OWN, peer?.look?.gender) : null);
      if (!pose || (!Number.isInteger(set) && !lgBody) || pose.rd || pose.wb || pose.dd || skip(peer.id)) continue;
      seen.add(peer.id);
      let r = walkers.get(peer.id);
      if (!r) { r = { table: null, frame: 0, clock: 0, shot: null, last: null, gather: {}, batch: null, batchKey: null, size: null, xml: null, mirror: false, lantern: null, pace: 0, paceFeet: null, veil: null }; walkers.set(peer.id, r); }
      layer.veil(r, conceal(peer.id));
      // The first sight of a peer is not an edge, since its counters hold whatever a session left them at.
      if (r.last) {
        for (const o of WALK_ONE_SHOTS) {
          if ((pose[o.field] | 0) !== r.last[o.field]) {
            const frames = o.frames(pose[o.field] | 0);
            if (frames.length) { r.shot = { table: o.table, tick: o.tick(frames), frames, i: 0 }; r.table = o.table; r.frame = frames[0]; r.clock = 0; }
          }
        }
      }
      r.last = { an: pose.an | 0, ar: pose.ar | 0, cn: pose.cn | 0 };
      const acted = peerGatherSwing(r.gather, pose);
      if (acted) {
        const o = /** @type {typeof WALK_ONE_SHOTS[number]} */ (WALK_ONE_SHOTS.find((w) => w.table === 'AttackMelee'));
        const frames = o.frames(WALK_GATHER_STROKES[acted]);
        if (frames.length) { r.shot = { table: o.table, tick: o.tick(frames), frames, i: 0 }; r.table = o.table; r.frame = frames[0]; r.clock = 0; }
      }
      const step = Math.max(0, dt);
      if (r.shot) {
        r.clock += step;
        while (r.shot && r.clock >= r.shot.tick) {
          r.clock -= r.shot.tick;
          if (++r.shot.i >= r.shot.frames.length) { r.shot = null; r.table = null; r.frame = 0; r.clock = 0; } else r.frame = r.shot.frames[r.shot.i];
        }
      }
      const ft = frameTime(false) * (pose.mv === 2 ? 0.5 : 1);
      if (!r.shot) {
        const table = standing(pose);
        if (table !== r.table) { r.table = table; r.frame = 0; r.clock = 0; }
        const n = frameCount(table);
        if (n > 1) { r.clock += step; while (r.clock >= ft) { r.clock -= ft; r.frame = (r.frame + 1) % n; } }
      }
      const feet = toScene(pose);
      const yaw = peerBodyYaw(pose), view = viewOf(yaw, feet, eye);
      const flinch = set >= EOTB_FOOT_SET_COUNT && hurt(peer.id);
      const worn = lgBody ? { wornArmour: true, outfit: outfitOfItems(peer.look?.items), gender: lgBody } : null;
      const s = spriteFor(flinch ? 'Death' : r.table, view, flinch ? 0 : r.frame, worn ? { onFoot: set ?? 0, ...worn } : { onFoot: set });
      if (!s) continue;
      faceDrawn(r, view, yaw, feet, eye);
      const g = grow ? grow(feet) : 1;
      layer.place(r, s, feet, right, { riding: false }, g);
      if (g > 1) { if (r.lantern) { dropSpriteLantern(r.lantern, store.renderer); r.lantern = null; } }
      else hangLantern(r, pose, feet, view, eye, right, step, ft);
    }
    layer.sweep(seen);
  }

  function hangLantern(r, pose, feet, view, eye, right, dt, ft) {
    if (!pose.hl) {
      if (r.lantern) { dropSpriteLantern(r.lantern, store.renderer); r.lantern = null; }
      r.pace = 0; r.paceFeet = null; r.paceKey = null;
      return;
    }
    const l = r.lantern ?? (r.lantern = createSpriteLantern());
    const on = pose.deckKey ?? null, at = on ? pose.deck : feet;
    r.pace = stepPeerPace(r.pace, r.paceKey === on ? r.paceFeet : null, at, dt);
    const pf = r.paceFeet ?? (r.paceFeet = [0, 0, 0]);
    pf[0] = at[0]; pf[1] = at[1]; pf[2] = at[2];
    r.paceKey = on;
    const face = peerBodyYaw(pose);
    const fx = Math.sin(face), fz = Math.cos(face);
    const stride = spriteStride(peerMoving(pose) && !r.shot, r.pace, r.frame, r.clock, ft, frameCount(r.table));
    stepSpriteLantern(l, dt, fx, fz, r.pace, stride);
    const art = store.lantern?.ensure();
    if (!art || !r.batch || !r.size || !eye) return;
    hangSpriteLantern(l, r.batch.origin, r.size.h, fx, fz, eye, feet, Math.atan2(-right[2], right[0]), 1, art);
    if (!isRearView(view)) return;
    if (r.veil) return;
    mintSpriteLantern(l, store.renderer);
    lit.push(l);
  }

  function drawLanterns() {
    const rr = store.renderer;
    if (!rr?.drawBillboards) return 0;
    for (let i = 0; i < lit.length; i++) rr.drawBillboards(lit[i].list, lit[i].right, lit[i].up);
    return lit.length;
  }

  return {
    sync,
    isWalking: layer.isDrawn,
    batchOf: layer.batchOf,
    heightOf: layer.heightOf,
    figureOf: layer.figureOf,
    faceOf: layer.faceOf,
    batches: layer.batches,
    drawLanterns,
    offsetAll: layer.offsetAll,
    destroy() { lit.length = 0; layer.destroy(); },
    get walkers() { return walkers; },
  };
}
