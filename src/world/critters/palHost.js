// @ts-check
// Critter friends in the world (palLaw.js has the rules, pals.js the character's own state). A world addon: on the
// outdoor people pass it walks the player's companion behind them, and every nearby player's whose look names one
// (`pa`, net/wire.js validLook), and pushes their billboards with the wild critters' pictures (critterArt.js). The
// player's own companion can be pointed at: a press feeds her one fresh food from the pack (experience toward her
// next level), Talk mode pats her, Info mode reads her blurb. Indoors and in dungeons it
// waits, and comes back to its friend's side outdoors. scenes/world.js creates it once and registers it.
// Card: tools/codex/cards/critter-friends.md.
import { addKitTargets, KIT_TARGET_PREFIX } from '../../bestiary/kitTargets.js';
import { RAY_DISTANCE, STATIC_NPC_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { professionName } from '../../net/professionLaw.js';
import { t } from '../../ui/textManager.js';
import { shownItemName } from '../../items/itemInfo.js';
import { CRITTER_ARCHIVE, NATIVE_PER_METRE, critterFrame, seenFromBehind, pickFood, takeOne } from './critterLaw.js';
import { critterRecord } from './critterArt.js';
import { CRITTER_TEXT, freshFood } from './critterHost.js';
import { PAL_CHEER_SECONDS, PAL_HELP, PAL_FOOD_XP, PAL_FAVOURITE_XP, PAL_LEVEL_MAX, isPalKind, palSpot, palStep, palYieldPct } from './palLaw.js';
import { onPalCheer, palOut, palLevel, palFeedXp } from './pals.js';

const KEY = `${KIT_TARGET_PREFIX}pal|me`;
const OWN = 'me';

export const PAL_TEXT = Object.freeze({
  yours: () => t('pal.yours', 'Your companion'),
  level: (/** @type {number} */ n) => t('pal.level', 'Level {n}', { n }),
  helps: (/** @type {string} */ kind, /** @type {number} */ level) => {
    const h = PAL_HELP[kind], pct = palYieldPct(level);
    if (!h?.profession) return t('pal.helpsNone', 'Here for the company');
    if (kind === 'dumpling') return t('pal.helpsBaskets', 'Foraging baskets +{pct}%', { pct });
    return t('pal.helps', '{trade} +{pct}%', { trade: professionName(h.profession), pct });
  },
  feed: () => t('pal.feed', 'Feed'),
  patted: (/** @type {string} */ name) => t('pal.patted', '{name} beams at you.', { name }),
  fed: (/** @type {string} */ name, /** @type {string} */ food) => t('pal.fed', '{name} happily eats the {food}.', { name, food }),
  loved: (/** @type {string} */ name, /** @type {string} */ food) => t('pal.loved', '{name} gobbles up the {food}. Her favourite!', { name, food }),
  grew: (/** @type {string} */ name, /** @type {number} */ n) => t('pal.grew', '{name} is now level {n}!', { name, n }),
});

/**
 * @typedef {{ kind: string, x: number, z: number, yaw: number, act: 'idle' | 'walk' | 'eat', anim: number, cheer: number,
 *   back: boolean, batch: any, at: number[] | null, aabb: { min: number[], max: number[] } }} Pal
 */

/**
 * @param {{
 *   renderer: any, art: any, ready: () => boolean, here: () => ({ x: number, z: number } | null),
 *   sceneOf: (nx: number, nz: number) => (number[] | null), worldOf: (scenePos: number[]) => ({ x: number, z: number } | null),
 *   peers: () => (Array<{ id: string, feet: number[] | null, pa?: string }> | null), hint: (text: string) => void,
 *   items?: () => any[], saved?: () => void, out?: () => (string | null),
 * }} w
 */
export function createPalHost(w) {
  const out = w.out ?? palOut;
  /** @type {Map<string, Pal>} */
  const live = new Map();

  function drop(/** @type {string} */ id) {
    const p = live.get(id);
    if (p?.batch) w.renderer?.destroyBillboardBatch?.(p.batch);
    live.delete(id);
  }
  function clear() { for (const id of [...live.keys()]) drop(id); }

  /** The companion of `id` beside its friend at `at` (world), made when new or changed. @param {string} id @param {string} kind @param {{ x: number, z: number }} at */
  function palOf(id, kind, at) {
    let p = live.get(id);
    if (p && p.kind !== kind) { drop(id); p = undefined; }
    if (!p) {
      const s = palSpot(at, { x: at.x - 1, z: at.z - 1 }, NATIVE_PER_METRE);
      p = { kind, x: s.x, z: s.z, yaw: 0, act: 'idle', anim: 0, cheer: 0, back: false, batch: null, at: null, aabb: { min: [0, 0, 0], max: [0, 0, 0] } };
      live.set(id, p);
    }
    return p;
  }

  /** @param {Pal} p @param {{ x: number, z: number }} friend @param {number} dt @param {number[] | null} eye @param {any[]} batches */
  function stepAndDraw(p, friend, dt, eye, batches) {
    p.anim += dt;
    if (p.cheer > 0) {
      p.cheer -= dt;
      p.act = 'eat';
    } else {
      const a = palStep(p, palSpot(friend, p, NATIVE_PER_METRE), dt, NATIVE_PER_METRE);
      const was = p.act;
      p.act = a === 'walk' ? 'walk' : 'idle';
      if (was !== p.act) p.anim = 0;
    }
    const at = w.sceneOf(p.x, p.z);
    p.at = at;
    if (!at) return;
    const size = w.art.size(p.kind);
    if (!size) return;
    p.back = p.act !== 'eat' && seenFromBehind(p.yaw, at, eye, p.back);
    const rec = critterRecord(p.kind, critterFrame(/** @type {any} */ (p)));
    if (!p.batch) { p.batch = w.renderer.createBillboardBatch(CRITTER_ARCHIVE, rec, { w: size.w, h: size.h }, [[0, 0, 0]]); p.batch.origin = [0, 0, 0]; }
    const b = p.batch;
    b.record = rec;
    b.origin[0] = at[0]; b.origin[1] = at[1]; b.origin[2] = at[2];
    if (b.bounds) b.bounds[3] = Math.hypot(size.w, size.h) * 0.5;
    const hw = size.w * 0.35;
    p.aabb.min[0] = at[0] - hw; p.aabb.min[1] = at[1]; p.aabb.min[2] = at[2] - hw;
    p.aabb.max[0] = at[0] + hw; p.aabb.max[1] = at[1] + size.h * 0.9; p.aabb.max[2] = at[2] + hw;
    batches.push(b);
  }

  /** @param {any[]} batches @param {number[] | null} eye @param {number} dt */
  function people(batches, eye, dt) {
    const step = Math.min(0.25, Math.max(0, dt));
    const seen = new Set();
    const mine = out(), here = w.here();
    if (mine && here) { seen.add(OWN); stepAndDraw(palOf(OWN, mine, here), here, step, eye, batches); }
    for (const peer of w.peers() ?? []) {
      if (!isPalKind(peer?.pa) || !peer.feet) continue;
      const at = w.worldOf(peer.feet);
      if (!at) continue;
      const id = `peer|${peer.id}`;
      seen.add(id);
      stepAndDraw(palOf(id, /** @type {string} */ (peer.pa), at), at, step, eye, batches);
    }
    for (const id of [...live.keys()]) if (!seen.has(id)) drop(id);
  }

  const offCheer = onPalCheer(() => { const p = live.get(OWN); if (p) { p.cheer = PAL_CHEER_SECONDS; p.anim = 0; } });

  /** @type {any[]} */
  const _targets = [];
  const removeTargets = addKitTargets({
    targets() {
      _targets.length = 0;
      const p = live.get(OWN);
      if (p?.batch && p.at && w.ready()) _targets.push({ key: KEY, aabb: p.aabb, distance: RAY_DISTANCE, reach: STATIC_NPC_ACTIVATION_DISTANCE });
      return _targets;
    },
    hoverName(key) {
      const p = key === KEY ? live.get(OWN) : null;
      if (!p) return null;
      const lv = palLevel(p.kind);
      return { title: CRITTER_TEXT.name(p.kind), subs: [`${PAL_TEXT.yours()}, ${PAL_TEXT.level(lv)}`, PAL_TEXT.helps(p.kind, lv)], actions: [{ id: 'feed', label: PAL_TEXT.feed() }] };
    },
    activate(key, mode) {
      const p = key === KEY ? live.get(OWN) : null;
      if (!p) return false;
      const name = CRITTER_TEXT.name(p.kind);
      if (mode === 'info') { w.hint(CRITTER_TEXT.blurb(p.kind)); return true; }
      p.cheer = PAL_CHEER_SECONDS; p.anim = 0;
      // Talk mode pats her; otherwise she takes one fresh food from the pack, and grows on it (palLaw PAL_FOOD_XP).
      const list = mode === 'talk' ? [] : (w.items?.() ?? []);
      const pick = pickFood(list, p.kind, freshFood);
      if (!pick.item || !takeOne(list, pick.item)) { w.hint(PAL_TEXT.patted(name)); return true; }
      w.saved?.();
      const liked = 'liked' in pick && pick.liked;
      const food = String(shownItemName(pick.item) ?? '').toLowerCase();
      const g = palFeedXp(p.kind, liked ? PAL_FAVOURITE_XP : PAL_FOOD_XP);
      const ate = liked ? PAL_TEXT.loved(name, food) : PAL_TEXT.fed(name, food);
      w.hint(g && g.after > g.before ? `${ate} ${PAL_TEXT.grew(name, Math.min(PAL_LEVEL_MAX, g.after))}` : ate);
      return true;
    },
  });

  return {
    /** @param {any[]} batches @param {any} _canvas @param {any} fr @param {number} dt */
    exteriorPeople(batches, _canvas, fr, dt) {
      if (!w.ready()) { if (live.size) clear(); return; }
      people(batches, fr?.mwv?.eye ?? null, Number(dt) || 0);
    },
    indoorFrame() { if (live.size) clear(); },
    dispose() { clear(); offCheer(); removeTargets(); },
    /** For tests and the console. */
    _live: live,
  };
}
