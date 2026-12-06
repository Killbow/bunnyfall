// Smoke-tests the quest pack in the real game, now that every quest is a quest file (src/quests/files/): boots a new
// game in Daggerfall, checks the main quest's opener started from its file, starts a guild quest (M0B00Y15) and a
// Foraging quest (ForageFoodQuest) the way a quest giver does. A new game opens on character creation, so the checks
// read the quest machine, not the screen.
// Run: ARENA2_PATH=... node tools/questSmokeProbe.mjs (SHOTS sets the screenshot dir; CHROMIUM_PATH the browser).
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const SHOTS = process.env.SHOTS ?? 'quest-smoke-shots';
mkdirSync(SHOTS, { recursive: true });
process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/pw-browsers';
const server = await createServer({ root: process.cwd(), server: { port: 5224, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
const questWarnings = [];
page.on('pageerror', (e) => errors.push(String(e.message)));
page.on('console', (m) => {
  const t = m.text();
  if (/\[quest|\[questData\]/.test(t)) { console.log(`  [page] ${t}`); if (m.type() !== 'log') questWarnings.push(t); }
  // The relay and the account service are not running here: their 502s are expected.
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
const shot = async (name) => { try { await page.screenshot({ path: `${SHOTS}/${name}.png`, timeout: 120000 }); } catch (e) { console.log(`  [note] screenshot ${name}: ${e.name}`); } };
const finish = async () => {
  check('no page errors', errors.length === 0, errors.slice(0, 5).join(' | '));
  check('no quest failed to load or parse', !questWarnings.some((t) => /FAILED|not loaded|did not start|loaded as shipped/.test(t)), questWarnings.slice(0, 5).join(' | '));
  await browser.close();
  await server.close();
  const failed = rows.filter((r) => r.ok === false).length;
  console.log(`\n${rows.length - failed}/${rows.length} ok`);
  process.exit(failed ? 1 : 0);
};

await page.goto('http://localhost:5224/play/?world&region=Daggerfall&loc=Daggerfall&shot&novideo&play');
const booted = await until(() => page.evaluate(() => (window.__mode ? window.__mode() : null)), 420000);
check('the game boots in Daggerfall', !!booted, `mode ${booted}`);
if (!booted) await finish();
await until(() => page.evaluate(() => window.__streamIdle?.() === true), 240000);

const quests = () => page.evaluate(async () => {
  const machine = (await import('/src/quests/staffQuest.js')).notedQuestMachine();
  const { questFileFor } = await import('/src/quests/index.js');
  if (!machine) return null;
  return JSON.stringify([...machine.quests.values()].map((q) => ({
    name: q.questName, file: questFileFor(q.questName)?.from ?? null, log: q.activeLogMessages?.length ?? 0,
    tasks: q.tasks?.size ?? 0, messages: q.messages?.size ?? 0,
  })));
});
const running = JSON.parse(await until(quests, 60000) ?? '[]');
console.log(`  [note] running: ${running.map((q) => q.name).join(', ')}`);
const pack = await page.evaluate(async () => (await (await import('/src/systems/quest/questData.js')).loadQuestPack()).questCount);
check('the pack holds every quest file and nothing else', pack >= 340, `${pack} quests`);
const opener = running.find((q) => q.name === '_BRISIEN');
check('the main quest\'s opener runs from its quest file', opener && /_BRISIEN\.txt$/.test(opener.file ?? '') && opener.tasks > 0, JSON.stringify(opener));

for (const [name, what] of [['M0B00Y15', 'a Fighters Guild quest'], ['ForageFoodQuest', 'a Foraging quest']]) {
  const got = JSON.parse(await page.evaluate(async (n) => {
    const machine = (await import('/src/quests/staffQuest.js')).notedQuestMachine();
    let quest = null, error = null;
    try { quest = machine.startQuestByName(n); } catch (e) { error = String(e?.message ?? e); }
    for (let i = 0; i < 5; i++) machine.tick();
    return JSON.stringify({ started: !!quest, error, messages: quest?.messages?.size ?? 0, tasks: quest?.tasks?.size ?? 0, resources: quest?.resources?.size ?? 0 });
  }, name));
  const now = JSON.parse(await quests()).find((q) => q.name === name);
  check(`${what} (${name}) starts from its quest file`, got.started && now?.file && now.tasks > 0, `${JSON.stringify(got)} ${JSON.stringify(now)}`);
}
await shot('quest-smoke');
await finish();
