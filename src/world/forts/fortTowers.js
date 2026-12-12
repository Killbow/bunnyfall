// BUNNYFALL: Forts of Daggerfall, the port of FortTowers.cs (tower looks: Machicolated, Round, RoundRoofed, Octagonal, DesertTaper, DesertDome, RoundCorners, HollowCorners). Mixed into FortLevel (fortLevel.js).
// Not ported yet: these defaults keep the build whole.
/* eslint-disable no-unused-vars */
export const towerParts = {
  styleOf(b) { return 'Square'; },
  deckHalf(t, alongX) { return ((alongX ? t.Width : t.Depth) * this.S) / 2 - (0.36 * this.S + 0.35); },
  styledTower(b, style) { this.SquareTower(b); },
};
