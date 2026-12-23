// @ts-check
// Commune with Nature: Moonpetal, a talking flower who walks beside the caster for the spell's length. Every few
// seconds she says one thing: which way the nearest creature is, whether undead or animals are about, or (outdoors)
// where the nearest grove stands. Kept company without fire, she teaches one nature spell a day. Numbers: FLOWER.
import { playerDoor } from '../../player/playerDoor.js';
import { NEARBY, enemyGroupOf } from '../../world/nearbyObjects.js';
import { t } from '../../ui/textManager.js';
import { ART, FLOWER } from './druidIds.js';
import { DW, druidFlat, druidFx, druidSay, groundUnder } from './druidWorld.js';

/** Stock spells (SPELLS.STD index) she can teach, first missing first: Tame, Cure Poison, Heal, Water Breathing,
 * Slowfalling, Jumping, Free Action, Troll's Blood, Resist Poison, Cure Disease. */
export const FLOWER_TEACHES = Object.freeze([99, 15, 64, 42, 37, 38, 10, 24, 26, 61]);

export const FLOWER_TEXT = Object.freeze({
  hello: () => t('druid.flower.hello', 'Hello, friend! I\'m Moonpetal. I\'ll walk with you for a little while.'),
  none: () => t('druid.flower.none', 'It\'s quiet. I can\'t feel any creatures nearby.'),
  nearest: (/** @type {string} */ dir, /** @type {number} */ m) => t('druid.flower.nearest', 'The closest creature is {dir}, about {m} metres away.', { dir, m }),
  kinds: (/** @type {number} */ u, /** @type {number} */ a) => (u || a
    ? t('druid.flower.kinds', 'I can feel {u} undead and {a} animals about.', { u, a })
    : t('druid.flower.noKinds', 'Nothing undead walks here, and there are no animals about.')),
  grove: (/** @type {string} */ dir, /** @type {string} */ far) => t('druid.flower.grove', 'The nearest grove is {dir}, about {far} away.', { dir, far }),
  teach: (/** @type {string} */ spell) => t('druid.flower.teach', 'You\'ve been so kind to me. Here, let me teach you {spell}.', { spell }),
  knowsAll: () => t('druid.flower.knowsAll', 'I\'d teach you something, but you already know every spell I do.'),
  burned: () => t('druid.flower.burned', 'Fire! You know flowers hate fire. I\'m going home.'),
  bye: () => t('druid.flower.bye', 'I have to go back into the earth now. Goodbye!'),
  ahead: () => t('druid.dir.ahead', 'ahead of you'), behind: () => t('druid.dir.behind', 'behind you'),
  left: () => t('druid.dir.left', 'to your left'), right: () => t('druid.dir.right', 'to your right'),
  below: () => t('druid.dir.below', 'below you'), above: () => t('druid.dir.above', 'above you'),
  metres: (/** @type {number} */ n) => t('druid.far.metres', '{n} metres', { n }),
  km: (/** @type {string} */ n) => t('druid.far.km', '{n} km', { n }),
});

/** Which way a point lies from the player facing `fwd`, in words (pure). @param {number[]} from @param {number[]} to @param {number[] | null} fwd */
export function wayTo(from, to, fwd) {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2], flat = Math.hypot(dx, dz);
  if (flat < 4 && Math.abs(dy) > 3) return dy < 0 ? FLOWER_TEXT.below() : FLOWER_TEXT.above();
  const fx = fwd?.[0] ?? 0, fz = fwd?.[2] ?? 1, fl = Math.hypot(fx, fz) || 1;
  const ux = fx / fl, uz = fz / fl;
  const along = (dx * ux + dz * uz) / (flat || 1), side = (dx * uz - dz * ux) / (flat || 1);
  if (along > 0.7) return FLOWER_TEXT.ahead();
  if (along < -0.7) return FLOWER_TEXT.behind();
  return side > 0 ? FLOWER_TEXT.right() : FLOWER_TEXT.left();
}

/** What she senses among the foes (pure). @param {any[]} foes @param {number[]} feet */
export function senseFoes(foes, feet) {
  let undead = 0, animals = 0, nearest = null, best = Infinity;
  for (const f of foes ?? []) {
    const p = f?.ai?.feet;
    if (!p || f.dead) continue;
    const d = Math.hypot(p[0] - feet[0], p[1] - feet[1], p[2] - feet[2]);
    if (d > FLOWER.senseMetres) continue;
    const g = enemyGroupOf(f.entity?.mobileType ?? -1);
    if (g === NEARBY.Undead) undead++;
    else if (g === NEARBY.Animal) animals++;
    if (d < best) { best = d; nearest = p; }
  }
  return { undead, animals, nearest, metres: Number.isFinite(best) ? Math.round(best) : null };
}

/** @type {null | (() => ({ at: number[], metres: number } | null))} */
let _groveFinder = null;
/** The grove host tells her where the nearest grove is (outdoors only). */
export function setGroveFinder(/** @type {typeof _groveFinder} */ fn) { _groveFinder = typeof fn === 'function' ? fn : null; }

