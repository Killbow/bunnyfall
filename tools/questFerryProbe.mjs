// Plays "Past the Reeds" (src/quests/files/FERRY01.js) in the real game on real data: boots the world in Wayrest,
// hears of the ferrywoman from a townsperson, reads her house's name on its door, walks in, where the quest starts,
// talks to her in the quest window, and steps through each stage, with a screenshot of each.
// Run: ARENA2_PATH=... node tools/questFerryProbe.mjs (SHOTS sets the screenshot dir).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS ?? 'ferry-shots';
mkdirSync(SHOTS, { recursive: true });
const EDDA_KEY = 67074;

process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/pw-browsers';
const server = await createServer({ root: process.cwd(), server: { port: 5223, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message)));
page.on('console', (m) => {
  const t = m.text();
  if (/\[quests?\]/.test(t)) console.log(`  [page] ${t}`);
  if (m.type() === 'error' && !/CURSOR\.IMG|status of 40[24]|status of 502/.test(t)) errors.push(`[console] ${t}`);
});

const rows = [];
const check = (label, ok, detail = '') => {
  rows.push({ label, ok: !!ok });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? ` - ${detail}` : ''}`);
  return !!ok;
};
const until = async (fn, cap = 90000) => {
  const t0 = Date.now();
  for (;;) {
    const v = await fn().catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > cap) return null;
    await page.waitForTimeout(250);
  }
};
const frame = () => page.evaluate(() => window.__frame ?? 0);
const waitFrames = async (n) => { const f0 = await frame(); await until(async () => (await frame()) >= f0 + n, 60000); };
const shot = async (name) => { try { await page.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 120000 }); } catch (e) { console.log(`  [note] screenshot ${name}: ${e.name}`); } };
const mode = () => page.evaluate(() => (window.__mode ? window.__mode() : null));
const J = async (expr, arg) => JSON.parse(await page.evaluate(expr, arg) ?? 'null');
const finish = async () => {
  check('no page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  await browser.close();
  await server.close();
  const failed = rows.filter((r) => r.ok === false).length;
  console.log(`\n${rows.length - failed}/${rows.length} ok`);
  process.exit(failed ? 1 : 0);
};

// A ready-made character (src/characters/testRoom.js): character creation would hold the quest tick.
await page.goto('http://localhost:5223/play/?world&region=Wayrest&loc=Wayrest&shot&novideo&play&test=nord-warrior');
const booted = await until(() => page.evaluate(() => (window.__mode ? window.__mode() : null)), 420000);
check('the game boots in Wayrest', !!booted, `mode ${booted}`);
if (!booted) await finish();
const chargen = await page.evaluate(() => window.__chargenFlow?.()?.state ?? null);
console.log(`  [note] chargen state: ${chargen}`);
await until(() => page.evaluate(() => window.__streamIdle?.() === true), 240000);
// A new character is asked their name once, and the main quest's opening message waits for a key: both hold the
// quest tick, so answer them as a player would.
const clearTheWay = async () => {
  for (let i = 0; i < 30; i++) {
    const done = page.locator('button', { hasText: 'Done' });
    if (await done.count()) {
      const inputs = page.locator('input[type="text"], input:not([type])');
      if (await inputs.count() >= 2) { await inputs.nth(0).fill('Probe'); await inputs.nth(1).fill('Rower'); }
      await done.first().click().catch(() => {});
      await page.waitForTimeout(400);
      continue;
    }
    if (!(await page.evaluate(() => window.__overlayKind?.() ?? null))) return true;
    await page.keyboard.press('Space');
    await page.waitForTimeout(400);
  }
  return false;
};
console.log(`  [note] the way clear outside: ${await clearTheWay()}`);
await shot('ferry-01-wayrest');

// Wayrest's townsfolk tell of her: one "Any news?", with the page's dice pinned (a townsperson tells one rumour a
// conversation, as in Daggerfall). Hearing it marks her house on the town map, by its name.
const news = await page.evaluate(() => { const r = Math.random; Math.random = () => 0; try { return window.__askNews?.() ?? null; } finally { Math.random = r; } });
check('a Wayrest townsperson tells of the ferrywoman', /Edda Fenwick/.test(news ?? ''), JSON.stringify(news));
const marked = await J(async () => JSON.stringify((await import('/src/maps/discovery.js')).discoveredBuildings('23:Wayrest').find((b) => b.buildingKey === 67074) ?? null));
check('the rumour marks her house on the map by its name', marked?.displayName === 'The Ferrywoman\'s House' && marked?.buildingType === 18, JSON.stringify(marked));
await page.keyboard.press('m');
if (await until(() => page.evaluate(() => window.__overlayKind?.() ?? null), 8000)) {
  await waitFrames(4);
  await shot('ferry-01-town-map');
  await page.keyboard.press('Escape');
  await until(async () => !(await page.evaluate(() => window.__overlayKind?.() ?? null)), 8000);
} else console.log('  [note] the town map did not open on M');

// The ferrywoman's door: the one whose building key is hers.
const doors = await page.evaluate(() => window.__doors());
const pick = await J((key) => JSON.stringify(window.__doors().map((d, i) => ({ d, b: JSON.parse(window.__buildingAt(i) ?? 'null') })).find((x) => x.b?.buildingKey === key) ?? null), EDDA_KEY);
check('her house has a door in Wayrest', !!pick, `${doors.length} doors`);
if (!pick) await finish();
// A home is locked at night, but hers opens at any hour while she waits for the player (quests/offers.js
// giverWaitsAt): walk up at eleven at night, with no deed and no lockpick.
const minute = await page.evaluate(async () => {
  const { worldMinutes } = await import('/src/world/worldTick.js');
  const m = worldMinutes();
  window.__setWorldMinutes(m - (m % 1440) + 1380 + (m % 1440 > 1380 ? 1440 : 0));
  return (await import('/src/world/worldTick.js')).worldMinutes();
});
console.log(`  [note] clock at minute ${minute % 1440} of the day; building ${JSON.stringify(pick.b)}`);
// The door names her house by itself: forget the rumour's mark first.
await page.evaluate(async () => (await import('/src/maps/discovery.js')).undiscoverBuilding('23:Wayrest', 67074));
const { pos, normal } = pick.d;
await page.evaluate(([x, y, z, yaw]) => window.__pose(x, y, z, yaw, -0.05), [pos[0] + normal[0] * 1.5, pos[1] - 1.2, pos[2] + normal[2] * 1.5, Math.atan2(-normal[0], -normal[2])]);
await waitFrames(6);
// The door's plaque ("To <name>") is a page element over the view.
const plaque = await until(() => page.evaluate(() => [...document.querySelectorAll('body *')].map((n) => n.childElementCount === 0 ? n.textContent : '')
  .find((x) => /Ferrywoman's House/.test(x ?? '')) ?? null), 15000);
check('her door says "The Ferrywoman\'s House"', !!plaque, plaque ?? 'no plaque names it');
await shot('ferry-01-door');
const entered = await page.evaluate(() => window.__enter());
// At night her door answers first ('Someone calls out, "Come in."'), a message that waits for a key.
await page.waitForTimeout(1500);
const answered = await page.evaluate(() => window.__overlayKind?.() ?? null);
if (answered) {
  await shot('ferry-01-come-in');
  // The greeting (a ChoiceWindow) closes on Enter, E, Escape or a click; the door opens as it closes.
  await page.keyboard.press('Enter');
  console.log(`  [note] the door answers (${answered}); still up after Enter: ${await page.evaluate(() => window.__overlayKind?.() ?? null)}`);
}
const inside = await until(async () => JSON.parse(await page.evaluate(() => window.__building()) ?? 'null'), 60000);
check('the player walks into her house at night', entered && !!inside, `entered ${entered}, mode ${await mode()}, building ${JSON.stringify(inside)}`);

console.log(`  [note] the way clear inside: ${await clearTheWay()}`);
// The offer: within a second or two of standing inside, the quest starts and she is placed.
const started = await until(() => page.evaluate(async () => {
  const machine = (await import('/src/quests/staffQuest.js')).notedQuestMachine();
  return machine ? [...machine.quests.values()].some((q) => q.questName === 'FERRY01') : null;
}), 30000);
check('walking in starts "Past the Reeds"', !!started);
if (!started) {
  // What the offer saw: the building, the town's map id, the file's address, and whether the quest was held.
  console.log(`  [note] offer: ${await page.evaluate(async () => {
    const machine = (await import('/src/quests/staffQuest.js')).notedQuestMachine();
    const { giverBuilding } = await import('/src/quests/offers.js');
    const { questFileFor, questSwitchOn } = await import('/src/quests/index.js');
    const world = machine?.deps?.world;
    const file = questFileFor('FERRY01');
    return JSON.stringify({
      machine: !!machine, world: !!world, inside: world?.playerInside?.() ?? null,
      mapId: world?.currentLocation?.()?.mapTableData?.mapId ?? null, file: !!file, on: questSwitchOn('quests.ferry01'),
      at: file ? giverBuilding(file) : null, quests: machine ? [...machine.quests.values()].map((q) => q.questName) : null,
    });
  })}`);
}
await waitFrames(10);
await shot('ferry-02-her-house');
if (!started) await finish();

// Each stage: talk through the real window (its reply buttons clicked), or finish an objective as the world would.
const stage = () => page.evaluate(async () => {
  const machine = (await import('/src/quests/staffQuest.js')).notedQuestMachine();
  const q = [...machine.quests.values()].find((x) => x.questName === 'FERRY01');
  return q ? (q.qs?.ending ?? q.qs?.stage ?? null) : null;
});
const talk = (speaker) => page.evaluate(async (who) => {
  const machine = (await import('/src/quests/staffQuest.js')).notedQuestMachine();
  const q = [...machine.quests.values()].find((x) => x.questName === 'FERRY01');
  const door = await import('/src/quests/talkDoor.js');
  const conv = door.openQuestConversation(q, who);
  if (!conv) return false;
  door.showQuestConversation({ conv, quest: q, speaker: who });
  return true;
}, speaker);
const reply = async (text) => {
  const b = page.locator('.qconv-replies button', { hasText: text }).first();
  try { await b.waitFor({ timeout: 15000 }); } catch (e) {
    // What the screen shows instead: the open conversation windows and their lines.
    const seen = await page.evaluate(() => [...document.querySelectorAll('.qconv-window')].map((w) => w.innerText.replace(/\s+/g, ' ').slice(0, 300)));
    console.log(`  [note] no reply "${text}": ${seen.length} window(s) ${JSON.stringify(seen)}`);
    await shot('ferry-no-reply');
    check(`the reply "${text}" is offered`, false);
    await finish();
  }
  // Its number key, read now: once picked, the button is gone.
  const key = String(Number(await b.getAttribute('data-reply')) + 1);
  try { await b.click({ timeout: 20000 }); } catch {
    // A slow software-drawn world can keep Playwright from seeing the button settle, and the click may still land.
    // If the reply still stands, answer with its number key, as a player can.
    if (await b.count()) {
      console.log(`  [note] the reply "${text}" did not take a click: pressed ${key}`);
      await page.keyboard.press(key);
    }
  }
  await waitFrames(4);
};
const finishObjective = (stageId, obj) => page.evaluate(async ([s, o]) => {
  const machine = (await import('/src/quests/staffQuest.js')).notedQuestMachine();
  const q = [...machine.quests.values()].find((x) => x.questName === 'FERRY01');
  const { watchTask } = await import('/src/quests/compile.js');
  const { Symbol: QSym } = await import('/src/systems/quest/symbol.js');
  q.getTask(new QSym(watchTask(s, o)))?.start();
  return true;
}, [stageId, obj]);
const reach = async (id) => !!(await until(async () => (await stage()) === id, 20000));

check('she opens the talk', await talk('_edda_'));
await waitFrames(6);
const title = await page.evaluate(() => document.querySelector('.qconv-window')?.innerText ?? '');
check('she is Edda Fenwick', /Edda Fenwick/i.test(title), title.slice(0, 60));
await shot('ferry-03-hear');
await reply('Tell me about that night.');
await reply('Who else rows out of Wayrest?');
await shot('ferry-04-rival');
await reply('I will look in that shed.');
check('"I will look in that shed" moves to the search', await reach('search'));
await waitFrames(6);
await shot('ferry-05-search');
await finishObjective('search', 'reach');
await finishObjective('search', 'lamp');
check('the shed and the lantern move to the fight', await reach('fight'));
await waitFrames(6);
await shot('ferry-06-fight');
await finishObjective('fight', 'men');
check('two men down moves to the judging', await reach('judge'));
check('Hask talks', await talk('_hask_'));
await waitFrames(6);
await shot('ferry-07-judge');
await reply('Tell that to the guard.');
check('handing him over moves to the telling', await reach('tell'));
check('she hears it', await talk('_edda_'));
await waitFrames(6);
await reply('The guard has him now.');
await shot('ferry-08-tell');
await reply('Row safe.');
check('the quest ends in success', await reach('success'));
await waitFrames(10);
await shot('ferry-09-success');
await finish();
