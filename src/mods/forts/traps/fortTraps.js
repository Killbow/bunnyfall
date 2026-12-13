// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 5, the world's trap host: a world addon (exteriorSim, exteriorDraw) that gives each
// fort with trap records (world/forts/fortTrapBuild.js) its own small Dungeon Systems host while a player stands within
// FORT_NEAR of it, as the ballistas do (people/fortBallistas.js), and drops it past FORT_FAR. The parts are
// fortTrapParts.js's; the rules fortTrapLaw.js's.
//
// What it adds on top of Dungeon Systems: the notice and disarm layer (a hidden plate within DETECT_RANGE is rolled once
// a visit against Stealth and Luck; a noticed one is named on hover, described in Info mode and disarmed in Steal mode
// with Lockpicking, the Dungeon Traps rules), and the memory: a fort's Dungeon Systems records are saved in the
// 'fortsofdaggerfall.traps' book and kept for REARM_DAYS, its broken ladders for LADDER_REPAIR_DAYS.
// Garrisons do not set off plates (fortTrapLaw.js says why). Keys are 'ds:ft<mapId>:<n>', so two forts' hosts and the
// ballistas' never share one in the exterior collider.
import { createDungeonSystemsHost } from '../../dungeonSystems/dsHost.js';
import { hurtPlayer } from '../../../characters/playerEntity.js';
import { flashPlayerDamage } from '../../../ui/damageFlash.js';
import { registerModSaveData } from '../../../saves/modSaveData.js';
import { skillValue, SKILLS } from '../../../characters/skills.js';
import { liveStat } from '../../../characters/statMods.js';
import { RAY_DISTANCE } from '../../../player/activate.js';
import { FORT_NEAR, FORT_FAR } from '../people/fortGarrison.js';
import { anyFortTraps } from './fortTrapSettings.js';
import { buildFortTraps } from './fortTrapParts.js';
import { trapRecordsFor, ladderStillBroken, openingRecords, noticed, disarmResult, DETECT_RANGE } from './fortTrapLaw.js';

export const FORT_TRAPS_SAVE = 'fortsofdaggerfall.traps';
const TICK = 0.25, KEY = /^ftrap:(\d+):(.+)$/;

/** @type {{ forts: Record<string, { day: number, recs: any, ladders: Record<string, number> }> }} */
let book = { forts: {} };
registerModSaveData(FORT_TRAPS_SAVE, {
  newSaveData: () => ({ forts: {} }),
  getSaveData: () => JSON.parse(JSON.stringify(book)),
  restoreSaveData: (r) => {
    book = { forts: {} };
    for (const [k, s] of Object.entries(r?.forts ?? {}).slice(0, 512)) {
      if (!/^\d{1,10}$/.test(k) || !s || typeof s !== 'object' || !Number.isSafeInteger(s.day)) continue;
      const recs = s.recs && typeof s.recs === 'object' && !Array.isArray(s.recs) ? s.recs : {};
      if (JSON.stringify(recs).length > 32768) continue;
      book.forts[k] = { day: s.day, recs, ladders: Object.fromEntries(Object.entries(s.ladders ?? {}).filter(([i, d]) => /^\d{1,3}$/.test(i) && Number.isSafeInteger(d)).slice(0, 64)) };
    }
  },
});

/**
 * @param {{ renderer: any, audio?: any, collider: () => any, entity: any, level: () => number, say: (text: string) => void,
 *   foes: () => any[], damageFoe: (f: any, n: number, at: number[]) => void, player: () => any, records: () => any[],
 *   translation: (px: number, py: number) => number[], feet: () => number[], ready: () => boolean, day: () => number,
 *   saved?: () => void, seed?: (items: any[], at: number[], key: string) => void }} w
 */
