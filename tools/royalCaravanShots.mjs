// The Royal Caravan's room in the real game, with the game's own sky through the dome: the front, the rear and the dome
// by day, the dome and the Star Reader by night. For the owner to judge the look (phase A).
// Run: ARENA2_PATH=... node tools/royalCaravanShots.mjs [--phase=b] [outDir]. Default outDir: .superpowers/sdd/royal-shots
// (phase A) or .superpowers/sdd/royal-shots-b (phase B).
// CHROMIUM=<path> picks the browser when the installed Playwright's own is missing.
//
// How it stages the room: Vite serves the game with two in-memory edits (nothing on disk changes):
// - src/mods/contentOff.js: `royalWagon: false` reads `true`, so the royal room, its sky and its Star Reader run;
// - src/scenes/world.js: shot mode (`?shot`) also gets `window.__royalStage`, the world's modes and its scene-to-native
//   map and back, the player's feet and a sheathe, next to its other shot hooks.
// The game boots in Daggerfall at a set time of day; the script then calls the game's own caravan room entry
// (worldModes.js enterCaravanRoom -> caravanRoomEntry) with a royal room descriptor standing where the player stands, as
// pressing a parked royal caravan's door does, and poses the player inside. The HUD is hidden as its key hides it. The
// day shots come first; then the world clock is set to night (worldTick.js setWorldMinutes) for the night shots.
// Phase B (`--phase=b`): at 23:30, the same view without and with Stargazing (the host's setStargazing, no window
// open), the Star Reader's menu as the owner (the host's activateRoom, as pressing the reader does), Read the Stars
// from that menu, and a chart for a date four months on (skyReading of the clock plus 120 days, shown as the host shows
// it; the clock itself is not moved, so nothing in the world catches up).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { editsPlugin } from './frameProbe.mjs';

const ARGS = process.argv.slice(2);
const PHASE = (ARGS.find((a) => a.startsWith('--phase=')) ?? '--phase=a').slice(8);
if (!['a', 'b'].includes(PHASE)) throw new Error(`unknown --phase=${PHASE} (a or b)`);
const outDir = ARGS.find((a) => !a.startsWith('--')) || (PHASE === 'b' ? '.superpowers/sdd/royal-shots-b' : '.superpowers/sdd/royal-shots');
mkdirSync(outDir, { recursive: true });
const PORT = Number(process.env.PORT || 5244);
const TIMEOUT = Number(process.env.SHOT_TIMEOUT || 600000);

const EDITS = Object.freeze([
  { file: 'src/mods/contentOff.js', edits: [['  royalWagon: false,', '  royalWagon: true,']] },
  { file: 'src/scenes/world.js', edits: [[
    '    window.__look = (yaw, pitch) => { cam.yaw = yaw; cam.pitch = pitch; lookFilter.settle(); };',
    '    window.__look = (yaw, pitch) => { cam.yaw = yaw; cam.pitch = pitch; lookFilter.settle(); };\n'
      + '    window.__royalStage = { modes: () => modes, toNative: (p) => { const w = state.worldCoords(p); return [w.x, p[1] - state.compensation[1], w.z]; }, feet: () => [...player.pos], fromNative: (p) => caravanRooms.fromNative(p), sheathe: () => { if (!weaponRig.playerWeapon.sheathed) weaponRig.playerWeapon.toggleSheath(); }, royal: () => royalWagon, show: (w) => townTalk.showOverlay(w) };',
  ]] },
]);

const BOOT = `/play/?world&region=Daggerfall&loc=Daggerfall&class=1&novideo&shot&play&nofoes&weather=clear&tod=13:00`;
const NIGHT_MINUTE = 23 * 60 + 30;
// Phase B's view for the Stargazing pair: the reader, the lantern and the dome together, from the room's front, aimed
// over the reader so its hover name stays off the picture.
const GAZE_VIEW = { at: [0.3, -1.6], look: 'front', pitch: 0.27 };
const OTHER_MONTH_DAYS = 120;

// Each shot: where the player stands in the room's frame (x across, z forward; royalRoomModel.js), on the floor where
// the room's entry put them, and the look: 'front' or 'rear' (`turn` radians more), and the pitch in radians (up is positive).
const SHOTS = {
  day: [
    ['room-front-day.png', { at: [0, -1.2], look: 'front', pitch: 0.08 }],
    // Off the middle, so the hanging lantern over zone A is not in the eye, turned a little back to the centre.
    ['room-rear-day.png', { at: [-1.0, 6.0], look: 'rear', turn: -0.22, pitch: 0.12 }],
    ['room-dome-day.png', { at: [0.3, 0.4], look: 'front', pitch: 1.0 }],
  ],
  night: [
    ['room-dome-night.png', { at: [0.3, 0.4], look: 'front', pitch: 1.0 }],
    ['room-reader-night.png', { at: [0.4, 4.6], look: 'rear', pitch: -0.1 }],
  ],
};

