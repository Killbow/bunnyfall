// @ts-check
import { isBunnyHall } from '../guilds/bunnyGuilds.js';
import { RMB_DIMENSION } from '../formats/blocksFile.js';
import { HOUSE_SET } from './townQuarters.js';

const PX = 64;
export const GUILD_HALL_BYTE = 12;
const SEEK = 5, MOST = 900;
const HOUSE = new Set(HOUSE_SET);

/**
 * @param {any[]} blocks
 * @param {any[]} buildings
 * @param {number} [scale]
 */
export function withHallBytes(blocks, buildings, scale = 0.025) {
  const halls = (buildings ?? []).filter((b) => isBunnyHall(b) && Array.isArray(b.position));
  if (!halls.length || !blocks?.length) return blocks;
  const copies = new Map();
  const div = RMB_DIMENSION * scale;
  for (const h of halls) {
    const bl = blocks.find((b) => (b.x ?? 0) === (h.blockX ?? 0) && (b.y ?? 0) === (h.blockY ?? 0));
    if (!bl?.autoMap) continue;
    let data = copies.get(bl);
    if (!data) { data = Uint8Array.from(bl.autoMap); copies.set(bl, data); }
    const cx = Math.trunc((h.position[0] / div) * PX), cy = PX - 1 - Math.trunc((h.position[2] / div) * PX);
    let start = -1, most = 0;
    const seen = new Set();
    for (let dy = -SEEK; dy <= SEEK; dy++) {
      for (let dx = -SEEK; dx <= SEEK; dx++) {
        const x = cx + dx, y = cy + dy, p0 = y * PX + x;
        if (x < 0 || y < 0 || x >= PX || y >= PX || seen.has(p0) || !HOUSE.has(data[p0])) continue;
        const byte = data[p0], stack = [p0];
        let count = 0;
        seen.add(p0);
        while (stack.length) {
          const p = /** @type {number} */ (stack.pop());
          count++;
          const px = p % PX, py = (p / PX) | 0;
          for (const [nx, ny] of [[px - 1, py], [px + 1, py], [px, py - 1], [px, py + 1]]) {
            if (Math.abs(nx - cx) > SEEK || Math.abs(ny - cy) > SEEK || nx < 0 || ny < 0 || nx >= PX || ny >= PX) continue;
            const q = ny * PX + nx;
            if (!seen.has(q) && data[q] === byte) { seen.add(q); stack.push(q); }
          }
        }
        if (count > most) { most = count; start = p0; }
      }
    }
    if (start < 0) continue;
    const byte = data[start];
    const todo = [start];
    let n = 0;
    data[start] = GUILD_HALL_BYTE;
    while (todo.length && n < MOST) {
      const p = /** @type {number} */ (todo.pop());
      n++;
      const x = p % PX, y = (p / PX) | 0;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= PX || ny >= PX) continue;
        const q = ny * PX + nx;
        if (data[q] === byte) { data[q] = GUILD_HALL_BYTE; todo.push(q); }
      }
    }
  }
  return blocks.map((b) => (copies.has(b) ? { ...b, autoMap: copies.get(b) } : b));
}
