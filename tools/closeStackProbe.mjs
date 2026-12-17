// Browser check for U4 (one close stack): open each window family from its key, press Escape, and see the window
// close without the pause menu opening in its place. Then a kit dialog over the inventory and over the pause menu:
// the first Escape closes only the dialog, the second the window under it.
// Run: ARENA2_PATH=... node tools/closeStackProbe.mjs [shots dir]
import { startProbe } from './lib/probe.mjs';

const shots = process.argv[2] ?? null;
const probe = await startProbe({ port: 5233, shots });
const { page } = probe;
await probe.open('/play/?world&novideo&test=redguard-archer&play');
// A test start in the world: the HUD stands. (`__mode` is only published with ?shot, and a test preset leaves
// chargenDone unset, so probe.booted() never answers here.)
await probe.check('the character boots into the world', !!(await probe.until(() => (document.querySelector('.hud')?.getClientRects().length ?? 0) > 0, 900000)));
for (let i = 0; i < 4; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(1500); }

// What stands over the game: visible body children (by id or class), the overlay stack and the kit layers.
const state = () => page.evaluate(async () => {
  const ov = await import('/src/ui/enhancedOverlays.js');
  const ls = await import('/src/ui/kit/layerStack.js');
  const shown = [...document.body.children].filter((n) => {
    if (n.tagName === 'SCRIPT' || n.tagName === 'CANVAS' || n.tagName === 'STYLE') return false;
    const r = n.getBoundingClientRect(), cs = getComputedStyle(n);
    return r.width > 120 && r.height > 120 && cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05;
  }).map((n) => n.id || String(n.className).split(' ')[0] || n.tagName)
    // Pieces of the HUD that come and go by themselves (a notice, the hurt edge) are not windows.
    .filter((k) => !['enhanced-notice', 'hurt-edge', 'enhanced-hitnums', 'hud', 'DIV'].includes(k));
  return { overlay: ov.overlayOpen(), layers: ls.openLayerCount(), shown };
});
const settle = () => page.waitForTimeout(2500);
const base = await state();
console.log('base', JSON.stringify(base));
const same = (a, b) => a.overlay === b.overlay && a.layers === b.layers && a.shown.join() === b.shown.join();

const FAMILIES = [
  ['inventory', 'F6'], ['character sheet', 'F5'], ['logbook', 'KeyL'], ['notebook', 'KeyN'],
  // The event board (Equal), chat, social and conversations need the online world or a person to talk to.
  ['automap', 'KeyM'], ['travel map', 'KeyV'], ['spellbook', 'Backspace'], ['rest', 'KeyR'],
  ['menu', 'Escape'],
];
const only = process.env.FAMILIES?.split(',');
for (const [name, key] of FAMILIES) {
  if (only && !only.includes(name)) continue;
  // Focus goes back to the page between families, as a player's next key would reach the game.
  const focus = await page.evaluate(() => { const a = document.activeElement; const d = a ? `${a.tagName}#${a.id}.${String(a.className).split(' ')[0]}` : null; a?.blur?.(); return d; });
  if (process.env.DIAG) console.log(`diag before ${name}: focus ${focus}`);
  await page.keyboard.press(key);
  await settle();
  const open = await state();
  const opened = !same(open, base);
  if (!opened) { await probe.check(`${name} (${key}) opens something`, false, JSON.stringify(open)); continue; }
  if (shots) await page.screenshot({ path: `${shots}/open-${name.replace(/ /g, '-')}.png` });
  await page.keyboard.press('Escape');
  await settle();
  const after = await state();
  const ok = same(after, base);
  await probe.check(`Escape closes the ${name}`, ok, `${JSON.stringify(open)} -> ${JSON.stringify(after)}`);
  // Leave a clean slate for the next family.
  for (let i = 0; i < 3 && !same(await state(), base); i++) { await page.keyboard.press('Escape'); await settle(); }
}

// A kit dialog over a window (the inventory, the pause menu): Escape closes the dialog first, the window next.
for (const [name, key] of [['inventory', 'F6'], ['menu', 'Escape']]) {
  if (only && !only.includes(`dialog:${name}`)) continue;
  await page.keyboard.press(key);
  await settle();
  const under = await state();
  await page.evaluate(async () => {
    const { confirmDialog } = await import('/src/ui/kit/kit.js');
    confirmDialog({ title: 'Probe', text: 'A dialog over a window' });
  });
  await settle();
  const withDialog = await state();
  if (shots) await page.screenshot({ path: `${shots}/dialog-over-${name}.png` });
  await page.keyboard.press('Escape');
  await settle();
  const one = await state();
  await probe.check(`over the ${name}, the first Escape closes only the dialog`, !same(under, base) && same(one, under) && withDialog.layers === under.layers + 1,
    `${JSON.stringify(under)} + dialog -> ${JSON.stringify(one)}`);
  await page.keyboard.press('Escape');
  await settle();
  const two = await state();
  await probe.check(`over the ${name}, the second Escape closes the ${name}`, same(two, base), JSON.stringify(two));
  for (let i = 0; i < 2 && !same(await state(), base); i++) { await page.keyboard.press('Escape'); await settle(); }
}

// R4: the status tiles answer a pointer with the pad's cursor freed (controller look on), not only the mouse's.
if (!only || only.includes('pad tips')) {
  await page.keyboard.press('KeyY');
  await settle();
  const tips = await page.evaluate(async () => {
    const { setControllerLook } = await import('/src/player/lookFilter.js');
    setControllerLook(true);
    await new Promise((r) => setTimeout(r, 3000));
    const stat = document.querySelector('.hud-stat');
    return stat ? { tips: stat.classList.contains('tips'), ending: stat.classList.contains('ending') } : null;
  });
  await probe.check('with the pad\'s cursor freed, the status tiles take tips (and not the mouse\'s end-a-spell)', !!tips?.tips && !tips.ending, JSON.stringify(tips));
}
console.log(`page errors: ${probe.errors.length}${probe.errors.length ? ` (${probe.errors.slice(0, 3).join(' | ')})` : ''}`);
process.exit(await probe.close());
