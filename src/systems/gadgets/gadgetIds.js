// @ts-check
// Template numbers and tuning for the traversal toys (gadgetItems.js, gadgetMotion.js, gadgetThrow.js). Pure, so the
// account service's item law and the recipe law can read it. Card: tools/codex/cards/gadgets.md.

export const GADGET = Object.freeze({
  GliderCloak: 770,
  SpringBoots: 771,
  ZiplineKit: 772,
  SlopeBoard: 773,
  BlinkStone: 774,
  GustBomb: 775,
  DecoyDoll: 776,
  ShrinkPotion: 777,
  Fireworks: 778,
  RollingBarrel: 779,
  // The found versions: never crafted, only rolled into dungeon piles.
  SilkwingGlider: 780,
  ThunderBoots: 781,
  HomingBlinkStone: 782,
});
export const GADGET_TEMPLATES = Object.freeze(Object.values(GADGET));
export const isGadgetTemplate = (/** @type {any} */ t) => GADGET_TEMPLATES.includes(t);
export const isGadget = (/** @type {any} */ item) => isGadgetTemplate(item?.templateIndex) && item?.group === 'UselessItems2';
/** Gadgets spent one per use; the rest are kept. */
/** @type {readonly number[]} */
export const SPENT_ON_USE = Object.freeze([GADGET.ZiplineKit, GADGET.BlinkStone, GADGET.GustBomb, GADGET.DecoyDoll, GADGET.ShrinkPotion, GADGET.Fireworks]);
/** How many a crafted batch makes. */
export const GADGET_BATCH = Object.freeze({ [GADGET.ZiplineKit]: 2, [GADGET.BlinkStone]: 3, [GADGET.GustBomb]: 3, [GADGET.DecoyDoll]: 2, [GADGET.ShrinkPotion]: 2, [GADGET.Fireworks]: 5 });

// Tuning. Every number here is a first guess for the owner to review; nobody has playtested them yet.
export const GLIDE = Object.freeze({
  minDrop: 2.5, // metres of air under the feet before the cloak opens
  sink: 0.8, // m/s lost every second even in a clean glide
  drag: 0.018, // speed lost as drag * speed^2
  stall: 4, // below this speed the cloak stops holding you up
  maxSpeed: 30,
  pitchMin: -1.1, pitchMax: 0.55, // radians: how far down and up the glide may point
  silkwing: Object.freeze({ sink: 0.45, drag: 0.012, maxSpeed: 36 }),
});
export const SPRING = Object.freeze({ up: 14, forward: 6, windS: 8, cooldownS: 4, thunder: Object.freeze({ up: 18, forward: 9, cooldownS: 2 }) });
export const BOARD = Object.freeze({ gravity: 0.9, friction: 0.22, rolling: 0.5, kick: 3, kickMax: 4.5, turn: 2.6, brake: 6, jump: 7.2, maxSpeed: 26, crash: 9 });
export const BARREL = Object.freeze({ gravity: 1.1, friction: 0.12, rolling: 0.35, push: 4, pushMax: 6, bounce: 0.45, maxSpeed: 22, scale: 0.55, jump: 4 });
export const ZIP = Object.freeze({ range: 40, minLength: 4, lifeS: 120, grab: 1.2, hang: 0.25, friction: 0.35, push: 2, maxSpeed: 24, perPlayer: 1 });
export const THROW = Object.freeze({ speed: 18, lift: 3, gravity: 14, lifeS: 3.5 });
export const BLINK = Object.freeze({ homingRechargeS: 20 });
export const GUST = Object.freeze({ radius: 5, foeSpeed: 14, selfRadius: 4.5, selfUp: 13, selfOut: 6, daze: 1.2 });
export const DECOY = Object.freeze({ lifeS: 12, lure: 18 });
export const SHRINK = Object.freeze({ scale: 0.4, lifeS: 60, pace: 0.6 });
export const FIREWORK = Object.freeze({ speed: 26, fuseS: 1.15, sparks: 70 });
