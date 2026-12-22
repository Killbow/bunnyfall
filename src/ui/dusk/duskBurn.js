// @ts-check
// The burn of a Dusk Amulet: a full-screen canvas over the game for DUSK_BURN_MS. The amulet hangs in the middle,
// blue fire climbs it, the screen darkens to dusk and ends in a flash. Resolves when the picture is done.
import { Z } from '../kit/layers.js';

const BLUE = [[40, 70, 170], [70, 130, 230], [150, 200, 255], [235, 245, 255]];
const rgba = (/** @type {number[]} */ c, /** @type {number} */ a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

/** One frame of the burn at `k` (0..1) on a 2D context of `w` x `h`. Pure drawing, so a test can step it.
 *  @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {number} k @param {Array<{x:number,v:number,s:number,p:number}>} sparks */
export function drawDuskBurn(g, w, h, k, sparks) {
  g.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h * 0.46, r = Math.min(w, h) * 0.07;
  // Dusk falls: a dark blue veil that thickens, heavier at the edges.
  const veil = g.createRadialGradient(cx, cy, r, cx, cy, Math.hypot(w, h) * 0.6);
  veil.addColorStop(0, rgba([10, 16, 40], 0.3 + 0.45 * k));
  veil.addColorStop(1, rgba([4, 6, 18], 0.55 + 0.4 * k));
  g.fillStyle = veil;
  g.fillRect(0, 0, w, h);
  // The glow behind the amulet.
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, r * (3 + 4 * k));
  glow.addColorStop(0, rgba(BLUE[2], 0.55 * k + 0.1));
  glow.addColorStop(1, rgba(BLUE[0], 0));
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  // The chain and the amulet.
  g.strokeStyle = rgba([150, 160, 190], 0.9);
  g.lineWidth = Math.max(1, r * 0.06);
  g.beginPath(); g.moveTo(cx - r * 0.9, cy - r * 2.6); g.quadraticCurveTo(cx, cy - r * 0.6, cx + r * 0.9, cy - r * 2.6); g.stroke();
  g.fillStyle = rgba([150, 160, 190], 1);
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = rgba([40, 46, 70], 1);
  g.beginPath(); g.arc(cx, cy, r * 0.82, 0, Math.PI * 2); g.fill();
  const gem = g.createRadialGradient(cx - r * 0.2, cy - r * 0.2, 0, cx, cy, r * 0.6);
  gem.addColorStop(0, rgba(BLUE[3], 1));
  gem.addColorStop(1, rgba(BLUE[k > 0.5 ? 1 : 0], 1));
  g.fillStyle = gem;
  g.beginPath(); g.arc(cx, cy, r * 0.58, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'lighter';
  // Blue fire, rising from the amulet faster as it burns.
  for (const s of sparks) {
    const life = (s.p + k * s.v * 3) % 1;
    const x = cx + s.x * r * (1.2 - life * 0.6) + Math.sin((life + s.p) * 9) * r * 0.15;
    const y = cy + r * 0.6 - life * r * (2.5 + 3 * k);
    const a = (1 - life) * Math.min(1, k * 3) * 0.55;
    const c = BLUE[Math.min(3, Math.floor((1 - life) * 3.99))];
    g.fillStyle = rgba(c, a);
    g.beginPath(); g.arc(x, y, s.s * r * (1 - life * 0.7), 0, Math.PI * 2); g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  // The flash at the end.
  if (k > 0.85) { g.fillStyle = rgba(BLUE[3], ((k - 0.85) / 0.15) * 0.9); g.fillRect(0, 0, w, h); }
}

/** @param {number} n @param {() => number} [rand] */
export const duskSparks = (n = 90, rand = Math.random) => Array.from({ length: n }, () => ({ x: rand() * 2 - 1, v: 0.4 + rand() * 0.8, s: 0.05 + rand() * 0.11, p: rand() }));

/**
 * Plays the burn. @param {{ ms: number, doc?: Document, now?: () => number }} o @returns {Promise<void>}
 */
export function playDuskBurn({ ms, doc = globalThis.document, now = () => performance.now() }) {
  if (!doc?.body) return Promise.resolve();
  const cv = doc.createElement('canvas');
  cv.className = 'dusk-burn';
  Object.assign(cv.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: String(Z.modal) });
  doc.body.append(cv);
  const g = cv.getContext('2d');
  const sparks = duskSparks();
  const t0 = now();
  return new Promise((resolve) => {
    const step = () => {
      const k = Math.min(1, (now() - t0) / ms);
      cv.width = cv.clientWidth || 640; cv.height = cv.clientHeight || 360;
      if (g) drawDuskBurn(g, cv.width, cv.height, k, sparks);
      if (k < 1) requestAnimationFrame(step); else { cv.remove(); resolve(); }
    };
    requestAnimationFrame(step);
  });
}
