import test from 'node:test';
import assert from 'node:assert/strict';
import { sifritRiftSpot, RIFT_W, RIFT_H } from '../src/systems/sifrit/sifritRiftSpot.js';
import { PORTAL_AHEAD_M, PORTAL_REACH_M } from '../src/systems/sifrit/sifritArenaLaw.js';

// A hall of solid boxes: [minX, minY, minZ, maxX, maxY, maxZ]. The ray returns the distance to the nearest box or null.
function hall(boxes) {
  return {
    raycast(o, d, max) {
      let best = null;
      for (const b of boxes) {
        let t0 = 0, t1 = max, ok = true;
        for (let k = 0; k < 3 && ok; k++) {
          if (Math.abs(d[k]) < 1e-12) { if (o[k] < b[k] || o[k] > b[k + 3]) ok = false; continue; }
          let a = (b[k] - o[k]) / d[k], c = (b[k + 3] - o[k]) / d[k];
          if (a > c) [a, c] = [c, a];
          t0 = Math.max(t0, a); t1 = Math.min(t1, c);
          if (t0 > t1) ok = false;
        }
        if (ok && (best == null || t0 < best)) best = t0;
      }
      return best;
    },
  };
}
// A room from x0..x1, z0..z1 with a floor at y 0 and a ceiling at `ceil`, walls 1 m thick.
const room = (x0, x1, z0, z1, ceil = 3) => [
  [x0 - 1, -1, z0 - 1, x1 + 1, 0, z1 + 1], [x0 - 1, ceil, z0 - 1, x1 + 1, ceil + 1, z1 + 1],
  [x0 - 1, 0, z0 - 1, x0, ceil, z1 + 1], [x1, 0, z0 - 1, x1 + 1, ceil, z1 + 1],
  [x0 - 1, 0, z0 - 1, x1 + 1, ceil, z0], [x0 - 1, 0, z1, x1 + 1, ceil, z1 + 1],
];
const clearLine = (c, a, b) => {
  const d = Math.hypot(b[0] - a[0], b[2] - a[2]);
  return d === 0 || c.raycast([a[0], 1, a[2]], [(b[0] - a[0]) / d, 0, (b[2] - a[2]) / d], d) == null;
};
const inside = (p, x0, x1, z0, z1) => p[0] > x0 && p[0] < x1 && p[2] > z0 && p[2] < z1;

test('in the open world it opens 5 m ahead, as before', () => {
  const s = sifritRiftSpot(null, [10, 2, 10], Math.PI / 2);
  assert.ok(Math.abs(s.at[0] - (10 + PORTAL_AHEAD_M)) < 1e-9 && Math.abs(s.at[2] - 10) < 1e-9);
  assert.equal(s.at[1], 2);
});

test('facing the wall of a narrow corridor, it opens along the corridor, sized to it', () => {
  const c = hall(room(-1, 1, -20, 20, 3));   // 2 m wide, 3 m tall, running north-south
  const feet = [0, 0, 0];
  const s = sifritRiftSpot(c, feet, Math.PI / 2);   // looking east, straight into the wall
  assert.ok(inside(s.at, -1, 1, -20, 20), `in the corridor: ${s.at}`);
  assert.ok(clearLine(c, feet, s.at), 'nothing between the player and the rift');
  assert.ok(Math.hypot(s.at[0], s.at[2]) >= PORTAL_AHEAD_M - 1e-9, 'as far ahead as the corridor allows');
  assert.equal(s.at[1], 0);
  assert.equal(s.w, RIFT_W[0]);
  assert.ok(s.h <= 3 && s.h >= RIFT_H[0], `under the ceiling: ${s.h}`);
});

test('a short dead end turns it round to the open side', () => {
  const c = hall(room(-1.5, 1.5, -10, 1.5, 3.5));   // the corridor stops 1.5 m ahead of a player looking north
  const s = sifritRiftSpot(c, [0, 0, 0], 0);
  assert.ok(s.at[2] < -PORTAL_REACH_M, `behind the player: ${s.at}`);
  assert.ok(inside(s.at, -1.5, 1.5, -10, 1.5));
});

test('in a tiny room it still opens inside it, where a player can reach', () => {
  const c = hall(room(-1.2, 1.2, -1.2, 1.2, 2.6));
  const feet = [0.3, 0, -0.2];
  const s = sifritRiftSpot(c, feet, 1);
  assert.ok(inside(s.at, -1.2, 1.2, -1.2, 1.2), `in the room: ${s.at}`);
  assert.ok(clearLine(c, feet, s.at));
});

test('it stands on the floor near the player\'s, not past a drop', () => {
  // A ledge: floor at 0 for z < 3, a pit beyond, and walls either side; the player looks north at the pit.
  const c = hall([[-3, -1, -10, 3, 0, 3], [-4, 0, -10, -3, 4, 20], [3, 0, -10, 4, 4, 20], [-3, -9, 3, -2, -8, 20]]);
  const s = sifritRiftSpot(c, [0, 0, 0], 0);
  assert.ok(s.at[2] < 3, `on the ledge: ${s.at}`);
  assert.equal(s.at[1], 0);
});
