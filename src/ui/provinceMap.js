import { RACE_TEMPLATES } from '../characters/races.js';
import { raceDisplayName } from '../talk/talkSession.js';

export const MAP_W = 320;
export const MAP_H = 200;

export const INERT_REGION = Object.freeze({
  id: 0, key: 'Imperial', name: 'Imperial Province', inert: true,
});

// Sumurset is the game's own spelling.
export const PROVINCE_NAMES = Object.freeze({
  Breton: 'High Rock', Redguard: 'Hammerfell', Nord: 'Skyrim',
  DarkElf: 'Morrowind', HighElf: 'Sumurset Isle', WoodElf: 'Valenwood',
  Khajiit: 'Elsweyr', Argonian: 'Black Marsh', Imperial: 'Imperial Province',
});

const key = (x, y) => `${x},${y}`;

function traceMask(inside, w, h) {
  /** @type {Map<string, [number, number]>} */
  const edges = new Map();
  const push = (x1, y1, x2, y2) => {
    const k = key(x1, y1);
    // A corner shared by two regions touching diagonally can carry two outgoing edges, so each keeps a list.
    if (!edges.has(k)) edges.set(k, []);
    edges.get(k).push([x2, y2]);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside[y * w + x]) continue;
      if (y === 0 || !inside[(y - 1) * w + x]) push(x + 1, y, x, y);
      if (x === 0 || !inside[y * w + x - 1]) push(x, y, x, y + 1);
      if (y === h - 1 || !inside[(y + 1) * w + x]) push(x, y + 1, x + 1, y + 1);
      if (x === w - 1 || !inside[y * w + x + 1]) push(x + 1, y + 1, x + 1, y);
    }
  }

  const parts = [];
  for (const [start, outs] of edges) {
    while (outs.length) {
      const loop = [start.split(',').map(Number)];
      let cur = outs.pop();
      for (let guard = 0; guard < w * h * 4; guard++) {
        loop.push(cur);
        if (key(cur[0], cur[1]) === start) break;
        const next = edges.get(key(cur[0], cur[1]));
        if (!next || !next.length) break;
        cur = next.pop();
      }
      parts.push(loop);
    }
  }

  const d = [];
  for (const loop of parts) {
    if (loop.length < 4) continue;
    const pts = [loop[0]];
    for (let i = 1; i < loop.length - 1; i++) {
      const [px, py] = pts[pts.length - 1];
      const [cx, cy] = loop[i];
      const [nx, ny] = loop[i + 1];
      const straight = (px === cx && cx === nx) || (py === cy && cy === ny);
      if (!straight) pts.push([cx, cy]);
    }
    d.push(`M${pts.map(([x, y]) => `${x} ${y}`).join('L')}Z`);
  }
  return d.join('');
}

export function labelPoint(inside, w, h) {
  const dist = new Int32Array(w * h);
  const BIG = 1 << 20;
  for (let i = 0; i < dist.length; i++) dist[i] = inside[i] ? BIG : 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!dist[i]) continue;
      let best = dist[i];
      if (y > 0) best = Math.min(best, dist[i - w] + 1);
      if (x > 0) best = Math.min(best, dist[i - 1] + 1);
      if (y > 0 && x > 0) best = Math.min(best, dist[i - w - 1] + 1);
      if (y > 0 && x < w - 1) best = Math.min(best, dist[i - w + 1] + 1);
      dist[i] = best;
    }
  }
  let bx = 0; let by = 0; let bd = -1;
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (!dist[i]) continue;
      let best = dist[i];
      if (y < h - 1) best = Math.min(best, dist[i + w] + 1);
      if (x < w - 1) best = Math.min(best, dist[i + 1] + 1);
      if (y < h - 1 && x < w - 1) best = Math.min(best, dist[i + w + 1] + 1);
      if (y < h - 1 && x > 0) best = Math.min(best, dist[i + w - 1] + 1);
      dist[i] = best;
      if (best > bd) { bd = best; bx = x; by = y; }
    }
  }
  return [bx + 0.5, by + 0.5, bd];
}

export function seaIndices(palette) {
  const sea = new Uint8Array(256);
  if (!palette) return sea;
  for (let i = 0; i < 256; i++) {
    const [r, g, b] = palette(i);
    if (b > r + 8 && b > g + 8) sea[i] = 1;
  }
  return sea;
}

/**
 * @param picture
 * @param palette
 */
export function inlandRemainder(data, w, h, picture, palette) {
  if (!picture?.data?.length || picture.data.length !== data.length) return null;
  const sea = seaIndices(palette);
  const open = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) open[i] = (!data[i] && !sea[picture.data[i]]) ? 1 : 0;

  const seen = new Uint8Array(w * h);
  let best = null;
  for (let start = 0; start < w * h; start++) {
    if (!open[start] || seen[start]) continue;
    const stack = [start];
    const cells = [];
    seen[start] = 1;
    let touchesEdge = false;
    while (stack.length) {
      const i = stack.pop();
      cells.push(i);
      const x = i % w; const y = (i / w) | 0;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touchesEdge = true;
      for (const k of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1,
        y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
        if (k >= 0 && open[k] && !seen[k]) { seen[k] = 1; stack.push(k); }
      }
    }
    if (touchesEdge || (best && cells.length <= best.length)) continue;
    best = cells;
  }
  if (!best) return null;
  const mask = new Uint8Array(w * h);
  for (const i of best) mask[i] = 1;
  return { mask, pixels: best.length };
}

/**
 * @param {{width:number,height:number,data:Uint8Array}} bmp
 * @returns {Array<{id,key,name,d,label,pixels}>}
 */
export function traceProvinces(bmp, { picture = null, palette = null } = {}) {
  if (!bmp?.data?.length) return [];
  const { width: w, height: h, data } = bmp;
  const out = [];
  for (const race of RACE_TEMPLATES) {
    const inside = new Uint8Array(w * h);
    let pixels = 0;
    for (let i = 0; i < data.length; i++) {
      if (data[i] === race.id) { inside[i] = 1; pixels++; }
    }
    if (!pixels) continue;
    const [lx, ly, clearance] = labelPoint(inside, w, h);
    out.push({
      id: race.id, key: race.key,
      name: PROVINCE_NAMES[race.key] ?? race.name,
      people: raceDisplayName(race.key),

      d: traceMask(inside, w, h),
      label: [lx, ly], clearance, pixels,
    });
  }

  const inland = inlandRemainder(data, w, h, picture, palette);
  if (inland) {
    const [lx, ly, clearance] = labelPoint(inland.mask, w, h);
    out.unshift({
      ...INERT_REGION, d: traceMask(inland.mask, w, h),
      label: [lx, ly], clearance, pixels: inland.pixels,
    });
  }
  return out;
}
