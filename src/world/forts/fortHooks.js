// BUNNYFALL: Forts of Daggerfall's later phases, by their C# names. Phase 1 builds the forts' stone and timber; these
// pieces need Dungeon Systems (ladders, breakables, movers, ballistas) or are people, traps and quests, and come with
// the soldiers and quests phases. Each is a no-op until then. Mixed into FortLevel (fortLevel.js).
/* eslint-disable no-unused-vars */
export const hookParts = {
  // FortAtmosphere.cs: a breach or postern cell, night torches.
  planSecondEntrance() {},
  buildSecondEntrance() {},
  buildNightTorches() {},
  // FortAmbush.cs: a rotten stretch of wall walk.
  planRampart() {},
  rottenWalkCell(x, z) { return false; },
  // FortBallistas.cs: tower ballistas and the two inner wall ladders.
  buildBallistas() {},
  ballistaTowers() { return []; },
  innerWallLadders() {},
  // FortLadders.cs, FortHammerfellLadders.cs: ladders that snap, desert deck ladders.
  planLadderSnaps() {},
  buildDesertDeckAccess() {},
  // FortExteriorTraps.cs, FortGimmicks.cs, FortCages.cs: traps, caches, beast cages.
  prepareExteriorTrapSites() {},
  buildGimmicks() {},
  beastCageIn() {},
};
