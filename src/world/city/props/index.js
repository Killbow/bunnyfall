// @ts-check
// GRAND CITIES, Parts 5 and 7: every street and yard piece by name, for the review sheet (tools/cityPropSheet.mjs) and the placement
// rules. `mount`: 'ground' pieces stand at their origin; 'wall' pieces hang from a wall at z = 0 (doorstep.js).
import { marketStall, crateStack, barrelGroup, sackPile, handcart } from './market.js';
import { hangingSign, bench, flowerTub, windowBox, shopAwning, lanternPost, runeLantern, wallLantern } from './doorstep.js';
import { wattleFence, picketFence, drystoneWall, wallPier, well, woodpile, kitchenBed, washingLine, waterTrough } from './yard.js';
import { fountain, statue, marketCross, pillory, bannerPole, buntingString } from './square.js';
import { marketHall } from './hall.js';
import { SIGN_TRADES } from '../propArt.js';

/** @typedef {{ family: 'market'|'doorstep'|'yard'|'square', mount: 'ground'|'wall', build: (style?: string) => ReturnType<typeof bench> }} CityProp
 *  `build` takes the town's look (biomeLook.js cityStyle); the pieces with no look of their own ignore it. */
/** @type {Readonly<Record<string, CityProp>>} */
export const CITY_PROPS = Object.freeze({
  ...Object.fromEntries([0, 1, 2, 3].map((v) => [`stall${v}`, { family: 'market', mount: 'ground', build: () => marketStall(v) }])),
  crates: { family: 'market', mount: 'ground', build: crateStack },
  barrels: { family: 'market', mount: 'ground', build: barrelGroup },
  sacks: { family: 'market', mount: 'ground', build: sackPile },
  handcart: { family: 'market', mount: 'ground', build: handcart },
  ...Object.fromEntries(SIGN_TRADES.map((t) => [`sign_${t}`, { family: 'doorstep', mount: 'wall', build: () => hangingSign(t) }])),
  bench: { family: 'doorstep', mount: 'ground', build: bench },
  flowerTub: { family: 'doorstep', mount: 'ground', build: flowerTub },
  windowBox: { family: 'doorstep', mount: 'wall', build: windowBox },
  awning0: { family: 'doorstep', mount: 'wall', build: () => shopAwning(0) },
  awning1: { family: 'doorstep', mount: 'wall', build: () => shopAwning(1) },
  lanternPost: { family: 'doorstep', mount: 'ground', build: lanternPost },
  runeLantern: { family: 'doorstep', mount: 'ground', build: runeLantern },
  wallLantern: { family: 'doorstep', mount: 'wall', build: wallLantern },
  // The yards (Part 5): fences and walls in 2.4 m lengths, and what a yard holds.
  wattleFence: { family: 'yard', mount: 'ground', build: wattleFence },
  picketFence: { family: 'yard', mount: 'ground', build: picketFence },
  drystoneWall: { family: 'yard', mount: 'ground', build: drystoneWall },
  wallPier: { family: 'yard', mount: 'ground', build: wallPier },
  well: { family: 'yard', mount: 'ground', build: well },
  woodpile: { family: 'yard', mount: 'ground', build: woodpile },
  kitchenBed: { family: 'yard', mount: 'ground', build: kitchenBed },
  washingLine: { family: 'yard', mount: 'ground', build: washingLine },
  waterTrough: { family: 'yard', mount: 'ground', build: waterTrough },
  // The squares' landmarks and the lanes' flags (Part 7): a pennant string drawn here 8 m long, 3.5 m up.
  fountain: { family: 'square', mount: 'ground', build: fountain },
  statue: { family: 'square', mount: 'ground', build: statue },
  marketCross: { family: 'square', mount: 'ground', build: (style) => marketCross(style) },
  pillory: { family: 'square', mount: 'ground', build: pillory },
  bannerPole: { family: 'square', mount: 'ground', build: bannerPole },
  bunting: { family: 'square', mount: 'ground', build: () => buntingString([-4, 3.5, 0], [4, 3.5, 0], 7) },
  // The skyline (Part 7): the market hall in a city's largest square.
  marketHall: { family: 'square', mount: 'ground', build: (style) => marketHall(4, style) },
  marketHallSmall: { family: 'square', mount: 'ground', build: (style) => marketHall(3, style) },
});
