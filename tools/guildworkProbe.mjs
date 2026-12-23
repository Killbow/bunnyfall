// Starts every guild job (src/quests/guildwork/, GW*.js) in the real game, in Daggerfall, the way a guild's "Get quest"
// would after the offer, and prints each one's expanded offer, accept and log text so unresolved names stand out.
// Also checks the guild pools hold the jobs. Run: ARENA2_PATH=... node tools/guildworkProbe.mjs (CHROMIUM_PATH: the browser)
import { createServer } from 'vite';
import { chromium } from 'playwright';

process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/pw-browsers';
const server = await createServer({ root: process.cwd(), server: { port: 5226, strictPort: true, hmr: false, watch: null } });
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
  // Started by name, a quest has no clicked questor and says so: expected here.
  if (/GW[A-Z]{2}\d\d|\[quest\]/.test(t) && m.type() !== 'log' && !/expecting a Questor NPC/.test(t)) errors.push(`[console] ${t}`);
});
const until = async (fn, cap = 90000) => {
  const t0 = Date.now();
  for (;;) {
    const v = await fn().catch(() => null);
    if (v) return v;
    if (Date.now() - t0 > cap) return null;
    await page.waitForTimeout(250);
  }
};

await page.goto('http://localhost:5226/play/?world&region=Daggerfall&loc=Daggerfall&shot&novideo&play');
const booted = await until(() => page.evaluate(() => (window.__mode ? window.__mode() : null)), 420000);
console.log(`boot: ${booted}`);
await until(() => page.evaluate(() => window.__streamIdle?.() === true), 240000);
await until(() => page.evaluate(async () => !!(await import('/src/quests/staffQuest.js')).notedQuestMachine()), 60000);

const report = JSON.parse(await page.evaluate(async () => {
  const machine = (await import('/src/quests/staffQuest.js')).notedQuestMachine();
  const { QuestListsManager } = await import('/src/systems/quest/questLists.js');
  const { GUILD_GROUPS } = await import('/src/formats/factionFile.js');
  const pack = await (await import('/src/systems/quest/questData.js')).loadQuestPack();
  const lists = new QuestListsManager({ readListTable: pack.readListTable });
  const pool = (g, rank) => (lists.getGuildQuestPool(GUILD_GROUPS[g], 'M', 0, 0, rank) ?? []).map((q) => q.name).filter((n) => n.startsWith('GW'));
  const pools = { fighters9: pool('FightersGuild', 9), mages9: pool('MagesGuild', 9), thieves9: pool('GeneralPopulace', 9),
    brotherhood9: pool('DarkBrotherHood', 9), temples9: pool('HolyOrder', 9), knights9: pool('KnightlyOrder', 9) };
  const text = (q, id) => {
    const m = q.getMessage(id);
    if (!m) return null;
    return m.getTextTokens(0, () => 0).map((t) => t.text ?? '').join(' ').replace(/\s+/g, ' ').trim();
  };
  const out = [];
  const names = Object.values(pools).flat();
  for (const n of names) {
    let quest = null, error = null;
    try { quest = machine.startQuestByName(n); } catch (e) { error = String(e?.message ?? e); }
    for (let i = 0; i < 8; i++) machine.tick();
    out.push({
      n, started: !!quest, error, complete: !!quest?.questComplete, tombstoned: !!quest?.questTombstoned,
      offer: quest && text(quest, 1000), accept: quest && text(quest, 1002), log: quest && text(quest, 1010),
    });
  }
  return JSON.stringify({ pools, out });
}));
console.log(JSON.stringify(report.pools));
let bad = 0;
for (const r of report.out) {
  const all = `${r.offer} ${r.accept} ${r.log}`;
  const loose = /BLANK|_[A-Za-z0-9.]+_|%[a-z]{2,3}\b|=\w+_/.test(all);
  const ok = r.started && !r.error && !r.complete && !r.tombstoned && !loose;
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${r.n}${r.error ? ` error ${r.error}` : ''}${r.complete ? ' ended at once' : ''}`);
  console.log(`     offer: ${r.offer}\n     accept: ${r.accept}\n     log: ${r.log}`);
}
console.log(`errors: ${errors.length ? errors.slice(0, 10).join(' | ') : 'none'}`);
await browser.close();
await server.close();
process.exit(bad || errors.length ? 1 : 0);
