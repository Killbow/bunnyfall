// R2 (READ-04) in a browser: the enemy telegraph pass compiles with the Danger fill uniform and draws a poise blow
// and an iron blow in each Danger colors palette. Reads the pixels back and saves one picture per palette.
// Run: node tools/dangerPaletteProbe.mjs [--shots <dir>]
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { startProbe } from './lib/probe.mjs';

const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const probe = await startProbe({ port: 5197, viewport: { width: 600, height: 400 } });
await probe.open('/');
const result = await probe.page.evaluate(async () => {
  const { FoeTelegraphPass } = await import('/src/render/foeTelegraph.js');
  const { makeBlow, BLOW_COLOR, IRON_COLOR } = await import('/src/ai/foeBlows.js');
  const { BLOW_PALETTES, dangerOf } = await import('/src/render/dangerPalette.js');
  const { perspective, lookAt } = await import('/src/world/mat4.js');
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; document.body.appendChild(c);
  const gl = c.getContext('webgl2', { alpha: false, preserveDrawingBuffer: true });
  const pass = new FoeTelegraphPass(gl);
  const proj = perspective(1.0, 1, 0.1, 100), view = lookAt([0, 14, 0.001], [0, 0, 0], [0, 1, 0]);
  const out = {};
  for (const key of Object.keys(BLOW_PALETTES)) {
    for (const fill of [1, 0.5]) {
      const danger = dangerOf((k) => (k === 'dangerPalette' ? key : k === 'telegraphFill' ? fill : undefined));
      // Each blow on its own frame, so one ring's pixels never stand in for the other's.
      const frame = (b) => {
        gl.viewport(0, 0, 256, 256); gl.clearColor(0.18, 0.18, 0.18, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        pass.draw([{ blow: b, phase: { t: 0.2, flash: 0 } }], proj, view, null, { danger });
        const px = new Uint8Array(256 * 256 * 4); gl.readPixels(0, 0, 256, 256, gl.RGBA, gl.UNSIGNED_BYTE, px); return px;
      };
      const ironPx = frame(makeBlow('ring', [0, 0, 0], 0, 0, IRON_COLOR, 'iron', 1));
      const px = frame(makeBlow('ring', [0, 0, 0], 0, 0, BLOW_COLOR, 'poise', 1));
      // The most saturated pixel on each half, early in the wind-up (near the landing the line warms toward white).
      const brightest = (x0, x1, p = px) => { let best = null, bs = -1; for (let y = 0; y < 256; y++) for (let x = x0; x < x1; x++) { const i = (y * 256 + x) * 4, s = Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]); if (s > bs) { bs = s; best = [p[i], p[i + 1], p[i + 2]]; } } return best; };
      const insideSum = (x0, x1) => { let s = 0; for (let y = 0; y < 256; y++) for (let x = x0; x < x1; x++) { const i = (y * 256 + x) * 4; s += Math.abs(px[i] - 46) + Math.abs(px[i + 1] - 46) + Math.abs(px[i + 2] - 46); } return s; };
      out[`${key}/${fill}`] = { poise: brightest(0, 256), iron: brightest(0, 256, ironPx), poiseIn: insideSum(0, 256), want: { poise: danger.blows.poise, iron: danger.blows.iron }, shot: c.toDataURL('image/png') };
    }
  }
  return { out, err: gl.getError() };
});
const close = (got, want) => { const n = Math.hypot(...want) || 1, m = Math.hypot(...got) || 1; return want.reduce((s, w, i) => s + (w / n) * (got[i] / m), 0); };
for (const [k, r] of Object.entries(result.out)) {
  await probe.check(`${k}: poise outline in the palette's poise colour`, close(r.poise, r.want.poise) > 0.97, `${r.poise} vs ${r.want.poise}`);
  await probe.check(`${k}: iron outline in the palette's iron colour`, close(r.iron, r.want.iron) > 0.97, `${r.iron} vs ${r.want.iron}`);
  if (shots) { mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, `danger-${k.replace('/', '-')}.png`), Buffer.from(r.shot.split(',')[1], 'base64')); }
}
for (const key of Object.keys(result.out).filter((k) => k.endsWith('/1')).map((k) => k.split('/')[0])) {
  const full = result.out[`${key}/1`].poiseIn, half = result.out[`${key}/0.5`].poiseIn;
  await probe.check(`${key}: Danger fill 50% dims the inside`, half < full * 0.97, `${half} < ${full}`);
}
await probe.check('no GL error and no page error', result.err === 0 && probe.errors.length === 0, probe.errors.join(' | '));
process.exit(await probe.close());
