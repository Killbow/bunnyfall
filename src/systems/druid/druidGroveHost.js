// @ts-check
// Druid groves in the world (druidGroves.js has the rules). A world addon: on the outdoor people pass it builds the
// groves near the player from classic nature flats, keeps them under their centre as the origin moves, and offers the
// Grove Keeper as a target to talk to. The keeper gives a newcomer The Borrowed Skins, once a character. It also tells
// the Commune flower where the nearest grove is. scenes/world.js creates it once and registers it.
import { addKitTargets, KIT_TARGET_PREFIX } from '../../bestiary/kitTargets.js';
import { RAY_DISTANCE, STATIC_NPC_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { createBook } from '../../items/books.js';
import { registerModSaveData } from '../../saves/modSaveData.js';
import { t } from '../../ui/textManager.js';
import { ART, DRUID_ART_SCALE, DRUID_BOOK_ID, DRUID_KINDS, GROVE } from './druidIds.js';
import { grovesNear, groveLayout, groveProbePoints, NATIVE_PER_METRE } from './druidGroves.js';
import { knownDruidKinds } from './druidSpells.js';
import { setGroveFinder } from './druidFlower.js';

const KEY = `${KIT_TARGET_PREFIX}grove|`;
const REFRESH_S = 1;

export const GROVE_TEXT = Object.freeze({
  keeper: () => t('druid.grove.keeper', 'Grove Keeper'),
  sub: () => t('druid.grove.sub', 'Druid of the old grove'),
  talk: () => t('druid.grove.talk', 'Talk'),
  blurb: () => t('druid.grove.blurb', 'A druid in a hooded robe, an oak staff in his hand, as still as the stones around him.'),
  gift: () => t('druid.grove.gift', '"You walk softly. Take this, and read it: it is how we borrow a skin." He gives you The Borrowed Skins.'),
  lore: () => [
    t('druid.grove.lore1', '"The stones were here before the first king. They will be here after the last."'),
    t('druid.grove.lore2', '"A borrowed skin must be given back. Keep it too long and you forget which one was yours."'),
    t('druid.grove.lore3', '"Be kind to the little flower who answers your call. She remembers everything."'),
    t('druid.grove.lore4', '"There are other groves. Ask the flower, and she will point the way."'),
  ],
});

const PARTS = Object.freeze({
  stone: () => ART.stones, ring: () => [ART.mushroomRing], tree: () => ART.trees, stump: () => [ART.stump], keeper: () => [ART.keeper],
  flower: () => ART.flowers, mushroom: () => [ART.mushroom],
});
const SCALE = Object.freeze({ stone: DRUID_ART_SCALE.stone, ring: DRUID_ART_SCALE.ring, tree: 1.6, stump: 1.4, keeper: DRUID_ART_SCALE.keeper, flower: 1, mushroom: 0.6 });

const G = { given: false };
registerModSaveData('DruidGroves', {
  newSaveData: () => ({ given: false }),
  getSaveData: () => ({ given: G.given }),
  restoreSaveData: (/** @type {any} */ r) => { G.given = r?.given === true; },
});

/**
 * @param {{
 *   renderer: any, getTexture: (archive: number) => Promise<any>, uploadRecord: (archive: number, record: number) => void,
 *   billboardSize: (tex: any, record: number) => { w: number, h: number }, ready: () => boolean,
 *   here: () => ({ x: number, z: number } | null), sceneOf: (nx: number, nz: number) => (number[] | null),
 *   inTown: (scenePos: number[]) => boolean, wet: (nx: number, nz: number, groundY: number) => boolean,
 *   entity: () => any, saved: () => void, hint: (text: string) => void,
 * }} w
 */
export function createDruidGroves(w) {
  /** @type {Map<string, { site: any, batches: any[], keeper: number[], keeperBatch: any, speakUntil: number, aabb: any, centre: number[] | null }>} */
  const live = new Map();
  /** @type {Map<string, boolean>} */
  const checked = new Map();
  /** @type {Map<number, { tex: any, sizes: Map<number, { w: number, h: number }> } | null>} */
  const art = new Map();
  let refresh = 0, lore = 0, clock = 0;
  const SPEAK_S = 2.5;

  function texOf(/** @type {number} */ archive) {
    if (art.has(archive)) return art.get(archive);
    art.set(archive, null);
    Promise.resolve().then(() => w.getTexture(archive)).then((tex) => { if (tex) art.set(archive, { tex, sizes: new Map() }); }, () => { });
    return null;
  }
  const sizeOf = (/** @type {readonly number[]} */ a, /** @type {number} */ scale) => {
    const e = texOf(a[0]);
    if (!e) return null;
    if (!e.sizes.has(a[1])) { w.uploadRecord(a[0], a[1]); const s = w.billboardSize(e.tex, a[1]); e.sizes.set(a[1], s); }
    const s = /** @type {{ w: number, h: number }} */ (e.sizes.get(a[1]));
    return { w: s.w * scale, h: s.h * scale };
  };

  /** A site stands only on dry, open, fairly level ground outside towns. @param {any} site */
  function siteOk(site) {
    if (checked.has(site.cell)) return checked.get(site.cell);
    let lo = Infinity, hi = -Infinity;
    for (const [nx, nz] of groveProbePoints(site)) {
      const p = w.sceneOf(nx, nz);
      if (!p || !Number.isFinite(p[1])) return null;
      if (w.inTown(p) || w.wet(nx, nz, p[1])) { checked.set(site.cell, false); return false; }
      lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]);
    }
    const ok = hi - lo <= GROVE.steepMetres;
    checked.set(site.cell, ok);
    return ok;
  }

  function build(/** @type {any} */ site) {
    const c = w.sceneOf(site.x, site.z);
    if (!c) return null;
    const pieces = groveLayout(site);
    /** @type {Map<string, { art: readonly number[], scale: number, centers: number[][] }>} */
    const groups = new Map();
    let keeper = [0, 0, 0];
    for (const pc of pieces) {
      const a = PARTS[pc.part]()[pc.art] ?? PARTS[pc.part]()[0];
      const p = w.sceneOf(site.x + pc.dx * NATIVE_PER_METRE, site.z + pc.dz * NATIVE_PER_METRE);
      if (!p) return null;
      const rel = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
      if (pc.part === 'keeper') keeper = rel;
      const k = `${a[0]}.${a[1]}.${pc.part}`;
      if (!groups.has(k)) groups.set(k, { art: a, scale: SCALE[pc.part], centers: [] });
      /** @type {any} */ (groups.get(k)).centers.push(rel);
    }
    // The keeper's raised-hand picture is loaded with the rest: he shows it while he speaks.
    if (!sizeOf(ART.keeperRaise, SCALE.keeper)) return null;
    const batches = [];
    let keeperBatch = null;
    for (const g of groups.values()) {
      const size = sizeOf(g.art, g.scale);
      if (!size) return null;
      const b = w.renderer.createBillboardBatch(g.art[0], g.art[1], size, g.centers);
      b.origin = [c[0], c[1], c[2]];
      if (g.art === ART.keeper) keeperBatch = b;
      batches.push(b);
    }
    return { site, batches, keeper, keeperBatch, speakUntil: 0, aabb: { min: [0, 0, 0], max: [0, 0, 0] }, centre: c };
  }
  function drop(/** @type {string} */ cell) {
    const e = live.get(cell);
    for (const b of e?.batches ?? []) w.renderer?.destroyBillboardBatch?.(b);
    live.delete(cell);
  }
  function clear() { for (const cell of [...live.keys()]) drop(cell); }

  function restock(/** @type {{ x: number, z: number }} */ here) {
    for (const site of grovesNear(here, GROVE.buildMetres)) {
      if (live.has(site.cell) || siteOk(site) !== true) continue;
      const e = build(site);
      if (e) live.set(site.cell, e);
    }
    const far = GROVE.dropMetres * NATIVE_PER_METRE;
    for (const [cell, e] of live) if (Math.hypot(e.site.x - here.x, e.site.z - here.z) > far) drop(cell);
    if (checked.size > 512) checked.clear();
  }

  /** The nearest checked grove for the flower: its scene centre and distance. */
  function nearestGrove() {
    const here = w.here();
    if (!here || !w.ready()) return null;
    let best = null, bestD = Infinity;
    for (const site of grovesNear(here, GROVE.checkMetres)) {
      if (siteOk(site) !== true) continue;
      const d = Math.hypot(site.x - here.x, site.z - here.z) / NATIVE_PER_METRE;
      if (d < bestD) { bestD = d; best = site; }
    }
    const at = best ? w.sceneOf(best.x, best.z) : null;
    return at ? { at, metres: bestD } : null;
  }
  setGroveFinder(nearestGrove);

  const ofKey = (/** @type {string} */ key) => (typeof key === 'string' && key.startsWith(KEY) ? live.get(key.slice(KEY.length)) ?? null : null);
  /** @type {any[]} */
  const _targets = [];
  const removeTargets = addKitTargets({
    targets() {
      _targets.length = 0;
      if (!w.ready()) return _targets;
      for (const [cell, e] of live) if (e.centre) _targets.push({ key: `${KEY}${cell}`, aabb: e.aabb, distance: RAY_DISTANCE, reach: STATIC_NPC_ACTIVATION_DISTANCE });
      return _targets;
    },
    hoverName(key) {
      return ofKey(key) ? { title: GROVE_TEXT.keeper(), subs: [GROVE_TEXT.sub()], actions: [{ id: 'talk', label: GROVE_TEXT.talk() }] } : null;
    },
    activate(key, mode) {
      const here = ofKey(key);
      if (!here) return false;
      if (mode === 'info') { w.hint(GROVE_TEXT.blurb()); return true; }
      here.speakUntil = clock + SPEAK_S;
      const entity = w.entity();
      const items = entity ? (entity.items ??= []) : [];
      const hasBook = items.some((/** @type {any} */ it) => it?.group === 'Books' && it.message === DRUID_BOOK_ID);
      if (!G.given && !hasBook && knownDruidKinds(entity).length < DRUID_KINDS.length) {
        const book = createBook(DRUID_BOOK_ID);
        if (book) { items.push(book); G.given = true; w.saved(); w.hint(GROVE_TEXT.gift()); return true; }
      }
      const lines = GROVE_TEXT.lore();
      w.hint(lines[lore++ % lines.length]);
      return true;
    },
  });

  // Screenshot runs (?shot) can find a grove from the console.
  if (typeof location !== 'undefined' && /[?&]shot(&|=|$)/.test(location.search)) /** @type {any} */ (globalThis).__druidGroves = {
    nearest: nearestGrove, live, ready: w.ready, here: w.here,
    sites: () => { const h = w.here(); return h ? grovesNear(h, GROVE.checkMetres).map((s) => ({ cell: s.cell, metres: Math.round(Math.hypot(s.x - h.x, s.z - h.z) / NATIVE_PER_METRE), ok: siteOk(s), why: groveProbePoints(s).map(([nx, nz]) => { const p = w.sceneOf(nx, nz); return p ? (w.inTown(p) ? 'town' : w.wet(nx, nz, p[1]) ? 'wet' : Math.round(p[1])) : 'unbuilt'; }).join(' ') })) : null; },
  };

  return {
    /** @param {any[]} batches @param {any} _canvas @param {any} _fr @param {number} dt */
    exteriorPeople(batches, _canvas, _fr, dt) {
      if (!w.ready()) { if (live.size) clear(); return; }
      const here = w.here();
      if (!here) return;
      clock += Number(dt) || 0;
      refresh -= Number(dt) || 0;
      if (refresh <= 0) { refresh = REFRESH_S; restock(here); }
      for (const e of live.values()) {
        const c = w.sceneOf(e.site.x, e.site.z);
        e.centre = c;
        if (!c) continue;
        if (e.keeperBatch) e.keeperBatch.record = clock < e.speakUntil ? ART.keeperRaise[1] : ART.keeper[1];
        for (const b of e.batches) { b.origin[0] = c[0]; b.origin[1] = c[1]; b.origin[2] = c[2]; batches.push(b); }
        const k = [c[0] + e.keeper[0], c[1] + e.keeper[1], c[2] + e.keeper[2]];
        e.aabb.min[0] = k[0] - 0.4; e.aabb.min[1] = k[1]; e.aabb.min[2] = k[2] - 0.4;
        e.aabb.max[0] = k[0] + 0.4; e.aabb.max[1] = k[1] + 1.9; e.aabb.max[2] = k[2] + 0.4;
      }
    },
    indoorFrame() { if (live.size) clear(); },
    dispose() { clear(); removeTargets(); setGroveFinder(null); },
    /** For tests and the console. */
    _live: live, _checked: checked,
  };
}
