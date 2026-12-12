// @ts-check
// Afterimages: the short blade guard. Short blade abilities that used to grant a share-of-health shield (Battle Prayer,
// Shared Resolve, Hundredfold Blessing, Twin Guard) give charges instead. Each charge stops one enemy blow outright,
// whatever its size, and a blow that glances off (glance.js) gives one back while they last. A recast tops the charges
// up to the ability's count and renews their time; charges never stack past the largest count granted.
// The counts are AFTERIMAGES below (placeholders awaiting the owner's balance review). No imports, so the player door
// (playerEntity.js) and the glance roll can call in without a cycle.

/** Charges by ability id. Placeholder numbers: owner review. */
export const AFTERIMAGES = Object.freeze({
  'weapon.tanto.battle-prayer': 2,
  'weapon.wakizashi.twin-guard': 2,
  'weapon.tanto.shared-resolve': 3,
  'weapon.tanto.hundredfold-blessing': 4,
  // Guard charges: the same charges for the broadsword and staff guards (weapon kits), named as a guard.
  'weapon.broadsword.adaptive-guard': 2,
  'weapon.broadsword.perfect-form': 3,
  'weapon.staff.sweeping-ward': 2,
});

/** Abilities whose charges are a guard rather than afterimages (only the wording differs). */
export const GUARD_IDS = Object.freeze(new Set(['weapon.broadsword.adaptive-guard', 'weapon.broadsword.perfect-form', 'weapon.staff.sweeping-ward']));

/** Strikes that leave one more charge behind them (up to STRIKE_IMAGES.cap), held STRIKE_IMAGES.seconds. Placeholders. */
export const STRIKE_IMAGES = Object.freeze({
  ids: Object.freeze({ 'weapon.dagger.veil-cut': 1, 'weapon.dagger.kidney-step': 1, 'weapon.shortsword.vaulting-riposte': 1 }),
  cap: 4, seconds: 15,
});

/** @type {WeakMap<object, { charges: number, most: number, seconds: number, load: unknown, guard?: boolean }>} */
const images = new WeakMap();
/** @type {((line: string) => void) | null} */
let _say = null;

/** The charges an ability grants instead of its shield, or 0. @param {string} id */
export const afterimageCharges = (id) => AFTERIMAGES[/** @type {keyof typeof AFTERIMAGES} */ (id)] ?? 0;

/** Where the block and refund lines go (the HUD message line). @param {((line: string) => void) | null} say */
export function setAfterimageSay(say) { _say = say; }

/**
 * Grant or top up charges. Returns the charges now held.
 * @param {object} entity @param {number} charges @param {number} seconds @param {unknown} load the ability load (rig.js)
 * @param {boolean} [guard] guard charges (broadsword, staff): same rules, guard wording
 */
export function grantAfterimages(entity, charges, seconds, load, guard = false) {
  const was = images.get(entity);
  const live = was && was.load === load && was.charges > 0 ? was : null;
  const most = Math.max(charges, live?.most ?? 0);
  const state = { charges: Math.max(charges, live?.charges ?? 0), most, seconds: Math.max(seconds, live?.seconds ?? 0), load, guard };
  images.set(entity, state);
  return state.charges;
}

/**
 * A strike that leaves afterimages adds its charges on top of those held, up to STRIKE_IMAGES.cap. Returns the charges
 * now held, or 0 when this ability leaves none.
 * @param {object} entity @param {string} id @param {unknown} load
 */
export function strikeAfterimages(entity, id, load) {
  const n = STRIKE_IMAGES.ids[/** @type {keyof typeof STRIKE_IMAGES.ids} */ (id)] ?? 0;
  if (!n) return 0;
  const was = images.get(entity);
  const live = was && was.load === load && was.charges > 0 ? was : null;
  const charges = Math.min(STRIKE_IMAGES.cap, (live?.charges ?? 0) + n);
  images.set(entity, { charges, most: Math.max(charges, live?.most ?? 0), seconds: Math.max(STRIKE_IMAGES.seconds, live?.seconds ?? 0), load, guard: false });
  return charges;
}

/** @param {object} entity */
export const clearAfterimages = (entity) => images.delete(entity);

/** Charges held now (0 when none). @param {object} entity */
export const afterimagesLeft = (entity) => images.get(entity)?.charges ?? 0;

/** Whether the charges held are guard charges. @param {object} entity */
export const guardHeld = (entity) => !!images.get(entity)?.guard;

/** Ticks the charges' time; ends them when it runs out or the ability load changes. @param {object} entity @param {number} dt @param {unknown} load */
export function stepAfterimages(entity, dt, load) {
  const state = images.get(entity);
  if (!state) return;
  if (Number.isFinite(dt)) state.seconds -= Math.max(0, Math.min(dt, .25));
  if (state.seconds <= 0 || state.charges <= 0 || state.load !== load) images.delete(entity);
}

/**
 * The player door asks this for every marked enemy blow: true when a charge took the blow (nothing lands).
 * @param {object} entity
 */
export function afterimageTakes(entity) {
  const state = images.get(entity);
  if (!state || !(state.charges > 0)) return false;
  state.charges--;
  if (state.guard) _say?.(state.charges ? `Your guard takes the blow (${state.charges} left)` : 'Your guard breaks on the blow');
  else _say?.(state.charges ? `An afterimage takes the blow (${state.charges} left)` : 'Your last afterimage takes the blow');
  if (!state.charges) images.delete(entity);
  return true;
}

/** A glance gives one charge back, up to the largest count granted, while charges last. @param {object} entity */
export function afterimageGlance(entity) {
  const state = images.get(entity);
  if (!state || !(state.charges > 0) || state.charges >= state.most) return;
  state.charges++;
}