const F = { taughtDay: -1 };
export const flowerSave = () => ({ taughtDay: F.taughtDay });
export function flowerRestore(/** @type {any} */ r) { F.taughtDay = Number.isInteger(r?.taughtDay) ? r.taughtDay : -1; }

function retireFlower(/** @type {string} */ line) {
  const f = DW.flower;
  if (!f) return;
  f.flat?.retire?.();
  druidFx('seal-burst', f.at, { ground: f.at[1], r: 1, material: 'leaf' });
  DW.flower = null;
  if (line) druidSay(line);
}
DW.onClear.push(() => { DW.flower?.flat?.retire?.(); DW.flower = null; });

/** She grows beside the caster. @param {number[]} feet @param {number[] | null} fwd */
export function growFlower(feet, fwd) {
  retireFlower('');
  const fx = fwd?.[0] ?? 0, fz = fwd?.[2] ?? 1, fl = Math.hypot(fx, fz) || 1;
  const at = [feet[0] + (fz / fl) * 1.4 + (fx / fl) * 0.8, feet[1], feet[2] - (fx / fl) * 1.4 + (fz / fl) * 0.8];
  at[1] = groundUnder([at[0], feet[1] + 1, at[2]], 4) ?? feet[1];
  DW.flower = { at, born: DW.clock, until: DW.clock + FLOWER.seconds, next: DW.clock + 3, said: 0, kind: 0, flat: druidFlat(ART.flower, at, FLOWER.scale) };
  druidFx('seal-burst', at, { ground: at[1], r: 1.2, material: 'leaf' });
  druidSay(FLOWER_TEXT.hello());
  return DW.flower;
}
export const flowerOut = () => !!DW.flower;

/** A fire spell cast near her sends her home. */
export function flowerSeesFire() { if (DW.flower) retireFlower(FLOWER_TEXT.burned()); }

/**
 * @param {number} dt
 * @param {{ feet: number[] | null, fwd: number[] | null, day: number, outdoors: boolean, teach: (index: number) => string | null }} o
 */
export function flowerStep(dt, o) {
  const f = DW.flower;
  if (!f || !o.feet) return;
  if (DW.clock >= f.until) { retireFlower(FLOWER_TEXT.bye()); return; }
  const feet = o.feet;
  const dx = feet[0] - f.at[0], dz = feet[2] - f.at[2], d = Math.hypot(dx, dz);
  if (d > FLOWER.lost) { f.at[0] = feet[0] + 1; f.at[2] = feet[2] + 1; f.at[1] = groundUnder([f.at[0], feet[1] + 1, f.at[2]], 4) ?? feet[1]; }
  else if (d > FLOWER.follow) {
    const step = Math.min(d - FLOWER.follow, FLOWER.speed * dt);
    f.at[0] += (dx / d) * step; f.at[2] += (dz / d) * step;
    f.at[1] = groundUnder([f.at[0], Math.max(f.at[1], feet[1]) + 1, f.at[2]], 4) ?? feet[1];
  }
  const size = f.flat?.size?.();
  const bob = Math.abs(Math.sin((DW.clock - f.born) * 3)) * (d > FLOWER.follow ? 0.12 : 0.03);
  f.flat?.move?.([f.at[0], f.at[1] + (size ? size.h / 2 : 0.5) + bob, f.at[2]]);
  if (d < FLOWER.nearS) f.kind += dt;
  if (f.kind >= FLOWER.teachAfterS && F.taughtDay !== o.day) {
    F.taughtDay = o.day;
    let taught = null;
    for (const idx of FLOWER_TEACHES) { taught = o.teach(idx); if (taught) break; }
    druidSay(taught ? FLOWER_TEXT.teach(taught) : FLOWER_TEXT.knowsAll());
    f.next = DW.clock + FLOWER.talkEveryS;
    return;
  }
  if (DW.clock < f.next) return;
  f.next = DW.clock + FLOWER.talkEveryS;
  druidSay(flowerLine(f.said++, feet, o.fwd, o.outdoors));
}

/** Her n-th remark. @param {number} n @param {number[]} feet @param {number[] | null} fwd @param {boolean} outdoors */
function flowerLine(n, feet, fwd, outdoors) {
  const s = senseFoes(playerDoor()?.foes?.() ?? [], feet);
  const grove = outdoors ? _groveFinder?.() ?? null : null;
  const turn = n % (grove ? 3 : 2);
  if (turn === 2 && grove) {
    const far = grove.metres >= 1000 ? FLOWER_TEXT.km((grove.metres / 1000).toFixed(1)) : FLOWER_TEXT.metres(Math.round(grove.metres));
    return FLOWER_TEXT.grove(wayTo(feet, grove.at, fwd), far);
  }
  if (turn === 1) return FLOWER_TEXT.kinds(s.undead, s.animals);
  return s.nearest ? FLOWER_TEXT.nearest(wayTo(feet, s.nearest, fwd), s.metres ?? 0) : FLOWER_TEXT.none();
}
