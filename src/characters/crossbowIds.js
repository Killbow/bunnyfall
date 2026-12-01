// Crossbow ids only, with no imports, so weapons.js, equip.js, fpsWeapon.js, and crossbow.js read them without a cycle.

export const CROSSBOW_TEMPLATE = 563;

export const CROSSBOW_DAMAGE_MULT = 1.6;
// R5.4 (13 C8, D22): x2.4 (was x2), so with the bow paying its draw the crossbow stays at 0.85-1.0x the bow in a
// sustained fight; its edge is the bolt (+60% a shot) and no draw to hold (src/combat/balance/ranged.js).
export const CROSSBOW_COOLDOWN_MULT = 2.4;
export const CROSSBOW_SPAN = Object.freeze({ min: Math.round(5 * CROSSBOW_DAMAGE_MULT), max: Math.round(19 * CROSSBOW_DAMAGE_MULT) });
export const CROSSBOW_EQUIP_DELAY = 5000;

export const isCrossbowItem = (item) => item?.templateIndex === CROSSBOW_TEMPLATE;
