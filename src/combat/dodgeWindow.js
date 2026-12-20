// @ts-check
// The dodge's rules for the local player: a cooldown between dodges and an invulnerability window that grows with the
// dodge's length. The motor (player/motor.js _captureDodge) asks dodgeReady before it starts one and reports each with
// noteDodge; the player door asks dodgeEvades for every foe blow. No stamina cost (owner, 2026-12-20).
// Numbers: balance/defence.js DEFENCE.DODGE (placeholders, waiting for the owner's tuning).
import { DEFENCE } from './balance/defence.js';
import { registerPlayerBlowEvasion } from '../characters/playerEntity.js';
import { localPlayer } from './kits/kitCore.js';
import { playerDoor } from '../player/playerDoor.js';
import { t } from '../ui/textManager.js';
import { noteFight } from './combatState.js';

const D = DEFENCE.DODGE;
const nowS = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;

/** @returns {{ at: number, until: number, readyAt: number, evaded: number }} */
const fresh = () => ({ at: -Infinity, until: -Infinity, readyAt: -Infinity, evaded: 0 });
let S = fresh();

export const dodgeState = () => S;
export function resetDodge() { S = fresh(); }

/** Seconds of invulnerability for a dodge of `distance` metres. @param {number} distance */
export function dodgeIframes(distance) {
  const d = Number.isFinite(distance) && distance > 0 ? distance : 0;
  return Math.min(D.iframeMaxS, d * D.iframeSPerM);
}

/** True once the cooldown since the last dodge has passed. */
export const dodgeReady = (now = nowS()) => now >= S.readyAt;

/** Seconds left on the cooldown, 0 when ready. */
export const dodgeCooldownLeft = (now = nowS()) => Math.max(0, S.readyAt - now);

/** A dodge started: open its window and start the cooldown. @param {number} distance */
export function noteDodge(distance, now = nowS()) {
  S.at = now;
  S.until = now + dodgeIframes(distance);
  S.readyAt = now + D.cooldownS;
  return S;
}

/** The player door's evasion: a foe's blow inside the window does no harm. @param {any} entity */
export function dodgeEvades(entity, now = nowS()) {
  if (!localPlayer(entity) || !(now < S.until)) return false;
  S.evaded++;
  noteFight(now);
  playerDoor()?.say?.(t('combat.dodgedBlow', 'Dodged!'));
  return true;
}

registerPlayerBlowEvasion('dodge-window', (entity) => dodgeEvades(entity));
