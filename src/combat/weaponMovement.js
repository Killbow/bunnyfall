import { getItemHands, ITEM_HANDS } from '../characters/equipTable.js';
import { ITEM_GROUPS } from '../characters/equipRules.js';

// Scene changes can replace either half of the player. Always use the most recently stepped rig and motor.
const rigs = new WeakMap();
const motors = new WeakMap();
export function noteMovementRig(entity, rig) { if (entity) rigs.set(entity, rig); }
export function forgetMovementRig(entity, rig) {
  if (rigs.get(entity) === rig) { rigs.delete(entity); motors.delete(entity); }
}
export function movementGrip(entity, motor) {
  motors.set(entity, motor);
  const rig = rigs.get(entity);
  const item = rig?.pw.restingWeapon;
  if (!item || rig.pw.sheathed || item.werecreatureClaws || (item.group !== 'Weapons' && item.group !== ITEM_GROUPS.Weapons)) return 0;
  const hands = getItemHands(item);
  return hands === ITEM_HANDS.Both ? 2 : hands === ITEM_HANDS.None ? 0 : 1;
}
export function movementStarted(entity) { rigs.get(entity)?.interrupt(); }
export function attackStarted(entity) { motors.get(entity)?.interruptWeaponMovement(); }
