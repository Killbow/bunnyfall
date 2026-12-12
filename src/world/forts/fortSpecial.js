// BUNNYFALL: Forts of Daggerfall, the port of FortSpecial.cs, FortCivita.cs, FortKaren.cs, FortDivia.cs, FortRosencourt.cs, FortMaze.cs (the special forts). Mixed into FortLevel (fortLevel.js).
// Not ported yet: these defaults keep the build whole.
/* eslint-disable no-unused-vars */
export const specialParts = {
  buildSpecial() {},
  donjon(b) {},
  bellTower(b) { this.SquareTower(b); },
  civitaOpenSides() {},
  planKarisGarden() {},
  karenRoof(p, w, d, roof) {},
  diviaHeight() { return 0; },
};