export function createFortTraps(w) {
  /** @type {Map<number, any>} */
  const forts = new Map();
  let acc = 0;
  const originOf = (/** @type {any} */ rec) => { const t = w.translation(rec.site.px, rec.site.py); return [t[0] + rec.origin[0], t[1] + rec.origin[1], t[2] + rec.origin[2]]; };

  function open(/** @type {any} */ rec) {
    const id = rec.site.mapId >>> 0;
    const f = { id, rec, host: /** @type {any} */ (null), draws: /** @type {any[]} */ ([]), made: /** @type {number[]|null} */ (null), hidden: /** @type {any[]} */ ([]), boards: /** @type {any} */ (null),
      rolled: new Set(), seen: new Set(), step: /** @type {any} */ (null) };
    const build = () => {
      f.draws = [];
      f.host = createDungeonSystemsHost({
        renderer: w.renderer, audio: w.audio, collider: w.collider, dynamicDraws: f.draws, entity: w.entity, level: w.level,
        hurt: (n) => { hurtPlayer(w.entity, n); flashPlayerDamage(n); },
        heal: (n) => { w.entity.health = Math.min(w.entity.maxHealth, w.entity.health + n); },
        say: (l) => w.say(l), message: (t) => w.say(String(t)), foes: w.foes, damageFoe: w.damageFoe, place: () => {}, made: true,
        send: () => { remember(f); return true; }, keyPrefix: `ds:ft${id}:`,
      });
      if (!f.host) return;
      f.host.systems.enemiesTrigger = false;
      const o = originOf(rec); f.made = o;
      const session = f.host.systems.open(`fort-traps:${id}`, openingRecords(book.forts[id], w.day()));
      const root = session.node('Fort traps').at(o[0], o[1], o[2]);
      const env = f.host.env;
      const built = buildFortTraps({
        session, root, env, systems: f.host.systems, level: w.level, mapId: id, say: (t) => w.say(t), seed: w.seed,
        hurt: (n) => env.hurtPlayer(n),
        broke: (i) => { const b = keep(f); b.ladders[i] = w.day(); w.saved?.(); },
      }, rec.traps);
      f.hidden = built.hidden;
      f.boards = built.boards;
      f.step = f.host.wrapUpdate(() => {});
    };
    build();
    f.rebuild = () => { remember(f); f.host?.dispose(); f.host = null; build(); };
    forts.set(id, f);
    return f;
  }
  /** The fort's book entry: its day is when it was first sprung since it was last armed. */
  const keep = (/** @type {any} */ f) => {
    const today = w.day(), old = book.forts[f.id];
    if (!old || !trapRecordsFor(old, today)) book.forts[f.id] = { day: today, recs: {}, ladders: ladderStillBroken(old?.ladders, today) };
    return book.forts[f.id];
  };
  function remember(/** @type {any} */ f) {
    const s = f.host?.systems.session(`fort-traps:${f.id}`);
    if (!s) return;
    const b = keep(f);
    b.recs = s.snapshot();
    w.saved?.();
  }
  function close(/** @type {any} */ f) { f.host?.dispose(); f.host = null; f.draws = []; forts.delete(f.id); }

  /** Rolls each hidden plate in range once a visit. */
  function look(/** @type {any} */ f) {
    const p = w.feet(), e = w.entity, sneaking = !!w.player()?.isSneaking;
    for (const h of f.hidden) {
      if (f.rolled.has(h.rid) || h.used()) continue;
      const at = h.at(), d = Math.hypot(at[0] - p[0], at[1] - p[1], at[2] - p[2]);
      if (d > DETECT_RANGE) continue;
      f.rolled.add(h.rid);
      if (noticed(d, skillValue(e, SKILLS.Stealth), liveStat(e, 'luck'), sneaking, 1 + Math.floor(Math.random() * 100))) {
        f.seen.add(h.rid);
        w.say(`You notice a ${h.name.toLowerCase()}.`);
      }
    }
  }
  const hiddenOf = (/** @type {any} */ key) => {
    const m = KEY.exec(String(key)), f = m && forts.get(+m[1]);
    return f ? { f, h: f.hidden.find((/** @type {any} */ x) => x.rid === m[2]) } : null;
  };

  return {
    exteriorSim(/** @type {number} */ _now, /** @type {number} */ dt) {
      if (!anyFortTraps()) { for (const f of [...forts.values()]) close(f); return; }
      if (!w.ready()) return;
      for (const f of forts.values()) {
        if (!f.host) continue;
        const o = originOf(f.rec);
        if (f.made && Math.hypot(o[0] - f.made[0], o[1] - f.made[1], o[2] - f.made[2]) > 0.01) f.rebuild();
        f.step?.(dt, w.player());
      }
      acc += dt;
      if (acc < TICK) return;
      acc = 0;
      const feet = w.feet(), live = new Set();
      for (const rec of w.records()) {
        if (!rec.traps?.length) continue;
        const id = rec.site.mapId >>> 0, o = originOf(rec), far = Math.hypot(o[0] - feet[0], o[2] - feet[2]);
        let f = forts.get(id);
        if (f && (f.rec !== rec || far > FORT_FAR)) { close(f); f = undefined; }
        if (!f && far <= FORT_NEAR) f = open(rec);
        if (!f) continue;
        live.add(id);
        look(f);
      }
      for (const f of [...forts.values()]) if (!live.has(f.id)) close(f);
    },
    exteriorDraw(/** @type {any} */ renderer) { for (const f of forts.values()) for (const d of f.draws) if (!d.hidden) renderer.drawMesh(d.gpu, d.object.matrix); },
    /** Every mechanism's use target, and the noticed plates (a box over each). */
    targets() {
      const out = [];
      for (const f of forts.values()) {
        if (!f.host) continue;
        out.push(...f.host.targets());
        for (const h of f.hidden) {
          if (!f.seen.has(h.rid) || h.used()) continue;
          const c = h.at();
          out.push({ key: `ftrap:${f.id}:${h.rid}`, aabb: { min: [c[0] - h.half[0], c[1] - 0.05, c[2] - h.half[2]], max: [c[0] + h.half[0], c[1] + h.half[1], c[2] + h.half[2]] }, distance: RAY_DISTANCE, reach: 2.5, noSurface: true });
        }
      }
      return out;
    },
    /** A press: a noticed plate (Steal disarms, Info describes, Grab warns), else a mechanism. */
    activate(/** @type {any} */ key, mode = 'grab') {
      const hit = hiddenOf(key);
      if (hit?.h) {
        const { h } = hit;
        if (mode === 'info') { w.say(h.text); return true; }
        if (mode !== 'steal') { w.say('Better not step on it. In Steal mode you could try to jam it.'); return true; }
        const r = disarmResult(skillValue(w.entity, SKILLS.Lockpicking), 1 + Math.floor(Math.random() * 100));
        if (r === 'disarmed') { h.disarm(); remember(hit.f); w.say(`You jam the ${h.name.toLowerCase()}. It is safe now.`); }
        else if (r === 'triggered') { w.say('Click.'); h.fire(); }
        else w.say('You cannot find how to jam it.');
        return true;
      }
      for (const f of forts.values()) if (f.host?.use(key, mode)) return true;
      return false;
    },
    hoverName(/** @type {any} */ key) {
      const hit = hiddenOf(key);
      if (hit?.h) return { title: hit.h.name };
      for (const f of forts.values()) { const n = f.host?.hoverName(key); if (n) return { title: n }; }
      return null;
    },
    /** The probe: each open fort's traps. */
    state: () => [...forts.values()].map((f) => ({ fort: f.rec.site.name, id: f.id, draws: f.draws.length, kinds: f.rec.traps.map((/** @type {any} */ t) => t.kind),
      hidden: f.hidden.map((/** @type {any} */ h) => ({ rid: h.rid, name: h.name, at: h.at(), seen: f.seen.has(h.rid), used: h.used() })) })),
    /** Notices every hidden plate of the open forts (the probe). */
    reveal() { for (const f of forts.values()) for (const h of f.hidden) f.seen.add(h.rid); },
    /** True while a fort's boards still bar its way down (the dungeon door asks). */
    barred(/** @type {number} */ mapId) {
      const f = forts.get(mapId >>> 0), s = f?.host?.systems.session(`fort-traps:${f.id}`);
      if (!s || !f.rec.traps.some((/** @type {any} */ t) => t.kind === 'boards')) return false;
      return !(s.record('cellar-boards').breakable?.remaining === 0);
    },
    /** A swing that met no foe outside: the first piece of an open fort's along the look within reach takes the blow
     *  (the dungeon's own rule, dungeonContext.js), so planks, handles and ladders break above ground as below. */
    strike(/** @type {number[]} */ eye, /** @type {number[]} */ dir) {
      for (const f of forts.values()) if (f.host?.strike(eye, dir)) return true;
      return false;
    },
    /** A blow at a fort's boarded way down lands on its boards (the C#'s boards stand in front of the door, so a weapon
     *  meets them first). True when there were boards to take it. */
    strikeBoards(/** @type {number} */ mapId) {
      const b = forts.get(mapId >>> 0)?.boards;
      if (!b || b.isBroken) return false;
      b.damage(1);
      return true;
    },
    /** A click at a fort's boarded way down is the boards' (Grab pries, Steal draws the nails, Info describes). */
    useBoards(/** @type {number} */ mapId, mode = 'grab') {
      const f = forts.get(mapId >>> 0), b = f?.boards;
      if (!b || b.isBroken) return false;
      return !!f.host?.use(b.node.key, mode);
    },
    reset() { for (const f of [...forts.values()]) close(f); },
    dispose() { for (const f of [...forts.values()]) close(f); },
  };
}
