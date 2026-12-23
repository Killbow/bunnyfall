// @ts-check
import { palHarvestField, cheerPal } from '../world/critters/pals.js';
import { utcDayOfMs, pixelKey, parseNodeKey, groundConfirmed } from '../net/nodeLaw.js';
import { t } from '../ui/textManager.js';
import { TERRAIN_SIZE } from '../world/terrainSampler.js';
const PIXEL_M = TERRAIN_SIZE;
import { rankName, professionName, DEEP_UNCONFIRMED_PER_DAY } from '../net/professionLaw.js';
import { wearForagingTool } from './foragingInstall.js';
import { materialCountLabel } from './profItems.js';
import { accountRefusalText } from '../net/accountClient.js';
import { DEFAULT_ACTIVATION_DISTANCE } from '../player/activate.js';
import { focusHalfLine } from '../ui/craftXpWords.js';
import { harvestHauls } from '../ui/haulCards.js';
import { BAG_WORDS, goodsWhere } from '../net/bagLaw.js';
import { nodeMarkCss } from '../ui/nodeMarks.js';
import { noteFirstUse } from '../ui/tutorials.js';
import { createGatherEar } from './gatherSounds.js';
import { gatherBlowFeel, landedBlow, chunksFor, shedChunks, stepChunk, chunkSink, chunkBox, VEIN_CHUNKS } from './gatherBlow.js';
import { setBatchCrack, crackSeedOf } from './veinCrack.js';
import { createGatherPose } from '../net/peerGather.js';

export const NODE_REACH = DEFAULT_ACTIVATION_DISTANCE;
export const NODE_AIM_DEG = 12;
export const BANNER_RANKS = Object.freeze([25, 50, 75, 100]);
export const CAST_HANDBACK_MS = 1000;
const CHIP_S = 6;
export const NODE_MARK_M = 150;
export const NODE_MARK_MAX = 16;
export const NODE_MARK_SIZE = Object.freeze({ w: 1.8, h: 1.3 });
export const GROUP_M = 3000;
export const GROUP_MAX = 12;
export const GROUP_REFRESH_MS = 500;
export const GROUP_LIFT_M = 2;
export const groupLabel = (profession, n) => `${professionName(profession)} \u00d7${n}`;
export const ACT_POINTER = Object.freeze({ basket: 'cursor', mine: 'look', trace: 'look', fish: 'look' });
export const actPointer = (st) => (st?.gentle === true && st.kind !== 'fish' ? null : ACT_POINTER[st?.kind] ?? null);
export const ACT_OWNS_LOOK = Object.freeze({ key: null, distance: 0, reach: 0 });
export const MARK_WALK_M = 256;
// The nearest this many singles within GROUP_M stay alone beside the GROUP_MAX groups and never count in them.
export const OW_ONE_MAX = 24;
// A place is any three numbers; the player's feet are a Float32Array, which Array.isArray refuses.
const isVec3 = (v) => v != null && typeof v === 'object' && v.length >= 3;

const pictureOf = (m, key) => { let l = m.get(key); if (!l) m.set(key, (l = [])); return l; };
/** @param {any} plan
 * @param {(profession: string) => number} rankOf */
export function needLine(plan, rankOf) {
  if (!plan || plan.ready || !plan.rest) return '';
  if (plan.rest === 'being counted') return 'That gathering is being counted.';
  const own = Number.isSafeInteger(plan.needsRank) ? ` - your ${professionName(plan.profession)} is ${rankOf(plan.profession)}` : '';
  return `${plan.verb}: ${plan.rest}${own}`;
}