/** The help button (a fixed "?" with its count, tutorialPopup.js `bf-tutorial-ask`, which comes back as tips arrive)
 * is hidden. */
const hideHelp = (page) => page.evaluate(() => {
  if (!document.getElementById('shot-hide-help')) { const st = document.createElement('style'); st.id = 'shot-hide-help'; st.textContent = '#bf-tutorial-ask { display: none !important; }'; document.head.append(st); }
  for (const e of document.querySelectorAll('body *')) if (/^\?\d*$/.test(e.textContent.replace(/\s+/g, '')) && ['fixed', 'absolute'].includes(getComputedStyle(e).position)) e.style.display = 'none'; });

/** Phase B: the Star Reader's menu, the sky chart and Stargazing, at 23:30. Returns the number of failed checks. */
async function phaseB(page) {
  let bad = 0;
  const check = (ok, what) => { if (!ok) { bad++; console.log('CHECK FAILED:', what); } };
  const shot = async (name) => { await hideHelp(page); await page.screenshot({ path: `${outDir}/${name}`, timeout: TIMEOUT }); console.log(`${outDir}/${name}`); };
  const texts = () => page.evaluate(() => document.body.innerText);
  await page.evaluate(async (minute) => { const T = await import('/src/world/worldTick.js'); T.setWorldMinutes(Math.floor(T.worldMinutes() / 1440) * 1440 + minute); }, NIGHT_MINUTE);
  await waitFrames(page, 12);
  await page.evaluate((s) => { window.__arenaCloseOverlays?.(); window.__royalPose(s); }, GAZE_VIEW);
  await waitFrames(page, 8);
  check(await page.evaluate(() => !window.__royalStage.royal().stargazing()), 'not stargazing before gaze-off');
  await shot('gaze-off-night.png');
  check(await page.evaluate(() => window.__royalStage.royal().setStargazing(true)), 'setStargazing(true) took');
  await waitFrames(page, 8);
  check(await page.evaluate(() => window.__royalStage.royal().stargazing()), 'still stargazing at gaze-on');
  await shot('gaze-on-night.png');
  await page.evaluate(() => window.__royalStage.royal().setStargazing(false));
  await page.waitForTimeout(6000);   // the hint's toast fades
  // The menu, as pressing the Star Reader opens it.
  check(await page.evaluate(() => window.__royalStage.royal().activateRoom('star:reader')), 'the reader answered');
  await page.waitForSelector('#star-reader-menu .reader-row', { timeout: 10000 });
  const rows = await page.evaluate(() => [...document.querySelectorAll('#star-reader-menu .reader-row')].map((b) => b.dataset.row));
  console.log('menu rows', JSON.stringify(rows));
  check(JSON.stringify(rows) === JSON.stringify(['read', 'gaze', 'upgrades', 'close']), 'the owner sees read, gaze, upgrades, close');
  await waitFrames(page, 4);
  await shot('menu-owner.png');
  // Read the Stars from the menu.
  await page.click('#star-reader-menu .reader-row[data-row="read"]');
  await page.waitForSelector('#star-chart canvas', { timeout: 10000 });
  await page.waitForTimeout(1500);
  const night = await page.evaluate(() => document.querySelector('#star-chart canvas')?.getAttribute('aria-label'));
  console.log('chart-night reading:', night);
  await shot('chart-night.png');
  // Close returns to the menu; its Close ends it.
  await page.click('#star-chart .chart-close');
  await page.waitForSelector('#star-reader-menu .reader-row', { timeout: 10000 });
  await page.click('#star-reader-menu .reader-row[data-row="close"]');
  await page.waitForTimeout(500);
  // Another month's chart: the same window, given that date's reading.
  const other = await page.evaluate(async (days) => {
    const { skyReading } = await import('/src/systems/royalWagon/starReading.js');
    const { createStarChart } = await import('/src/ui/starChartWindow.js');
    const T = await import('/src/world/worldTick.js');
    const now = skyReading(T.worldMinutes()), r = skyReading(T.worldMinutes() + days * 1440);
    window.__royalStage.show(createStarChart({ reading: r, nowMs: () => Date.now() }));
    return { now: now.signName, other: r.signName, date: r.date };
  }, OTHER_MONTH_DAYS);
  console.log('chart-other-month reading:', JSON.stringify(other));
  check(other.now !== other.other, 'another month shows another sign');
  await page.waitForSelector('#star-chart canvas', { timeout: 10000 });
  await page.waitForTimeout(1500);
  await shot('chart-other-month.png');
  const all = `${night} ${await page.evaluate(() => document.querySelector('#star-chart canvas')?.getAttribute('aria-label'))} ${await texts()}`;
  check(!/undefined|NaN/.test(all), 'no text says undefined or NaN');
  await page.evaluate(() => window.__arenaCloseOverlays?.());
  return bad;
}

