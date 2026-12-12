// BUNNYFALL: Forts of Daggerfall, the port of FortRooms.cs (keep floors and rooms, halls, yard feature, barracks). Mixed into FortLevel (fortLevel.js).
// Not ported yet: these defaults keep the build whole.
/* eslint-disable no-unused-vars */
export const roomParts = {
  buildKeepRooms(p, w, d, mid, upperStart) {},
  hall(b) {},
  buildYardFeature(feature) {},
  buildBarracks(at) {},
  candlesOnTables() {},
  placeAlong(name, model, floor, length, alongX, height = 0) { return null; },
};
