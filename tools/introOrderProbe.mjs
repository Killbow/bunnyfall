// Checks that a new game's opening quest text waits for character creation (the classic start boots behind chargen).
// Run: ARENA2_PATH=... node tools/introOrderProbe.mjs   (exit 1 when the opener starts before a character exists)
import { startProbe } from './lib/probe.mjs';

const probe = await startProbe({ port: 5223 });
const { page } = probe;
const events = [];
const t0 = Date.now();
page.on('console', async (m) => {
  const text = m.text();
  if (!/\[quest\]/.test(text)) return;
  const state = await page.evaluate(() => ({ flow: window.__chargenFlow?.()?.state ?? null, done: !!window.__playerEntity?.chargenDone })).catch(() => null);
  events.push({ s: ((Date.now() - t0) / 1000).toFixed(1), text, state });
});
await probe.open('/play/?world&shot&classic&novideo&play');
await probe.check('chargen reaches the race screen', await probe.until(() => window.__chargenFlow?.()?.state === 'race', 420000));
// Sit on the race screen the way a new player reads the faces: well past the quest machine's 30-tick repair.
await page.waitForTimeout(Number(process.env.WAIT_MS ?? 45000));
for (const e of events) console.log(`${e.s}s ${JSON.stringify(e.state)} ${e.text}`);
const early = events.filter((e) => e.state && !e.state.done && /never begun|started now/.test(e.text));
await probe.check('no opener starts before a character exists', early.length === 0, `${early.length} early`);
process.exit(await probe.close());
