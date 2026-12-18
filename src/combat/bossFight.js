// @ts-check
// Whether the local player stands in a boss fight that is not run by the foes near them: a scripted or relay boss (the
// Orrery Heart of an engine fall, Sifrit's court). Such a boss is not in the foe pools the rest window scans for
// enemies, so without this the player could rest or loiter in the middle of its fight and get their health, magicka and
// fatigue back. The rest deps (scenes/shared.js createRestDeps) read `bossFightOn` with their enemies-nearby test.
// A leaf: the boss hosts register a test, nothing is imported.

/** @type {Map<string, () => boolean>} */
const _fights = new Map();

/** Registers (or with null, removes) a boss fight's test: true while the local player is in that fight. @param {string} name @param {(() => boolean) | null} fn */
export function registerBossFight(name, fn) {
  if (typeof fn === 'function') _fights.set(name, fn);
  else _fights.delete(name);
}

/** True while any registered boss fight holds the local player. */
export function bossFightOn() {
  for (const fn of _fights.values()) { try { if (fn()) return true; } catch { } }
  return false;
}
