import { RMB_DIMENSION } from '../formats/blocksFile.js';

export const NAMEPLATE_BLOCK_PX = 64;

export const WORLD_PER_PX = (RMB_DIMENSION * 0.025) / NAMEPLATE_BLOCK_PX;
export function nameplateAnchor(blockX, blockY, position, globalScale = 0.025) {
  const div = RMB_DIMENSION * globalScale;
  return [
    blockX * NAMEPLATE_BLOCK_PX + Math.trunc((position[0] / div) * NAMEPLATE_BLOCK_PX),
    blockY * NAMEPLATE_BLOCK_PX + Math.trunc((position[2] / div) * NAMEPLATE_BLOCK_PX),
  ];
}

export function nameplatesIntersect(a, b) {
  const dy = Math.abs((a.y + a.offY) - (b.y + b.offY));
  const ySize = a.h / 2 + b.h / 2;
  const xSize = (a.x <= b.x ? a : b).w;
  return dy < ySize && Math.abs(a.x - b.x) < xSize;
}

const dirsOf = (a, b) => {
  const ya = a.y + a.offY, yb = b.y + b.offY;
  if (ya === yb) return [1, -1];
  const s = Math.sign(ya - yb);
  return [s, -s];
};

const countAll = (plates) => {
  for (const p of plates) p.count = 0;
  for (let i = 0; i < plates.length; i++) {
    for (let j = i + 1; j < plates.length; j++) {
      if (nameplatesIntersect(plates[i], plates[j])) { plates[i].count++; plates[j].count++; }
    }
  }
};

const clearOfPlaced = (p, tryOff, plates, skip) => {
  const probe = { x: p.x, y: p.y, w: p.w, h: p.h, offY: p.offY + tryOff };
  return plates.every((q) => q === p || q === skip || !q.placed || !nameplatesIntersect(probe, q));
};

export const STAR_PLATE = '*';

export function resolveNameplates(input) {
  const plates = input.map((p) => ({ x: p.x, y: p.y, w: p.w, h: p.h, offY: 0, placed: false, count: 0, replaced: false }));
  for (let iter = 0; iter < 3; iter++) {
    if (iter === 0) countAll(plates);
    for (const p of plates) if (!p.placed && p.count === 0) p.placed = true;
    for (const p of plates) {
      if (p.placed || p.count !== 1) continue;
      const q = plates.find((o) => o !== p && !o.placed && nameplatesIntersect(p, o));
      if (!q) { p.count = 0; p.placed = true; continue; }
      const dy = Math.abs((p.y + p.offY) - (q.y + q.offY));
      const ySize = p.h / 2 + q.h / 2;
      const [dp, dq] = dirsOf(p, q);
      if (q.count === 1) {
        const bias = (ySize - dy) * 0.5;
        if (clearOfPlaced(p, dp * bias, plates, q) && clearOfPlaced(q, dq * bias, plates, p)) {
          p.offY += dp * bias; q.offY += dq * bias;
          p.placed = q.placed = true;
        } else if (clearOfPlaced(p, dp * bias * 2, plates, q)) {
          p.offY += dp * bias * 2;
          p.placed = true;
          if (clearOfPlaced(q, 0, plates, null)) q.placed = true;
        } else if (clearOfPlaced(q, dq * bias * 2, plates, p)) {
          q.offY += dq * bias * 2;
          q.placed = true;
          if (clearOfPlaced(p, 0, plates, null)) p.placed = true;
        }
        if (p.placed) q.count--;
      } else if (q.count > 1) {
        if (clearOfPlaced(p, dp * ySize, plates, q)) {
          p.offY += dp * ySize; p.placed = true; q.count--;
        } else if (clearOfPlaced(p, -dp * ySize, plates, q)) {
          p.offY += -dp * ySize; p.placed = true; q.count--;
        }
      }
    }
    for (const p of plates) if (!p.placed && p.count === 0) p.placed = true;
    for (const p of plates) {
      if (p.placed) continue;
      if (clearOfPlaced(p, p.h, plates, null)) { p.offY += p.h; p.placed = true; }
      else if (clearOfPlaced(p, -p.h, plates, null)) { p.offY += -p.h; p.placed = true; }
    }
  }
  for (const p of plates) if (!p.placed && p.count === 0) p.placed = true;
  for (const p of plates) if (!p.placed) { p.placed = true; p.replaced = true; }
  return plates.map((p) => ({ offY: p.offY, replaced: p.replaced }));
}