/** @param {{ qty: number, material: string, gem?: string|null, extra?: string|null, extraQty?: number }} d */
export function storesLine(d) {
  const goods = [`${d.qty} ${materialCountLabel(d.material, d.qty)}`];
  if (d.gem) { const g = materialCountLabel(d.gem, 1); goods.push(`${/^[aeiou]/i.test(g) ? 'an' : 'a'} ${g}`); }
  if (d.extra) { const n = Number(d.extraQty) || 1; goods.push(`${n > 1 ? `${n} ` : ''}${materialCountLabel(d.extra, n)}`); }
  const said = goods.length > 1 ? `${goods.slice(0, -1).join(', ')} and ${goods[goods.length - 1]}` : goods[0];
  return `+${said} ${goodsWhere(d)}`;
}
export function actMaterial(a) {
  const m = typeof a?.material === 'function' ? a.material(a.info) : a?.material;
  return typeof m === 'string' && m ? m : null;
}
export function leftWords(d) {
  const lost = Array.isArray(d?.put?.lost) && d.put.lost.length ? d.put.lost : [{ key: d?.material, n: d?.put?.left | 0 }];
  const parts = lost.map((l) => `${l.n} ${materialCountLabel(l.key, l.n)}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
}

export const storesWhereLine = (key, carrying = false) => (carrying ? BAG_WORDS.where
  : `Gathered goods go straight to your Stores, under Holdings in the pause menu.${key ? ` ${key} opens your Professions.` : ''}`);
export const ACT_STOPPED_LINE = 'The gathering stopped early. Nothing was taken.';
export const ACT_GONE_LINE = () => t('gather.stop.gone', 'This spot is depleted for now, so gathering stopped. Nothing was taken.');
export const OVER_SAID_MS = 10_000;
export const KEPT_LINE = 'The counting-house is slow to answer. Your gathering is kept and will be counted.';
export const KEPT_SIGNED_OUT_LINE = 'You are signed out. Your gathering is kept for ten minutes, and counted once you sign in.';
export const LAPSED_LINE = 'A gathering the counting-house never answered has lapsed and was not counted.';

export const wrapDeg = (d) => { let x = d % 360; if (x > 180) x -= 360; if (x <= -180) x += 360; return x; };
/** @param {number[]} eyePos
 * @param {number[]} at
 * @param {{ yaw: number, pitch: number }} view */
export function aimAt(eyePos, at, view) {
  const dx = at[0] - eyePos[0], dy = at[1] - eyePos[1], dz = at[2] - eyePos[2];
  const yaw = (Math.atan2(dx, dz) * 180) / Math.PI;
  const pitch = (Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI;
  return { yaw: wrapDeg(view.yaw - yaw), pitch: view.pitch - pitch };
}

/** @typedef {object} GatherKind
 * @property {string} id
 * @property {readonly string[]} professions
 * @property {(ctx: any) => any[]} nodesOf
 * @property {(ctx: any) => any[]} [dungeonNodesOf]
 * @property {(node: any) => Array<{ archive: number, record: number, scale: number, centers: number[][], tint?: ReadonlyArray<number>|null, dye?: number, pictured?: (batch: any) => void }>} flatsOf
 *   `pictured` gets the flat's own batch once it stands outdoors (the kind may then change its record to animate it).
 * @property {(node: any) => boolean} gone
 * @property {(node: any, ctx: any) => any} plan
 * @property {(node: any, plan: any, ctx: any) => any} start
 * @property {readonly number[]} [tools]
 * @property {(node: any, ctx: any) => any[]} [rows]
 * @property {(node: any) => string} [nodeName]
 * @property {(a: any, data: any) => string} cleanNote
 * @property {(report: any) => string} [actNote]
 * @property {(profession: string) => string} title
 * @property {(node: any, entry: any) => Array<{ archive: number, record: number, scale: number, centers: number[][], tint?: ReadonlyArray<number>|null, dye?: number, pictured?: (batch: any) => void }>} [goneFlatsOf]
 * @property {(entry: any, nodes: any[], landing?: (key: string) => boolean) => void} [stood]
 * @property {(node: any, at: { entry: any, from: number[], tr: number[] }) => void} [felled]
 * @property {(dt: number, ctx: { feet: number[], translation: (entry: any) => number[]|null, say?: (name: string, at?: number[]|null) => void }) => void} [frame]
 * @property {(entry: any) => void} [dropped]
 * @property {(ctx: { entity: any, dungeon: boolean }) => any[]} [looseNodesOf]
 * @property {() => { n: number }} [tally]
 * @property {(data: any) => string} [storesLine]
 * @property {(key: string, error: (string|null)) => void} [refused]
 * @property {(data: any) => (string|null)} [haulName]
 * @property {(data: any, toast: (text: string) => void, o?: { hauled?: boolean, entity?: any }) => void} [answered]
 * @property {(node: any, ctx: { specs: (profession: string) => any }) => ({ w: number, h: number, reach?: number }|null)} [mark]
 * @property {(node: any, entry: any) => (Array<{ batch: any, first: number, count: number, centers?: number[][]|null, center?: number[]|null, entry?: any }>|null)} [picturesOf]
 * @property {(node: any) => (string|null)} [where]
 * @property {boolean} [marksLoose]
 * @property {boolean} [cracks]
 * @property {(node: any, entry?: any) => ({ archive: number, record: number, tint?: ReadonlyArray<number>|null, dye?: number, floor: number, ground?: ((x: number, z: number) => number)|null })} [chunkOf]
 * @property {string} [goneSound]
 * @property {(node: any, ctx: { specs: (profession: string) => any }) => (string|null)} [overworldOne]
 * @property {(ctx: { specs: (profession: string) => any }) => ({ walk: number, max: number }|null)} [markReach] */

/** @param {{ book: any, hud: any, kinds: GatherKind[], renderer: any, getTexture: (a: number) => Promise<any>, uploadRecord: (a: number, r: number) => void, billboardSize: (t: any, r: number) => { w: number, h: number }, flatBatchAabb: (c: number[][], s: any) => number[], built: () => Map<string, any>, pixelTranslation: (px: number, py: number, out: number[]) => number[], pixelInfo: (px: number, py: number) => ({ climate: number, region: number } | null), nowMs: () => number, eye: () => ({ pos: number[], dir: number[] }), view: () => ({ yaw: number, pitch: number }), feet: () => number[], entity: () => any, keyLabel: (a: string) => string, input: () => ({ held: boolean, attack: boolean, use?: boolean, choice?: boolean }), active: () => boolean, activeDungeon?: () => boolean, activeInterior?: () => boolean, onSettle?: () => void, clear?: (from: number[], to: number[], underground: boolean, interior?: boolean) => boolean, plaque?: () => boolean, lit?: (key: string) => any, choose?: (rows: string[], pick: (i: number) => void) => boolean, step?: (n: number) => boolean, settled?: (pos: number[]) => boolean, pointer?: (want: 'cursor'|'look') => ((() => void) | null), haul?: (entries: any[]) => boolean, marks?: { findLine: (found: any, kind: string) => (string|null) } | null, audio?: any, ear?: any, feel?: (kind: string, clean: boolean) => any, rand?: () => number, inTerritory?: () => boolean, }} deps */
export function createGatherHost(deps) {
  const { book, hud, kinds } = deps;
  book?.onHalfRank?.((/** @type {string} */ p, /** @type {number} */ rank) => hud.toast(focusHalfLine(professionName(p), rank), { keep: true }));
  const keyLabel = (a) => {
    if (a !== 'Interact') return deps.keyLabel(a);
    const words = [deps.keyLabel('Interact'), deps.keyLabel('ActivateCenterObject')].filter((w) => w && w !== '?');
    return [...new Set(words)].join(' / ') || deps.keyLabel(a);
  };
  const kindOf = (node) => kinds.find((k) => k.id === node.kind) ?? null;
  const kindOfProfession = (p) => kinds.find((k) => k.professions.includes(p)) ?? null;
  const stood = new Map();
  const standGen = new Map();
  let day = utcDayOfMs(deps.nowMs());
  let target = null;
  let act = null;
  let refreshAt = 0, pixelsAt = 0;
  let storesSaid = false;
  let overSaidAt = -Infinity;
  let passedOn = '';
  let passedCast = null;
  let passedCastAt = 0;
  let struck = null, strikeHeld = false;
  let ticked = null;
  let clickHeld = false;
  let pointerAct = null, pointerOff = null;
  let standSpecs = undefined;
  let chipLeft = 0;
  let chipProfession = /** @type {string|null} */ (null);
  const _t = [0, 0, 0];
  const ear = deps.ear ?? createGatherEar({ audio: deps.audio ?? null });
  let follow = null;
  let swings = [];
  const feel = deps.feel ?? gatherBlowFeel;
  const pose = createGatherPose();
  let worked = null;
  const cracks = new Map();
  const crackBatches = new Map();
  let bursts = [];
  const rand = deps.rand ?? Math.random;
  const landingOn = (key) => swings.some((sw) => sw.landing && sw.node.key === key);
  const shownGone = (k, n) => k.gone(n) && !landingOn(n.key);
  const isolated = (n) => { const k = kindOf(n); return !!k?.cracks && !shownGone(k, n) && (worked === n.key || cracks.has(n.key)); };
  function holdCrack(key, batch) {
    const list = crackBatches.get(key) ?? [];
    list.push(batch);
    crackBatches.set(key, list);
    const c = cracks.get(key);
    if (c) setBatchCrack(batch, c.share, c.seed);
  }
  function forgetCrackBatches(gone) {
    if (!gone?.length) return;
    for (const [key, list] of crackBatches) {
      const keep = list.filter((b) => !gone.includes(b));
      if (keep.length) crackBatches.set(key, keep); else crackBatches.delete(key);
    }
  }
  function crackTo(key, share) {
    const c = { share, seed: crackSeedOf(key) };
    cracks.set(key, c);
    for (const b of crackBatches.get(key) ?? []) setBatchCrack(b, c.share, c.seed);
  }
  function unwork(a) {
    const key = a?.node?.key;
    if (!key) return;
    if (worked === key) worked = null;
    if (!cracks.delete(key)) return;
    for (const b of crackBatches.get(key) ?? []) setBatchCrack(b, 0);
  }
  function shed(a, k, n) {
    const entry = a.dungeon ? null : stood.get(pixelKey(a.px, a.py))?.entry ?? null;
    const look = k.chunkOf?.(a.node, entry);
    if (!look || !(n > 0) || !deps.renderer) return;
    const d = a.dungeon ? dungeon : null;
    if (!entry && !d) return;
    const tr = entry ? deps.pixelTranslation(a.px, a.py, [0, 0, 0]) : [0, 0, 0];
    const eye = deps.eye().pos;
    const at = [a.node.local[0], a.node.local[1] + (a.node.lift ?? 0), a.node.local[2]];
    const chunks = shedChunks(at, [eye[0] - tr[0], eye[1] - tr[1], eye[2] - tr[2]], n, rand, look.floor, look.ground ?? null);
    const floor = chunks.reduce((m, c) => Math.min(m, c.floor), look.floor);
    const bu = { chunks, floor, at, batch: null, entry, dungeon: d, centers: null, gone: false };
    bursts.push(bu);
    mintBurst(bu, look);
  }
  // A street burst batch belongs to its pixel and a dungeon burst batch to the dungeon, which frees it on teardown.
  async function mintBurst(bu, look) {
    const at = bu.chunks.map((c) => [c.p[0], c.p[1], c.p[2]]);
    let b = null;
    if (bu.dungeon) {
      b = await bu.dungeon.stand(look.archive, look.record, VEIN_CHUNKS.scale, at, { dynamic: true });
      if (!b) return;
      if (bu.gone || dungeon !== bu.dungeon) { bu.dungeon.drop(b); return; }
    } else {
      const t = await deps.getTexture(look.archive);
      if (bu.gone || !t || look.record >= t.recordCount) return;
      deps.uploadRecord(look.archive, look.record);
      const base = deps.billboardSize(t, look.record);
      const size = { w: base.w * VEIN_CHUNKS.scale, h: base.h * VEIN_CHUNKS.scale };
      b = deps.renderer.createBillboardBatch(look.archive, look.record, size, at, { dynamic: true });
      b._box = chunkBox(bu.at, bu.floor, size.h, size.w);
      bu.entry.batches.push(b);
    }
    if (look.tint) b.tint = look.tint;
    if (look.tint && look.dye) b.dye = look.dye;
    b.noShadow = true;
    bu.batch = b;
  }
  function stepBursts(dt) {
    for (const bu of bursts) {
      let live = false;
      for (const c of bu.chunks) if (stepChunk(c, dt)) live = true;
      if (!live) { dropBurst(bu); continue; }
      if (!bu.batch) continue;
      const h = bu.batch.size?.h ?? 0;
      const centers = bu.centers ?? (bu.centers = bu.chunks.map(() => [0, 0, 0]));
      for (let i = 0; i < bu.chunks.length; i++) {
        const c = bu.chunks[i], o = centers[i];
        o[0] = c.p[0]; o[1] = c.p[1] - chunkSink(c, h); o[2] = c.p[2];
      }
      deps.renderer.moveBillboardBatch?.(bu.batch, centers);
    }
    if (bursts.some((bu) => bu.gone)) bursts = bursts.filter((bu) => !bu.gone);
  }
  function dropBurst(bu) {
    if (bu.gone) return;
    bu.gone = true;
    const b = bu.batch;
    bu.batch = null;
    if (!b) return;
    if (bu.dungeon) { bu.dungeon.drop(b); return; }
    const i = bu.entry?.batches.indexOf(b) ?? -1;
    if (i >= 0) bu.entry.batches.splice(i, 1);
    deps.renderer.destroyBatch(b);
  }
  // A blow lands on one clock, owned by its machine, so the clack, kick, chunks, and node removal share a frame.
  function stepAct(a, dt, input) {
    const was = a.act.state?.landed | 0;
    a.act.tick(dt, input);
    if (!((a.act.state?.landed | 0) > was)) return false;
    blowLanded(a);
    return true;
  }
  function blowLanded(a) {
    if (a.whiff) return;
    if (a.landing) { a.landing = false; fallNow(a); }
    const b = landedBlow(a.act.state);
    try { feel(b.kind, b.clean); } catch { }
    const k = kindOf(a.node);
    if (!k?.cracks) return;
    const done = a.act.state.done === true;
    if (!done) crackTo(a.node.key, Number(a.act.progress) || 0);
    shed(a, k, chunksFor(done && a.fell === true, b.clean));
  }
  const sayKind = (name, at = null) => ear.say(name, at);
  function letGo(a) {
    if (Number(a.act.landsIn) > 0) pose.stop();
    ear.stop(a.act);
    unwork(a);
  }
  let dungeon = null;
  const inDungeon = () => !!dungeon && !!deps.activeDungeon?.();
  const indoors = () => !inDungeon() && !!deps.activeInterior?.();
  const live = () => deps.active() || inDungeon() || indoors();
  const rank = (profession) => book.track(profession).rank;
  const specs = (profession) => book.track(profession).specs ?? { 50: null, 100: null };
  const _marks = [], _markPool = [];
  let groupsAt = /** @type {number|null} */ (null), groupsKept = /** @type {any[]} */ ([]);
  const markCtx = { specs };

  function unstand(entry) {
    const s = stood.get(`${entry.px},${entry.py}`);
    if (!s) return;
    for (const b of s.batches) {
      const i = entry.batches.indexOf(b);
      if (i >= 0) entry.batches.splice(i, 1);
      deps.renderer.destroyBatch(b);
    }
    forgetCrackBatches(s.batches);
    s.batches = [];
  }
  // Rock pieces of the eight built neighbors count too, since some rocks reach far past the pixel edge.
  function nearRocks(entry) {
    const out = [];
    const built = deps.built();
    const me = deps.pixelTranslation(entry.px, entry.py, [0, 0, 0]);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const n = (dx || dy) ? built.get(`${entry.px + dx},${entry.py + dy}`) : null;
        if (!n?.rocks?.length) continue;
        const t = deps.pixelTranslation(n.px, n.py, [0, 0, 0]);
        const ox = t[0] - me[0], oz = t[2] - me[2];
        for (const b of n.rocks) {
          const s = [b[0] + ox, b[1], b[2] + oz, b[3] + ox, b[4], b[5] + oz];
          if (s[3] > 0 && s[0] < TERRAIN_SIZE && s[5] > 0 && s[2] < TERRAIN_SIZE) out.push(s);
        }
      }
    }
    return out;
  }
  function reachesInto(entry, px, py) {
    if (!entry?.rocks?.length) return false;
    const me = deps.pixelTranslation(px, py, [0, 0, 0]), t = deps.pixelTranslation(entry.px, entry.py, [0, 0, 0]);
    const ox = t[0] - me[0], oz = t[2] - me[2];
    return entry.rocks.some((b) => b[3] + ox > 0 && b[0] + ox < TERRAIN_SIZE && b[5] + oz > 0 && b[2] + oz < TERRAIN_SIZE);
  }
  async function stand(entry) {
    if (!entry?.samples || !entry.tilemap) return;
    const key = `${entry.px},${entry.py}`;
    // Only the newest stand of a pixel swaps its flats in.
    const gen = (standGen.get(key) ?? 0) + 1;
    standGen.set(key, gen);
    const info = book.state.open === true ? deps.pixelInfo(entry.px, entry.py) : null;
    const rec = { entry, info, nodes: /** @type {any[]} */ ([]), batches: /** @type {any[]} */ ([]), pictures: /** @type {Map<string, any[]>} */ (new Map()) };
    const bare = () => { unstand(entry); stood.set(key, rec); for (const k of kinds) k.stood?.(entry, []); };
    if (!info) { bare(); return; }
    const fact = book.pixel(entry.px, entry.py);
    const witnessed = fact?.state === 'confirmed' || fact?.state === 'disputed';
    if (witnessed && (fact.climate !== info.climate || fact.region !== info.region)) { bare(); return; }
    const confirmed = groundConfirmed(fact);
    const ctx = { entry, px: entry.px, py: entry.py, day, info, confirmed, specs, book, near: nearRocks(entry) };
    rec.nodes = kinds.flatMap((k) => k.nodesOf(ctx).map((n) => ({ ...n, kind: k.id })));
    if (deps.settled) {
      const tr = deps.pixelTranslation(entry.px, entry.py, _t);
      rec.nodes = rec.nodes.filter((n) => !kindOf(n)?.where || !deps.settled([n.local[0] + tr[0], n.local[1] + tr[1], n.local[2] + tr[2]]));
    }
    const groups = new Map();
    for (const n of rec.nodes) {
      const k = kindOf(n);
      if (!k) continue;
      const lone = isolated(n);
      for (const f of shownGone(k, n) ? (k.goneFlatsOf?.(n, entry) ?? []) : k.flatsOf(n)) {
        if (!groups.has(f.archive)) groups.set(f.archive, new Map());
        const g = groups.get(f.archive);
        const gk = `${f.record}:${f.scale}:${f.tint ?? ''}:${f.dye ?? 0}${lone || f.pictured ? `#${n.key}` : ''}`;
        if (!g.has(gk)) g.set(gk, { record: f.record, scale: f.scale, tint: f.tint ?? null, dye: f.dye ?? 0, centers: [], node: lone ? n.key : null, owners: [], pictured: f.pictured ?? null });
        const grp = g.get(gk);
        grp.owners.push(n.key, grp.centers.length, f.centers);
        grp.centers.push(...f.centers);
      }
    }
    // Textures load while the old flats stand, then the old come down and the new go up in one step.
    const textures = new Map();
    for (const archive of groups.keys()) textures.set(archive, await deps.getTexture(archive));
    if (deps.built().get(key) !== entry || standGen.get(key) !== gen) return;
    unstand(entry);
    stood.set(key, rec);
    for (const k of kinds) k.stood?.(entry, rec.nodes.filter((n) => n.kind === k.id), landingOn);
    for (const [archive, byRecord] of groups) {
      const t = textures.get(archive);
      for (const { record, scale, tint, dye, centers, node, owners, pictured } of byRecord.values()) {
        if (!t || record >= t.recordCount) continue;
        deps.uploadRecord(archive, record);
        const base = deps.billboardSize(t, record);
        const size = { w: base.w * scale, h: base.h * scale };
        const batch = deps.renderer.createBillboardBatch(archive, record, size, centers);
        if (tint) batch.tint = tint;
        if (tint && dye) batch.dye = dye;
        batch._box = deps.flatBatchAabb(centers, size);
        entry.batches.push(batch);
        rec.batches.push(batch);
        if (node) holdCrack(node, batch);
        for (let i = 0; i < owners.length; i += 3) pictureOf(rec.pictures, owners[i]).push({ batch, first: owners[i + 1], count: owners[i + 2].length, centers: owners[i + 2] });
        pictured?.(batch);
      }
    }
  }
  async function standDungeon() {
    const d = dungeon;
    if (!d || d.id === null) return;
    const gen = d.gen = (d.gen | 0) + 1;
    forgetCrackBatches(d.batches);
    for (const b of d.batches) d.drop(b);
    d.batches = [];
    d.nodes = [];
    d.pictures = new Map();
    if (book.state.open !== true) return;
    const fact = book.dungeon(d.id);
    const witnessed = fact?.state === 'confirmed' || fact?.state === 'disputed';
    if (witnessed && (fact.climate !== d.info.climate || fact.region !== d.info.region)) return;
    const confirmed = groundConfirmed(fact);
    const ctx = { dungeon: d.id, day, info: d.info, confirmed, specs, book, wall: d.wall };
    const nodes = kinds.flatMap((k) => (k.dungeonNodesOf?.(ctx) ?? []).map((n) => ({ ...n, kind: k.id })));
    d.nodes = nodes;
    for (const n of nodes) {
      const k = kindOf(n);
      if (!k || shownGone(k, n)) continue;
      for (const f of k.flatsOf(n)) {
        const b = await d.stand(f.archive, f.record, f.scale, f.centers);
        if (b && f.tint) b.tint = f.tint;
        if (b && f.tint && f.dye) b.dye = f.dye;
        if (dungeon !== d || d.gen !== gen) { if (b) d.drop(b); return; }
        if (b) d.batches.push(b);
        if (b) pictureOf(d.pictures, n.key).push({ batch: b, first: 0, count: f.centers.length, centers: f.centers });
        if (b && k.cracks) holdCrack(n.key, b);
      }
    }
  }
  const restandAll = () => { for (const entry of deps.built().values()) stand(entry); standDungeon(); };
  const restandAt = (px, py) => { const s = stood.get(pixelKey(px, py)); if (s) stand(s.entry); };
  const restandOf = (a) => (a.dungeon ? standDungeon() : restandAt(a.px, a.py));
  function restandNode(key) {
    if (typeof key === 'string' && key.startsWith('svein:')) { standDungeon(); return; }   // a Duskglass vein (net/dusk/duskLaw.js)
    const n = parseNodeKey(key);
    if (!n || n.kind === 'body' || n.kind === 'haul') return;
    if (n.kind === 'dvein') { if (dungeon?.id === n.dungeon) standDungeon(); } else if (n.kind === 'cvein') { if (dungeon?.id === n.mine) standDungeon(); } else restandAt(n.x, n.y);
  }

  const worldOf = (s, n) => {
    const tr = deps.pixelTranslation(s.entry.px, s.entry.py, _t);
    return [n.local[0] + tr[0], n.local[1] + tr[1] + (n.lift ?? 0.3), n.local[2] + tr[2]];
  };
  // The look meets a node from its base to its aim point; the nearest seen node in the cone is the target.
  function findTarget(own = kinds) {
    const { pos, dir } = deps.eye();
    const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    /** @type {Array<{ ang: number, yields: boolean, at: number[], best: any }>} */
    const seen = [];
    const reachBox = NODE_REACH + 1;
    const under = inDungeon();
    const inside = !under && indoors();
    /** @type {Array<{ nodes: any[], entry: any, info: any, loose?: boolean, at: (n: any) => number[]|null }>} */
    const places = under ? [{ nodes: dungeon.nodes, entry: null, info: dungeon.info, at: (n) => [n.local[0], n.local[1] + (n.lift ?? 0.3), n.local[2]] }]
      : inside ? [] : nearPixels(pos, reachBox).map((s) => ({ nodes: s.nodes, entry: s.entry, info: s.info, at: (n) => worldOf(s, n) }));
    for (const k of own) {
      if (!k.looseNodesOf) continue;
      const nodes = k.looseNodesOf({ entity: deps.entity(), dungeon: under }).map((n) => ({ ...n, kind: k.id }));
      if (nodes.length) places.push({ nodes, entry: null, info: null, loose: true, at: looseAt });
    }
    for (const s of places) {
      if (!s.nodes.length) continue;
      for (const n of s.nodes) {
        const k = kindOf(n);
        if (!k || !own.includes(k) || k.gone(n)) continue;
        const w = s.at(n);
        if (!w) continue;
        const dx = w[0] - pos[0], dy = w[1] - pos[1], dz = w[2] - pos[2];
        const reach = n.reach ?? NODE_REACH;
        if (s.loose ? Math.hypot(dx, dy, dz) > reach : Math.hypot(dx, dz) > reach || Math.abs(dy) > reach) continue;
        const lift = n.lift ?? 0.3;
        const top = Math.max(lift, k.mark?.(n, markCtx)?.h ?? 0);
        const run = dir[0] * dx + dir[2] * dz;
        const up = run > 0 ? Math.max(dy - lift, Math.min(dy - lift + top, (dir[1] * (dx * dx + dz * dz)) / run)) : dy;
        const d = Math.hypot(dx, up, dz) || 1;
        const cos = (dx * dir[0] + up * dir[1] + dz * dir[2]) / (d * dl);
        const ang = Math.acos(Math.max(-1, Math.min(1, cos))) * (180 / Math.PI);
        if (ang < NODE_AIM_DEG) {
          seen.push({ ang, yields: n.yields === true, at: [w[0], pos[1] + up, w[2]], best: { node: n, px: s.entry?.px ?? null, py: s.entry?.py ?? null, dungeon: s.loose ? under : !s.entry, interior: inside, loose: !!s.loose, info: s.info, world: w, pitch: Math.atan2(dy, Math.hypot(dx, dz)) * (180 / Math.PI) } });
        }
      }
    }
    seen.sort((a, b) => Number(a.yields) - Number(b.yields) || a.ang - b.ang);
    for (const c of seen) if (!deps.clear || deps.clear(pos, c.at, c.best.dungeon, c.best.interior)) return c.best;
    return null;
  }
  function nearPixels(pos, r) {
    const out = [];
    for (const s of stood.values()) {
      const tr = deps.pixelTranslation(s.entry.px, s.entry.py, _t);
      const cx = Math.max(tr[0], Math.min(tr[0] + PIXEL_M, pos[0])), cz = Math.max(tr[2], Math.min(tr[2] + PIXEL_M, pos[2]));
      if (Math.hypot(cx - pos[0], cz - pos[2]) <= r) out.push(s);
    }
    return out;
  }
  // The floating origin moves the scene under an act, so the node's place is read fresh each time.
  function actWorld(a) {
    if (a.loose) {
      const now = kindOf(a.node)?.looseNodesOf?.({ entity: deps.entity(), dungeon: !!a.dungeon }).find((n) => n.key === a.node.key);
      return now ? looseAt(now) : null;
    }
    if (a.dungeon) return [a.node.local[0], a.node.local[1] + (a.node.lift ?? 0.3), a.node.local[2]];
    const s = stood.get(pixelKey(a.px, a.py));
    return s ? worldOf(s, a.node) : null;
  }
  function looseAt(n) {
    const w = n.at?.();
    return Array.isArray(w) ? [w[0], w[1] + (n.lift ?? 0.3), w[2]] : null;
  }
  const ctxFor = (t, tool = null, byPress = false) => ({ entity: deps.entity(), info: t.info, book, rank, specs, keyLabel, pitch: t.pitch ?? null, tool, byPress });
  function planFor(t, tool = null) {
    return learned(t, kindOf(t.node)?.plan(t.node, ctxFor(t, tool)) ?? null);
  }
  // A plan the service refused today is not ready: the book keeps the refusal, so no act plays or tool wears.
  function learned(t, plan) {
    const where = plan?.ready ? (kindOf(t.node)?.where?.(t.node) ?? null) : null;
    if (where) return { ...plan, ready: false, rest: where };
    if (!plan?.ready || typeof book.closed !== 'function') return plan;
    if (t.node.what === 'dvein' && book.closed('deep')) {
      const fact = t.dungeon && dungeon ? book.dungeon(dungeon.id) : null;
      if (!groundConfirmed(fact)) return { ...plan, ready: false, rest: `${DEEP_UNCONFIRMED_PER_DAY} veins today in dungeons nobody has vouched for` };
    }
    return plan;
  }

  const menuKey = (t) => `prof:${t.node.key}`;
  const pressable = (p) => !!(p && (p.ready || p.open || p.loot));
  function rowsFor(t) {
    const k = kindOf(t.node);
    if (!k) return [];
    const ctx = ctxFor(t);
    const raw = k.rows ? k.rows(t.node, ctx) : [k.plan(t.node, ctx)];
    return raw.filter(Boolean).map((p, i) => ({ ...learned(t, p), id: p.id ?? p.harvest ?? String(i) }));
  }
  const rowLabel = (p) => (pressable(p) || !p.rest ? p.verb : `${p.verb} (${p.rest})`);
  function pressRow(t, plan, byPress = false) {
    if (plan?.open) { plan.open(); return true; }
    if (!plan || !plan.ready) { passedOn = needLine(plan, rank); return false; }
    start(t, plan, null, byPress);
    return true;
  }

  function start(t, plan, tool = null, byPress = false) {
    const k = kindOf(t.node);
    const a = k?.start(t.node, plan, ctxFor(t, tool, byPress));
    if (!a) return false;
    if (a.refused) { hud.toast(a.refused); return false; }
    act = { ...a, node: t.node, px: t.px, py: t.py, dungeon: t.dungeon, interior: !!t.interior, loose: !!t.loose, info: t.info, world: t.world };
    follow = null;
    if (k.cracks && !act.loose) { worked = t.node.key; if (!act.dungeon) restandAt(t.px, t.py); }
    syncPointer();
    chipProfession = a.profession;
    chipLeft = CHIP_S;
    return true;
  }
  // The pointer is released however an act ends, and synced at each frame's edges so a throw cannot hold it.
  function syncPointer() {
    if (act === pointerAct) return;
    pointerAct = act;
    const off = pointerOff;
    pointerOff = null;
    off?.();
    const want = act ? actPointer(act.act?.state) : null;
    if (want) pointerOff = deps.pointer?.(want) ?? null;
  }
  function finish(a) {
    const report = a.act.report();
    act = null;
    hud.setMeter(null);
    if (!report) return;
    a.report = report;
    a.clean = report.clean === true || report.finds >= 3;
    const lands = Number(a.act.landsIn) > 0 ? Number(a.act.landsIn) : 0;
    if (lands > 0) { follow = a; swings.push(a); }
    if (a.clean) ear.say('clean', null, { of: a.act });
    if (a.tool) wearForagingTool(a.tool, deps.entity());
    const before = rank(a.profession);
    book.harvest({
      node: a.node.key, kind: a.harvest, climate: a.info?.climate ?? null, region: a.info?.region ?? null, act: report,
      at: Math.floor(deps.nowMs() / 1000), ...((typeof a.ask === 'function' ? a.ask() : a.ask) ?? {}),
      ...(actMaterial(a) ? { material: actMaterial(a) } : {}),
      ...(deps.inTerritory?.() ? { territory: true } : {}),
      ...palHarvestField(a.profession, a.harvest),   // BUNNYFALL: a critter friend's help (world/critters/pals.js)
    }).then((r) => { if (r?.ok && palHarvestField(a.profession, a.harvest).pal) cheerPal(); answered(a, r, before); }, () => {});
    // The node goes with the act, not the service's answer; a blow still in the air takes it as it lands.
    if (lands > 0) a.landing = true;
    else fallNow(a);
  }
  function fallNow(a) {
    const k = kindOf(a.node);
    if (a.loose || !k?.gone(a.node)) return;
    a.fell = true;
    fell(a, k);
  }
  function fell(a, k) {
    const s = a.dungeon ? null : stood.get(pixelKey(a.px, a.py));
    const now = s?.nodes.find((x) => x.key === a.node.key) ?? null;
    if (now && k.felled) {
      try { Promise.resolve(k.felled(now, { entry: s.entry, from: deps.eye().pos, tr: deps.pixelTranslation(a.px, a.py, [0, 0, 0]) })).catch((e) => console.warn('[gather] a fall', e)); } catch (e) { console.warn('[gather] a fall', e); }
    }
    if (k.goneSound) ear.say(k.goneSound, actWorld(a) ?? a.world, { voice: a.node.key });
    if (worked === a.node.key) worked = null;
    cracks.delete(a.node.key);
    restandOf(a);
  }
  function answered(a, r, before, nodeKeyOf = null) {
    if (r?.elsewhere) return;
    if (r?.ok) {
      const d = r.data;
      const profession = d.track?.profession ?? a?.profession ?? 'herbalism';
      const k = a ? kindOf(a.node) : kindOfProfession(profession);
      const note = a && k?.actNote ? k.actNote(a.report) : a?.clean ? (k?.cleanNote(a, d) ?? '') : '';
      // The haul card shows only on a live world; with a window open the lines are said instead.
      const live = deps.active?.() === true || deps.activeDungeon?.() === true || deps.activeInterior?.() === true;
      let hauled = false;
      try { hauled = live && deps.haul?.(harvestHauls(d, { name: k?.haulName?.(d) ?? null, note })) === true; } catch { hauled = false; }
      if (!hauled) hud.toast(k?.storesLine ? k.storesLine(d) : storesLine(d), { keep: true });
      ear.say('haul');
      if (!storesSaid) { storesSaid = true; hud.toast(storesWhereLine(deps.keyLabel?.('Professions') ?? '', d.carry === true)); }
      if (!hauled && Number(d.xp) > 0) hud.toast(`+${d.xp} ${professionName(profession)} XP${note}`);
      if (hauled && d.carry === true && (d.put?.left ?? 0) > 0) hud.toast(`${leftWords(d)} left where gathered: no room in your bag or pack.`);
      if (hauled && d.carry === true && (d.put?.over ?? 0) > 0 && deps.nowMs() - overSaidAt >= OVER_SAID_MS) { overSaidAt = deps.nowMs(); hud.toast(BAG_WORDS.overWeight); }
      const found = !d.motherlode && d.marks ? deps.marks?.findLine?.(d.marks, 'gather') ?? null : null;
      if (found && !hauled) hud.toast(found);
      const after = d.track?.rank ?? before;
      if (after > before) {
        hud.toast(`${professionName(profession)} ${before} -> ${after}`);
        ear.say('rank');
        const crossed = BANNER_RANKS.filter((b) => before < b && after >= b);
        if (crossed.length) {
          const at = crossed[crossed.length - 1];
          hud.banner(`${rankName(at)} ${k?.title(profession) ?? professionName(profession)}`);
          if (at === 50 || at === 100) hud.toast('You can now choose a specialization on the Professions page (pause menu > Stats).');
        }
      }
      try { k?.answered?.(d, (t) => hud.toast(t), { hauled, entity: deps.entity?.() ?? null }); } catch (e) { console.warn('[gather] an answer', e); }
      chipProfession = profession;
      chipLeft = CHIP_S;
      if (a && !a.loose && !a.fell && !a.landing && k?.gone(a.node)) fell(a, k);
      else if (!a && nodeKeyOf) restandNode(nodeKeyOf);
      return;
    }
    if (r?.kept) { hud.toast(r.error === 'auth' || r.error === 'no-session' ? KEPT_SIGNED_OUT_LINE : KEPT_LINE); return; }
    if (r?.error === 'lapsed') {
      hud.toast(LAPSED_LINE);
      if (!a && nodeKeyOf) {
        restandNode(nodeKeyOf);
        for (const k of kinds) { try { k.refused?.(nodeKeyOf, 'lapsed'); } catch (e) { console.warn('[gather] a lapse', e); } }
        ear.hush?.(nodeKeyOf);
      }
      return;
    }
    hud.toast(accountRefusalText(r?.error));
    if (a?.landing) {
      a.landing = false;
      if (r?.error === 'node-taken') { a.whiff = true; ear.stop(a.act); }
    }
    if (a && !a.loose) unwork(a);
    if (a && !a.loose && (r?.error === 'node-taken' || a.fell)) restandOf(a);
    else if (!a && nodeKeyOf) restandNode(nodeKeyOf);
    const key = a?.node?.key ?? nodeKeyOf;
    if (typeof key === 'string') for (const k of kinds) { try { k.refused?.(key, r?.error ?? null); } catch (e) { console.warn('[gather] a refusal', e); } }
    if (typeof key === 'string') ear.hush?.(key);
  }

  return {
    onBuilt(entry) {
      if (!entry) return;
      stand(entry);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const s = (dx || dy) ? stood.get(pixelKey(entry.px + dx, entry.py + dy)) : null;
          if (s && deps.built().get(pixelKey(s.entry.px, s.entry.py)) === s.entry && reachesInto(entry, s.entry.px, s.entry.py)) stand(s.entry);
        }
      }
    },
    restandAt(px, py) { restandAt(px, py); },
    onDestroyed(entry) {
      if (!entry) return;
      forgetCrackBatches(stood.get(`${entry.px},${entry.py}`)?.batches);
      for (const bu of bursts) if (bu.entry === entry) { bu.gone = true; bu.batch = null; }
      stood.delete(`${entry.px},${entry.py}`);
      standGen.delete(`${entry.px},${entry.py}`);
      for (const k of kinds) k.dropped?.(entry);
    },
    enterDungeon(d) {
      if (dungeon) this.leaveDungeon();
      if (!d) return;
      const known = Number.isSafeInteger(d.id) && Number.isSafeInteger(d.climate) && Number.isSafeInteger(d.region);
      dungeon = { id: known ? d.id : null, info: known ? { climate: d.climate, region: d.region, dusk: Number.isSafeInteger(d.dusk) ? d.dusk : null, own: d.own !== false } : null, wall: d.wall, stand: d.stand, drop: d.drop, nodes: [], batches: [] };
      standDungeon();
    },
    leaveDungeon() {
      const d = dungeon;
      dungeon = null;
      if (!d) return;
      forgetCrackBatches(d.batches);
      for (const b of d.batches) d.drop(b);
      d.batches = [];
      for (const bu of bursts) if (bu.dungeon === d) dropBurst(bu);
      if (act?.dungeon) { letGo(act); act.act.cancel(); act = null; hud.setMeter(null); hud.toast(ACT_STOPPED_LINE); }
      if (follow?.dungeon) follow = null;
      for (const sw of swings) if (sw.dungeon) letGo(sw);
      swings = swings.filter((sw) => !sw.dungeon);
    },
    // Only the ear holds scene places; the host reads its other places from their pixels each frame.
    rebase(offset) { ear.rebase?.(offset); },
    acting: () => !!act,
    cracking: () => ({ cracked: [...cracks.keys()], worked, held: [...crackBatches.values()].flat() }),
    // A press while an act plays strikes on the next frame; a press with no act is never banked for a later one.
    /** @param {boolean} held
     * @param {boolean} [repeat] */
    strike(held, repeat = false) {
      const edge = !!held && !strikeHeld && !repeat;
      strikeHeld = !!held;
      if (edge) struck = act;
    },
    // The activation fires on release, so the click that finished an act is the act's, not the door's.
    /** @param {boolean} down */
    clickTaken(down) {
      const taken = clickHeld || (!!down && !!act);
      clickHeld = !!down && taken;
      return taken;
    },
    handTool: () => (act?.hand ? act.hand(act) : follow?.hand ? follow.hand(follow) : null),
    poseAct: () => pose.fields(act?.act ?? follow?.act ?? null),
    /** @param {{ click?: boolean }} [o] */
    press({ click = false } = {}) {
      passedOn = '';
      passedCast = null;
      if (act) return !click;
      if (!target || !live() || book.state.open !== true) return false;
      const t = target;
      noteFirstUse('foraging'); noteFirstUse('professions'); noteFirstUse('crafting');
      const rows = rowsFor(t);
      const lit = deps.lit?.(menuKey(t)) ?? null;
      const chosen = lit != null ? rows.find((r) => r.id === lit) ?? null : null;
      if (click) return chosen ? pressRow(t, chosen, true) : false;
      if (chosen) return pressRow(t, chosen);
      const ready = rows.filter(pressable);
      if (t.node.yields === true && ready.length) { passedCast = t; passedCastAt = deps.nowMs(); return false; }
      if (ready.length > 1 && deps.choose?.(ready.map(rowLabel), (i) => { const id = ready[i]?.id; const now = rowsFor(t).find((r) => r.id === id); if (now) pressRow(t, now, true); })) return true;
      const took = pressRow(t, ready[0] ?? rows[0] ?? null);
      if (!took && !passedOn) passedOn = rows.map((r) => needLine(r, rank)).find(Boolean) ?? '';
      return took;
    },
    /** @param {any} [ray] */
    hoverHit(ray = null) {
      if (act) return ACT_OWNS_LOOK;
      if (!target || book.state.open !== true || !live()) return null;
      const rows = rowsFor(target);
      if (!rows.length) return null;
      if (!rows.some(pressable) && ray && ray.distance <= ray.reach) return null;
      if (target.node.yields === true && ray && ray.distance <= ray.reach) return null;
      const { pos } = deps.eye();
      const w = target.world;
      const d = Math.hypot(w[0] - pos[0], w[1] - pos[1], w[2] - pos[2]);
      return { key: menuKey(target), distance: d, reach: d };
    },
    /** @param {any} key */
    hoverName(key) {
      if (act || !target || key !== menuKey(target)) return null;
      const k = kindOf(target.node);
      const rows = rowsFor(target);
      if (!k || !rows.length) return null;
      const profession = rows[0].profession ?? k.professions[0];
      const live = rows.find((r) => r.ready && r.rest);
      const start = rows.findIndex(pressable);
      return {
        title: k.nodeName?.(target.node) || professionName(profession),
        subs: [live ? live.rest : `${professionName(profession)} ${rank(profession)}`],
        actions: rows.map((p) => (pressable(p) ? { id: p.id, label: p.verb } : { id: p.id, label: p.verb, disabled: true, why: p.rest ?? '' })),
        ...(start > 0 ? { actionsStart: start } : {}),
      };
    },
    sayNeed() {
      const line = passedOn, cast = deps.nowMs() - passedCastAt <= CAST_HANDBACK_MS ? passedCast : null;
      passedOn = '';
      passedCast = null;
      if (cast) {
        if (act) return true;
        if (!live() || book.state.open !== true) return false;
        const plan = planFor(cast);
        if (plan?.ready) return start(cast, plan) || true;
        const need = needLine(plan, rank);
        if (need) hud.toast(need);
        return !!need;
      }
      if (!line) return false;
      hud.toast(line);
      return true;
    },
    /** @param {number} templateIndex
     * @returns {false|'started'|'taken'} */
    useTool(templateIndex) {
      const own = kinds.filter((k) => k.tools?.includes(templateIndex));
      if (!own.length || !live() || book.state.open !== true) return false;
      if (act) return 'taken';
      const t = findTarget(own);
      if (!t) return false;
      const plan = planFor(t, templateIndex);
      if (!plan?.ready) { const line = needLine(plan, rank); if (line) hud.toast(line); return 'taken'; }
      return start(t, plan, templateIndex) ? 'started' : 'taken';
    },
    cancel() { if (!act) return false; letGo(act); act.act.cancel(); act = null; syncPointer(); hud.setMeter(null); return true; },
    tick(dt) {
      syncPointer();
      const now = deps.nowMs();
      if (book.stale() && now >= refreshAt) {
        refreshAt = now + 30_000;
        book.refresh().then((r) => { if (r?.ok) { refreshAt = 0; restandAll(); if (book.pendingWithdrawals || book.pendingCrafts || book.pendingDeposits) deps.onSettle?.(); } }, () => {});
      }
      const d = utcDayOfMs(now);
      const goneAct = () => { letGo(act); act.act.cancel(); act = null; syncPointer(); hud.setMeter(null); hud.toast(ACT_GONE_LINE()); };
      if (act?.node?.what === 'motherlode' && !(now / 1000 < (act.node.lode?.closesAt ?? Infinity))) goneAct();
      if (d !== day) {
        day = d;
        // An act on a node from a past UTC day ends at the turn; a body and a cast lapse on their own.
        const was = act ? parseNodeKey(act.node?.key) : null;
        if (was && was.kind !== 'haul' && was.kind !== 'body' && was.kind !== 'rain' && was.day !== d) goneAct();
        restandAll();
      }
      const eye = book.state.open === true ? `${specs('herbalism')[100] ?? ''}|${specs('mining')[100] ?? ''}` : standSpecs;
      if (eye !== standSpecs) { if (standSpecs !== undefined) restandAll(); standSpecs = eye; }
      if (bursts.length) stepBursts(dt);
      if (book.state.open !== true) {
        if (act) { letGo(act); act.act.cancel(); act = null; }
        for (const sw of swings) letGo(sw);
        swings = []; follow = null;
        ear.frame(dt, null);
        // Shut, no node is the target: the free climb reads it.
        target = null;
        syncPointer();
        hud.setPrompt(null); hud.setMeter(null); hud.setChip(null); hud.frame(dt); return;
      }
      const want = now >= pixelsAt ? [...stood.values()].map((s) => [s.entry.px, s.entry.py]).filter(([x, y]) => (book.pixelWanted ? book.pixelWanted(x, y) : !book.pixel(x, y))) : [];
      if (want.length) pixelsAt = now + 5_000;
      if (want.length) book.askPixels(want).then((changed) => { for (const c of changed ?? []) restandAt(c.x, c.y); }, () => {});
      else if (dungeon && dungeon.id !== null && now >= pixelsAt && (book.dungeonWanted ? book.dungeonWanted(dungeon.id) : !book.dungeon(dungeon.id))) {
        pixelsAt = now + 5_000;
        const d = dungeon;
        book.askDungeon(d.id).then((changed) => { if (changed && dungeon === d) standDungeon(); }, () => {});
      }
      book.pump((h, r, before) => answered(null, r, before ?? rank(r?.data?.track?.profession ?? 'herbalism'), h?.node));
      const feetNow = deps.feet();
      for (const k of kinds) k.frame?.(dt, { feet: feetNow, translation: (e) => (stood.get(pixelKey(e.px, e.py))?.entry === e ? deps.pixelTranslation(e.px, e.py, [0, 0, 0]) : null), say: sayKind });
      if (swings.length) {
        for (const sw of swings) stepAct(sw, dt, {});
        if (swings.some((sw) => !(sw.act.swing > 0))) swings = swings.filter((sw) => sw.act.swing > 0);
        if (follow && !(follow.act.swing > 0)) follow = null;
      }
      const input = deps.input();
      const attack = input.attack || (input.use === true && act === ticked) || (!!act && struck === act);
      ticked = act;
      struck = null;
      if (act) {
        const { pos } = deps.eye();
        const v = deps.view();
        const feet = deps.feet();
        const w = actWorld(act);
        act.world = w ?? act.world;
        const gone = act.loose ? !w : !act.dungeon && !stood.has(pixelKey(act.px, act.py));
        stepAct(act, dt, { held: input.held || act.heldByUse === true, attack, view: v, pos: { x: feet[0], z: feet[2] }, aim: aimAt(pos, act.world, v) });
        ear.frame(dt, act.act, act.world, pos);
        pose.frame(act.act);
        const away = gone || Math.hypot(act.world[0] - pos[0], act.world[2] - pos[2]) > (act.node.reach ?? NODE_REACH) + 1;
        const here = act.dungeon ? inDungeon() : act.interior ? indoors() : deps.active();
        if (act.act.state.cancelled || away || !here) {
          if (!act.act.state.done && !act.act.state.cancelled) act.act.cancel();
          letGo(act);
          act = null; hud.setMeter(null); hud.toast(ACT_STOPPED_LINE);
        }
        else if (act.act.state.done) { hud.setMeter(act.act, act.label ?? '', { byUse: act.heldByUse === true }); finish(act); }
        else hud.setMeter(act.act, act.label ?? '', { byUse: act.heldByUse === true });
        hud.setPrompt(null);
      } else {
        ear.frame(dt, null);
        target = live() ? findTarget() : null;
        if (target) {
          const rows = rowsFor(target);
          if (input.choice && rows.length > 1 && deps.plaque?.()) {
            const at = rows.findIndex((r) => r.id === (deps.lit?.(menuKey(target)) ?? null));
            deps.step?.(at >= rows.length - 1 ? -at : 1);
          }
          const ready = rows.filter(pressable);
          const plan = ready[0] ?? rows[0] ?? null;
          if (!plan || deps.plaque?.()) hud.setPrompt(null);
          else if (ready.length > 1) hud.setPrompt({ key: keyLabel('Interact'), verb: 'Choose', rest: ready.map((r) => r.verb).join(' / ') });
          else hud.setPrompt({ key: keyLabel('Interact'), verb: plan.verb, rest: plan.rest });
          chipProfession = plan?.profession ?? chipProfession;
          chipLeft = Math.max(chipLeft, 0.5);
        } else hud.setPrompt(null);
      }
      chipLeft = Math.max(0, chipLeft - dt);
      const cp = chipProfession;
      const tally = (cp && kindOfProfession(cp)?.tally?.()) || { n: book.state.today?.[cp] ?? 0 };
      hud.setChip(chipLeft > 0 && cp ? `${professionName(cp)} ${rank(cp)} - ${tally.n} today` : null);
      hud.frame(dt);
      syncPointer();
    },
    get target() { return target; },
    nodesOf: (px, py) => stood.get(pixelKey(px, py))?.nodes ?? [],
    askPixels(list) {
      return book.askPixels(list).then((changed) => { for (const c of changed ?? []) restandAt(c.x, c.y); return changed; });
    },
    /** @param {string} kindId
     * @param {(n: any) => boolean} [pred] */
    stoodOf(kindId, pred = () => true, near = null) {
      const out = [];
      for (const s of near ? nearPixels(near.pos, near.r) : stood.values()) for (const n of s.nodes) if (n.kind === kindId && pred(n) && !kindOf(n)?.gone(n)) out.push({ node: n, world: worldOf(s, n) });
      return out;
    },
    /** @param {number[]} pos */
    marks(pos) {
      const out = _marks;
      out.length = 0;
      if (book.state.open !== true || !isVec3(pos)) return out;
      let used = 0, walk = MARK_WALK_M, max = NODE_MARK_MAX;
      for (const k of kinds) {
        const r = k.markReach?.(markCtx);
        if (r) { walk = Math.max(walk, r.walk); max = Math.max(max, r.max); }
      }
      const add = (k, n, x, y, z, src, ox = 0, oy = 0, oz = 0) => {
        const m = k.mark ? k.mark(n, markCtx) : (k.gone(n) ? null : NODE_MARK_SIZE);
        if (!m) return;
        const reach = m.reach ?? NODE_MARK_M;
        const d = Math.hypot(x - pos[0], z - pos[2]);
        if (!(d <= reach)) return;
        const r = _markPool[used] ??= { key: '', profession: '', at: [0, 0, 0], w: 0, h: 0, d: 0, reach: 0, pull: null, quiet: false, origin: [0, 0, 0], pictures: null, node: null, kind: null, src: null };
        used++;
        r.key = n.key; r.profession = k.professions[0]; r.at[0] = x; r.at[1] = y; r.at[2] = z; r.w = m.w; r.h = m.h; r.d = d; r.reach = reach; r.pull = m.pull ?? null;
        r.quiet = act?.node?.key === n.key;
        r.origin[0] = ox; r.origin[1] = oy; r.origin[2] = oz;
        r.node = n; r.kind = k; r.src = src;
        out.push(r);
      };
      const under = !!dungeon;
      if (under) {
        for (const n of dungeon.nodes) { const k = kindOf(n); if (k) add(k, n, n.local[0], n.local[1], n.local[2], dungeon); }
      } else {
        for (const s of nearPixels(pos, walk)) {
          const tr = deps.pixelTranslation(s.entry.px, s.entry.py, _t);
          const tx = tr[0], ty = tr[1], tz = tr[2];
          for (const n of s.nodes) { const k = kindOf(n); if (k) add(k, n, n.local[0] + tx, n.local[1] + ty, n.local[2] + tz, s, tx, ty, tz); }
        }
      }
      for (const k of kinds) {
        if (!k.looseNodesOf || !k.marksLoose) continue;
        for (const n of k.looseNodesOf({ entity: deps.entity(), dungeon: under })) {
          const w = n.at?.();
          if (isVec3(w)) add(k, n, w[0], w[1], w[2], null);
        }
      }
      out.sort((a, b) => a.d - b.d);
      if (out.length > max) out.length = max;
      for (const r of out) r.pictures = r.kind.picturesOf?.(r.node, r.src?.entry ?? null) ?? r.src?.pictures?.get(r.key) ?? null;
      return out;
    },
    /** @param {number[]} pos */
    overworldGroups(pos) {
      const now = deps.nowMs();
      if (!(groupsAt !== null && now - groupsAt < GROUP_REFRESH_MS && now >= groupsAt)) {
        groupsAt = now;
        groupsKept = [];
        if (book.state.open === true && isVec3(pos) && !dungeon) {
          const byKey = new Map();
          const join = (s, n, profession) => {
            const key = `${pixelKey(s.entry.px, s.entry.py)}:${profession}`;
            let g = byKey.get(key);
            if (!g) byKey.set(key, g = { s, profession, nodes: [], x: 0, z: 0 });
            g.nodes.push(n); g.x += n.local[0]; g.z += n.local[2];
          };
          const ones = [];
          for (const s of nearPixels(pos, GROUP_M)) {
            for (const n of s.nodes) {
              const k = kindOf(n);
              if (!k || !(k.mark ? k.mark(n, markCtx) : !k.gone(n))) continue;
              const profession = k.professions[0];
              const one = k.overworldOne?.(n, markCtx) ?? null;
              if (one) {
                const tr = deps.pixelTranslation(s.entry.px, s.entry.py, _t);
                const d = Math.hypot(n.local[0] + tr[0] - pos[0], n.local[2] + tr[2] - pos[2]);
                ones.push({ d, s, n, profession, mark: { key: `gather:one:${n.key}`, at: [0, 0, 0], label: one, kind: `gather ${profession}`, color: nodeMarkCss(profession), dist: d / 1000 } });
                continue;
              }
              join(s, n, profession);
            }
          }
          ones.sort((a, b) => a.d - b.d || (a.mark.key < b.mark.key ? -1 : 1));
          let kept = 0;
          while (kept < ones.length && kept < OW_ONE_MAX && ones[kept].d <= GROUP_M) kept++;
          for (const o of ones.splice(kept)) join(o.s, o.n, o.profession);
          const all = [];
          for (const [key, g] of byKey) {
            const cx = g.x / g.nodes.length, cz = g.z / g.nodes.length;
            let at = g.nodes[0], best = Infinity;
            for (const n of g.nodes) { const e = Math.hypot(n.local[0] - cx, n.local[2] - cz); if (e < best) { best = e; at = n; } }
            const tr = deps.pixelTranslation(g.s.entry.px, g.s.entry.py, _t);
            const d = Math.hypot(at.local[0] + tr[0] - pos[0], at.local[2] + tr[2] - pos[2]);
            if (!(d <= GROUP_M)) continue;
            all.push({ d, s: g.s, local: at.local, mark: { key: `gather:${key}`, at: [0, 0, 0], label: groupLabel(g.profession, g.nodes.length), kind: `gather ${g.profession}`, color: nodeMarkCss(g.profession), dist: d / 1000 } });
          }
          all.sort((a, b) => a.d - b.d || (a.mark.key < b.mark.key ? -1 : 1));
          groupsKept = [...all.slice(0, GROUP_MAX), ...ones.map((o) => ({ d: o.d, s: o.s, local: o.n.local, mark: o.mark }))];
        }
      }
      // Group places are recomputed from the pixel translation on every call, because a recentre moves the scene.
      const out = [];
      for (const g of groupsKept) {
        if (stood.get(pixelKey(g.s.entry.px, g.s.entry.py)) !== g.s) continue;
        const tr = deps.pixelTranslation(g.s.entry.px, g.s.entry.py, _t);
        g.mark.at[0] = g.local[0] + tr[0]; g.mark.at[1] = g.local[1] + tr[1] + GROUP_LIFT_M; g.mark.at[2] = g.local[2] + tr[2];
        out.push(g.mark);
      }
      return out;
    },
    dispose() { this.leaveDungeon(); for (const s of stood.values()) unstand(s.entry); for (const bu of bursts) dropBurst(bu); bursts = []; cracks.clear(); crackBatches.clear(); worked = null; if (act) letGo(act); for (const sw of swings) letGo(sw); follow = null; swings = []; stood.clear(); standGen.clear(); act = null; syncPointer(); hud.dispose(); },
  };
}
