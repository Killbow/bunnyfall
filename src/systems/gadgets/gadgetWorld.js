// @ts-check
// What the traversal toys leave in the world: zipline ropes (this player's and peers'), dancing decoys, flying throws,
// and the last event peers should see. Positions are scene metres; a floating-origin shift moves them (shiftGadgets,
// from magic/hostMagic.js) and a new scene (another collider) clears them. Effects go through the player door.
import { playerDoor } from '../../player/playerDoor.js';
import { ZIP, DECOY } from './gadgetIds.js';

export const W = {
  clock: 0,
  /** @type {any} */ collider: null,
  /** @type {Array<{ a: number[], b: number[], until: number }>} */ zips: [],
  /** @type {Map<string, { a: number[], b: number[] }>} */ peerZips: new Map(),
  /** @type {null | { at: number[], until: number, flat: any, hurt: Map<any, number> }} */ decoy: null,
  /** @type {Map<string, { at: number[], flat: any, hurt: Map<any, number> }>} */ peerDecoys: new Map(),
  /** @type {any[]} */ shots: [],
  /** @type {{ n: number, kind: number, at: number[] | null, c: number }} */ event: { n: 0, kind: 0, at: null, c: 0 },
};

/** Event kinds on the wire (gadgetWire.js). */
export const EVENT = Object.freeze({ rocket: 1, blink: 2, gust: 3, landing: 4 });

export const gadgetFx = (/** @type {string} */ kind, /** @type {number[]} */ at, /** @type {any} */ o = {}) => {
  if (Array.isArray(at) && at.every(Number.isFinite)) playerDoor()?.fx?.('gadget', at, { ...o, kind });
};
export const gadgetSound = (/** @type {number} */ id, /** @type {number[]} */ at) => { try { playerDoor()?.sfx?.(id, at); } catch { } };
export const gadgetSay = (/** @type {string} */ line) => playerDoor()?.say?.(line);
/** A world flat that can move; null when no scene host is up. */
export function gadgetFlat(/** @type {number} */ archive, /** @type {number} */ record, /** @type {number[]} */ at, scale = 1) {
  try { return playerDoor()?.flat?.(archive, at, { record, scale }) ?? null; } catch { return null; }
}

/** Notes an event this player caused, for peers to replay. */
export function noteEvent(/** @type {number} */ kind, /** @type {number[]} */ at, c = 0) {
  W.event = { n: (W.event.n + 1) % 65536 || 1, kind, at: [at[0], at[1], at[2]], c };
}

export function addZip(/** @type {number[]} */ a, /** @type {number[]} */ b) {
  W.zips.push({ a: [...a], b: [...b], until: W.clock + ZIP.lifeS });
  while (W.zips.length > ZIP.perPlayer) W.zips.shift();
}
/** Every rope anyone may ride here, this player's first. */
export const allZips = () => [...W.zips, ...W.peerZips.values()];

export function placeDecoy(/** @type {number[]} */ at, /** @type {any} */ flat) {
  W.decoy?.flat?.retire?.();
  W.decoy = { at: [...at], until: W.clock + DECOY.lifeS, flat, hurt: new Map() };
}

// A foe forgets this player near a dancing doll until it is struck: its health at the first lure is kept, and any loss
// since breaks the spell for that doll.
function lures(/** @type {any} */ d, /** @type {any} */ self) {
  const f = self?.ai?.feet;
  if (!d || !f || Math.hypot(f[0] - d.at[0], f[1] - d.at[1], f[2] - d.at[2]) > DECOY.lure) return false;
  const hp = self.entity?.health;
  if (!Number.isFinite(hp)) return true;
  const was = d.hurt.get(self);
  if (was == null) { d.hurt.set(self, hp); return true; }
  if (hp < was) { d.hurt.set(self, Infinity); return false; }
  return was !== Infinity;
}
export function decoyLures(/** @type {any} */ self) {
  if (!self?.ai?.isHostile || self.companion != null) return false;
  if (W.decoy && lures(W.decoy, self)) return true;
  for (const d of W.peerDecoys.values()) if (lures(d, self)) return true;
  return false;
}

function clearScene() {
  W.zips.length = 0;
  W.decoy?.flat?.retire?.();
  W.decoy = null;
  for (const s of W.shots) s.flat?.retire?.();
  W.shots.length = 0;
}

/** Called every step with the player's collider: a new one means a new scene, which drops what was left behind. */
export function worldStep(/** @type {any} */ collider, /** @type {number} */ dt) {
  W.clock += dt;
  if (collider !== W.collider) { if (W.collider) clearScene(); W.collider = collider; }
  for (let i = W.zips.length - 1; i >= 0; i--) if (W.zips[i].until <= W.clock) W.zips.splice(i, 1);
  if (W.decoy && W.decoy.until <= W.clock) { W.decoy.flat?.retire?.(); gadgetFx('dust', W.decoy.at); W.decoy = null; }
  if (W.decoy) {
    const t = W.clock * 7, at = W.decoy.at;
    W.decoy.flat?.move?.([at[0] + Math.sin(t * 0.5) * 0.15, at[1] + Math.abs(Math.sin(t)) * 0.3, at[2]]);
  }
}

/** Draws every rope; called once a frame. */
export function drawRopes(/** @type {number} */ life) {
  for (const z of allZips()) gadgetFx('rope', z.a, { to: z.b, life });
}

const shift3 = (/** @type {number[] | null | undefined} */ p, /** @type {number[]} */ o) => { if (p) { p[0] += o[0]; p[1] += o[1]; p[2] += o[2]; } };
/** A floating-origin shift: every scene position here follows it. Peer positions are rebuilt from their poses. */
export function shiftGadgets(/** @type {number[]} */ o) {
  if (!Array.isArray(o)) return;
  for (const z of W.zips) { shift3(z.a, o); shift3(z.b, o); }
  shift3(W.decoy?.at, o);
  for (const s of W.shots) shift3(s.pos, o);
  shiftMotion?.(o);
}
/** @type {((o: number[]) => void) | null} */
let shiftMotion = null;
export function onGadgetShift(/** @type {(o: number[]) => void} */ fn) { shiftMotion = fn; }
