// The town clocks (src/world/city/townClock.js, cityArt.js). The hands read the game minute and the twelve marks sit
// on the hours. The market hall's dial shows its picture the right way round on every face.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clockFace, clockHands, clockPicture } from '../src/world/city/cityArt.js';
import { clockMinuteOf } from '../src/world/city/townClock.js';
import { dateFromClassicMinutes } from '../src/world/gameDate.js';
import { marketHall } from '../src/world/city/props/hall.js';
import { PROP_TEX } from '../src/world/city/propArt.js';

const S = 128, C = (S - 1) / 2, R = S * 0.4;
const isBlack = (img, x, y) => { const i = (y * S + x) * 4; return img.data[i] === 22 && img.data[i + 1] === 22 && img.data[i + 2] === 26; };
const wrap = (d) => ((d + 180) % 360 + 360) % 360 - 180;

test('hand angles follow the minute of the day', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);
  for (const [m, h, n] of [[0, 0, 0], [180, 0.25, 0], [90, 0.125, 0.5], [725, 5 / 720, 5 / 60], [1325, 605 / 720, 5 / 60], [1439, 719 / 720, 59 / 60]]) {
    const got = clockHands(m);
    near(got.hour, h);
    near(got.minute, n);
  }
});

test('the shown minute is the readout minute', () => {
  for (const t of [0, 1, 59.9, 1439, 1440.5, 523530, 523530 + 777, 9876543.21, 12345678]) {
    const d = dateFromClassicMinutes(t);
    assert.equal(clockMinuteOf(t), d.hour * 60 + d.minute, `minute ${t}`);
  }
});

test('the twelve marks are centered on the hours', () => {
  const face = clockFace();
  let stray = 0;
  for (let hour = 0; hour < 12; hour++) {
    const target = hour * 30 - 90;
    let sum = 0, n = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const d = Math.hypot(x - C, y - C);
      if (d < R - 13 || d > R - 3 || !isBlack(face, x, y)) continue;
      const off = wrap(Math.atan2(y - C, x - C) * 180 / Math.PI - target);
      if (Math.abs(off) <= 15) { sum += off; n++; }
    }
    assert.ok(n >= 10, `hour ${hour} has a mark`);
    assert.ok(Math.abs(sum / n) < 1, `hour ${hour} mark is ${(sum / n).toFixed(2)} degrees off`);
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - C, y - C);
    if (d < R - 13 || d > R - 3 || !isBlack(face, x, y)) continue;
    const a = Math.atan2(y - C, x - C) * 180 / Math.PI + 90;
    if (Math.abs(wrap(a - Math.round(a / 30) * 30)) > 5) stray++;
  }
  assert.equal(stray, 0);
});

test('the picture carries both hands at the minute, and the dial stays clean', () => {
  const before = Uint8Array.from(clockFace().data);
  // The picture is painted reversed left to right, so the game shows it the right way round.
  const at = (img, deg, r) => isBlack(img, Math.round(C - Math.sin(deg * Math.PI / 180) * r), Math.round(C - Math.cos(deg * Math.PI / 180) * r));
  const three = clockPicture(180);
  assert.ok(at(three, 90, R * 0.4), 'hour hand to 3');
  assert.ok(at(three, 0, R * 0.7), 'minute hand to 12');
  const half = clockPicture(6 * 60 + 30);
  assert.ok(at(half, 195, R * 0.4), 'hour hand between 6 and 7');
  assert.ok(at(half, 180, R * 0.7), 'minute hand to 6');
  assert.notDeepEqual(clockPicture(1).data, clockPicture(2).data);
  assert.deepEqual(clockFace().data, before);
});

test('the market hall dial reads left to right on every face', () => {
  const m = marketHall(4, 'temperate');
  const sub = m.subMeshes.find((s) => s.textureRecord === PROP_TEX.clock);
  assert.ok(sub, 'the hall draws the clock picture');
  const faces = new Map();
  for (let t = 0; t < sub.primitiveCount; t++) {
    const idx = [0, 1, 2].map((k) => m.indices[sub.startIndex + t * 3 + k]);
    const i = idx[0] * 3, n = [m.normals[i], m.normals[i + 1], m.normals[i + 2]].map((v) => Math.round(v * 100) / 100).join(',');
    if (!faces.has(n)) faces.set(n, []);
    for (const v of idx) faces.get(n).push({ pos: [m.positions[v * 3], m.positions[v * 3 + 1], m.positions[v * 3 + 2]], uv: [m.uvs[v * 2], m.uvs[v * 2 + 1]] });
  }
  assert.equal(faces.size, 4);
  for (const [key, pts] of faces) {
    const n = key.split(',').map(Number), right = [n[2], 0, -n[0]];
    const along = pts.map((p) => p.pos[0] * right[0] + p.pos[2] * right[2]);
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    const ma = mean(along), mu = mean(pts.map((p) => p.uv[0]));
    const cov = mean(pts.map((p, k) => (along[k] - ma) * (p.uv[0] - mu)));
    assert.ok(cov > 0, `face ${key}: the picture runs the wrong way`);
    const mv = mean(pts.map((p) => p.uv[1])), my = mean(pts.map((p) => p.pos[1]));
    assert.ok(mean(pts.map((p) => (p.pos[1] - my) * (p.uv[1] - mv))) > 0, `face ${key}: the picture is upside down`);
  }
});
