// Shared setup for browser probes: one vite dev server, a headless Chromium with software GL, a page that keeps every
// resource entry, and the helpers each probe used to copy (until, check, a screenshot on failure, the exit code).
// Prefer the node bench (tools/lib/bench.mjs) for anything timing-sensitive: in software GL a frame can take a second.
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const PREINSTALLED = '/opt/pw-browsers/chromium';

// The project's Playwright may expect a browser build that is not installed; fall back to the preinstalled one.
async function launch() {
  const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  try {
    return await chromium.launch({ headless: true, args });
  } catch (e) {
    if (!existsSync(PREINSTALLED)) throw e;
    return chromium.launch({ headless: true, args, executablePath: PREINSTALLED });
  }
}

export async function startProbe({ port, path = '/play/?world', viewport = { width: 1280, height: 800 }, shots = null } = {}) {
  const server = await createServer({ root: process.cwd(), server: { port, strictPort: true, hmr: false, watch: null } });
  await server.listen();
  const browser = await launch();
  const page = await browser.newPage({ viewport });
  await page.addInitScript(() => performance.setResourceTimingBufferSize(100000));
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (shots) mkdirSync(shots, { recursive: true });
  let failed = false;
  let shot = 0;

  const probe = {
    page, errors,
    get failed() { return failed; },
    async open(p = path) { await page.goto(`http://localhost:${port}${p}`); return probe; },
    // Polls fn in the page (with arg) until it is truthy; its value, or null after cap ms.
    async until(fn, cap, arg) {
      const end = Date.now() + cap;
      for (;;) {
        const v = await page.evaluate(fn, arg).catch(() => null);
        if (v) return v;
        if (Date.now() > end) return null;
        await page.waitForTimeout(150);
      }
    },
    // The game's boot: a mode and a finished character.
    booted(cap = 420000) { return probe.until(() => !!window.__mode?.() && !!window.__playerEntity?.chargenDone, cap); },
    async check(label, ok, detail = '') {
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? ` - ${detail}` : ''}`);
      if (!ok) {
        failed = true;
        if (shots) await page.screenshot({ path: join(shots, `fail-${String(++shot).padStart(2, '0')}.png`) }).catch(() => {});
      }
      return ok;
    },
    async close() {
      await browser.close();
      await server.close();
      return failed ? 1 : 0;
    },
  };
  return probe;
}
