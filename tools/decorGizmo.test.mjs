import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecorGizmo, DECOR_GIZMO_COLORS } from '../src/homes/decorGizmo.js';

const EYE = [0, 1.6, 3];
const VIEW = { eye: EYE, viewDir: [0, -1.6 / Math.hypot(1.6, 3), -3 / Math.hypot(1.6, 3)], fovY: Math.PI / 3, h: 800, proj: null, viewM: null };
const rayTo = (p) => { const d = [p[0] - EYE[0], p[1] - EYE[1], p[2] - EYE[2]], l = Math.hypot(...d); return [EYE, d.map((v) => v / l)]; };

function stubPlacer({ yaw = 0, scale = 1, radius = 0.5, frame = null } = {}) {
  const calls = [];
  const s = { yaw, raise: 0, scale, snap: true, nudge: [0, 0] };
  return {
    calls,
    state: () => ({ ...s, nudge: [...s.nudge] }),
    radius: () => radius,
    mountFrame: () => frame,
    setNudge(v) { s.nudge = [...v]; calls.push(['setNudge', [...v]]); return [...v]; },
    setYaw(v) { s.yaw = v; calls.push(['setYaw', v]); },
    setRaise(v) { s.raise = v; calls.push(['setRaise', v]); },
    setScale(v) { s.scale = v; calls.push(['setScale', v]); },
  };
}
const last = (p, name) => p.calls.filter((c) => c[0] === name).at(-1)?.[1];
const CHAIR = { key: 'm41000', model: 41000, kind: 'furniture' };
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

function gizmoFor(placer, entry = CHAIR, room = () => Infinity) {
  return createDecorGizmo({ placer, entry, centre: () => [0, 0, 0], room });
}

test('dragging x 1 m with snap sets the nudge to [1, 0]; fine leaves 0.37 m alone', () => {
  const p = stubPlacer();
  const g = gizmoFor(p);
  assert.ok(g.begin('x', ...rayTo([0, 0, 0]), VIEW));
  const r = g.drag(...rayTo([1.1, 0, 0]), { snap: true, fine: false });
  assert.deepEqual(last(p, 'setNudge'), [1, 0]);
  assert.equal(r.readout, '1 m');
  g.drag(...rayTo([0.37, 0, 0]), { snap: true, fine: true });
  const n = last(p, 'setNudge');
  near(n[0], 0.37, 1e-3); near(n[1], 0);
  g.end();
});

test('a piece turned 90 degrees slides its x arrow along world z', () => {
  const p = stubPlacer({ yaw: 90 });
  const g = gizmoFor(p);
  g.begin('x', ...rayTo([0, 0, 0]), VIEW);
  g.drag(...rayTo([0, 0, -1]), { snap: true, fine: false });
  const n = last(p, 'setNudge');
  near(n[0], 0); near(Math.abs(n[1]), 1);
});

test('a ring drag of 50 degrees snaps to a 45 degree turn', () => {
  const p = stubPlacer();
  const g = gizmoFor(p);
  const L = g.lines(VIEW).L, R = 1.15 * L;
  const a = 50 * Math.PI / 180;
  assert.ok(g.begin('ring', ...rayTo([R, 0, 0]), VIEW));
  const r = g.drag(...rayTo([R * Math.cos(a), 0, -R * Math.sin(a)]), { snap: true, fine: false });
  assert.equal(last(p, 'setYaw'), 45);
  assert.equal(r.readout, '45°');
});

function picks(g) {
  const seen = new Set();
  for (let x = -1.5; x <= 1.5; x += 0.02) for (let y = -0.4; y <= 1.6; y += 0.02) {
    const h = g.pick(...rayTo([x, y, 0]), VIEW);
    if (h) seen.add(h);
  }
  for (let x = -1.5; x <= 1.5; x += 0.02) for (let z = -1.5; z <= 1.5; z += 0.02) {
    const h = g.pick(...rayTo([x, 0, z]), VIEW);
    if (h) seen.add(h);
  }
  return seen;
}

test('a sized piece offers the size rune; a figure never does', () => {
  assert.ok(picks(gizmoFor(stubPlacer())).has('size'));
  const figure = { key: 'f182.0', flat: [182, 0], kind: 'people', figure: true };
  const seen = picks(gizmoFor(stubPlacer(), figure));
  assert.ok(!seen.has('size'), [...seen].join());
});

test('room clips a 1 m slide to 0.3 m', () => {
  const p = stubPlacer();
  const g = gizmoFor(p, CHAIR, (dir) => (dir[0] > 0.9 ? 0.3 : Infinity));
  g.begin('x', ...rayTo([0, 0, 0]), VIEW);
  const r = g.drag(...rayTo([1, 0, 0]), { snap: true, fine: false });
  const n = last(p, 'setNudge');
  near(n[0], 0.3); near(n[1], 0);
  assert.equal(r.readout, '0.3 m');
});

test('a wall piece slides along the wall and up, never out of it', () => {
  const frame = { right: [1, 0, 0], up: [0, 1, 0], n: [0, 0, 1] };
  const painting = { key: 'f210.1', flat: [210, 1], kind: 'decor', mount: true };
  const g = gizmoFor(stubPlacer({ frame }), painting);
  const seen = picks(g);
  assert.ok(seen.has('x') && seen.has('y'), [...seen].join());
  assert.ok(!seen.has('z') && !seen.has('xz'), [...seen].join());
});

test('the turn ring is violet', () => {
  assert.deepEqual(DECOR_GIZMO_COLORS.ring, [0xb4, 0x8c, 0xff, 255].map((v) => v / 255));
  assert.ok(Object.isFrozen(DECOR_GIZMO_COLORS));
});

test('lines draws the handles and the rune footprint', () => {
  const g = gizmoFor(stubPlacer({ radius: 0.6, scale: 2 }));
  const out = g.lines(VIEW);
  assert.ok(out.lines.length > 48 + 32);
  const rune = out.lines.filter((l) => l.color === DECOR_GIZMO_COLORS.rune);
  const far = Math.max(...rune.map((l) => Math.hypot(l.a[0], l.a[2])));
  near(far, 1.2, 0.05);
});

test('a size drag of one arm grows the piece by half, in tenths with snap', () => {
  const p = stubPlacer();
  const g = gizmoFor(p);
  const L = g.lines(VIEW).L;
  assert.ok(g.begin('size', ...rayTo([0, 0, 0]), VIEW));
  // One arm to the screen's right (world -x: the projection is mirrored): the raw drag would double the piece.
  g.drag(...rayTo([-L, 0, 0]), { snap: true, fine: false });
  const k = last(p, 'setScale');
  assert.ok(Math.abs(k - 1.5) < 0.051, String(k));
  near(Math.round(k * 10), k * 10, 1e-6);
});

test('the rune footprint stays on the floor when the piece is raised', () => {
  const p = stubPlacer({ radius: 0.5 });
  p.setRaise(0.4);
  const g = createDecorGizmo({ placer: p, entry: CHAIR, centre: () => [0, 0.4, 0] });
  const rune = g.lines(VIEW).lines.filter((l) => l.color === DECOR_GIZMO_COLORS.rune);
  assert.ok(rune.length && rune.every((l) => Math.abs(l.a[1] - 0.02) < 1e-6), String(rune[0]?.a[1]));
});
