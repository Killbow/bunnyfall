// The Royal Caravan's room in the real game, with the game's own sky through the dome: the front, the rear and the dome
// by day, the dome and the Star Reader by night. For the owner to judge the look (phase A).
// Run: ARENA2_PATH=... node tools/royalCaravanShots.mjs [outDir]. Default outDir: .superpowers/sdd/royal-shots.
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
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { editsPlugin } from './frameProbe.mjs';

const outDir = process.argv[2] || '.superpowers/sdd/royal-shots';
mkdirSync(outDir, { recursive: true });
const PORT = Number(process.env.PORT || 5244);
const TIMEOUT = Number(process.env.SHOT_TIMEOUT || 600000);

const EDITS = Object.freeze([
  { file: 'src/mods/contentOff.js', edits: [['  royalWagon: false,', '  royalWagon: true,']] },
  { file: 'src/scenes/world.js', edits: [[
    '    window.__look = (yaw, pitch) => { cam.yaw = yaw; cam.pitch = pitch; lookFilter.settle(); };',
    '    window.__look = (yaw, pitch) => { cam.yaw = yaw; cam.pitch = pitch; lookFilter.settle(); };\n'
      + '    window.__royalStage = { modes: () => modes, toNative: (p) => { const w = state.worldCoords(p); return [w.x, p[1] - state.compensation[1], w.z]; }, feet: () => [...player.pos], fromNative: (p) => caravanRooms.fromNative(p), sheathe: () => { if (!weaponRig.playerWeapon.sheathed) weaponRig.playerWeapon.toggleSheath(); } };',
  ]] },
]);

const BOOT = `/play/?world&region=Daggerfall&loc=Daggerfall&class=1&novideo&shot&play&nofoes&weather=clear&tod=13:00`;
const NIGHT_MINUTE = 23 * 60 + 30;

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
  await page.evaluate(() => { for (const e of document.querySelectorAll('body *')) if (/^\?\d*$/.test(e.textContent.replace(/\s+/g, '')) && ['fixed', 'absolute'].includes(getComputedStyle(e).position)) e.style.display = 'none'; });
  for (const when of ['day', 'night']) {
    if (when === 'night') {
      await page.evaluate(async (minute) => { const T = await import('/src/world/worldTick.js'); T.setWorldMinutes(Math.floor(T.worldMinutes() / 1440) * 1440 + minute); }, NIGHT_MINUTE);
      await waitFrames(page, 12);
    }
    for (const [name, s] of SHOTS[when]) {
      const q = await page.evaluate((s) => { window.__arenaCloseOverlays?.(); return [...window.__royalPose(s)].map((v) => +v.toFixed(2)); }, s);
      console.log(name, "posed at", JSON.stringify(q));
      await waitFrames(page, 8);
      await page.screenshot({ path: `${outDir}/${name}` });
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
