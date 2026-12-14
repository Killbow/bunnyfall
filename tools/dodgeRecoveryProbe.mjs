// Browser probe: a real double-tap dodge (through the motor) right after a swing's blow lands must not let the next
// swing start before the swing's own recovery is over (weaponStates.js owedRecoverySeconds).
// Run: ARENA2_PATH=... node tools/dodgeRecoveryProbe.mjs   (exit 1 on failure)
import { createServer } from 'vite';
import { chromium } from 'playwright';

process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/pw-browsers';
const server = await createServer({ root: process.cwd(), server: { port: 5224, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let failed = false;
const check = (label, ok, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? ` - ${detail}` : ''}`); if (!ok) failed = true; return ok; };
const until = async (fn, cap, arg) => { const end = Date.now() + cap; for (;;) { const v = await page.evaluate(fn, arg).catch(() => null); if (v) return v; if (Date.now() > end) return null; await page.waitForTimeout(100); } };

// The dev server loads far more modules than the default 250 resource entries; keep them all for the hook below.
await page.addInitScript(() => performance.setResourceTimingBufferSize(100000));
await page.goto('http://localhost:5224/play/?world&shot&play&test=nord-warrior&nofoes&novideo');
check('the world boots', await until(() => !!(window.__mode?.()) && !!window.__playerEntity?.chargenDone, 420000));
await page.waitForTimeout(3000);
// The live PlayerWeapon: the page shares the dev server's module instances, so its prototype is the game's.
const hooked = await page.evaluate(async () => {
  // Import the exact URL the game loaded, or the dev server hands back a second copy of the module.
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/combat\/playerWeapon\.js(\?|$)/.test(n));
  if (!url) return null;
  const { PlayerWeapon } = await import(url);
  const update = PlayerWeapon.prototype.update;
  PlayerWeapon.prototype.update = function (dt) { window.__pwLive = this; return update.call(this, dt); };
  // Each reset, with the machine as it was and as it is left, for the failure details.
  const end = PlayerWeapon.prototype.endLoadoutAttack;
  window.__resets = [];
  PlayerWeapon.prototype.endLoadoutAttack = function () {
    const pick = (m) => ({ state: m.state, frame: m.frame, ticks: m.ticks, now: m.now, until: m.cooldownUntil, tick: m.tick });
    const before = pick(this.machine);
    const r = end.call(this);
    window.__resets.push({ before, after: pick(this.machine) });
    return r;
  };
  return url;
});
check('the game\'s PlayerWeapon module is hooked', !!hooked, hooked ?? 'no resource entry for playerWeapon.js');
await page.locator('canvas').first().click({ position: { x: 640, y: 400 } }).catch(() => {});
const debug = () => page.evaluate(() => ({ ...JSON.parse(window.__weaponDebug()), live: !!window.__pwLive, sheathedLive: window.__pwLive?.sheathed ?? null }));
await until(() => !!window.__pwLive, 30000);
// sheathed starts undefined, which is drawn.
if ((await debug()).sheathedLive === true) await page.keyboard.press('KeyZ');
const drawn = await until(() => window.__pwLive && !window.__pwLive.sheathed && !(window.__playerEntity?.equipCountdown > 0), 30000);
check('a weapon is drawn', drawn, JSON.stringify(await debug()));
if (process.env.PROBE_SHOT) await page.screenshot({ path: process.env.PROBE_SHOT });

// Software GL frames can be slower than a quick tap; the motor reads keys once a frame, so each press and the gap
// between them must last a frame or more, and the two presses must still start within the motor's 250 ms window.
const frameMs = await page.evaluate(() => new Promise((res) => { const ts = []; const f = (t) => { ts.push(t); if (ts.length < 30) requestAnimationFrame(f); else res((ts.at(-1) - ts[0]) / (ts.length - 1)); }; requestAnimationFrame(f); }));
console.log(`frame ${frameMs.toFixed(1)} ms`);
const machine = () => page.evaluate(() => { const m = window.__pwLive.machine; return { state: m.state, frame: m.frame, hit: m.hitFrame ?? 2, now: m.now, until: m.cooldownUntil }; });
// True only when this press started a swing: the machine was Idle before it and is striking after it.
const swingNow = () => page.evaluate(() => { const m = window.__pwLive.machine; if (m.state !== 'Idle') return false; window.__attack(); return m.state !== 'Idle'; });
const landed = () => until(() => { const m = window.__pwLive.machine; return m.state !== 'Idle' && m.frame >= (m.hitFrame ?? 2); }, 10000);

// An uninterrupted cycle: seconds of machine time from one swing's start to the next accepted swing.
const plainCycle = async () => {
  await until(() => window.__pwLive.machine.state === 'Idle' && window.__pwLive.machine.now >= window.__pwLive.machine.cooldownUntil, 10000);
  if (!await swingNow()) return null;
  const t0 = (await machine()).now;
  for (let i = 0; i < 200; i++) { await page.waitForTimeout(25); if ((await machine()).state === 'Idle' && await swingNow()) return (await machine()).now - t0; }
  return null;
};
const plain = await plainCycle();
check('an uninterrupted swing cycle is measured', plain > 0, `${plain?.toFixed(3)} s`);

await until(() => window.__pwLive.machine.state === 'Idle' && window.__pwLive.machine.now >= window.__pwLive.machine.cooldownUntil, 10000);
check('a second swing starts', await swingNow());
const t0 = (await machine()).now;
check('its blow lands', await landed());
// A double tap of forward within the motor's 250 ms window is a dodge; a longsword's grip makes it cut the swing.
const press = Math.ceil(frameMs * 1.5) + 10;
check('the double tap fits the motor window at this frame rate', press * 2 <= 250, `${press} ms a press`);
const resetsBefore = await page.evaluate(() => window.__resets.length);
await page.keyboard.down('KeyW'); await page.waitForTimeout(press); await page.keyboard.up('KeyW');
await page.waitForTimeout(press);
await page.keyboard.down('KeyW'); await page.waitForTimeout(press); await page.keyboard.up('KeyW');
const cut = await until((n) => window.__resets.length > n && window.__resets.at(-1).before.state !== 'Idle', 2000, resetsBefore);
const after = await machine();
check('the dodge cut the swing short', !!cut, await page.evaluate(() => JSON.stringify(window.__resets.at(-1) ?? null)));
check('the rest of the swing is kept as a lockout', after.until > after.now, `${(after.until - after.now).toFixed(3)} s owed; resets ${await page.evaluate(() => JSON.stringify(window.__resets))}`);
const refused = !(await swingNow());
check('a swing pressed straight after the dodge is refused', refused, JSON.stringify(await machine()));
let next = null;
for (let i = 0; i < 200 && next == null; i++) { await page.waitForTimeout(25); if (await swingNow()) next = (await machine()).now - t0; }
check('the next swing comes no sooner than an uninterrupted one', next != null && next >= plain - 0.05, `dodged ${next?.toFixed(3)} s vs plain ${plain?.toFixed(3)} s`);
check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
