// Renders a quest file's conversation window (src/ui/conversation/conversationWindow.js) in Chromium, in the Classic
// and Enhanced Plus themes, driving the real conversation runtime over tools/fixtures/quests/tinyQuest.mjs.
// Needs a Vite dev server for the game's modules: run `npx vite --port 5199` beside it (PROBE_URL overrides the address).
// Run with `node tools/questConversationProbe.mjs`; PROBE_SHOTS=<dir> also writes screenshots.
import { chromium } from 'playwright';

const shots = process.env.PROBE_SHOTS ?? null;
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` - ${detail}` : ''}`);
};

const BASE = process.env.PROBE_URL ?? 'http://localhost:5199/';

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const ctx = await browser.newContext({ viewport: { width: 900, height: 640 }, deviceScaleFactor: shots ? 2 : 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
// The host page's own requests (skins.html fetches the account) may 404 here; only the window's own files must load.
page.on('response', (r) => { if (r.status() >= 400 && /\/src\/(quests|ui\/conversation|ui\/kit)\//.test(r.url())) errors.push(`${r.status()} ${r.url()}`); });
page.on('requestfailed', (r) => { if (/\/src\//.test(r.url())) errors.push(`failed ${r.url()}`); });
for (const theme of ['classic', 'enhanced']) {
  await page.goto(`${BASE}skins.html`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { document.body.replaceChildren(); document.body.style.background = '#223'; });
  const report = await page.evaluate(async (themeId) => {
    const { wearKit } = await import('/src/ui/kit/page.js');
    const { setTheme } = await import('/src/ui/theme/themeManager.js');
    const { openConversation } = await import('/src/quests/conversation.js');
    const { openConversationWindow } = await import('/src/ui/conversation/conversationWindow.js');
    const { tinyQuest } = await import('/tools/fixtures/quests/tinyQuest.mjs');
    wearKit(document);
    setTheme(themeId);
    const quest = { uid: 7, questName: 'TINY01', qs: { stage: 'ask', objectives: {}, choices: {}, convo: {}, talked: [], acts: {}, ending: null }, clearTask() {}, startTask() {} };
    const conv = openConversation(quest, '_keeper_', { file: tinyQuest(), skill: () => 100 });
    let other = 0;
    openConversationWindow({ conv, speaker: '_keeper_', speakerName: 'Mother Ossery', other: () => { other++; } });
    const labels = () => [...document.querySelectorAll('.qconv-replies .ui-btn')].map((b) => b.textContent);
    const line = () => document.querySelector('.qconv-line')?.textContent ?? '';
    const first = { line: line(), labels: labels() };
    window.__probe = { line, labels, other: () => other, theme: document.documentElement.dataset.uiTheme };
    return first;
  }, theme);
  check(`${theme}: first line shown alone`, report.line === 'You look like someone who finds things.', report.line);
  check(`${theme}: replies numbered 1-4`, report.labels.every((l, i) => l.startsWith(String(i + 1))), report.labels.join(' | '));
  check(`${theme}: skill tag shown`, report.labels.some((l) => l.includes('[Streetwise]')));
  check(`${theme}: classic talk is the last reply`, report.labels.at(-1)?.endsWith('Talk about something else'));
  if (shots) await page.screenshot({ path: `${shots}/quest-conversation-${theme}.png` });
  await page.keyboard.press('2');
  const next = await page.evaluate(() => ({ line: window.__probe.line(), labels: window.__probe.labels() }));
  check(`${theme}: key 2 takes the gated reply to the next line`, next.line === 'Then you know where to look.', next.line);
  if (shots) await page.screenshot({ path: `${shots}/quest-conversation-${theme}-2.png` });
  await page.keyboard.press('2');
  const after = await page.evaluate(() => ({ other: window.__probe.other(), open: !!document.querySelector('.qconv') }));
  check(`${theme}: "something else" closes and opens classic talk`, after.other === 1 && !after.open, JSON.stringify(after));
}

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
