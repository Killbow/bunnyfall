// @ts-check
// BUNNYFALL: the market stall in the streaming world (Merchant's Counter, Phase C). Wires the stall's host
// (counterStall.js) and its placement ghost (stallPlace.js) to the world, draws the standing stalls near the player and
// the ghost (counterStallArt.js), and stands each stall as a pressable target beside the merchant yards' (its key starts
// `yard:` so the world's yard door routes it here first). scenes/world.js creates it once and registers it as a world
// addon: `exteriorSim` ticks the ghost and the stall's shift, `exteriorDraw` draws, `exteriorPeople` puts the shift's
// street customers on the people pass. Pressing a stall opens the owner window or the trader page (counterStallShop.js).
import { createCounterStall } from './counterStall.js';
import { createCounterStallShop } from './counterStallShop.js';
import { createStallPlace, stallGroundAt } from './stallPlace.js';
import { COUNTER_STALL_MODEL, COUNTER_STALL_ARCHIVE, STALL_GHOST_RECORDS, stallGhostRemap, counterStallModel, registerCounterStallArt } from './counterStallArt.js';
import { stallTitle, stallLeftLine, stallUseRow, stallStealLine } from './counterWords.js';
import { worldCoordToMapPixel } from '../../world/streamingWorld.js';
import { trs } from '../../world/mat4.js';
import { localAabb, transformedAabb } from '../../render/frustum.js';
import { RAY_DISTANCE, STATIC_NPC_ACTIVATION_DISTANCE, presentNpcInfoText } from '../../player/activate.js';

const KEY = 'yard:stall|';
/** How see-through the ghost is drawn. */
const GHOST_ALPHA = 0.55;
const RAD2DEG = 180 / Math.PI;

/**
 * @param {{
 *   renderer: any, getGpuMesh: (id: number) => Promise<any>, getTexture?: ((archive: number) => Promise<any>) | null,
 *   uploadRecord?: ((archive: number, record: number, o?: any) => any) | null,
 *   api: { counterStall: (body: any) => Promise<any> } | null, act: ((body: any, o?: any) => Promise<any>) | null,
 *   character: () => string | null, say: (line: string) => void, hint?: ((line: string) => void) | null,
 *   wallet: (region: number) => any, bandOf: (mapId: number) => string | null,
 *   state: any, built: Map<string, any>, locationAt: (key: string) => any, doors: () => any[], tileAt: (pos: number[]) => (number | null),
 *   groundY: (x: number, z: number) => (number | null), outside: () => boolean, feet: () => (number[] | null), facing: () => number,
 *   doc?: any, blocked?: () => boolean, now?: () => number, runs?: () => boolean,
 *   shiftAct?: ((body: any, apply?: (reply: any) => void) => Promise<any>) | null, entity?: () => any, hour?: () => number,
 *   showOverlay?: ((overlay: any) => void) | null, stock?: ((vendor: { map: number, id: string }) => (Promise<any> | null)) | null,
 *   take?: ((row: any) => Promise<any>) | null, nameOf?: ((item: any) => string) | null,
 *   traderPage?: ((o: { vendor: { map: number, id: string }, own: boolean, owner: string }) => any) | null,
 *   homes?: (() => Promise<any[]>) | null, residents?: ((map: number) => any[]) | null,
 *   uploadRecordFrame?: ((archive: number, record: number, frame: number) => void) | null,
 * }} w
 * `shiftAct` sends /v1/counter/shift (the home room's door); `stock`, `take` and `traderPage` are the trader machinery's
 * (trade/vendorHost.js); `homes()` the account's homes, to name the house a stall counts as.
 */
