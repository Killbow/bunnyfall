// Browser check for the renaissance readability work: the arrow count in the main-hand quick cell (R3), and the
// in-game Reduced motion switch reaching the HUD sheets through the motion mirror (R1).
// Run: ARENA2_PATH=... node tools/hudReadProbe.mjs [shots dir]
import { startProbe } from './lib/probe.mjs';

const shots = process.argv[2] ?? null;
const probe = await startProbe({ port: 5231, shots });
const { page } = probe;
await probe.open('/play/?world&shot&novideo&test=redguard-archer');
await probe.check('the archer boots into the world', !!(await probe.booted()));
// The archer starts with a longsword in hand and bows in the pack: put a long bow in hand first.
await page.evaluate(async () => {
  const e = window.__playerEntity, { equipItem } = await import('/src/characters/equip.js');
  const bow = (e.items ?? []).find((i) => i.group === 'Weapons' && (i.templateIndex === 130 || i.templateIndex === 129));
  if (bow) equipItem(e, bow);
});
// The opening text stands over the HUD: dismiss it, then draw the bow (Z), again if the first press was eaten.
for (let i = 0; i < 4; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(2000); }
// The main-hand cell shows it with the quick diamond; under the crosshair in hotbar mode.
const readCount = () => probe.until(() => {
  const vis = (c) => c && c.textContent && c.offsetParent !== null;
  const cell = document.querySelector('.hud-qmain .hud-qcount'), read = document.querySelector('.hud-arrowcount');
  const c = vis(cell) ? cell : vis(read) ? read : null;
  return c ? { text: c.textContent, where: c === cell ? 'cell' : 'crosshair', conj: c.classList.contains('conjured') } : null;
}, 45000);
let count = null;
for (let i = 0; i < 3 && !count; i++) { await page.keyboard.press('KeyZ'); count = await readCount(); }
if (!count) console.log('diag', JSON.stringify(await page.evaluate(() => { const e = window.__playerEntity; const s = e?.equip?.slots ?? []; return { held: s.filter(Boolean).map((i) => `${i.group}:${i.templateIndex}`), arrows: (e?.items ?? []).filter((i) => i.templateIndex === 131).map((i) => i.stackCount), quick: document.querySelector('.hud-quick')?.className ?? null }; })));
await probe.check('the HUD shows the arrows left', !!count && /\d+/.test(count.text), JSON.stringify(count));
if (shots) await page.screenshot({ path: `${shots}/hud-arrows.png` });
const mirror = await page.evaluate(() => {
  const st = document.getElementById('ui-kit-motion-mirror');
  return { rules: (st?.textContent ?? '').split('\n').filter(Boolean).length, low: /hud-vital\.low \.hud-track/.test(st?.textContent ?? '') };
});
await probe.check('the motion mirror holds the HUD\'s still rules', mirror.rules > 20 && mirror.low, JSON.stringify(mirror));
const before = await page.evaluate(() => document.documentElement.dataset.uiMotion ?? null);
await page.evaluate(async () => { const m = await import('/src/ui/uiPrefs.js'); m.setPref('reducedMotion', true); });
const after = await probe.until(() => document.documentElement.dataset.uiMotion ?? null, 10000);
await probe.check('the switch marks the page reduced', before === null && after === 'reduced', `${before} -> ${after}`);
const still = await page.evaluate(() => {
  const el = document.createElement('div');
  el.className = 'hud-vital low';
  const tr = document.createElement('div');
  tr.className = 'hud-track';
  el.append(tr);
  document.querySelector('.hud-bars')?.append(el);
  const anim = getComputedStyle(tr).animationName;
  el.remove();
  return anim;
});
await probe.check('a low bar no longer pulses with the switch on', still === 'none', still);
console.log(`page errors: ${probe.errors.length}${probe.errors.length ? ` (${probe.errors.slice(0, 3).join(' | ')})` : ''}`);
process.exit(await probe.close());
