// @ts-check
// Wayside finds in the world (waysideLaw.js has the rules). A world addon: on the outdoor people pass it stands the finds
// near the player as classic flats, and through the kit's target registry (bestiary/kitTargets.js) the first piece of
// each can be pressed: searching leaves a loot pile, some bring bandits or a ghost, a waymarker names the towns down
// each road. Searched finds are kept per character in the mod save record Wayside. Card: tools/codex/cards/wayside-finds.md.
import { contentOn } from '../../mods/contentOff.js';
import { addKitTargets, KIT_TARGET_PREFIX } from '../../bestiary/kitTargets.js';
import { RAY_DISTANCE, STATIC_NPC_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { registerModSaveData } from '../../saves/modSaveData.js';
import { worldMinutes } from '../worldTick.js';
import { isNight } from '../worldClock.js';
import { billboardSize } from '../rmbFlats.js';
import { MOBILE_TYPES } from '../../characters/mobileTypes.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { liveStat } from '../../characters/statMods.js';
import { addPileLootExtras, DUNGEON_LOOT_KEYS, generateItems } from '../../items/loot.js';
import { dungeonRarityTier, pileSource, rollLootRarity, stampWonWeapons } from '../../items/lootRarity.js';
import { WOD_LOOT_LOCATION_INDEX } from '../wodSpawner.js';
import { createWaysideArt } from './waysideArt.js';
import { ACTIVE_METRES, KINDS, WAYSIDE_ARCHIVE, NATIVE_PER_METRE, findsNear, outcomeOf, readTaken, rollsOf, signRoads, weekOf } from './waysideLaw.js';
import { WAYSIDE_TEXT, dirName, noteOf } from './waysideWords.js';

export const WAYSIDE_VENDOR = 'Wayside';
const KEY = `${KIT_TARGET_PREFIX}wayside|`;
const REFRESH_S = 1;
const KEEP_METRES = ACTIVE_METRES + 40;
const BANDITS = Object.freeze([MOBILE_TYPES.Thief, MOBILE_TYPES.Rogue, MOBILE_TYPES.Barbarian]);

/** @type {Map<string, number>} */
let taken = new Map();
const thisWeek = () => weekOf(Math.floor(worldMinutes() / 1440));
registerModSaveData(WAYSIDE_VENDOR, {
  newSaveData: () => ({ taken: {} }),
  getSaveData: () => ({ taken: Object.fromEntries(readTaken({ taken: Object.fromEntries(taken) }, thisWeek())) }),
  restoreSaveData: (rec) => { taken = readTaken(rec, thisWeek()); },
});
/** Tests: the searched finds as a save would restore them. @param {unknown} [rec] @param {number} [week] */
export function _waysideTakenForTest(rec = {}, week = NaN) { taken = readTaken(rec, week); return taken; }

/**
 * @param {{
 *   renderer: any, getTexture: (archive: number) => Promise<any>, uploadRecord: (archive: number, record: number) => void,
 *   ready: () => boolean, here: () => ({ x: number, z: number } | null), roads: () => any,
 *   sceneOf: (nx: number, nz: number) => (number[] | null), inTown: (scenePos: number[]) => boolean,
 *   wet: (nx: number, nz: number, groundY: number) => boolean, hasLocation: (px: number, py: number) => boolean,
 *   townAt: (px: number, py: number) => (string | null), hint: (text: string) => void, say?: (text: string) => void,
 *   seedPile: (items: any[], scenePos: number[], icon: { archive: number, record: number }, pixelKey: string) => void,
 *   spawn: (mobileType: number, feet: number[]) => Promise<any>, saved: () => void,
 *   day?: () => number, minute?: () => number, on?: () => boolean, art?: any,
 * }} w
 */
export function createWayside(w) {
  const on = w.on ?? (() => contentOn('wayside'));
  const day = w.day ?? (() => Math.floor(worldMinutes() / 1440));
  const minute = w.minute ?? (() => worldMinutes() % 1440);
  const art = w.art ?? createWaysideArt({ renderer: w.renderer });
  /** @type {Map<string, { size: { w: number, h: number } | null, wait: Promise<void> | null }>} */
  const sizes = new Map();
  /** @type {Map<string, { f: import('./waysideLaw.js').Find, parts: Array<{ archive: number, record: number | string, after: number | string | null, dx: number, dz: number, batch: any }>, at: number[] | null, aabb: { min: number[], max: number[] } }>} */
  const live = new Map();
  let refresh = 0;

  function sizeOf(/** @type {number} */ archive, /** @type {number | string} */ record) {
    if (archive === WAYSIDE_ARCHIVE) return art.size(String(record));
    const k = `${archive}_${record}`;
    let e = sizes.get(k);
    if (!e) {
      e = { size: null, wait: null };
      const entry = e;
      sizes.set(k, e);
      entry.wait = w.getTexture(archive).then((t) => {
        const r = Number(record);
        if (!t || r >= t.recordCount) return;
        w.uploadRecord(archive, r);
        entry.size = billboardSize(t, r);
      }).catch(() => {});
    }
    return e.size;
  }
  function drop(/** @type {string} */ id) {
    const e = live.get(id);
    if (e) for (const p of e.parts) if (p.batch) w.renderer?.destroyBillboardBatch?.(p.batch);
    live.delete(id);
  }
  function clear() { for (const id of [...live.keys()]) drop(id); }

  function restock(/** @type {{ x: number, z: number }} */ here) {
    const net = w.roads();
    if (!net) return;
    for (const f of findsNear(net, here, weekOf(day()), { hasLocation: w.hasLocation })) {
      if (live.has(f.id)) continue;
      const p = w.sceneOf(f.x, f.z);
      if (!p || w.inTown(p) || w.wet(f.x, f.z, p[1])) continue;
      const pieces = /** @type {Array<[number, number | string, number, number, string?]>} */ (KINDS[f.kind].pieces);
      const parts = pieces.map(([archive, record, dx, dz, after]) => ({ archive, record, after: after ?? null, dx, dz, batch: null }));
      live.set(f.id, { f, parts, at: null, aabb: { min: [0, 0, 0], max: [0, 0, 0] } });
    }
    const keep = KEEP_METRES * NATIVE_PER_METRE;
    for (const [id, e] of live) if (Math.hypot(e.f.x - here.x, e.f.z - here.z) > keep) drop(id);
  }

  /** @param {any[]} batches @param {number} dt */
  function people(batches, dt) {
    const here = w.here();
    if (!here) return;
    refresh -= dt;
    if (refresh <= 0) { refresh = REFRESH_S; restock(here); }
    for (const e of live.values()) {
      const p = w.sceneOf(e.f.x, e.f.z);
      e.at = p;
      if (!p) continue;
      const done = taken.has(e.f.id);
      e.parts.forEach((part, i) => {
        // A cairn opened or a grave tended shows its other picture from then on.
        const record = done && part.after != null ? part.after : part.record;
        const size = sizeOf(part.archive, record);
        if (!size) return;
        // Pieces stand east and north of the spot by their metres, each on its own ground.
        const g = i ? w.sceneOf(e.f.x + part.dx * NATIVE_PER_METRE, e.f.z + part.dz * NATIVE_PER_METRE) : p;
        if (!g) return;
        if (part.batch && part.batch.record !== record) { w.renderer.destroyBillboardBatch?.(part.batch); part.batch = null; }
        if (!part.batch) { part.batch = w.renderer.createBillboardBatch(part.archive, record, size, [[0, 0, 0]]); part.batch.origin = [0, 0, 0]; part.batch.record = record; }
        const b = part.batch;
        b.origin[0] = g[0]; b.origin[1] = g[1]; b.origin[2] = g[2];
        if (b.bounds) b.bounds[3] = Math.hypot(size.w, size.h) * 0.5;
        if (!i) {
          const hw = Math.max(0.6, size.w * 0.5);
          e.aabb.min[0] = g[0] - hw; e.aabb.min[1] = g[1]; e.aabb.min[2] = g[2] - hw;
          e.aabb.max[0] = g[0] + hw; e.aabb.max[1] = g[1] + Math.max(0.8, size.h); e.aabb.max[2] = g[2] + hw;
        }
        batches.push(b);
      });
    }
  }

  function lootFor(/** @type {number} */ rolls) {
    const key = DUNGEON_LOOT_KEYS[WOD_LOOT_LOCATION_INDEX], who = { level: playerEntity.level, gender: playerEntity.gender };
    /** @type {any[]} */
    const items = [];
    for (let i = 0; i < rolls; i++) items.push(...generateItems(key, who));
    addPileLootExtras(items, key, Math.random, { locationIndex: WOD_LOOT_LOCATION_INDEX, luck: liveStat(playerEntity, 'luck'), level: playerEntity.level });
    rollLootRarity(items, pileSource(dungeonRarityTier(WOD_LOOT_LOCATION_INDEX)), { luck: liveStat(playerEntity, 'luck') });
    stampWonWeapons(items, 1);
    return items;
  }

  function foesCome(/** @type {import('./waysideLaw.js').Find} */ f, /** @type {number} */ n, /** @type {string | null} */ foe) {
    const r = rollsOf(f.seed ^ 0xf0e5);
    for (let i = 0; i < n; i++) {
      // They step out of the brush 12-16 m away, on the far side from the road.
      const a = r() * Math.PI * 2, d = (12 + 4 * r()) * NATIVE_PER_METRE;
      const feet = w.sceneOf(f.x + Math.sin(a) * d, f.z + Math.cos(a) * d);
      const type = foe === 'ghost' ? MOBILE_TYPES.Ghost : BANDITS[Math.floor(r() * BANDITS.length)];
      if (feet) w.spawn(type, feet).catch(() => {});
    }
  }

  function readSign(/** @type {import('./waysideLaw.js').Find} */ f) {
    const lines = signRoads(w.roads(), f.px, f.py, w.townAt)
      .map((r) => (r.town ? WAYSIDE_TEXT.signLine(dirName(r.dir), r.town, r.km) : WAYSIDE_TEXT.signWild(dirName(r.dir))));
    (w.say ?? w.hint)(lines.length ? lines.join('\n') : WAYSIDE_TEXT.signNone());
  }

  function use(/** @type {{ f: import('./waysideLaw.js').Find, at: number[] | null }} */ e) {
    const f = e.f;
    if (f.kind === 'sign') { readSign(f); return; }
    if (taken.has(f.id)) { w.hint(f.kind === 'grave' ? WAYSIDE_TEXT.respected() : WAYSIDE_TEXT.nothing()); return; }
    taken.set(f.id, f.week);
    w.saved();
    const out = outcomeOf(f, isNight(minute()));
    const note = noteOf(f.kind, out.note);
    if (out.loot && e.at) {
      const items = lootFor(out.loot);
      w.seedPile(items, [e.at[0] + 0.6, e.at[1], e.at[2] + 0.6], { archive: 216, record: rollsOf(f.seed)() * 48 | 0 }, `${f.px},${f.py}`);
    }
    const lines = [note];
    if (out.foes) {
      lines.push(out.foe === 'ghost' ? WAYSIDE_TEXT.ghost() : f.kind === 'cache' ? WAYSIDE_TEXT.guarded() : WAYSIDE_TEXT.ambush());
      foesCome(f, out.foes, out.foe);
    } else if (out.loot) lines.push(WAYSIDE_TEXT.found());
    (w.say ?? w.hint)(lines.filter(Boolean).join('\n'));
  }

  const ofKey = (/** @type {string} */ key) => (typeof key === 'string' && key.startsWith(KEY) ? live.get(key.slice(KEY.length)) ?? null : null);
  /** @type {any[]} */
  const _targets = [];
  const removeTargets = addKitTargets({
    targets() {
      _targets.length = 0;
      if (!on() || !w.ready()) return _targets;
      for (const [id, e] of live) if (e.at && e.parts[0].batch) _targets.push({ key: `${KEY}${id}`, aabb: e.aabb, distance: RAY_DISTANCE, reach: STATIC_NPC_ACTIVATION_DISTANCE });
      return _targets;
    },
    hoverName(key) {
      const e = ofKey(key);
      if (!e) return null;
      const k = e.f.kind, act = KINDS[k].act, done = k !== 'sign' && taken.has(e.f.id);
      const subs = done ? [k === 'grave' ? WAYSIDE_TEXT.respected() : WAYSIDE_TEXT.searched()] : [];
      return { title: WAYSIDE_TEXT.name[k](), subs, actions: done ? [] : [{ id: act, label: WAYSIDE_TEXT.act[act]() }] };
    },
    activate(key, mode) {
      const e = ofKey(key);
      if (!e) return false;
      if (mode === 'info') { w.hint(WAYSIDE_TEXT.name[e.f.kind]()); return true; }
      use(e);
      return true;
    },
  });

  return {
    /** @param {any[]} batches @param {any} _canvas @param {any} _fr @param {number} dt */
    exteriorPeople(batches, _canvas, _fr, dt) {
      if (!on() || !w.ready()) { if (live.size) clear(); return; }
      people(batches, Number(dt) || 0);
    },
    indoorFrame() { if (live.size) clear(); },
    dispose() { clear(); removeTargets(); art.dispose(); },
    /** For tests and the console. */
    _live: live, _use: use,
  };
}
