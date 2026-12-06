// Two clients in one group conversation (src/quests/groupTalk.js) in Chromium: two pages, each with its own quest copy
// and window, joined by a stand-in for the hub that hands each page's words to the other. Walks a pick, a split vote
// on a party reply, then agreement. Needs a Vite dev server (`npx vite --port 5199`; PROBE_URL overrides the address).
// Run with `node tools/questGroupProbe.mjs`; PROBE_SHOTS=<dir> also writes screenshots.
import { chromium } from 'playwright';

const shots = process.env.PROBE_SHOTS ?? null;
const BASE = process.env.PROBE_URL ?? 'http://localhost:5199/';
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` - ${detail}` : ''}`);
};

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const errors = [];
const pages = {};
for (const who of ['Ada', 'Bram']) {
  const ctx = await browser.newContext({ viewport: { width: 760, height: 560 }, deviceScaleFactor: shots ? 2 : 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400 && /\/src\/(quests|ui\/conversation|ui\/kit)\//.test(r.url())) errors.push(`${who}: ${r.status()} ${r.url()}`); });
  pages[who] = page;
}
// The hub: a word one page says reaches the other.
for (const [who, page] of Object.entries(pages)) {
  const other = who === 'Ada' ? 'Bram' : 'Ada';
  await page.exposeBinding('__say', async (_src, f) => { await pages[other].evaluate(([from, word]) => window.__hear(from, word), [who, f]); });
}
for (const [who, page] of Object.entries(pages)) {
  await page.goto(`${BASE}skins.html`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { document.body.replaceChildren(); document.body.style.background = '#223'; });
  await page.evaluate(async (me) => {
    const { wearKit } = await import('/src/ui/kit/page.js');
    const { setTheme } = await import('/src/ui/theme/themeManager.js');
    const { openConversation } = await import('/src/quests/conversation.js');
    const { GroupTalk } = await import('/src/quests/groupTalk.js');
    const { openConversationWindow } = await import('/src/ui/conversation/conversationWindow.js');
    const { partyQuest } = await import('/tools/fixtures/quests/partyQuest.mjs');
    wearKit(document);
    setTheme('classic');
    const started = [];
    const quest = { uid: me === 'Ada' ? 11 : 12, questName: 'TINY01', qs: { stage: 'ask', objectives: {}, choices: {}, convo: {}, talked: [], acts: {}, ending: null },
      clearTask() {}, startTask(s) { started.push(s.name); } };
    const conv = openConversation(quest, '_keeper_', { file: partyQuest() });
    const g = new GroupTalk({ me, host: 'Ada', conv, q: 'TINY01', s: 'ask', w: '_keeper_', say: (f) => window.__say(f), now: () => Date.now(), nameOf: (a) => a });
    window.__hear = (from, f) => g.hear(from, f);
    openConversationWindow({ conv, speaker: '_keeper_', speakerName: 'Mother Ossery', group: g.windowView() });
    window.__probe = {
      line: () => document.querySelector('.qconv-line')?.textContent ?? '',
      labels: () => [...document.querySelectorAll('.qconv-replies .ui-btn')].map((b) => b.textContent),
      chips: () => document.querySelector('.qconv-party')?.textContent ?? '',
      started: () => started.slice(),
      open: () => !!document.querySelector('.qconv'),
      joined: () => g.members.slice(),
    };
    if (me !== 'Ada') g.open();
  }, who);
}
const read = (who) => pages[who].evaluate(() => ({ line: window.__probe.line(), labels: window.__probe.labels(), chips: window.__probe.chips(), started: window.__probe.started(), open: window.__probe.open(), joined: window.__probe.joined() }));

let a = await read('Ada');
check('Bram joined Ada\'s conversation', a.joined.join(',') === 'Ada,Bram', a.joined.join(','));
check('the window shows who has not picked', /Waiting for Ada/.test(a.chips) && /Waiting for Bram/.test(a.chips), a.chips);

await pages.Ada.keyboard.press('1');
a = await read('Ada');
check('after Ada\'s pick the step waits for Bram', a.line === 'You came together.' && /Ada has picked/.test(a.chips), `${a.line} | ${a.chips}`);
if (shots) await pages.Ada.screenshot({ path: `${shots}/quest-group-wait.png` });
await pages.Bram.keyboard.press('2');
a = await read('Ada');
let b = await read('Bram');
check('both picked: both windows move on', a.line === 'Will you find it?' && b.line === 'Will you find it?', `${a.line} | ${b.line}`);

await pages.Ada.keyboard.press('1');   // the party reply
await pages.Bram.keyboard.press('2');  // not yet: split
a = await read('Ada');
check('a split vote shows on the replies and holds the step', a.line === 'Will you find it?' && a.labels[0].includes('(Ada)') && a.labels[1].includes('(Bram)'), a.labels.join(' | '));
if (shots) await pages.Ada.screenshot({ path: `${shots}/quest-group-split.png` });
await pages.Bram.keyboard.press('1');  // Bram comes round
a = await read('Ada');
b = await read('Bram');
check('agreement takes the party reply in both copies', a.line === 'Thank you all.' && b.line === 'Thank you all.'
  && a.started.some((s) => s.startsWith('r.ask')) && b.started.some((s) => s.startsWith('r.ask')), `${a.line} | ${b.line} | ${a.started} | ${b.started}`);
if (shots) await pages.Bram.screenshot({ path: `${shots}/quest-group-agreed.png` });

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
