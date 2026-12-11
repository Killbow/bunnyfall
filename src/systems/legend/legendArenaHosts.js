// @ts-check
// BUNNYFALL: the Legend arenas the world holds, one host each (legendStages.js): James's night town (chapter 1),
// Odile's empty hall (chapter 2), Corvin's orrery (chapter 3), Grimsbane's deep hall (chapter 4), Sifrit's grey hall (chapter 5), Hale's post (chapter 6), Veyl's causeway (chapter 7), the veil (chapter 8), the Heart (chapter 9) and Rodney's throne room (chapter 10). Built once by the world (scenes/worldModes.js) with
// what every arena may ask of it.
import { createLegendStages } from './legendStages.js';
import { createJamesChaseHost } from './jamesChaseHost.js';
import { createOdileStageHost } from './odileStageHost.js';
import { createOrreryHost } from './orreryHost.js';
import { createHuldaHost } from './huldaHost.js';
import { createAldousHost } from './aldousHost.js';
import { createEdrinHost } from './edrinHost.js';
import { createVeylHost } from './veylHost.js';
import { createYsmayHost } from './ysmayHost.js';
import { createIlsabetHost } from './ilsabetHost.js';
import { createRodneyHost } from './rodneyHost.js';
import './legendPurse.js';

/**
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: any) => void, leave: () => void, loc: () => any,
 *   feet: () => number[]|null, peers: () => Array<number[]|null|undefined>, hurt: (share: number) => void,
 *   shake?: (k: number) => void, hidden?: () => boolean }} deps
 */
export function createLegendArenas(deps) {
  return createLegendStages([createJamesChaseHost(deps), createOdileStageHost(deps), createOrreryHost(deps), createHuldaHost(deps), createAldousHost(deps), createEdrinHost(deps), createVeylHost(deps), createYsmayHost(deps), createIlsabetHost(deps), createRodneyHost(deps)]);
}
