// Browser check of the Merchant's Counter at the owner's trader: the trader's choice rows, opening the shop against a
// scripted shift, the customer walking in, the haggle window's dial in the Enhanced Plus and Classic skins at desktop and
// phone width, an ask that sells, and the window closing. No ARENA2 and no servers: the shift's answers are scripted.
// Run: node tools/counterUiProbe.mjs [--shots <dir>]   (screenshots only when a directory is given)

import assert from 'node:assert/strict';
import { mkdirSync, existsSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const shotsAt = process.argv.indexOf('--shots');
const shots = shotsAt > 0 ? process.argv[shotsAt + 1] : null;
if (shots) mkdirSync(shots, { recursive: true });
const server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1', port: 0 } });
await server.listen();
let browser;
try {
  // The repo's playwright may want a browser build other than the one installed: CHROMIUM_PATH, else the shared install.
  const exe = process.env.CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : null);
  browser = await chromium.launch(exe ? { executablePath: exe } : {});
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/__counter_ui_probe*', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><main></main>' }));
  await page.goto(server.resolvedUrls.local[0] + '__counter_ui_probe?nofonts');
  await page.setViewportSize({ width: 1100, height: 760 });
  await page.evaluate(async () => {
    const { createCounterRoom } = await import('/src/trade/counter/counterRoom.js');
    const { setUiSkin } = await import('/src/ui/uiSkin.js');
    const customer = { index: 0, kind: 'noble', want: 'L1', worth: 200, offer: 70, read: { lo: 90, hi: 130 }, res: 4242 };
    const bodies = [], said = [], shown = [];
    let skin = 'enhanced';
    setUiSkin(skin);
    const reply = (data) => ({ ok: true, data });
    const room = createCounterRoom({
      // The shift's service, scripted: open, then the first customer walks in; an ask at 100% or more sells.
      act: async (body, apply) => {
        bodies.push(body);
        let r;
        if (body.op === 'read') r = reply({ version: 0, view: null });
        else if (body.op === 'open') r = reply({ version: 1, view: { phase: 'idle', index: 0, streak: 0, earned: 0, sold: 0, customer: null, dayLeft: 50000 } });
        else if (body.op === 'next') r = reply({ version: 2, view: { phase: 'haggle', index: 1, streak: 0, earned: 0, sold: 0, customer, dayLeft: 50000 } });
        else if (body.op === 'ask') r = reply({ version: 3, outcome: 'sale', gold: Math.round(customer.worth * body.pct / 100), rep: 1, view: { phase: 'idle', index: 1, streak: 1, earned: 210, sold: 1, customer: null, dayLeft: 49790 } });
        else r = reply({ version: 4, view: { phase: 'done', index: 1, streak: 1, earned: 210, sold: 1, customer: null, dayLeft: 49790 } });
        apply?.(r);
        return r;
      },
      entity: () => ({ skillUses: new Array(35).fill(0), skills: new Array(35).fill(40), factionRep: { dict: new Map([[2004, { rep: 0 }]]) } }),
      hour: () => 12, say: (line) => said.push(line), showOverlay: (w) => shown.push(w),
      home: () => ({ map: 1234, pieces: [{ id: 'trader01', station: 'vendor', pos: [4, 0, 0] }], origin: [0, 0, 0] }),
      door: () => [0, 0, 0], collider: () => null, residents: () => [],
      stock: async () => ({ ok: true, data: { rows: [{ id: 'L1', item: { templateIndex: 1, shortName: 'Silver Longsword' } }] } }),
      nameOf: (item) => item.shortName,
      renderer: null, getTexture: async () => null, uploadRecordFrame: () => {},
    });
    window.counterProbe = { room, bodies, said, shown, setUiSkin, get skin() { return skin; } };
  });

  // The owner's trader offers its shelf and the shop.
  const rows = await page.evaluate(() => {
    const p = window.counterProbe;
    p.room.frame(0.016);
    p.shelfOpened = 0;
    const choice = p.room.choice('trader01', () => { p.shelfOpened++; });
    p.choice = choice;
    return choice && { lines: choice.lines, options: choice.options.map((o) => [o.code, o.label]) };
  });
  assert.deepEqual(rows.options, [['KeyT', "T: the trader's shelf"], ['KeyO', 'O: open the shop']]);
  await page.evaluate(() => window.counterProbe.choice.options[0].action());
  assert.equal(await page.evaluate(() => window.counterProbe.shelfOpened), 1);

  // O: open the shop. The shelf is read first, then open, then the first customer is called in.
  await page.evaluate(() => window.counterProbe.choice.options[1].action());
  await page.waitForSelector('.cw-shop');
  const opened = await page.evaluate(() => ({ ops: window.counterProbe.bodies.map((b) => b.op), said: [...window.counterProbe.said], shown: window.counterProbe.shown.length }));
  assert.deepEqual(opened.ops, ['read', 'open', 'next']);
  assert.equal(opened.shown, 1);
  assert.ok(opened.said.some((l) => /Silver Longsword/.test(l)), `greeting names the piece: ${opened.said}`);
  const walked = await page.evaluate(() => { const p = window.counterProbe; for (let i = 0; i < 60; i++) p.room.frame(0.1); return p.room.batches().length; });
  assert.equal(walked, 0, 'no renderer, no billboards (the walk itself is in tools/counterCustomers.test.mjs)');

  const dial = async (label) => {
    const r = await page.evaluate(() => {
      const n = document.querySelector('.cw-shop'), box = n.getBoundingClientRect();
      return { text: n.innerText, cls: n.className, left: box.left, right: box.right, width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth };
    });
    assert.ok(r.left >= 0 && r.right <= r.width + 0.5, `${label}: inside the page ${JSON.stringify(r)}`);
    assert.ok(r.scroll <= r.width, `${label}: no sideways scroll`);
    assert.match(r.text, /Silver Longsword/);
    assert.match(r.text, /worth 200 gold/);
    if (shots) await page.screenshot({ path: `${shots}/counter-${label}.png` });
    return r;
  };
  const enhanced = await dial('enhanced-1100');
  assert.match(enhanced.cls, /cw-enhanced/);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  assert.match(await page.locator('.cw-ask').innerText(), /110%[\s\S]*220 gold/);
  await page.setViewportSize({ width: 390, height: 760 });
  await dial('enhanced-390');

  // The Classic skin dresses a window opened under it: dismiss with Tab, switch, and come back to the counter.
  await page.setViewportSize({ width: 1100, height: 760 });
  await page.keyboard.press('Tab');
  await page.waitForSelector('.cw-shop', { state: 'detached' });
  const back = await page.evaluate(() => {
    const p = window.counterProbe;
    p.setUiSkin('classic');
    const c = p.room.choice('trader01', () => {});
    c.options.find((o) => o.code === 'KeyO').action();
    return c.options.map((o) => o.label);
  });
  assert.deepEqual(back, ["T: the trader's shelf", 'O: back to the counter']);
  await page.waitForSelector('.cw-shop');
  const classic = await dial('classic-1100');
  assert.match(classic.cls, /cw-classic/);
  await page.setViewportSize({ width: 390, height: 760 });
  await dial('classic-390');

  // Ask 110%: the scripted customer buys, the window closes and the sale is said.
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.cw-shop', { state: 'detached' });
  const sold = await page.evaluate(() => ({ ops: window.counterProbe.bodies.map((b) => b.op), ask: window.counterProbe.bodies.at(-1), said: [...window.counterProbe.said] }));
  assert.equal(sold.ask.op, 'ask'); assert.equal(sold.ask.pct, 110);
  assert.deepEqual(sold.ask.vendor, { map: 1234, id: 'trader01' });
  assert.ok(sold.said.some((l) => /220/.test(l)), `sale line: ${sold.said}`);
  // Between customers the trader offers to close the shop.
  const between = await page.evaluate(() => window.counterProbe.room.choice('trader01', () => {}).options.map((o) => o.label));
  assert.deepEqual(between, ["T: the trader's shelf", 'O: close the shop']);
  assert.deepEqual(errors, []);
  console.log(`PASS: trader rows; open reads the shelf, opens and calls the customer in; the dial in Enhanced Plus and Classic at 1100/390px; ask 110% sells 220 gold; close row between customers.${shots ? ` Screenshots in ${shots}.` : ''}`);
} finally { await browser?.close(); await server.close(); }
