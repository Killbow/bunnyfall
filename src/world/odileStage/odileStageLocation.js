// @ts-check
// ODILE'S STAGE as a made level (world/legendStage/legendStageLevel.js): the location, and its one block, which holds
// the classic furniture of an empty tavern hall (tables and benches down both sides, the counter by the doors), the
// candles on the tables, the lamps and the start marker. The hall itself is the host's model (odileStageModel.js).
import { legendStageBlock, legendStageHit, isLegendStage } from '../legendStage/legendStageLevel.js';
import { ODILE_HALL, ODILE_STAGE, ODILE_ARRIVE } from '../../systems/legend/odileStageLaw.js';

/** @type {import('../legendStage/legendStageLevel.js').LegendStageIds} */
export const ODILE_IDS = Object.freeze({ stage: 'odile', id: 0x7ffff800, block: 'ODILEHAL.RDB', blockIndex: 900800, salt: 13, name: 'The Empty Hall' });

export const isOdileStage = (/** @type {any} */ loc) => isLegendStage(ODILE_IDS, loc);

const TABLE = 41110, LONG_TABLE = 41112, BENCH = 41106, COUNTER = 41105, STOOL = 41113;
// A lit candle's picture, set on the tables (TEXTURE.210).
const CANDLE = Object.freeze({ archive: 210, record: 3 });

/** The block's records: furniture, candles, lights and the start marker. */
export function odileStageBlock() {
  /** @type {Array<{ id: number, at: number[], yaw?: number }>} */
  const models = [];
  /** @type {Array<{ archive: number, record: number, at: number[] }>} */
  const flats = [];
  /** @type {Array<{ at: number[], range: number }>} */
  const lights = [];
  // Down both sides: a table with a bench each side of it, turned along the hall.
  for (const x of [3.4, 16.6]) {
    for (const z of [12.5, 18, 23.5]) {
      models.push({ id: z === 18 ? LONG_TABLE : TABLE, at: [x, 0, z], yaw: 90 });
      models.push({ id: BENCH, at: [x - 1.2, 0, z], yaw: 90 }, { id: BENCH, at: [x + 1.2, 0, z], yaw: 90 });
      flats.push({ ...CANDLE, at: [x, 1.05, z] });
    }
  }
  // The counter by the doors, and stools before it.
  models.push({ id: COUNTER, at: [17.2, 0, 26.6], yaw: 90 });
  for (const z of [25, 26.6, 28.2]) models.push({ id: STOOL, at: [15.6, 0, z] });
  // Lamps: over the stage, down the hall and by the doors.
  for (const x of [5, 10, 15]) lights.push({ at: [x, ODILE_STAGE.y + 3.4, ODILE_STAGE.z1 - 1.5], range: 14 });
  for (const z of [12.5, 18, 23.5]) for (const x of [3.4, 16.6]) lights.push({ at: [x, 3.2, z], range: 11 });
  lights.push({ at: [10, 3.5, ODILE_HALL.z1 - 3], range: 12 });
  return legendStageBlock(ODILE_IDS.block, { models, flats, lights, start: ODILE_ARRIVE });
}

/** @param {{ key: string, px: number, py: number, site?: any }} r @param {any} blocks */
export const odileStageHit = (r, blocks) => legendStageHit(ODILE_IDS, r, blocks, odileStageBlock);
