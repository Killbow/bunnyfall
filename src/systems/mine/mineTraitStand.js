// @ts-check
// BUNNYFALL (2026-12-12, mine traits batch B): A STOOD CAVERN'S TRAIT THINGS on the page - a Gassy cavern's pockets (a
// smell near one; a fire or shock spell in one, or an open torch carried into one, sets it off: the relay judges it and
// every page hurts its own player there), a Lava-veined cavern's vents (ringed on the floor, glowing before they surge,
// burning at the surge), an Abandoned dig's and an Orc-held cavern's piles (laid once per character per mine reset) and
// a Haunted cavern's ectoplasm on the dead. Where things stand is net/mine/mineHazards.js.
import { mineGasPockets, mineLavaVents, mineTraitPiles, lavaStage, MINE_GAS, MINE_LAVA } from '../../net/mine/mineHazards.js';
import { onSpellBurst } from '../../magic/spellBursts.js';
import { registerEnemyLootExtra } from '../../items/loot.js';
import { MOBILE_TYPES } from '../../characters/mobileTypes.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { LANTERN_TEMPLATE } from '../../player/playerTorch.js';
import { MINE_ART_ARCHIVE } from '../../world/mine/mineArt.js';
import { mineFloorRingModel } from '../../world/mine/mineDrillModel.js';
import { trs } from '../../world/mat4.js';
import { t } from '../../ui/textManager.js';

export const MINE_VENT_RECORD = 350;
const RING_R = 0.45;
const FIRE = 0, SHOCK = 3;
const ECTO_TYPES = new Set([MOBILE_TYPES.Ghost, MOBILE_TYPES.Wraith, MOBILE_TYPES.SkeletalWarrior, MOBILE_TYPES.Zombie, MOBILE_TYPES.Mummy]);
const ECTO = Object.freeze({ chance: 0.3, templateIndex: 39 });
const PILES_KEY = 'bf.mineTraitPiles', PILES_KEEP = 60;
const SMELL_PAST_M = 3, NEAR_Y_M = 4, TELL_NEAR_M = 8, TELL_QUIET_MS = 30000;
const GAS_GLOW = Object.freeze([0.55, 0.8, 0.3]), VENT_GLOW = Object.freeze([1, 0.38, 0.1]);

export const MINE_TRAIT_STAND_TEXT = Object.freeze({
  smell: () => t('mine.gasSmell', 'The air here stinks of rotten eggs. Open flame would be a bad idea.'),
  blast: () => t('mine.gasBlast', 'The gas goes up with a roar!'),
  ventTell: () => t('mine.ventTell', 'The floor glows red and hisses.'),
  burnt: () => t('mine.ventBurn', 'Magma spits up from the vent!'),
  pile: () => t('mine.minerPile', 'The remains of a miner who never came back up lie here.'),
  camp: () => t('mine.orcCamp', 'The orcs have made camp here, with a chest of their takings.'),
});