export function createCounterStallWorld(w) {
  registerCounterStallArt();
  /** @type {((stall: any) => void) | null} */ let onUse = null;
  const pixelOf = (/** @type {number[]} */ pos) => { const wc = w.state.worldCoords(pos); const p = worldCoordToMapPixel(wc.x, wc.z); return { px: p.x, py: p.y }; };
  const stall = createCounterStall({
    api: w.api, act: w.act, character: w.character, say: w.say, wallet: w.wallet, bandOf: w.bandOf,
    pixel: () => { const f = w.feet(); return f ? pixelOf(f) : null; }, outside: w.outside,
    onHold: () => { place.open(); }, onLapse: () => { place.close(); },
    onStallUse: (s) => { (onUse ?? shop.use)(s); },
    ...(w.runs ? { runs: w.runs } : {}), ...(w.now ? { now: w.now } : {}),
  });
  const place = createStallPlace({
    stall, feet: w.feet, facing: w.facing, groundY: w.groundY, say: w.say, hint: w.hint ?? null, doc: w.doc ?? null, blocked: w.blocked, outside: w.outside,
    ground: (pos) => stallGroundAt({ pos, state: w.state, built: w.built, locationAt: w.locationAt, doors: w.doors, tileAt: w.tileAt }),
    spotOf: (pos, yaw) => {
      const { px, py } = pixelOf(pos), t = w.state.pixelTranslation(px, py);
      // The camp frame (homes/homeYards.js campPixelOf): the pixel and metres from its corner.
      return { px, py, at: [pos[0] - t[0], pos[1] - t[1], pos[2] - t[2]], yaw };
    },
  });

  // Where the character's own stall stands in the scene this frame (from the stalls stood below), for its shift.
  const pose = { pos: [0, 0, 0], yaw: 0 };
  function ownPose() {
    const own = stall.mine();
    if (!own || 'held' in own) return null;
    for (let i = 0; i < stood.length; i++) {
      const e = stood[i];
      if (e.stall.id !== own.id) continue;
      pose.pos[0] = e.m[12]; pose.pos[1] = e.m[13]; pose.pos[2] = e.m[14]; pose.yaw = e.stall.yaw;
      return pose;
    }
    return null;
  }
  const shop = createCounterStallShop({
    stall, pose: ownPose, feet: w.feet, outside: w.outside, groundY: w.groundY, act: w.shiftAct ?? null, entity: w.entity ?? (() => null), hour: w.hour ?? (() => 12),
    say: w.say, showOverlay: w.showOverlay ?? null, stock: w.stock ?? null, take: w.take ?? null, nameOf: w.nameOf ?? null, traderPage: w.traderPage ?? null,
    homes: w.homes ?? null, residents: w.residents ?? null, bandOf: w.bandOf, renderer: w.renderer, getTexture: w.getTexture ?? (async () => null),
    uploadRecordFrame: w.uploadRecordFrame ?? null, ...(w.now ? { now: w.now } : {}), ...(w.runs ? { runs: w.runs } : {}),
  });

  /** @type {any} */ let gpu = null;
  let asked = false, ghostReady = false;
  const box = localAabb(counterStallModel().positions);
  function mesh() {
    if (!asked) {
      asked = true;
      Promise.resolve(w.getGpuMesh(COUNTER_STALL_MODEL)).then((g) => { gpu = g ?? null; }, (e) => console.warn('[stall] the stall would not load', e?.message ?? e));
      // The ghost's two pictures are not on the stall's mesh, so they are put up by hand.
      Promise.resolve(w.getTexture?.(COUNTER_STALL_ARCHIVE)).then(() => {
        for (const rec of STALL_GHOST_RECORDS) w.uploadRecord?.(COUNTER_STALL_ARCHIVE, rec, { opaque: true });
        ghostReady = true;
      }).catch((e) => console.warn('[stall] the ghost would not load', e?.message ?? e));
    }
    return gpu;
  }
  const remaps = { ok: stallGhostRemap(true), no: stallGhostRemap(false) };

  // Where each stall near stands in the scene this frame: on its pixel's translation, its foot on today's ground.
  /** @type {Array<{ stall: any, m: Float32Array, aabb: { min: number[], max: number[] } }>} */
  let stood = [];
  /** @type {Map<string, { k: string, y: number }>} */
  const feetY = new Map();
  function standAll() {
    stood = [];
    if (!w.outside()) return stood;
    for (const s of stall.near()) {
      const key = `${s.px},${s.py}`;
      if (!w.built.get(key)) continue;
      const t = w.state.pixelTranslation(s.px, s.py);
      const x = t[0] + s.at[0], z = t[2] + s.at[2], k = `${x.toFixed(2)},${z.toFixed(2)}`;
      let f = feetY.get(s.id);
      if (!f || f.k !== k) { const g = w.groundY(x, z); f = { k, y: Number.isFinite(g) ? /** @type {number} */ (g) : t[1] + s.at[1] }; feetY.set(s.id, f); }
      const m = trs(x, f.y, z, 0, s.yaw * RAD2DEG, 0);
      const b = transformedAabb(box, m);
      stood.push({ stall: s, m, aabb: { min: [b[0], b[1], b[2]], max: [b[3], b[4], b[5]] } });
    }
    if (feetY.size > 64) feetY.clear();
    return stood;
  }
  const stallOfKey = (/** @type {string} */ key) => (typeof key === 'string' && key.startsWith(KEY) ? stood.find((e) => e.stall.id === key.slice(KEY.length))?.stall ?? null : null);

  const _targets = /** @type {any[]} */ ([]);
  return {
    host: stall, place, shop,
    /** The door to /v1/counter/shift, and the account's homes: the home room and the League clerk share them. */
    shiftAct: w.shiftAct ?? null, homes: w.homes ?? null,
    /** Puts another press in place of the owner window and the trader page (null: back to them). */
    onStallUse(/** @type {((stall: any) => void) | null} */ fn) { onUse = fn; },
    exteriorSim(/** @type {number} */ _now, /** @type {number} */ dt) { standAll(); place.frame(); shop.frame(Number(dt) || 0); },
    /** Indoors the player is at no stall: its customers go, and a late answer opens no haggle window in a building. */
    indoorFrame() { shop.frame(0); },
    /** @param {any[]} batches @param {any} canvas @param {any} fr @param {number} dt */
    exteriorPeople(batches, canvas, fr, dt) { if (w.outside()) shop.people(batches, canvas, fr, Number(dt) || 0); },
    exteriorDraw(r = w.renderer) {
      if (!stood.length && !place.ghost()) return;
      const g = mesh();
      if (!g || !r?.drawMesh) return;
      for (const e of stood) r.drawMesh(g, e.m);
      const gh = place.ghost();
      if (gh && ghostReady) r.drawMesh(g, trs(gh.pos[0], gh.pos[1], gh.pos[2], 0, gh.yaw * RAD2DEG, 0), gh.ok ? remaps.ok : remaps.no, { translucent: GHOST_ALPHA });
    },
    /** The merchant yards' targets with each stall's box after them (the world's `yardTargets`). @param {any[]} yards */
    withTargets(yards) {
      _targets.length = 0;
      for (const t of yards) _targets.push(t);
      for (const e of stood) _targets.push({ key: `${KEY}${e.stall.id}`, aabb: e.aabb, distance: RAY_DISTANCE, reach: STATIC_NPC_ACTIVATION_DISTANCE });
      return _targets;
    },
    hoverName(/** @type {string} */ key) {
      const s = stallOfKey(key);
      if (!s) return null;
      return { title: stallTitle(s.owner, stall.isMine(s)), subs: [stallLeftLine(s.until - (w.now?.() ?? Date.now() / 1000))], actions: [{ id: 'stall', label: stallUseRow(stall.isMine(s)) }] };
    },
    /** @param {string} key @param {string} mode @param {string | null} [verb] the plaque's row pressed, if one was */
    activate(key, mode, verb = null) {
      const s = stallOfKey(key);
      if (!s) return false;
      if (verb == null && mode === 'info') { w.say(presentNpcInfoText(stallTitle(s.owner, stall.isMine(s)))); return true; }
      // Neither the owner's window nor the trader page opens to a thief.
      if (verb == null && mode === 'steal') { (w.hint ?? w.say)(stallStealLine()); return true; }
      stall.use(s);
      return true;
    },
    /** The Wagon Yard keeper's stall row and its press (world/merchantYards/merchantYardsHost.js). */
    yardRow: (/** @type {any} */ site) => (Number.isFinite(site?.mapId) ? stall.yardRow(site.mapId >>> 0) : null),
    rentAt: (/** @type {any} */ site) => { if (!Number.isFinite(site?.mapId)) return false; void stall.rent(site.mapId >>> 0, site.regionIndex ?? 0); return true; },
    dispose() { shop.dispose(); place.dispose(); stall.dispose(); stood = []; },
  };
}
