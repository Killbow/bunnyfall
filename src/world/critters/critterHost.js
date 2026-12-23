// @ts-check
// Wilderness critters in the world (critterLaw.js has the rules). A world addon: on the outdoor people pass it keeps
// the critters of the cells around the player, moves them and pushes their billboards; through the kit's target
// registry (bestiary/kitTargets.js) each one can be pointed at and pressed to feed it. scenes/world.js creates it once
// and registers it. Card: tools/codex/cards/wild-critters.md.
import { contentOn } from '../../mods/contentOff.js';
import { addKitTargets, KIT_TARGET_PREFIX } from '../../bestiary/kitTargets.js';
import { RAY_DISTANCE, STATIC_NPC_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { worldMinutes } from '../worldTick.js';
import { isFood, foodStage, FOOD_STAGE } from '../../systems/survival/food.js';
import { FOODS as FORAGE_FOODS } from '../../professions/foragingLaw.js';
import { shownItemName } from '../../items/itemInfo.js';
import { t } from '../../ui/textManager.js';
import {
  ACTIVE_METRES, CRITTERS, CRITTER_ARCHIVE, NATIVE_PER_METRE, critterDayKey, critterFrame, critterOf, feedCritter, pickFood,
  seenFromBehind, spotsNear, stepCritter, takeOne,
} from './critterLaw.js';
import { createCritterArt, critterRecord } from './critterArt.js';
import { palTryRecruit, palTreats, palIsFriend } from './pals.js';
import { PAL_TREATS } from './palLaw.js';

const KEY = `${KIT_TARGET_PREFIX}critter|`;
const REFRESH_S = 1;
const KEEP_METRES = ACTIVE_METRES + 30;

export const CRITTER_TEXT = Object.freeze({
  feed: () => t('critter.feed', 'Feed'),
  hungry: () => t('critter.hungry', 'Looks hungry'),
  full: () => t('critter.full', 'Fed and content'),
  ate: (/** @type {string} */ name, /** @type {string} */ food) => t('critter.ate', '{name} munches the {food} happily.', { name, food }),
  loved: (/** @type {string} */ name, /** @type {string} */ food) => t('critter.loved', '{name} gobbles up the {food}. It\'s clearly a favourite!', { name, food }),
  already: (/** @type {string} */ name) => t('critter.already', '{name} is already full.', { name }),
  nothing: (/** @type {string} */ name) => t('critter.nothing', '{name} sniffs at your hands hopefully, but you have no food to give.', { name }),
  spoiled: (/** @type {string} */ name) => t('critter.spoiled', '{name} sniffs your food and turns away. It\'s gone off.', { name }),
  give: (/** @type {string} */ treat) => t('critter.give', 'Give the {treat}', { treat }),
  befriended: (/** @type {string} */ name, /** @type {string} */ treat) => t('critter.befriended', '{name} devours the {treat}, then takes your hand. She wants to come along with you!', { name, treat }),
  treat: (/** @type {string} */ kind) => PAL_TREAT_NAMES[kind]?.() ?? PAL_TREATS[kind]?.name ?? kind,
  name: (/** @type {string} */ kind) => CRITTER_NAMES[kind]?.() ?? CRITTERS[kind]?.name ?? kind,
  blurb: (/** @type {string} */ kind) => CRITTER_BLURBS[kind]?.() ?? CRITTERS[kind]?.blurb ?? '',
});
/** @type {Readonly<Record<string, () => string>>} */
const CRITTER_NAMES = Object.freeze({
  mosscap: () => t('critter.name.mosscap', 'Mosscap'), puddle: () => t('critter.name.puddle', 'Puddle'),
  wooly: () => t('critter.name.wooly', 'Wooly'), fledge: () => t('critter.name.fledge', 'Fledge'),
  dumpling: () => t('critter.name.dumpling', 'Dumpling'), tritail: () => t('critter.name.tritail', 'Tritail'),
  puddling: () => t('critter.name.puddling', 'Puddling'),
});
/** @type {Readonly<Record<string, () => string>>} */
const PAL_TREAT_NAMES = Object.freeze({
  mosscap: () => t('pal.treat.mosscap', 'Mushroom Pie'), puddle: () => t('pal.treat.puddle', 'Smoked Fish Supper'),
  wooly: () => t('pal.treat.wooly', 'Oat Cake'), fledge: () => t('pal.treat.fledge', 'Candied Apples'),
  dumpling: () => t('pal.treat.dumpling', 'Seed Cake'), tritail: () => t('pal.treat.tritail', 'Meat Pie'),
  puddling: () => t('pal.treat.puddling', 'Honey Pudding'),
});
/** @type {Readonly<Record<string, () => string>>} */
const CRITTER_BLURBS = Object.freeze({
  mosscap: () => t('critter.blurb.mosscap', 'A shy forest girl with a mushroom cap.'),
  puddle: () => t('critter.blurb.puddle', 'A girl made of clear water, humming to herself.'),
  wooly: () => t('critter.blurb.wooly', 'A sleepy sheep girl in a cloud of wool.'),
  fledge: () => t('critter.blurb.fledge', 'A harpy girl, more feathers than sense.'),
  dumpling: () => t('critter.blurb.dumpling', 'A round little bird that waddles more than it flies.'),
  tritail: () => t('critter.blurb.tritail', 'A three-tailed fox cat, watching you closely.'),
  puddling: () => t('critter.blurb.puddling', 'A wobbly pudding slime. It smells of caramel.'),
});

const carriesTreat = (/** @type {string} */ kind) => !palIsFriend(kind) && palTreats().some((x) => x.kind === kind);

/** Fresh food is true, spoiled food false, anything else null. @param {any} item */
export function freshFood(item) {
  if (isFood(item)) return foodStage(item) < FOOD_STAGE.Rotten;
  if (item && Object.prototype.hasOwnProperty.call(FORAGE_FOODS, item.templateIndex)) return true;
  return null;
}

/**
 * @param {{
 *   renderer: any, ready: () => boolean, here: () => ({ x: number, z: number } | null),
 *   sceneOf: (nx: number, nz: number) => (number[] | null), inTown: (scenePos: number[]) => boolean,
 *   wet: (nx: number, nz: number, groundY: number) => boolean, items: () => any[], saved: () => void, hint: (text: string) => void,
 *   day?: () => number, on?: () => boolean, art?: any,
 * }} w
 */
export function createCritters(w) {
  const on = w.on ?? (() => contentOn('critters'));
  const day = w.day ?? (() => Math.floor(worldMinutes() / 1440));
  const art = w.art ?? createCritterArt({ renderer: w.renderer });
  /** @type {Map<string, { c: import('./critterLaw.js').Critter, batch: any, at: number[] | null, aabb: { min: number[], max: number[] } }>} */
  const live = new Map();
  /** Critters fed today (critterDayKey). */
  const fed = new Set();
  /** Critters that left their spot today to come along as a friend (critterDayKey). */
  const gone = new Set();
  let refresh = 0;

  /** @param {number} nx @param {number} nz */
  function walkable(nx, nz) {
    const p = w.sceneOf(nx, nz);
    if (!p || !Number.isFinite(p[1])) return false;
    return !w.inTown(p) && !w.wet(nx, nz, p[1]);
  }
  function drop(/** @type {string} */ cell) {
    const e = live.get(cell);
    if (e?.batch) w.renderer?.destroyBillboardBatch?.(e.batch);
    live.delete(cell);
  }
  function clear() { for (const cell of [...live.keys()]) drop(cell); }

  function restock(here) {
    const d = day();
    for (const s of spotsNear(here, d)) {
      if (live.has(s.cell) || gone.has(`${s.cell}@${s.day}`) || !walkable(s.x, s.z)) continue;
      live.set(s.cell, { c: critterOf(s), batch: null, at: null, aabb: { min: [0, 0, 0], max: [0, 0, 0] } });
    }
    const keep = KEEP_METRES * NATIVE_PER_METRE;
    for (const [cell, e] of live) if (Math.hypot(e.c.x - here.x, e.c.z - here.z) > keep) drop(cell);
    if (fed.size > 256) fed.clear();
    if (gone.size > 64) gone.clear();
  }

  /** @param {any[]} batches @param {number[] | null} eye @param {number} dt */
  function people(batches, eye, dt) {
    const here = w.here();
    if (!here) return;
    refresh -= dt;
    if (refresh <= 0) { refresh = REFRESH_S; restock(here); }
    const step = Math.min(0.25, Math.max(0, dt));
    for (const e of live.values()) {
      const c = e.c;
      stepCritter(c, step, { player: here, walkable });
      const p = w.sceneOf(c.x, c.z);
      e.at = p;
      if (!p) continue;
      c.back = c.act !== 'eat' && seenFromBehind(c.yaw, p, eye, c.back);
      const size = art.size(c.kind);
      if (!size) continue;
      const rec = critterRecord(c.kind, critterFrame(c));
      if (!e.batch) { e.batch = w.renderer.createBillboardBatch(CRITTER_ARCHIVE, rec, { w: size.w, h: size.h }, [[0, 0, 0]]); e.batch.origin = [0, 0, 0]; }
      const b = e.batch;
      b.record = rec;
      b.origin[0] = p[0]; b.origin[1] = p[1]; b.origin[2] = p[2];
      if (b.bounds) b.bounds[3] = Math.hypot(size.w, size.h) * 0.5;
      const hw = size.w * 0.35;
      e.aabb.min[0] = p[0] - hw; e.aabb.min[1] = p[1]; e.aabb.min[2] = p[2] - hw;
      e.aabb.max[0] = p[0] + hw; e.aabb.max[1] = p[1] + size.h * 0.9; e.aabb.max[2] = p[2] + hw;
      batches.push(b);
    }
  }

  const ofKey = (/** @type {string} */ key) => (typeof key === 'string' && key.startsWith(KEY) ? live.get(key.slice(KEY.length)) ?? null : null);
  /** @type {any[]} */
  const _targets = [];
  const removeTargets = addKitTargets({
    targets() {
      _targets.length = 0;
      if (!on() || !w.ready()) return _targets;
      for (const [cell, e] of live) if (e.batch && e.at) _targets.push({ key: `${KEY}${cell}`, aabb: e.aabb, distance: RAY_DISTANCE, reach: STATIC_NPC_ACTIVATION_DISTANCE });
      return _targets;
    },
    hoverName(key) {
      const e = ofKey(key);
      if (!e) return null;
      const full = fed.has(critterDayKey(e.c));
      if (carriesTreat(e.c.kind)) return { title: CRITTER_TEXT.name(e.c.kind), subs: [CRITTER_TEXT.hungry()], actions: [{ id: 'feed', label: CRITTER_TEXT.give(CRITTER_TEXT.treat(e.c.kind)) }] };
      return { title: CRITTER_TEXT.name(e.c.kind), subs: [full ? CRITTER_TEXT.full() : CRITTER_TEXT.hungry()], actions: full ? [] : [{ id: 'feed', label: CRITTER_TEXT.feed() }] };
    },
    activate(key, mode) {
      const e = ofKey(key);
      if (!e) return false;
      const c = e.c, name = CRITTER_TEXT.name(c.kind);
      if (mode === 'info') { w.hint(CRITTER_TEXT.blurb(c.kind)); return true; }
      // Her treat, traded at a Company farm, wins her over whatever else she ate today: she leaves her spot for the
      // day to walk beside the player (pals.js, palHost.js).
      if (palTryRecruit(c.kind).befriended) {
        gone.add(critterDayKey(c)); drop(c.cell);
        w.saved();
        w.hint(CRITTER_TEXT.befriended(name, CRITTER_TEXT.treat(c.kind).toLowerCase()));
        return true;
      }
      if (fed.has(critterDayKey(c))) { w.hint(CRITTER_TEXT.already(name)); return true; }
      const list = w.items() ?? [];
      const pick = pickFood(list, c.kind, freshFood);
      if (!pick.item) { w.hint('spoiled' in pick && pick.spoiled ? CRITTER_TEXT.spoiled(name) : CRITTER_TEXT.nothing(name)); return true; }
      const food = String(shownItemName(pick.item) ?? '').toLowerCase();
      if (!takeOne(list, pick.item)) return true;
      w.saved();
      fed.add(critterDayKey(c));
      feedCritter(c);
      w.hint('liked' in pick && pick.liked ? CRITTER_TEXT.loved(name, food) : CRITTER_TEXT.ate(name, food));
      return true;
    },
  });

  return {
    /** @param {any[]} batches @param {any} _canvas @param {any} fr @param {number} dt */
    exteriorPeople(batches, _canvas, fr, dt) {
      if (!on() || !w.ready()) { if (live.size) clear(); return; }
      people(batches, fr?.mwv?.eye ?? null, Number(dt) || 0);
    },
    indoorFrame() { if (live.size) clear(); },
    dispose() { clear(); removeTargets(); art.dispose(); },
    /** For tests and the console. */
    _live: live, _fed: fed,
  };
}
