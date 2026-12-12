// Fitted inventory icons skip the intermediate picture, and the bounded cache never drops an active waiter.
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };

let encodes = 0, pad = 0;
const pool = new Map();
class Ctx {
  constructor(c) { this.c = c; this.imageSmoothingEnabled = true; }
  createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; }
  putImageData(img) { this.c.data.set(img.data); }
  getImageData(x, y, w, h) { const out = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (let k = 0; k < 4; k++) out[(j * w + i) * 4 + k] = this.c.data[((y + j) * this.c.width + x + i) * 4 + k]; return { data: out }; }
  drawImage(src, ...a) {
    const [sx, sy, sw, sh, dx, dy, dw, dh] = a.length === 9 - 1 ? a : a.length === 4 ? [0, 0, src.width, src.height, a[0], a[1], a[2], a[3]] : [0, 0, src.width, src.height, a[0], a[1], src.width, src.height];
    for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) {
      const u = sx + Math.min(sw - 1, Math.floor((i * sw) / dw)), v = sy + Math.min(sh - 1, Math.floor((j * sh) / dh));
      for (let k = 0; k < 4; k++) this.c.data[((dy + j) * this.c.width + dx + i) * 4 + k] = src.data[(v * src.width + u) * 4 + k];
    }
  }
}
class Canvas {
  constructor() { this._w = 0; this._h = 0; this.data = new Uint8ClampedArray(0); }
  set width(v) { this._w = v; this.data = new Uint8ClampedArray(this._w * this._h * 4); }
  get width() { return this._w; }
  set height(v) { this._h = v; this.data = new Uint8ClampedArray(this._w * this._h * 4); }
  get height() { return this._h; }
  getContext() { return new Ctx(this); }
  toDataURL() { encodes++; const id = pool.size; pool.set(id, { w: this._w, h: this._h, data: this.data.slice() }); return `data:fake,${id},${'x'.repeat(pad)}`; }
}
globalThis.document = { createElement: () => new Canvas() };
globalThis.Image = class { set src(u) { this._p = pool.get(Number(u.split(',')[1])); } decode() { return Promise.resolve(); } get naturalWidth() { return this._p.w; } get naturalHeight() { return this._p.h; } };

const tc = await import('../src/ui/textureCanvas.js');
const { fitCanvas } = await import('../src/ui/bitmapCanvas.js');

function art(seed, w = 13, h = 9, scale = 1) {
  const c = new Canvas(); c.width = w * scale; c.height = h * scale;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const o = (y * c.width + x) * 4, edge = x < 2 || y < 1 || x >= c.width - 3;
    c.data[o] = (x * 17 + seed) & 255; c.data[o + 1] = (y * 29 + seed * 3) & 255; c.data[o + 2] = (x * y + seed) & 255; c.data[o + 3] = edge ? 0 : (x + y) % 5 === 0 ? 128 : 255;
  }
  return c;
}
const decoder = (archive, record, { dye }) => (record === 99 ? null : art(record * 7 + (dye ? 91 : 0)));
tc._setIconDecoderForTests(decoder);
const until = (pred) => new Promise((res) => { const t = setInterval(() => { if (pred()) { clearInterval(t); res(); } }, 1); });

// The old path: encode, decode into a second canvas, fit, encode.
async function oldFit(canvas, opts) {
  const url = canvas.toDataURL('image/png');
  const pic = new Image(); pic.src = url; await pic.decode();
  const src = new Canvas(); src.width = pic.naturalWidth; src.height = pic.naturalHeight;
  src.data.set(pic._p.data);
  const out = fitCanvas(src, opts);
  return { src: pool.get(Number(out.canvas.toDataURL('image/png').split(',')[1])), w: out.cssW, h: out.cssH, smooth: out.smooth };
}

test('fitted icons match the old path across box, dpr, trim, snap, and dye', async () => {
  let n = 0;
  for (const box of [20, 32, 48]) for (const dpr of [1, 1.5, 2]) for (const trim of [true, false]) for (const snap of [true, false]) for (const dye of [null, 'red']) {
    const record = 3 + (n++ % 5);
    const want = await oldFit(decoder(1, record, { dye }), { box, dpr, trim, snap });
    let done = false;
    tc.requestFittedPicture(`t${n}`, null, { box, dpr, trim, snap, onReady: () => { done = true; }, source: () => Promise.resolve(decoder(1, record, { dye })) });
    await until(() => done);
    const got = tc.requestFittedPicture(`t${n}`, null, { box, dpr, trim, snap, source: () => Promise.resolve(null) });
    const have = pool.get(Number(got.src.split(',')[1]));
    assert.deepEqual([have.w, have.h, [...have.data], got.w, got.h, got.smooth], [want.src.w, want.src.h, [...want.src.data], want.w, want.h, want.smooth]);
  }
});

test('a fitted icon encodes one picture, not two', async () => {
  const before = encodes;
  let done = false;
  tc.requestFittedIcon(1, 5, { box: 32, dpr: 1, onReady: () => { done = true; } });
  await until(() => done);
  assert.equal(encodes - before, 1);
  assert.deepEqual(tc._iconCacheSize(), { count: 0, bytes: 0 });
});

test('the icon cache stays bounded and every waiter gets its icon', async () => {
  pad = 100000;
  const ids = Array.from({ length: 500 }, (_, i) => i + 100);
  const got = await Promise.all(ids.map((r) => tc.loadIcon(2, r, { scale: 2 })));
  assert.ok(got.every((u) => typeof u === 'string' && u.startsWith('data:fake')));
  const { count, bytes } = tc._iconCacheSize();
  assert.ok(count <= tc.ICON_CACHE_MAX && bytes <= tc.ICON_CACHE_BYTES + 100100, `${count} entries, ${bytes} bytes`);
  assert.ok(count < ids.length);
  pad = 0;
});

test('an icon that cannot be drawn resolves null', async () => {
  assert.equal(await tc.loadIcon(2, 99, { scale: 2 }), null);
});

test('one icon fitted at two sizes decodes once', async () => {
  let calls = 0;
  tc._setIconDecoderForTests((a, r, o) => { calls++; return decoder(a, r, o); });
  let a = false, b = false;
  tc.requestFittedIcon(4, 8, { box: 24, onReady: () => { a = true; } });
  tc.requestFittedIcon(4, 8, { box: 40, onReady: () => { b = true; } });
  await until(() => a && b);
  assert.equal(calls, 1);
  tc._setIconDecoderForTests(decoder);
});
