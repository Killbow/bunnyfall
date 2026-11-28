export const INTRO_MAP_SEED = 0x111ac;

export const STROKES = Object.freeze([
  { kind: 'west', name: 'eltheric', x: 0.150, wobble: 0.055, period: 2.3 },
  { kind: 'capsule', name: 'mouth', x0: 0.100, y0: 0.500, x1: 0.420, y1: 0.480, r0: 0.230, r1: 0.150 },
  { kind: 'capsule', name: 'throat', x0: 0.420, y0: 0.480, x1: 0.700, y1: 0.440, r0: 0.150, r1: 0.088 },
  { kind: 'disc', name: 'head', x: 0.735, y: 0.432, r: 0.092 },
  { kind: 'disc', name: 'ilessan', x: 0.330, y: 0.318, r: 0.078 },
  { kind: 'disc', name: 'tigonus', x: 0.470, y: 0.648, r: 0.070 },
  { kind: 'capsule', name: 'abibon', x0: 0.170, y0: 0.700, x1: 0.300, y1: 0.665, r0: 0.055, r1: 0.038 },
]);

export const BALFIERA = Object.freeze({ x: 0.452, y: 0.470, r: 0.052 });

export function lcg(seed) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 0x100000000;
}

export function makeNoise(seed) {
  const N = 256;
  const rnd = lcg(seed);
  const g = new Float32Array(N * N);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  const at = (x, y) => g[((y & (N - 1)) * N) + (x & (N - 1))];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
  };
}

export function octaveNoise(noise, x, y, oct = 5, lac = 2, gain = 0.5) {
  let sum = 0, amp = 1, norm = 0, f = 1;
  for (let i = 0; i < oct; i++) {
    sum += amp * noise(x * f, y * f);
    norm += amp;
    amp *= gain;
    f *= lac;
  }
  return sum / norm;
}

export function ridged(noise, x, y, oct = 5) {
  let sum = 0, amp = 1, norm = 0, f = 1;
  for (let i = 0; i < oct; i++) {
    const r = 1 - Math.abs(2 * noise(x * f, y * f) - 1);
    sum += amp * r * r;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function capsuleDist(px, py, s) {
  const dx = s.x1 - s.x0, dy = s.y1 - s.y0;
  const len2 = dx * dx + dy * dy || 1e-9;
  const t = clamp01(((px - s.x0) * dx + (py - s.y0) * dy) / len2);
  const cx = s.x0 + dx * t, cy = s.y0 + dy * t;
  return Math.hypot(px - cx, py - cy) - (s.r0 + (s.r1 - s.r0) * t);
}

export function seaDistance(nx, ny) {
  let d = 1;
  for (const s of STROKES) {
    let sd;
    if (s.kind === 'west') {
      sd = nx - (s.x + s.wobble * Math.sin(ny * Math.PI * s.period));
    } else if (s.kind === 'capsule') {
      sd = capsuleDist(nx, ny, s);
    } else {
      sd = Math.hypot(nx - s.x, ny - s.y) - s.r;
    }
    if (sd < d) d = sd;
  }
  const bd = Math.hypot(nx - BALFIERA.x, ny - BALFIERA.y) - BALFIERA.r;
  if (-bd > d) d = -bd;
  return d;
}
