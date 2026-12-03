// Browser check of the Merchant's Counter at the owner's trader: the trader's choice rows, opening the shop against a
// scripted shift, the customer walking in, the haggle window's dial in the Enhanced Plus and Classic skins at desktop and
// phone width with the shop's level line, an ask that sells, and the window closing. Then (Phase B) the League clerk's
// window over a scripted clerk at desktop and phone width in both skins, a purchase through it, and the decorator's
// League pieces tab. No ARENA2 and no servers: the shift's and the clerk's answers are scripted.
// Run: node tools/counterUiProbe.mjs [--shots <dir>]   (screenshots only when a directory is given)

import assert from 'node:assert/strict';
import { mkdirSync, existsSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { COUNTER_LEVEL_XP, counterLevelOf, counterNextLevel, counterFlexOf } from '../src/net/counterShopLaw.js';

// The fixtures' shops and prices come from the shop law, so the asserted text follows it.
const shopAt = (/** @type {number} */ xp) => ({ level: counterLevelOf(xp), xp, next: counterNextLevel(xp) });
const goldOf = (/** @type {number} */ n) => n.toLocaleString('en-US');
const lineOf = (/** @type {any} */ s) => `Shop level ${s.level}: ${goldOf(s.xp)} of ${goldOf(s.next.xp)} experience toward level ${s.next.level}.`;
const HAGGLE_SHOP = { ...shopAt(COUNTER_LEVEL_XP[1] + 250), cap: 8 };   // level 2, toward level 3
const GOAT = shopAt(COUNTER_LEVEL_XP[2] + 850);                         // level 3, toward level 4
const SMALL = shopAt(300);                                                // level 1, toward level 2
const STRONGBOX = /** @type {any} */ (counterFlexOf('strongbox')).gold, SCALES = /** @type {any} */ (counterFlexOf('scales')).gold;
const PURSE = 90_000;
assert.ok(HAGGLE_SHOP.level === 2 && GOAT.level === 3 && SMALL.level === 1 && PURSE >= STRONGBOX);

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
  await page.evaluate(async (haggleShop) => {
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
        else if (body.op === 'next') r = reply({ version: 2, view: { phase: 'haggle', index: 1, streak: 0, earned: 0, sold: 0, customer, dayLeft: 50000, shop: haggleShop } });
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
  }, HAGGLE_SHOP);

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
    assert.ok(r.text.includes(lineOf(HAGGLE_SHOP)), `${label}: the shop line ${lineOf(HAGGLE_SHOP)}`);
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

  // --- Phase B: the League clerk's window, over the real clerk host and a scripted clerk service. ---
  await page.setViewportSize({ width: 1100, height: 760 });
  await page.evaluate(async ({ goat, small, purse }) => {
    const { createCounterClerk } = await import('/src/trade/counter/counterClerk.js');
    const { createCounterClerkWindow } = await import('/src/ui/counterClerkWindow.js');
    const books = { ok: true, member: true, ledger: 182_400, titles: ['peddler', 'shopkeeper'], flex: ['coinpiles'],
      houses: [{ map: 1234, building: 7, ...goat, upgrades: ['customers1', 'sign'] }, { map: 1234, building: 9, ...small, upgrades: [] }] };
    const { counterFlexOf } = await import('/src/net/counterShopLaw.js');
    const bodies = [], said = [];
    let gold = purse;
    const clerk = createCounterClerk({
      runs: () => true, say: (s) => said.push(s), region: () => 17,
      wallet: () => ({ get gold() { return gold; }, pay: (n) => { gold -= n; return () => { gold += n; }; }, credit: (n) => { gold += n; } }),
      homes: async () => [{ mapId: 1234, buildingKey: 7, title: 'The Gilded Goat', town: 'Daggerfall', region: 17 }, { mapId: 1234, buildingKey: 9, town: 'Daggerfall', region: 17 }],
      act: async (body, o) => {
        bodies.push(body);
        o?.reserve?.();
        if (body.op === 'read') return { ok: true, data: structuredClone(books) };
        if (body.op === 'flex') { books.flex.push(body.id); return { ok: true, data: { ok: true, gold: counterFlexOf(body.id).gold, flex: [...books.flex] } }; }
        return { ok: false, error: 'counter-level' };
      },
    });
    window.clerkProbe = { clerk, bodies, said, open: () => createCounterClerkWindow({ clerk, houseName: clerk.houseName }), get gold() { return gold; } };
  }, { goat: GOAT, small: SMALL, purse: PURSE });
  const clerkView = async (label, skin) => {
    await page.evaluate((s) => { window.counterProbe.setUiSkin(s); window.clerkProbe.open(); }, skin);
    await page.waitForFunction(() => document.querySelector('.cc-clerk')?.innerText.includes('Your shops'));
    const r = await page.evaluate(() => {
      const n = document.querySelector('.cc-clerk'), box = n.getBoundingClientRect();
      return { text: n.innerText, cls: n.className, left: box.left, right: box.right, width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth,
        buys: [...n.querySelectorAll('.cc-row .ts-button')].map((b) => b.getAttribute('aria-label')) };
    });
    assert.ok(r.left >= 0 && r.right <= r.width + 0.5, `${label}: inside the page ${JSON.stringify({ ...r, text: '' })}`);
    assert.ok(r.scroll <= r.width, `${label}: no sideways scroll`);
    assert.match(r.cls, skin === 'classic' ? /cc-classic/ : /cc-enhanced/);
    assert.match(r.text, /182,400/);
    assert.match(r.text, /The Gilded Goat, Daggerfall/);
    assert.ok(r.text.includes(lineOf(GOAT)) && r.text.includes(lineOf(SMALL)), `${label}: the shop lines ${lineOf(GOAT)} / ${lineOf(SMALL)}`);
    assert.match(r.text, /Pieces for your homes/);
    assert.ok(r.buys.includes(`Buy Merchant's scales for ${goldOf(SCALES)} gold`), `the scales to buy: ${r.buys}`);
    if (shots) await page.screenshot({ path: `${shots}/clerk-${label}.png`, fullPage: true });
    return r;
  };
  assert.ok((await clerkView('enhanced-1100', 'enhanced')).buys.includes(`Buy Strongbox for ${goldOf(STRONGBOX)} gold`), 'a strongbox to buy at its price');
  // Buy the strongbox: one flex txn, the purse held, the piece then shown as yours.
  await page.getByRole('button', { name: /^Buy Strongbox for/ }).click();
  await page.waitForFunction(() => window.clerkProbe.bodies.some((b) => b.op === 'flex') && !/writes it/.test(document.querySelector('.cc-clerk .ts-status').textContent));
  const bought = await page.evaluate(() => ({ flex: window.clerkProbe.bodies.filter((b) => b.op === 'flex'), gold: window.clerkProbe.gold,
    status: document.querySelector('.cc-clerk .ts-status').textContent, buys: [...document.querySelectorAll('.cc-row .ts-button')].map((b) => b.getAttribute('aria-label')) }));
  assert.equal(bought.flex.length, 1); assert.equal(bought.flex[0].id, 'strongbox'); assert.ok(bought.flex[0].txn);
  assert.equal(bought.gold, PURSE - STRONGBOX, 'the purse paid the strongbox\'s price');
  assert.ok(bought.status.length > 0, 'the answer is said');
  assert.ok(!bought.buys.some((b) => /Strongbox/.test(b)), 'the strongbox is yours now');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.cc-clerk', { state: 'detached' });
  await page.setViewportSize({ width: 390, height: 760 });
  await clerkView('enhanced-390', 'enhanced');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1100, height: 760 });
  await clerkView('classic-1100', 'classic');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 760 });
  await clerkView('classic-390', 'classic');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.cc-clerk', { state: 'detached' });

  // The decorator's League pieces tab: what the clerk's books unlock in this house (the sign: it has the Shop sign upgrade).
  await page.setViewportSize({ width: 1100, height: 760 });
  const tab = await page.evaluate(async () => {
    const { createDecorPanel } = await import('/src/ui/decorPanel.js');
    const here = window.clerkProbe.clerk.flexHere(1234, 7);
    const placed = [];
    const panel = createDecorPanel({ onPlace: () => {}, onFlex: (offer) => placed.push(offer.id) });
    document.body.append(panel.root);
    const offers = [...here.pieces, ...(here.sign ? [here.sign] : [])].map((f) => ({ ...f, key: `m${f.model}`, kind: 'decor', group: 'misc', price: 0 }));
    panel.open({ entries: [], placed: [], own: [], base: [], flex: { pieces: offers }, gold: 0, count: 0, cap: 100 });
    window.decorProbe = { panel, placed };
    return offers.map((o) => o.id);
  });
  assert.deepEqual(tab, ['coinpiles', 'strongbox', 'sign']);
  await page.getByRole('button', { name: 'League pieces' }).click();
  const listed = await page.evaluate(() => [...document.querySelectorAll('.dfdecor-row .dfdecor-row-name')].map((n) => n.textContent));
  assert.deepEqual(listed, ['Coin piles', 'Strongbox', 'Shop sign']);
  if (shots) await page.screenshot({ path: `${shots}/decor-flex-1100.png` });
  await page.locator('.dfdecor-row').filter({ hasText: 'Strongbox' }).getByRole('button', { name: 'Place' }).click();
  assert.deepEqual(await page.evaluate(() => window.decorProbe.placed), ['strongbox']);
  assert.deepEqual(errors, []);
  console.log(`PASS: trader rows; open reads the shelf, opens and calls the customer in; the dial with the shop line in Enhanced Plus and Classic at 1100/390px; ask 110% sells 220 gold; close row between customers; the League clerk window in both skins at 1100/390px buys a strongbox; the decorator's League pieces tab places one.${shots ? ` Screenshots in ${shots}.` : ''}`);
} finally { await browser?.close(); await server.close(); }
