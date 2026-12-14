// Checks that a new game's opening quest text waits for character creation (the classic start boots behind chargen).
// Run: ARENA2_PATH=... node tools/introOrderProbe.mjs   (exit 1 when the opener starts before a character exists)
import { createServer } from 'vite';
import { chromium } from 'playwright';

process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/pw-browsers';
const server = await createServer({ root: process.cwd(), server: { port: 5223, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const events = [];
const t0 = Date.now();
page.on('console', async (m) => {
  const text = m.text();
  if (!/\[quest\]/.test(text)) return;
  const state = await page.evaluate(() => ({ flow: window.__chargenFlow?.()?.state ?? null, done: !!window.__playerEntity?.chargenDone })).catch(() => null);
  events.push({ s: ((Date.now() - t0) / 1000).toFixed(1), text, state });
});
await page.goto('http://localhost:5223/play/?world&shot&classic&novideo&play');
const until = async (fn, cap) => { const end = Date.now() + cap; for (;;) { const v = await fn().catch(() => null); if (v) return v; if (Date.now() > end) return null; await page.waitForTimeout(250); } };
const race = await until(() => page.evaluate(() => window.__chargenFlow?.()?.state === 'race'), 420000);
console.log(`chargen reached the race screen: ${!!race}`);
// Sit on the race screen the way a new player reads the faces: well past the quest machine's 30-tick repair.
await page.waitForTimeout(Number(process.env.WAIT_MS ?? 45000));
const after = await page.evaluate(() => ({ flow: window.__chargenFlow?.()?.state ?? null, done: !!window.__playerEntity?.chargenDone }));
for (const e of events) console.log(`${e.s}s ${JSON.stringify(e.state)} ${e.text}`);
const early = events.filter((e) => e.state && !e.state.done && /never begun|started now/.test(e.text));
console.log(`after the wait: ${JSON.stringify(after)}`);
console.log(early.length ? `FAIL: ${early.length} opener(s) started before a character existed` : 'ok: no opener started before a character existed');
await browser.close();
await server.close();
process.exit(early.length || !race ? 1 : 0);