const server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'error', plugins: [editsPlugin('royal-caravan-shots', EDITS)] });
await server.listen();
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let fails = 0;
const waitFrames = async (page, n) => {
  const f0 = await page.evaluate(() => window.__frame | 0);
  await page.waitForFunction((t) => (window.__frame | 0) >= t, f0 + n, { timeout: TIMEOUT, polling: 500 });
};
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await page.goto(`http://localhost:${PORT}${BOOT}`);
  // The world need not finish streaming the town: the room is its own scene. The name picker (namePicker.js) is answered
  // as a player would; the opening book and other notices close as the shot hooks close them; the fists are put away.
  await page.waitForFunction(() => !!window.__royalStage && (window.__frame | 0) >= 10, null, { timeout: TIMEOUT, polling: 1000 });
  await page.evaluate(() => {
    const form = document.querySelector('#bf-name-picker form');
    const inputs = form ? [...form.querySelectorAll('input')] : [];
    if (inputs[1] && !inputs[1].value) { inputs[1].value = 'Starling'; inputs[1].dispatchEvent(new Event('input', { bubbles: true })); }
    form?.querySelector('button')?.click();
    window.__arenaCloseOverlays?.();
    window.__royalStage.sheathe();
  });
  const entered = await page.evaluate(async () => {
    const S = window.__royalStage, modes = S.modes();
    const at = S.toNative(S.feet());
    const room = { v: 2, kind: 'royal', origin: at, turn: 0, step: at, yaw: 0 };
    const ok = await modes.enterCaravanRoom(room);
    // The room's frame in the scene, as royalRoomDraw.js draws its ribs and reader with it; the player stands at the
    // height the entry gave them.
    const { royalRoomMatrix } = await import('/src/travel/caravanRoomHost.js');
    const { transformPoint } = await import('/src/world/mat4.js');
    const m = royalRoomMatrix(modes.caravanRoom, S.fromNative), stand = S.feet();
    window.__royalPose = ({ at: [x, z], look, turn = 0, pitch }) => { const q = transformPoint(m, x, 0, z); window.__pose(q[0], stand[1], q[2], (look === 'rear' ? Math.PI : 0) + turn, pitch); return q; };
    (await import('/src/ui/hudShortcuts.js')).toggleHudRender();
    return { ok, mode: modes.mode, room: !!modes.caravanRoom, stand, origin: m ? [m[12], m[13], m[14]] : null };
  });
  console.log('entered', JSON.stringify(entered));
  if (!entered.ok || !entered.room) throw new Error('the royal room was not entered');
  // The arrival's toasts fade by themselves; the opening book closes on a key, as it says. The help button is hidden.
  await page.waitForTimeout(25000);
  await page.keyboard.press('Enter');
  await hideHelp(page);
  if (PHASE === 'b') fails += await phaseB(page);
  for (const when of PHASE === 'b' ? [] : ['day', 'night']) {
    if (when === 'night') {
      await page.evaluate(async (minute) => { const T = await import('/src/world/worldTick.js'); T.setWorldMinutes(Math.floor(T.worldMinutes() / 1440) * 1440 + minute); }, NIGHT_MINUTE);
      await waitFrames(page, 12);
    }
    for (const [name, s] of SHOTS[when]) {
      const q = await page.evaluate((s) => { window.__arenaCloseOverlays?.(); return [...window.__royalPose(s)].map((v) => +v.toFixed(2)); }, s);
      console.log(name, "posed at", JSON.stringify(q));
      await waitFrames(page, 8);
      await page.screenshot({ path: `${outDir}/${name}`, timeout: TIMEOUT });
      console.log(`${outDir}/${name}`, JSON.stringify(await page.evaluate(() => window.__royalStage.feet().map((v) => +v.toFixed(2)))));
    }
  }
  if (errors.length) { console.log('page errors:', errors.join(' | ')); fails++; }
} catch (e) {
  fails++;
  console.log('FAIL', e?.message ?? e);
} finally {
  await browser.close();
  await server.close();
}
process.exit(fails ? 1 : 0);
