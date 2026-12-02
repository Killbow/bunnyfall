import test from 'node:test';
import assert from 'node:assert/strict';
import { TEX, wagonArt, wagonLookArt, lookRecord } from '../src/world/wagonArt.js';
import { ROYAL_PALETTE } from '../src/world/royalCaravanArt.js';
import { GALLEON_TEX_SIZE } from '../src/world/galleonArt.js';

const NEW_KEYS = ['rcWall', 'rcLower', 'rcEnd', 'rcTrim', 'rcBrass', 'rcGlass', 'rcFloor', 'rcRoomWall', 'rcPillar', 'rcCaparison', 'rcBanner', 'rcWheel', 'rcLantern', 'rcCore'];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const texels = (img) => { const out = []; for (let i = 0; i < img.data.length; i += 4) out.push([img.data[i], img.data[i + 1], img.data[i + 2]]); return out; };
const pic = (key) => wagonArt().find(([rec]) => rec === TEX[key])[1];
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

test("the palette is the owner's five colours", () => {
  assert.deepEqual(Object.keys(ROYAL_PALETTE), ['purple', 'midnight', 'gold', 'walnut', 'astral']);
  assert.deepEqual(Object.values(ROYAL_PALETTE), [[0x29, 0x1C, 0x40], [0x18, 0x26, 0x3D], [0xC5, 0xA0, 0x5A], [0x49, 0x30, 0x25], [0xA3, 0xD9, 0xEF]]);
  assert.ok(Object.isFrozen(ROYAL_PALETTE));
});

test('every new record has a painter and a square picture', () => {
  const art = wagonArt();
  let next = TEX.jewel + 1;
  for (const key of NEW_KEYS) {
    assert.equal(TEX[key], next++, key);
    const held = art.filter(([rec]) => rec === TEX[key]);
    assert.equal(held.length, 1, key);
    assert.equal(held[0][1].width, GALLEON_TEX_SIZE, key);
    assert.equal(held[0][1].height, GALLEON_TEX_SIZE, key);
  }
});

test('the wall picture is mostly purple and midnight with gold trim', () => {
  const t = texels(pic('rcWall'));
  const dark = t.filter((c) => dist(c, ROYAL_PALETTE.purple) < 40 || dist(c, ROYAL_PALETTE.midnight) < 40).length / t.length;
  const gold = t.filter((c) => dist(c, ROYAL_PALETTE.gold) < 40).length / t.length;
  assert.ok(dark > 0.5, `dark ${dark}`);
  assert.ok(gold >= 0.03, `gold ${gold}`);
});

test('the glass picture is astral and has no star dots', () => {
  const t = texels(pic('rcGlass'));
  const mean = [0, 1, 2].map((k) => t.reduce((s, c) => s + c[k], 0) / t.length);
  assert.ok(dist(mean, ROYAL_PALETTE.astral) < 50);
  const ml = lum(mean);
  assert.ok(t.every((c) => lum(c) <= 1.25 * ml));
});

test('the royal looks repaint the same records and differ from look 0', () => {
  const names = ['crimson', 'royalBlue', 'purple', 'ivory', 'emerald', 'ebony'];
  const base = Buffer.from(pic('rcWall').data);
  for (let i = 1; i <= 5; i++) {
    const art = wagonLookArt('royal', i, names[i]);
    assert.deepEqual(art.map(([rec]) => rec), ['rcWall', 'rcEnd', 'rcCaparison', 'rcBanner'].map((k) => lookRecord(TEX[k], i)));
    assert.notDeepEqual(Buffer.from(art[0][1].data), base, names[i]);
  }
});
