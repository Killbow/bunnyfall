const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

// These are quantization steps, not theme colors; another stop would change the dither texture.
const RAMP = ['#07080d', '#0b0d14', '#10141d', '#161c27', '#1e2632', '#28313f'];

// The backing store is the overdrawn viewport at 1/SCALE so the art pixel stays square.
const SCALE = 4;
// Overdraws so the drift never shows an edge.
const OVER = 1.5;

const hx = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const RAMP_RGB = RAMP.map(hx);
const _images = new WeakMap();

export function drawPixelGround(canvas, w, h, t = 0, { keep = true } = {}) {
  const W = Math.max(4, Math.ceil((w * OVER) / SCALE));
  const H = Math.max(4, Math.ceil((h * OVER) / SCALE));
  // Sizes are set only on change, since setting one clears the canvas.
  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;
  const g = canvas.getContext('2d');
  // A one-off draw passes keep false so its image is not held.
  let img = keep ? _images.get(canvas) : null;
  if (!img || img.width !== W || img.height !== H) { img = g.createImageData(W, H); if (keep) _images.set(canvas, img); else _images.delete(canvas); }
  const data = img.data;
  // A fixed seed gives the same stars on every redraw at one size, so the sky does not flicker.
  let seed = 0xda66e4;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 0x100000000;
  const fogs = [
    { x: W * (0.30 + 0.05 * Math.sin(t / 41)), y: H * (0.72 + 0.03 * Math.cos(t / 53)), r: H * 0.55, k: 1.4 },
    { x: W * (0.78 + 0.06 * Math.cos(t / 47)), y: H * (0.35 + 0.04 * Math.sin(t / 59)), r: H * 0.45, k: 0.9 },
  ];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let v = y / H;
      for (let j = 0; j < fogs.length; j++) {
        const f = fogs[j], dx = x - f.x, dy = y - f.y;
        if (dx >= f.r || dx <= -f.r || dy >= f.r || dy <= -f.r) continue;
        const d = Math.hypot(dx, dy) / f.r;
        if (d < 1) v += (1 - d) * (1 - d) * 0.22 * f.k;
      }
      v = Math.max(0, Math.min(1, v));
      const t = v * (RAMP.length - 1);
      const i0 = Math.floor(t);
      const th = (BAYER[y & 3][x & 3] + 0.5) / 16;
      const c = RAMP_RGB[Math.min(RAMP.length - 1, i0 + (t - i0 > th ? 1 : 0))];
      const o = (y * W + x) * 4;
      data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
    }
  }
  const n = Math.round((W * H) / 1440);
  for (let i = 0; i < n; i++) {
    const x = (rnd() * W) | 0, y = (rnd() * H * 0.55) | 0;
    const bright = rnd() < 0.25;
    const phase = rnd() * Math.PI * 2;
    let b = bright ? 200 : 120;
    if (bright) b = [140, 170, 200, 230][Math.floor(2 + 1.99 * Math.sin(t / 1.7 + phase))];
    const o = (y * W + x) * 4;
    data[o] = b; data[o + 1] = b; data[o + 2] = b - 10;
  }
  g.putImageData(img, 0, 0);
}
