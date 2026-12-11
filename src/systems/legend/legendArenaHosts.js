// @ts-check
// BUNNYFALL: the Legend arenas the world holds, one host each (legendStages.js): James's night town (chapter 1),
// Odile's empty hall (chapter 2), Corvin's orrery (chapter 3), Grimsbane's deep hall (chapter 4) and Sifrit's grey hall (chapter 5). Built once by the world (scenes/worldModes.js) with
// what every arena may ask of it.
import { createLegendStages } from './legendStages.js';
import { createJamesChaseHost } from './jamesChaseHost.js';
import { createOdileStageHost } from './odileStageHost.js';
import { createOrreryHost } from './orreryHost.js';
import { createHuldaHost } from './huldaHost.js';
import { createAldousHost } from './aldousHost.js';

/**
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: any) => void, leave: () => void, loc: () => any,
 *   feet: () => number[]|null, peers: () => Array<number[]|null|undefined>, hurt: (share: number) => void,
 *   shake?: (k: number) => void, hidden?: () => boolean }} deps
 */
export function createLegendArenas(deps) {
  return createLegendStages([createJamesChaseHost(deps), createOdileStageHost(deps), createOrreryHost(deps), createHuldaHost(deps), createAldousHost(deps)]);
}
