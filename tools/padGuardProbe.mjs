// D-19 in the browser: a fake standard pad stands in for navigator.getGamepads. Pressing LB must reach the game as a
// key the game's bindings read as Guard, on its first polled frame, and leave the shield guard (shieldGuard.js) where
// the keyboard's Guard key leaves it; LB with Y must use the crossbar slot and send LB's release.
// In this boot the weapon stays sheathed (also for a real Z press), so the guard itself does not rise for either input.
// Run: ARENA2_PATH=... node tools/padGuardProbe.mjs [--shots <dir>]
import { startProbe } from './lib/probe.mjs';

const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const probe = await startProbe({ port: 5199, path: process.env.PROBE_PATH ?? '/play/?world&shot&classic&novideo&play&test=nord-warrior', shots });
const { page } = probe;
await page.addInitScript(() => {
  const down = new Set();
  window.__fakePad = { down };
  const pad = () => ({ id: 'Xbox pad (STANDARD GAMEPAD)', mapping: 'standard', connected: true, index: 0, timestamp: performance.now(),
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.has(i), touched: down.has(i), value: down.has(i) ? 1 : 0 })) });
  Object.defineProperty(navigator, 'getGamepads', { value: () => [pad(), null, null, null], configurable: true });
  window.__padKeys = [];
  window.addEventListener('keydown', (e) => { if (String(e.code).startsWith('Joystick')) window.__padKeys.push([performance.now(), 'down', e.code]); }, true);
  window.addEventListener('keyup', (e) => { if (String(e.code).startsWith('Joystick')) window.__padKeys.push([performance.now(), 'up', e.code]); }, true);
});
await probe.open();
await probe.check('the game boots with the test character', !!(await probe.booted()));
const ready = await probe.until(async () => { const [, i, a] = await Promise.all([import('/src/combat/shieldGuard.js'), import('/src/ui/input.js'), import('/src/ui/inputActions.js')]); return a.getBinding(i.bindings(), 'Guard', false); }, 60000);
await probe.check('the Plus layout put Guard on LB', ready === 'JoystickButton4', `${ready}`);
// The start shows a message window; A closes it (in a window LB cycles tabs, so LB is only Guard in play).
const tapPad = async (i, ms = 400) => { await page.evaluate((b) => window.__fakePad.down.add(b), i); await page.waitForTimeout(ms); await page.evaluate((b) => window.__fakePad.down.delete(b), i); await page.waitForTimeout(800); };
for (let i = 0; i < 12; i++) {
  await tapPad(0);
  if (!(await page.evaluate(() => !!document.getElementById('plus-pad-prompts')?.classList.contains('on')))) break;
}
await page.evaluate(async () => { (await import('/src/ui/uiPrefs.js')).setPref('plusCrossbar', 'on'); });
// The guard needs a shield: give the test character the test kit's kite shield, then draw the weapon (X).
const shield = await page.evaluate(async () => {
  const [tr, inv, eq, g] = await Promise.all([import('/src/characters/testRoom.js'), import('/src/items/inventory.js'), import('/src/characters/equip.js'), import('/src/combat/shieldGuard.js')]);
  const e = window.__playerEntity;
  const row = tr.TEST_LOOT_BASES.find((r) => /Shield/.test(r.label));
  const it = tr.testItemOf(row);
  inv.addItem(e.items, it); eq.equipItem(e, it);
  return g.guardKeepOf(e);
});
await probe.check('the test character holds a shield', shield != null, `keep ${shield}`);
await page.waitForTimeout(2000);
await page.keyboard.down('KeyZ'); await page.waitForTimeout(300); await page.keyboard.up('KeyZ');
await page.waitForTimeout(2500);
if (shots) await page.screenshot({ path: `${shots}/drawn.png` });
const viaKey = await page.evaluate(async () => {
  const g = await import('/src/combat/shieldGuard.js');
  document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Mouse3', key: 'Mouse3', bubbles: true }));
  await new Promise((r) => setTimeout(r, 400));
  const up = g.guardState().up;
  document.dispatchEvent(new KeyboardEvent('keyup', { code: 'Mouse3', key: 'Mouse3', bubbles: true }));
  await new Promise((r) => setTimeout(r, 400));
  return { up };
});
const slotsSeen = await page.evaluate(async () => {
  const pp = await import('/src/ui/plusPad.js');
  const api = pp.crossbarApi();
  window.__slots = [];
  if (api) { const press = api.press; api.press = (i) => { window.__slots.push(i); return press?.(i); }; }
  return { api: !!api, inForce: pp.crossbarInForce() };
});
await probe.check('the crossbar is there', slotsSeen.api, JSON.stringify(slotsSeen));
const lb = await page.evaluate(async () => {
  const g = await import('/src/combat/shieldGuard.js');
  window.__padKeys.length = 0;
  const t0 = performance.now();
  window.__fakePad.down.add(4);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const first = window.__padKeys.find(([, k, c]) => k === 'down' && c === 'JoystickButton4');
  await new Promise((r) => setTimeout(r, 300));
  const [i] = await Promise.all([import('/src/ui/input.js')]);
  return { keyAfterMs: first ? first[0] - t0 : null, up: g.guardState().up, readsGuard: !!first && i.held(new Set([first[2]]), 'Guard') };
});
await probe.check('LB reaches the game as a key within two frames of the press', lb.keyAfterMs != null && lb.keyAfterMs < 60, JSON.stringify(lb));
await probe.check('the game reads that key as Guard', lb.readsGuard === true, JSON.stringify(lb));
await probe.check('and the guard stands as the keyboard Guard key left it', lb.up === viaKey.up, `pad ${lb.up}, key ${viaKey.up}`);
if (shots) await page.screenshot({ path: `${shots}/guard-up.png` });
const slot = await page.evaluate(async () => {
  const g = await import('/src/combat/shieldGuard.js');
  window.__fakePad.down.add(3);
  await new Promise((r) => setTimeout(r, 300));
  const r = { slots: window.__slots.slice(), up: g.guardState().up, lbUp: window.__padKeys.some(([, k, c]) => k === 'up' && c === 'JoystickButton4') };
  window.__fakePad.down.clear();
  await new Promise((r2) => setTimeout(r2, 300));
  return r;
});
await probe.check('LB + Y uses the crossbar slot', slot.slots.length === 1, JSON.stringify(slot));
await probe.check('and LB is let go for that hold', slot.up === false && slot.lbUp, JSON.stringify(slot));
await probe.check('no page error', probe.errors.length === 0, probe.errors.slice(0, 3).join(' | '));
process.exit(await probe.close());
