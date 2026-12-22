// @ts-check
// BUNNYFALL (2026-12-22, Embertales Chapter III): THE LAST WATCH'S PIECES. The road bell on its frame, built from the
// street props' pictures (world/city/propArt.js), and the supply cart and crate borrowed from the market's pieces
// (world/city/props/market.js). Pure: the host (lastWatchHost.js) uploads them once.
import { MeshBench } from '../../world/galleonMesh.js';
import { meshOf } from '../../world/decorMeshKit.js';
import { PROP_ART_ARCHIVE, PROP_TEX as T } from '../../world/city/propArt.js';
import { cuboid, post, lathe } from '../../world/city/props/propKit.js';
import { CITY_PROPS } from '../../world/city/props/index.js';

/** A bell hung from a crossbeam between two posts, 2.6 m tall, with a short rope; its front toward -z. */
export function roadBell() {
  const b = new MeshBench(PROP_ART_ARCHIVE), X = 0.7, H = 2.6;
  for (const x of [-X, X]) post(b, T.darkWood, [x, 0, 0], [x, H, 0], 0.07);
  for (const x of [-X, X]) post(b, T.darkWood, [x, 0, -0.45], [x, 1.2, 0], 0.045);
  cuboid(b, T.plank, [0, H - 0.05, 0], [X + 0.12, 0.07, 0.09], 0, { skipBottom: false });
  lathe(b, T.iron, [0, H - 0.12, 0], [0, -1, 0], 0.55, [[0, 0.07], [0.35, 0.15], [0.85, 0.22], [1, 0.26]], 14, { capRec: T.iron, caps: [true, false] });
  post(b, T.sack, [0.05, H - 0.65, 0], [0.12, 1.1, -0.05], 0.015, 4);
  return meshOf(b, 'roadBell');
}

/** The pieces the host draws, by name. */
export const lastWatchModels = () => ({ bell: roadBell(), cart: CITY_PROPS.handcart.build(), crate: CITY_PROPS.crates.build(), lantern: CITY_PROPS.lanternPost.build() });
