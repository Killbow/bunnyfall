// BUNNYFALL: Forts of Daggerfall, the port of FortGates.cs (walled side gates). Mixed into FortLevel (fortLevel.js).
// Not ported yet: these defaults keep the build whole.
/* eslint-disable no-unused-vars */
export const gateParts = {
  sideGateKind(b) { return 0; },
  sideGate(b, kind, p, inside, w, d, side) {},
  insideOf(p, rot) { return [0, 0, 0]; },
  sideGateLadderFoot(p, inside, w, d, side) { return [1e4, 1e4, 1e4]; },
  removeLaddersInStairs() {},
};