/** The pile keys this browser has laid already (one character's choice is enough: a pile is laid once per reset). */
function laidPiles() {
  try { const v = JSON.parse(globalThis.localStorage?.getItem(PILES_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; }
}
function markLaid(/** @type {string} */ key) {
  try { globalThis.localStorage?.setItem(PILES_KEY, JSON.stringify([...laidPiles().filter((k) => k !== key), key].slice(-PILES_KEEP))); } catch { /* storage off */ }
}

/**
 * @param {{ ctx: any, layout: any, k: import('../../net/mine/mineTraits.js').MineTraitK, renderer?: any, say: (x: string) => void,
 *   shake: (k: number) => void, send: (k: string, f?: any) => boolean, hurt: (share: number, dir: number[], kind: string) => void,
 *   sound?: (name: string) => void, now?: () => number, openFlame?: () => boolean }} deps
 */
export function createMineTraitStand({ ctx, layout, k, renderer = null, say, shake, send, hurt, sound = () => {}, now = () => Date.now(), openFlame = defaultOpenFlame }) {
  const pockets = k.hazard === 'gas' ? mineGasPockets(layout) : [];
  const vents = k.hazard === 'lava' ? mineLavaVents(layout) : [];
  const spent = new Set(), smelled = new Set(), asked = new Set();
  /** @type {number[]} */
  let feet = [];
  let tellAt = -Infinity;
  const burnt = new Set();
  const off = [];

  // where a spot's floor is: the plan's height, settled on the stood rock below (a shaped hall's floor is not flat)
  const settle = (/** @type {number[]} */ at) => {
    const d = ctx.collider?.raycast?.([at[0], at[1] + 2, at[2]], [0, -1, 0], 6);
    return Number.isFinite(d) ? [at[0], at[1] + 2 - d, at[2]] : at.slice();
  };
  for (const v of vents) v.at = settle(v.at);

  const pocketAt = (/** @type {number[]} */ p, pad = 0) => pockets.find((q) => !spent.has(`${q.s}:${q.c}`) && Math.abs(p[1] - q.at[1]) <= NEAR_Y_M && Math.hypot(p[0] - q.at[0], p[2] - q.at[2]) <= q.r + pad) ?? null;
  const blast = (/** @type {{ s: number, c: number }} */ q) => {
    const key = `${q.s}:${q.c}`;
    if (asked.has(key) || spent.has(key)) return;
    asked.add(key);
    send('blast', { s: q.s, c: q.c });
  };
  if (pockets.length) off.push(onSpellBurst((pos, el) => { if (el === FIRE || el === SHOCK) { const q = pocketAt(pos); if (q) blast(q); } }));

  if (k.ecto) {
    registerEnemyLootExtra('mine.ectoplasm', ({ items, rolls, mobileType }) => {
      if (ECTO_TYPES.has(mobileType) && rolls() < ECTO.chance) items.push({ group: 'CreatureIngredients1', templateIndex: ECTO.templateIndex });
    });
    off.push(() => registerEnemyLootExtra('mine.ectoplasm', null));
  }

  // the vents' rings, one mesh for them all
  if (vents.length && renderer?.createMesh) {
    try {
      const pic = { width: 1, height: 1, colors: new Uint8Array([255, 90, 20, 255]) };
      renderer.uploadTexture?.(MINE_ART_ARCHIVE, MINE_VENT_RECORD, pic);
      renderer.uploadEmissionTexture?.(MINE_ART_ARCHIVE, MINE_VENT_RECORD, pic, { white: true });
      const ring = mineFloorRingModel();
      const mesh = renderer.createMesh({ ...ring, subMeshes: ring.subMeshes.map((/** @type {any} */ s) => ({ ...s, textureRecord: MINE_VENT_RECORD })) });
      for (const v of vents) { const sc = v.r / RING_R; ctx.dynamicDraws?.push({ gpu: mesh, object: { matrix: trs(v.at[0], v.at[1], v.at[2], 0, 0, 0, sc, 1, sc) }, hidden: false, noShadow: true, texRemap: null }); }
      off.push(() => { try { renderer.destroyMesh?.(mesh); } catch { /* gone */ } });
    } catch (e) { console.warn('[mine] the vents', /** @type {any} */ (e)?.message ?? e); }
  }

  // the piles, laid once per character per reset
  const laid = new Set(laidPiles());
  for (const p of mineTraitPiles(layout)) {
    const key = `${layout.mineId}:${layout.reset}:${p.i}`;
    if (laid.has(key) || typeof ctx.layRemains !== 'function' || typeof ctx.rollLootPile !== 'function') continue;
    const items = [];
    for (let r = 0; r < p.rolls; r++) items.push(...(ctx.rollLootPile() ?? []));
    if (!items.length) continue;
    const at = settle([p.at[0] + 1.6, p.at[1], p.at[2] + 0.8]);
    if (ctx.layRemains(items, at, null, `mine:${key}`)) markLaid(key);
  }
  const pileNear = mineTraitPiles(layout).map((p) => ({ ...p, told: false }));

  return {
    /** The state's spent pockets (the relay's `blasts`). */
    state(/** @type {any} */ st) { for (const b of st?.blasts ?? []) spent.add(b); },
    /** The relay's events: a pocket went up. */
    heard(/** @type {string[]} */ ev) {
      for (const e of ev) {
        const m = /^blast:(\d+):(\d+)$/.exec(e);
        if (!m) continue;
        const q = pockets.find((x) => x.s === Number(m[1]) && x.c === Number(m[2]));
        spent.add(`${m[1]}:${m[2]}`);
        if (!q) continue;
        say(MINE_TRAIT_STAND_TEXT.blast());
        sound('collapse');
        const d = feet.length ? Math.hypot(feet[0] - q.at[0], feet[2] - q.at[2]) : Infinity;
        if (d <= q.r + MINE_GAS.reach && Math.abs(feet[1] - q.at[1]) <= NEAR_Y_M) {
          shake(1);
          hurt(MINE_GAS.hurt, [feet[0] - q.at[0], 0, feet[2] - q.at[2]], 'gas');
        } else shake(0.4);
      }
    },
    frame(/** @type {number[]} */ f) {
      feet = f;
      const q = pocketAt(f, SMELL_PAST_M);
      if (q) {
        const key = `${q.s}:${q.c}`;
        if (!smelled.has(key)) { smelled.add(key); say(MINE_TRAIT_STAND_TEXT.smell()); }
        if (openFlame() && pocketAt(f)) blast(q);
      }
      for (const p of pileNear) if (!p.told && Math.abs(f[1] - p.at[1]) <= NEAR_Y_M && Math.hypot(f[0] - p.at[0], f[2] - p.at[2]) <= 6) { p.told = true; say(p.kind === 'camp' ? MINE_TRAIT_STAND_TEXT.camp() : MINE_TRAIT_STAND_TEXT.pile()); }
      const t0 = now();
      for (let i = 0; i < vents.length; i++) {
        const v = vents[i], st = lavaStage(v, t0);
        if (st === 'calm') continue;
        const dy = Math.abs(f[1] - v.at[1]), d = Math.hypot(f[0] - v.at[0], f[2] - v.at[2]);
        if (st === 'tell' && d <= TELL_NEAR_M && dy <= NEAR_Y_M && t0 - tellAt >= TELL_QUIET_MS) { tellAt = t0; say(MINE_TRAIT_STAND_TEXT.ventTell()); }
        const cycle = `${i}:${Math.floor((t0 + v.phase) / MINE_LAVA.periodMs)}`;
        if (st === 'live' && d <= v.r && dy <= 2.5 && !burnt.has(cycle)) {
          burnt.add(cycle);
          if (burnt.size > 64) burnt.clear();
          say(MINE_TRAIT_STAND_TEXT.burnt());
          hurt(MINE_LAVA.hurt, [f[0] - v.at[0], 0, f[2] - v.at[2]], 'lava');
        }
      }
    },
    /** The glows near the eye: the pockets' faint green, the vents' red (brighter as they surge). */
    lights(/** @type {number[]} */ eye) {
      const out = [], t0 = now();
      for (const q of pockets) if (!spent.has(`${q.s}:${q.c}`) && Math.hypot(q.at[0] - eye[0], q.at[2] - eye[2]) <= 30) out.push({ x: q.at[0], y: q.at[1] + 1, z: q.at[2], range: q.r * 0.8, color: GAS_GLOW });
      for (const v of vents) {
        if (Math.hypot(v.at[0] - eye[0], v.at[2] - eye[2]) > 30) continue;
        const st = lavaStage(v, t0);
        out.push({ x: v.at[0], y: v.at[1] + 0.5, z: v.at[2], range: st === 'live' ? 9 : st === 'tell' ? 6 : 2.5, color: VENT_GLOW });
      }
      return out;
    },
    dispose() { for (const f of off.splice(0)) f(); },
  };
}

/** A lit torch is open flame; a lantern is not. */
function defaultOpenFlame() {
  const pe = /** @type {any} */ (playerEntity);
  return pe._torch?.range > 0 && pe.lightSource?.templateIndex !== LANTERN_TEMPLATE;
}
