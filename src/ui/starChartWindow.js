// @ts-check
// ROYAL CARAVAN phase B (2026-12-02): "Read the Stars" - tonight's sky chart. A round chart in a brass ring frame:
// the month's constellation (constellations.js) twinkling on a midnight field, Masser and Secunda lit by their live
// phase (starReading.js moonLit), then the sign, the date and the day's three lines. Drawn on a 2D canvas, no images,
// animated with requestAnimationFrame only while open. Decorative: nothing here touches the character.
import { registerOverlay, closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction } from './input.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { injectBrokerSkinStyle } from './brokerWindow.js';
import { t } from './textManager.js';
import { CONSTELLATIONS } from '../world/constellations.js';
import { ROYAL_PALETTE } from '../world/royalCaravanArt.js';

const rgb = (/** @type {number[]} */ c, a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
const { purple, midnight, gold, astral } = ROYAL_PALETTE;
const GOLD_LIT = [240, 214, 150], GOLD_DARK = [118, 92, 46], BONE = [240, 230, 210];
const MOON_TINT = { masser: [242, 206, 170], secunda: [226, 214, 232] };
const SERIF = "'Cormorant', Georgia, serif";

/**
 * Where everything sits on a `width` x `height` canvas, pure. The title and date above, the round chart in the middle,
 * a moon on each side of the ring's upper half, and the three lines from `textY` down.
 * @param {number} width @param {number} height
 * @returns {{ cx: number, cy: number, r: number, moons: { x: number, y: number, r: number }[], textY: number, titleY: number, dateY: number, lineH: number }}
 */
export function chartLayout(width, height) {
  const m = Math.min(width, height), pad = m * 0.04, gap = m * 0.03;
  const headH = height * 0.16, footH = height * 0.26;
  const band = Math.max(1, height - headH - footH - 2 * pad);
  const r0 = band / 2;
  const mr = Math.max(4, r0 * 0.14);
  const r = Math.max(1, Math.min(r0, width / 2 - pad - 2 * mr - gap));
  const cx = width / 2, cy = pad + headH + r0;
  const my = cy - r * 0.55;
  const mx = Math.min(r + gap + mr, width / 2 - pad - mr);
  return {
    cx, cy, r,
    moons: [{ x: cx - mx, y: my, r: mr }, { x: cx + mx, y: my, r: mr }],
    titleY: pad + headH * 0.42, dateY: pad + headH * 0.86,
    textY: cy + r0 + pad + footH * 0.16, lineH: footH * 0.27,
  };
}

/** A small seeded generator, so the star dust is the same each time the chart opens. @param {number} seed */
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let x = s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

/** The background dust in the unit disc: [x, y, size, alpha, phase]. @param {number} sign */
function starDust(sign) {
  const rnd = seeded(0x5EED + sign * 7919), out = [];
  while (out.length < 160) {
    const x = rnd() * 2 - 1, y = rnd() * 2 - 1;
    if (x * x + y * y > 0.96) continue;
    out.push([x, y, 0.5 + rnd() * 0.9, 0.2 + rnd() * 0.45, rnd() * Math.PI * 2]);
  }
  return out;
}

/** A moon disc lit per moonLit: the lit half on `side`, the terminator an ellipse. @param {CanvasRenderingContext2D} g */
function drawMoon(g, /** @type {{ x: number, y: number, r: number }} */ at, /** @type {{ lit: number, side: string }} */ moon, /** @type {number[]} */ tint, /** @type {string} */ name) {
  const { x, y, r } = at;
  if (moon.lit > 0.05) {
    const halo = g.createRadialGradient(x, y, r * 0.8, x, y, r * 2.2);
    halo.addColorStop(0, rgb(tint, 0.22 * moon.lit));
    halo.addColorStop(1, rgb(tint, 0));
    g.fillStyle = halo;
    g.beginPath(); g.arc(x, y, r * 2.2, 0, Math.PI * 2); g.fill();
  }
  const dark = rgb([30, 34, 54]), lit = rgb(tint);
  g.fillStyle = dark;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  if (moon.side === 'none') {
    if (moon.lit > 0.5) { g.fillStyle = lit; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  } else {
    const right = moon.side === 'right';
    g.fillStyle = lit;
    g.beginPath(); g.arc(x, y, r, -Math.PI / 2, Math.PI / 2, !right); g.closePath(); g.fill();
    const rx = r * Math.abs(1 - 2 * moon.lit);
    g.fillStyle = moon.lit < 0.5 ? dark : lit;
    g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), r, 0, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = rgb(gold, 0.55);
  g.lineWidth = Math.max(1, r * 0.08);
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
  g.fillStyle = rgb(GOLD_LIT, 0.85);
  g.font = `italic 500 ${Math.max(10, r * 0.62)}px ${SERIF}`;
  g.textAlign = 'center'; g.textBaseline = 'top';
  g.fillText(name, x, y + r * 1.35);
}

/** One line of text, shrunk to fit `maxW`. @param {CanvasRenderingContext2D} g */
function fitText(g, /** @type {string} */ text, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ maxW, /** @type {(size: number) => string} */ font, /** @type {number} */ size) {
  g.font = font(size);
  const w = g.measureText(text).width;
  if (w > maxW) g.font = font(Math.max(8, size * maxW / w));
  g.fillText(text, x, y);
}

/**
 * Maps a constellation point (y grows downward, as in `constellations.js`) to canvas pixels.
 * @param {number} cx @param {number} cy @param {number} sc @param {readonly number[]} p
 * @returns {number[]}
 */
export function chartPoint(cx, cy, sc, p) { return [cx + p[0] * sc, cy + p[1] * sc]; }

/**
 * Draws the whole chart on `g` (CSS pixels) at time `ms`.
 * @param {CanvasRenderingContext2D} g @param {number} width @param {number} height
 * @param {ReturnType<typeof import('../systems/royalWagon/starReading.js').skyReading>} reading @param {number} ms
 * @param {number[][]} dust
 */
function drawChart(g, width, height, reading, ms, dust) {
  const L = chartLayout(width, height), s = ms / 1000;
  const { cx, cy, r } = L;
  g.clearRect(0, 0, width, height);
  const back = g.createLinearGradient(0, 0, 0, height);
  back.addColorStop(0, rgb(midnight)); back.addColorStop(1, rgb(purple));
  g.fillStyle = back; g.fillRect(0, 0, width, height);

  // The field: midnight at the heart, royal purple toward the rim.
  const rw = Math.max(4, r * 0.075), fr = r - rw;
  const field = g.createRadialGradient(cx, cy - fr * 0.15, fr * 0.05, cx, cy, fr);
  field.addColorStop(0, rgb([36, 54, 84])); field.addColorStop(0.55, rgb(midnight)); field.addColorStop(1, rgb(purple));
  g.fillStyle = field;
  g.beginPath(); g.arc(cx, cy, fr, 0, Math.PI * 2); g.fill();

  // Faint dust, breathing slowly.
  g.save();
  g.beginPath(); g.arc(cx, cy, fr, 0, Math.PI * 2); g.clip();
  for (const [x, y, size, a, ph] of dust) {
    g.fillStyle = rgb(BONE, a * (0.75 + 0.25 * Math.sin(s * 0.6 + ph)));
    g.beginPath(); g.arc(cx + x * fr, cy - y * fr, size * Math.max(0.6, r / 260), 0, Math.PI * 2); g.fill();
  }
  // A faint graticule: two inner circles in old gold.
  g.strokeStyle = rgb(gold, 0.12); g.lineWidth = 1;
  for (const k of [0.33, 0.66]) { g.beginPath(); g.arc(cx, cy, fr * k, 0, Math.PI * 2); g.stroke(); }
  g.restore();

  // The constellation: thin translucent gold lines, then glowing astral stars sized by magnitude.
  const c = CONSTELLATIONS[reading.sign] ?? CONSTELLATIONS[0], sc = fr * 0.92;
  const at = (/** @type {readonly number[]} */ p) => chartPoint(cx, cy, sc, p);
  g.strokeStyle = rgb(gold, 0.42); g.lineWidth = Math.max(1, r / 200); g.lineCap = 'round';
  for (const [i, j] of c.lines) {
    const [x0, y0] = at(c.stars[i]), [x1, y1] = at(c.stars[j]);
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
  c.stars.forEach((st, i) => {
    const [x, y] = at(st), mag = st[2];
    const tw = 0.78 + 0.22 * Math.sin(s * (1.1 + 0.37 * (i % 3)) + i * 2.3);
    const core = Math.max(1.2, r * 0.011 * (4.2 - mag)) * (0.9 + 0.1 * tw);
    const glow = g.createRadialGradient(x, y, 0, x, y, core * 5);
    glow.addColorStop(0, rgb(astral, 0.55 * tw)); glow.addColorStop(1, rgb(astral, 0));
    g.fillStyle = glow;
    g.beginPath(); g.arc(x, y, core * 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = rgb([235, 248, 255], 0.85 + 0.15 * tw);
    g.beginPath(); g.arc(x, y, core, 0, Math.PI * 2); g.fill();
  });

  // The brass ring: a sheen across the band, a darker inner line, a fine outer line and tick marks.
  const sheen = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  sheen.addColorStop(0, rgb(GOLD_LIT)); sheen.addColorStop(0.45, rgb(gold)); sheen.addColorStop(0.7, rgb(GOLD_DARK)); sheen.addColorStop(1, rgb(gold));
  g.strokeStyle = sheen; g.lineWidth = rw;
  g.beginPath(); g.arc(cx, cy, r - rw / 2, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = rgb(GOLD_DARK); g.lineWidth = Math.max(1, rw * 0.18);
  g.beginPath(); g.arc(cx, cy, fr, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = rgb(GOLD_LIT, 0.7); g.lineWidth = 1;
  g.beginPath(); g.arc(cx, cy, r - 0.5, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = rgb(GOLD_DARK, 0.9);
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2, long = k % 6 === 0;
    const r0 = r - rw * 0.2, r1 = r - rw * (long ? 0.8 : 0.5);
    g.lineWidth = long ? Math.max(1, rw * 0.16) : Math.max(0.6, rw * 0.08);
    g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.stroke();
  }

  // The moons, by their live phase.
  drawMoon(g, L.moons[0], reading.masser, MOON_TINT.masser, t('royal.chart.masser', 'Masser'));
  drawMoon(g, L.moons[1], reading.secunda, MOON_TINT.secunda, t('royal.chart.secunda', 'Secunda'));

  // The words: the sign, the date, the three lines.
  const maxW = width * 0.92;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = rgb(GOLD_LIT);
  g.shadowColor = rgb(gold, 0.5); g.shadowBlur = Math.max(2, height * 0.012);
  fitText(g, reading.signName, cx, L.titleY, maxW, (z) => `600 ${z}px ${SERIF}`, height * 0.07);
  g.shadowBlur = 0;
  g.fillStyle = rgb(astral, 0.9);
  fitText(g, reading.date, cx, L.dateY, maxW, (z) => `italic 400 ${z}px ${SERIF}`, height * 0.036);
  g.fillStyle = rgb(BONE, 0.92);
  // One size for the three lines: the largest that lets the longest fit.
  const lineFont = (/** @type {number} */ z) => `italic 400 ${z}px ${SERIF}`;
  let size = L.lineH * 0.62;
  g.font = lineFont(size);
  const widest = Math.max(...reading.lines.map((l) => g.measureText(l).width));
  if (widest > maxW) size = Math.max(8, size * maxW / widest);
  g.font = lineFont(size);
  reading.lines.forEach((line, i) => g.fillText(line, cx, L.textY + i * L.lineH));
}

const CHART_CSS = `
#star-chart .broker-win { border-color: #c5a05a; box-shadow: 0 0 0 1px #291c40, 0 12px 48px rgba(10, 14, 30, 0.75); background: #291c40; padding: 10px; display: flex; flex-direction: column; align-items: center; gap: 8px; width: auto; max-width: none; }
#star-chart canvas { display: block; border-radius: 4px; }
#star-chart .chart-close { align-self: center; min-width: 120px; font-family: var(--display, 'Cormorant', Georgia, serif); font-size: 17px; }
`;

/**
 * Tonight's sky chart window.
 * @param {{ reading: ReturnType<typeof import('../systems/royalWagon/starReading.js').skyReading>, nowMs?: () => number, onClose?: ((why: 'back' | 'dispose') => void) | null }} deps
 */
export function createStarChart(deps) {
  const nowMs = deps.nowMs ?? (() => performance.now());
  let fired = false;
  /** @type {() => void} */
  let teardown = () => {};
  // `why` is 'back' when the player closed it (Close, the back key, a tap outside), 'dispose' when the overlay host
  // took it down for another window: only 'back' may lead anywhere.
  const close = (/** @type {'back' | 'dispose'} */ why = 'back') => {
    if (fired) return;
    fired = true;
    teardown();
    deps.onClose?.(why);
  };
  const back = () => close('back');

  if (typeof document !== 'undefined') {
    injectEnhancedStyle(); injectEnhancedFonts(); injectBrokerSkinStyle();
    if (!document.getElementById('star-chart-style')) { const st = document.createElement('style'); st.id = 'star-chart-style'; st.textContent = CHART_CSS; document.head.append(st); }
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;inset:0;z-index:13;background:rgba(8,10,20,0.35);overflow:hidden';
    document.body.append(host);
    const shell = document.createElement('div');
    shell.className = 'broker-shell';
    shell.id = 'star-chart';
    shell.setAttribute('role', 'dialog');
    shell.setAttribute('aria-label', t('royal.chart.title', 'Tonight\'s sky'));
    host.append(shell);
    const win = document.createElement('div');
    win.className = 'broker-win';
    shell.append(win);
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', [deps.reading.signName, deps.reading.date, ...deps.reading.lines].join('. '));
    win.append(canvas);
    const closeBtn = document.createElement('button');
    closeBtn.className = 'act chart-close';
    closeBtn.setAttribute('type', 'button');
    closeBtn.textContent = t('royal.menu.close', 'Close');
    closeBtn.onclick = (e) => { e.stopPropagation(); back(); };
    win.append(closeBtn);

    const dust = starDust(deps.reading.sign);
    let w = 0, h = 0;
    const g = canvas.getContext('2d');
    const size = () => {
      const vw = globalThis.innerWidth || 800, vh = globalThis.innerHeight || 600;
      w = Math.max(280, Math.min(640, vw - 48));
      h = Math.max(240, Math.min(Math.round(w * 1.2), vh - 170));
      const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      g?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    let raf = 0;
    const frame = () => {
      if (fired) return;
      if (g) drawChart(g, w, h, deps.reading, nowMs(), dust);
      raf = requestAnimationFrame(frame);
    };
    frame();
    // The fonts may land after the first frame; the loop redraws with them.
    globalThis.addEventListener('resize', size);
    const onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); back(); }
    };
    globalThis.addEventListener('keydown', onKey, { capture: true });
    const offOutside = closeOnOutsideTap(shell, '.broker-win', back);
    const unregister = registerOverlay(back);
    teardown = () => {
      cancelAnimationFrame(raf);
      unregister();
      globalThis.removeEventListener('keydown', onKey, { capture: true });
      globalThis.removeEventListener('resize', size);
      offOutside();
      host.remove();
    };
  }

  return {
    isChoiceWindow: true,
    reading: deps.reading,
    get done() { return fired; },
    input() { },
    click() { },
    wheel() { },
    hover() { },
    tick() { },
    draw() { },
    dispose() { close('dispose'); },
    repaint() { },
  };
}
