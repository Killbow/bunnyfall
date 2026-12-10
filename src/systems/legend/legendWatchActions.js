// @ts-check
// BUNNYFALL: the quest line a Legend chapter says to arm a watch in the open world (src/quests/files/LG*.js).
//   legend watch sky    Corvin's chart held against the night sky (legendSkyWatch.js), chapter 3
// Registered by the quest bridge (src/systems/quest/questBridge.js) beside the Legend chapter and arena actions.
import { ActionTemplate } from '../quest/actions.js';
import { armSkyWatch } from './legendSkyWatch.js';

const WATCHES = Object.freeze({ sky: armSkyWatch });

export class LegendWatch extends ActionTemplate {
  static typeName = 'LegendWatch';
  constructor(/** @type {any} */ parentQuest) { super(parentQuest); this.what = ''; }
  get saveShape() { return [['what']]; }
  get pattern() { return /^\s*legend watch (?<what>[a-z][a-z0-9-]*)\s*$/; }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new LegendWatch(parentQuest);
    a.what = String(m.groups?.what ?? '');
    return a;
  }
  update(_caller) {
    const arm = /** @type {Record<string, () => void>} */ (WATCHES)[String(this.what)];
    if (arm) arm(); else console.warn(`[legend] no watch "${this.what}"`);
    this.setComplete();
  }
}

export const legendWatchTemplates = () => [new LegendWatch(null)];
