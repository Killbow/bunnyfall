export const SUPPORT_RANGE = 10;

export function encounterSize(board, ai, now) {
  if (!ai.isHostile || ai.vitals?.()?.bout) return 1;
  let count = 1;
  for (const [other, seen] of board.engaged) {
    if (other === ai || now - seen > 1 || !other.isHostile || other.fleeLeft > 0) continue;
    if (Math.hypot(other.feet[0] - ai.feet[0], other.feet[1] - ai.feet[1], other.feet[2] - ai.feet[2]) <= SUPPORT_RANGE) count++;
  }
  return count;
}

export function attackSlots(size, normal) {
  return normal + (size >= 4 ? 1 : 0) + (size >= 7 ? 1 : 0);
}

export const currentlySupported = (ai, now) => ai?._tac?.supported === true && now - ai._tac.seen <= 1;
