// Browser check of the Merchant's Counter's interface on the unified themes (docs/UI.md): the trader's choice rows,
// opening the shop against a scripted shift, the haggle window's dial with the shop's level line, an ask that sells, and
// stepping away with Esc and the close-window key. Then (Phase B) the League clerk's window over a scripted clerk, a
// purchase through it, and the decorator's League pieces tab. Then (Phase C) the market stall's owner window over the real
// stall host and its shift: renewing, packing up behind a confirm, repricing, stocking and opening the shop. Each window is looked at in the four themes at desktop
// and phone width: inside the page, no sideways scroll, and the same place and size in every theme (a theme paints and
// never moves a piece). Reduced motion stills the windows' opening. No ARENA2 and no servers: every answer is scripted.
// Run: node tools/counterUiProbe.mjs [--shots <dir>]   (screenshots only when a directory is given)

import assert from 'node:assert/strict';
import { mkdirSync, existsSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { COUNTER_LEVEL_XP, counterLevelOf, counterNextLevel, counterFlexOf } from '../src/net/counterShopLaw.js';
import { THEME_IDS } from '../src/ui/theme/themeIds.js';
import { STALL_FEES } from '../src/net/counterStallLaw.js';

// The fixtures' shops and prices come from the shop law, so the asserted text follows it.
const shopAt = (/** @type {number} */ xp) => ({ level: counterLevelOf(xp), xp, next: counterNextLevel(xp) });
const goldOf = (/** @type {number} */ n) => n.toLocaleString('en-US');
const lineOf = (/** @type {any} */ s) => `Shop level ${s.level}: ${goldOf(s.xp)} of ${goldOf(s.next.xp)} experience toward level ${s.next.level}.`;
const HAGGLE_SHOP = { ...shopAt(COUNTER_LEVEL_XP[1] + 250), cap: 8 };   // level 2, toward level 3
const GOAT = shopAt(COUNTER_LEVEL_XP[2] + 850);                         // level 3, toward level 4
const SMALL = shopAt(300);                                                // level 1, toward level 2
const STRONGBOX = /** @type {any} */ (counterFlexOf('strongbox')).gold, SCALES = /** @type {any} */ (counterFlexOf('scales')).gold;
const PURSE = 90_000;
const STALL_FEE = STALL_FEES.Thriving;
assert.ok(HAGGLE_SHOP.level === 2 && GOAT.level === 3 && SMALL.level === 1 && PURSE >= STRONGBOX);
const WIDTHS = [1100, 390];
assert.equal(THEME_IDS.length, 4, 'the four themes');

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
  // A plain dark floor stands in for the game behind the windows.
  await page.route('**/__counter_ui_probe*', (route) => route.fulfill({ contentType: 'text/html',
    body: '<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;min-height:100vh;background:#3a3f36"><main></main></body></html>' }));
  await page.goto(server.resolvedUrls.local[0] + '__counter_ui_probe?nofonts');
  await page.setViewportSize({ width: 1100, height: 760 });
  await page.evaluate(async (haggleShop) => {
    const { injectEnhancedStyle } = await import('/src/ui/enhancedStyle.js');
    const { applyTheme, setTheme } = await import('/src/ui/theme/themeManager.js');
    injectEnhancedStyle(); applyTheme();
    const { createCounterRoom } = await import('/src/trade/counter/counterRoom.js');
    const customer = { index: 0, kind: 'noble', want: 'L1', worth: 200, offer: 70, read: { lo: 90, hi: 130 }, res: 4242 };
    const bodies = [], said = [], shown = [];
    const reply = (data) => ({ ok: true, data });
    const room = createCounterRoom({
      // The shift's service, scripted: open, then the first customer walks in; an ask at 100% or more sells.
      act: async (body, apply) => {
        bodies.push(body);
        let r;
        if (body.op === 'read') r = reply({ version: 0, view: null });
        else if (body.op === 'open') r = reply({ version: 1, view: { phase: 'idle', index: 0, streak: 0, earned: 0, sold: 0, customer: null, dayLeft: 50000 } });
        else if (body.op === 'next') r = reply({ version: 2, view: { phase: 'haggle', index: 1, streak: 0, earned: 0, sold: 0, customer, dayLeft: 50000, shop: haggleShop, ledger: 182400 } });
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
    window.counterProbe = { room, bodies, said, shown, setTheme };
  }, HAGGLE_SHOP);
  const wear = (/** @type {string} */ id) => page.evaluate((th) => { window.counterProbe.setTheme(th); return document.documentElement.dataset.uiTheme; }, id);

  // Where a window and its buttons stand, and whether it fits the page.
  // Measured once the opening movement has played (a window mid-pop stands smaller), with the pointer off the window
  // so no row shows its hover.
  const measure = async (/** @type {string} */ sel) => { await page.mouse.move(1, 1); return page.evaluate(async (s) => {
    await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null)));
    const n = document.querySelector(s), box = n.getBoundingClientRect();
    const r = (/** @type {Element} */ e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
    const body = n.querySelector('.ui-body');
    return { text: n.textContent, left: box.left, right: box.right, top: box.top, bottom: box.bottom, win: r(n), width: document.documentElement.clientWidth, height: innerHeight,
      scroll: document.documentElement.scrollWidth, bodyScrollX: body ? body.scrollWidth - body.clientWidth : 0,
      wide: body ? [...body.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > body.getBoundingClientRect().right + 1).map((e) => `${e.tagName}.${e.className}`).slice(0, 6) : [],
      buttons: [...n.querySelectorAll('button')].map((b) => [b.textContent.trim(), ...r(b)]),
      cut: [...n.querySelectorAll('.ui-btn')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent.trim()) };
  }, sel); };
  const fits = (/** @type {any} */ r, /** @type {string} */ label) => {
    assert.ok(r.left >= 0 && r.right <= r.width + 0.5 && r.top >= 0 && r.bottom <= r.height + 0.5, `${label}: inside the page ${JSON.stringify({ ...r, text: '' })}`);
    assert.ok(r.scroll <= r.width, `${label}: no sideways scroll`);
    assert.ok(r.bodyScrollX <= 1, `${label}: nothing runs off the window's side (${r.wide})`);
    assert.deepEqual(r.cut, [], `${label}: no button's words are cut`);
  };
  // A theme paints and never moves or resizes a piece: the window's place and width, and each button's order, are the
  // same in every theme (heights may differ by a theme's lettering).
  const sameLayout = (/** @type {Record<string, any>} */ byTheme, /** @type {string} */ label) => {
    const [first, ...rest] = Object.entries(byTheme);
    for (const [id, r] of rest) {
      assert.ok(Math.abs(r.win[0] - first[1].win[0]) <= 1 && Math.abs(r.win[2] - first[1].win[2]) <= 1, `${label}: ${id} places the window as ${first[0]} does (${r.win} vs ${first[1].win})`);
      assert.deepEqual(r.buttons.map((/** @type {any[]} */ b) => b[0]), first[1].buttons.map((/** @type {any[]} */ b) => b[0]), `${label}: ${id} keeps the buttons' order`);
    }
  };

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
  await page.waitForSelector('#counter-haggle');
  const opened = await page.evaluate(() => ({ ops: window.counterProbe.bodies.map((b) => b.op), said: [...window.counterProbe.said], shown: window.counterProbe.shown.length }));
  assert.deepEqual(opened.ops, ['read', 'open', 'next']);
  assert.equal(opened.shown, 1);
  assert.ok(opened.said.some((l) => /Silver Longsword/.test(l)), `greeting names the piece: ${opened.said}`);
  const walked = await page.evaluate(() => { const p = window.counterProbe; for (let i = 0; i < 60; i++) p.room.frame(0.1); return p.room.batches().length; });
  assert.equal(walked, 0, 'no renderer, no billboards (the walk itself is in tools/counterCustomers.test.mjs)');
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  assert.match(await page.locator('#counter-haggle .cw-ask').innerText(), /110%[\s\S]*220 gold/);

  // The haggle window in each theme, worn live while it stands, at desktop and phone width.
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 760 });
    /** @type {Record<string, any>} */ const byTheme = {};
    for (const id of THEME_IDS) {
      assert.equal(await wear(id), id);
      const r = await measure('#counter-haggle');
      const label = `haggle ${id} ${w}px`;
      if (shots) await page.screenshot({ path: `${shots}/theme-haggle-${id}-${w}.png` });
      fits(r, label);
      assert.match(r.text, /Silver Longsword/);
      assert.match(r.text, /worth 200 gold/);
      assert.match(r.text, /110%/);
      assert.ok(r.text.includes(lineOf(HAGGLE_SHOP)), `${label}: the shop line ${lineOf(HAGGLE_SHOP)}`);
      assert.match(r.text, /182,400/, `${label}: the League ledger`);
      byTheme[id] = r;
    }
    sameLayout(byTheme, `haggle ${w}px`);
  }
  // The keys still answer after a press on the window's paper.
  await page.setViewportSize({ width: 1100, height: 760 });
  await page.locator('#counter-haggle .ui-body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('ArrowLeft');
  assert.match(await page.locator('#counter-haggle .cw-ask').innerText(), /105%/);
  await page.keyboard.press('ArrowRight');
  // ...and after a press on the dimmed backdrop around the window: focus stays in it, the window stays, the dial moves.
  await page.mouse.click(8, 8);
  assert.equal(await page.locator('#counter-haggle').count(), 1, 'a backdrop press does not close the haggle window');
  assert.ok(await page.evaluate(() => document.querySelector('#counter-haggle').contains(document.activeElement)), 'focus stays in the window');
  await page.keyboard.press('ArrowRight');
  assert.match(await page.locator('#counter-haggle .cw-ask').innerText(), /115%/, 'Right still turns the dial after a backdrop press');
  await page.keyboard.press('ArrowLeft');
  assert.match(await page.locator('#counter-haggle .cw-ask').innerText(), /110%/);

  // Esc steps away from the counter and the shop stays open; the trader brings it back.
  await page.keyboard.press('Escape');
  await page.waitForSelector('#counter-haggle', { state: 'detached' });
  const reopen = () => page.evaluate(() => {
    const c = window.counterProbe.room.choice('trader01', () => {});
    c.options.find((o) => o.code === 'KeyO').action();
    return c.options.map((o) => o.label);
  });
  assert.deepEqual(await reopen(), ["T: the trader's shelf", 'O: back to the counter']);
  await page.waitForSelector('#counter-haggle');
  assert.ok(!(await page.evaluate(() => window.counterProbe.bodies.some((b) => b.op === 'close'))), 'Esc does not close the shop');
  // So does the game's close-the-window key (Tab).
  await page.keyboard.press('Tab');
  await page.waitForSelector('#counter-haggle', { state: 'detached' });
  assert.deepEqual(await reopen(), ["T: the trader's shelf", 'O: back to the counter']);
  await page.waitForSelector('#counter-haggle');

  // Ask 110%: the scripted customer buys, the window closes and the sale is said.
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#counter-haggle', { state: 'detached' });
  const sold = await page.evaluate(() => ({ ask: window.counterProbe.bodies.at(-1), said: [...window.counterProbe.said] }));
  assert.equal(sold.ask.op, 'ask'); assert.equal(sold.ask.pct, 110);
  assert.deepEqual(sold.ask.vendor, { map: 1234, id: 'trader01' });
  assert.ok(sold.said.some((l) => /220/.test(l)), `sale line: ${sold.said}`);
  // Between customers the trader offers to close the shop.
  const between = await page.evaluate(() => window.counterProbe.room.choice('trader01', () => {}).options.map((o) => o.label));
  assert.deepEqual(between, ["T: the trader's shelf", 'O: close the shop']);

  // --- Phase B: the League clerk's window, over the real clerk host and a scripted clerk service. ---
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
  const buysOf = () => page.evaluate(() => [...document.querySelectorAll('#counter-clerk .cc-row .ui-btn')].map((b) => b.getAttribute('aria-label')));
  const openClerk = async () => {
    await page.evaluate(() => window.clerkProbe.open());
    await page.waitForFunction(() => document.querySelector('#counter-clerk')?.textContent.includes('Your shops'));
  };

  // Opening plays the kit's movement; a buy through it takes one flex txn, the purse held, and the piece is then yours.
  await page.setViewportSize({ width: 1100, height: 760 });
  await wear('bunnyfall-grimoire');
  await openClerk();
  const moving = await page.evaluate(() => ({ anim: document.querySelector('#counter-clerk').dataset.uiAnim ?? null, reduced: document.documentElement.dataset.uiMotion ?? null }));
  assert.equal(moving.reduced, null);
  const before = await buysOf();
  assert.ok(before.includes(`Buy Strongbox for ${goldOf(STRONGBOX)} gold`), `a strongbox to buy at its price: ${before}`);
  assert.ok(before.includes(`Buy Merchant's scales for ${goldOf(SCALES)} gold`), `the scales to buy: ${before}`);
  await page.getByRole('button', { name: /^Buy Strongbox for/ }).click();
  await page.waitForFunction(() => window.clerkProbe.bodies.some((b) => b.op === 'flex') && !/writes it/.test(document.querySelector('#counter-clerk .cc-status').textContent));
  const bought = await page.evaluate(() => ({ flex: window.clerkProbe.bodies.filter((b) => b.op === 'flex'), gold: window.clerkProbe.gold,
    status: document.querySelector('#counter-clerk .cc-status').textContent }));
  assert.equal(bought.flex.length, 1); assert.equal(bought.flex[0].id, 'strongbox'); assert.ok(bought.flex[0].txn);
  assert.equal(bought.gold, PURSE - STRONGBOX, 'the purse paid the strongbox\'s price');
  assert.ok(bought.status.length > 0, 'the answer is said');
  assert.ok(!(await buysOf()).some((b) => /Strongbox/.test(b)), 'the strongbox is yours now');
  // A press on the backdrop keeps focus in the clerk's window too.
  await page.mouse.click(8, 8);
  assert.ok(await page.evaluate(() => document.querySelector('#counter-clerk').contains(document.activeElement)), 'focus stays in the clerk window');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#counter-clerk', { state: 'detached' });

  // The clerk's window in each theme at desktop and phone width.
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 760 });
    await openClerk();
    /** @type {Record<string, any>} */ const byTheme = {};
    for (const id of THEME_IDS) {
      await wear(id);
      const r = await measure('#counter-clerk');
      const label = `clerk ${id} ${w}px`;
      if (shots) await page.screenshot({ path: `${shots}/theme-clerk-${id}-${w}.png` });
      fits(r, label);
      assert.match(r.text, /182,400/);
      assert.match(r.text, /The Gilded Goat, Daggerfall/);
      assert.ok(r.text.includes(lineOf(GOAT)) && r.text.includes(lineOf(SMALL)), `${label}: the shop lines ${lineOf(GOAT)} / ${lineOf(SMALL)}`);
      assert.match(r.text, /Pieces for your homes/);
      byTheme[id] = r;
    }
    sameLayout(byTheme, `clerk ${w}px`);
    if (w === 390 && shots) {
      // The foot of the books at phone width, scrolled to.
      await page.evaluate(() => { const b = document.querySelector('#counter-clerk .ui-body'); b.scrollTop = b.scrollHeight; });
      await page.screenshot({ path: `${shots}/theme-clerk-${THEME_IDS.at(-1)}-${w}-end.png` });
    }
    await page.keyboard.press('Escape');
    await page.waitForSelector('#counter-clerk', { state: 'detached' });
  }

  // Reduced motion (the system's setting): the window opens with no movement.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openClerk();
  const still = await page.evaluate(() => ({ reduced: document.documentElement.dataset.uiMotion ?? null,
    running: document.getAnimations().filter((a) => a.playState === 'running').length }));
  assert.equal(still.reduced, 'reduced');
  assert.equal(still.running, 0, 'nothing moves under reduced motion');
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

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
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 760 });
    for (const id of THEME_IDS) {
      await wear(id);
      await page.mouse.move(1, 1);
      const r = await page.evaluate(() => {
        const card = document.querySelector('.dfdecor-card'), box = card.getBoundingClientRect();
        return { left: box.left, right: box.right, width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth,
          rows: [...document.querySelectorAll('.dfdecor-row')].map((n) => { const b = n.getBoundingClientRect(); return b.right <= box.right + 1 && b.left >= box.left - 1; }) };
      });
      assert.ok(r.left >= 0 && r.right <= r.width + 0.5, `decor ${id} ${w}px: inside the page ${JSON.stringify(r)}`);
      assert.ok(r.rows.length === 3 && r.rows.every(Boolean), `decor ${id} ${w}px: every row inside the card`);
      if (shots) await page.screenshot({ path: `${shots}/theme-decor-flex-${id}-${w}.png` });
    }
  }
  await page.setViewportSize({ width: 1100, height: 760 });
  await page.locator('.dfdecor-row').filter({ hasText: 'Strongbox' }).getByRole('button', { name: 'Place' }).click();
  assert.deepEqual(await page.evaluate(() => window.decorProbe.placed), ['strongbox']);
  await page.evaluate(() => { window.decorProbe.panel.root.remove(); });

  // --- Phase C: the market stall's owner window, over the real stall host, its shift and a scripted service. ---
  await page.evaluate(async ({ goat, fee }) => {
    const { createCounterStall } = await import('/src/trade/counter/counterStall.js');
    const { createCounterStallShop } = await import('/src/trade/counter/counterStallShop.js');
    const NOW = 1_800_000_000;
    const stall = { id: 'cstall-0123456789abcdef', map: 1234, region: 17, owner: 'Shopkeep', mine: true, px: 207, py: 213, at: [400, 3, 400], yaw: 0, until: NOW + 2 * 3600 + 600 };
    const rows = [
      { id: 'S1', item: { shortName: 'Silver Longsword of the Lost Legion' }, price: 4200, units: 1, mine: true, expiresAt: stall.until },
      { id: 'S2', item: { shortName: 'Arrows' }, price: 2, units: 30, mine: true, expiresAt: stall.until },
      { id: 'S3', item: { shortName: 'Ebony Cuirass' }, price: 18500, units: 1, mine: true, expiresAt: stall.until },
    ];
    const sent = [], pages = [], said = [];
    const reply = (data) => ({ ok: true, data: { ok: true, ...data } });
    const host = createCounterStall({
      api: { counterStall: async (b) => { sent.push(b); return b.op === 'read' ? reply({ stall, held: null }) : b.op === 'near' ? reply({ stalls: [stall] }) : reply({ packed: stall.id }); } },
      act: async (b) => { sent.push(b); return b.op === 'reprice' ? reply({ price: b.price }) : reply({ gold: fee, stall: { ...stall, until: stall.until + 10800 } }); },
      character: () => 'r' + 'a'.repeat(20), say: (l) => said.push(l), bandOf: () => 'Thriving', wallet: () => ({ gold: 90_000, pay: () => () => {} }),
      pixel: () => ({ px: 207, py: 213 }), outside: () => true, runs: () => true, now: () => NOW,
    });
    await host.read();
    const customer = { index: 0, kind: 'noble', want: 'S1', worth: 4000, offer: 70, read: { lo: 90, hi: 130 }, res: 4242 };
    const view = (o) => ({ index: 0, streak: 0, earned: 0, sold: 0, dayLeft: 75000, vendor: { map: stall.map, id: stall.id }, stall: true, house: { map: 1234, building: 7 }, shop: goat, ledger: 182400, ...o });
    const shift = [];
    const shop = createCounterStallShop({
      stall: host, pose: () => ({ pos: [0, 0, 0], yaw: 0 }), feet: () => [0, 0, -2], groundY: () => 0,
      act: async (body, apply) => {
        shift.push(body);
        const data = body.op === 'read' ? { version: 0, view: null } : body.op === 'open' ? { version: 1, view: view({ phase: 'idle', customer: null }) }
          : body.op === 'next' ? { version: 2, view: view({ phase: 'haggle', customer }) } : { version: 3, view: view({ phase: 'done', customer: null }) };
        const r = { ok: true, data };
        apply?.(r);
        return r;
      },
      entity: () => ({ skillUses: new Array(35).fill(0), skills: new Array(35).fill(40), factionRep: { dict: new Map() } }), hour: () => 12, say: (l) => said.push(l),
      showOverlay: () => {}, stock: async () => ({ ok: true, data: { rows } }), take: async (row) => { sent.push({ op: 'take', id: row.id }); return { ok: true, text: 'Back in your pack.' }; },
      nameOf: (it) => it.shortName, traderPage: (o) => { pages.push(o); return true; },
      homes: async () => [{ mapId: 1234, buildingKey: 7, title: 'The Gilded Goat', town: 'Daggerfall' }],
      bandOf: () => 'Thriving', renderer: null, getTexture: async () => null, now: () => NOW, runs: () => true,
    });
    shop.frame(0.016);
    window.stallProbe = { shop, host, stall, sent, pages, said, shift, open: () => shop.use(stall) };
  }, { goat: GOAT, fee: STALL_FEE });
  const openStall = async () => {
    await page.evaluate(() => window.stallProbe.open());
    await page.waitForFunction(() => document.querySelector('#counter-stall')?.textContent.includes('Ebony Cuirass'));
  };
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 760 });
    await openStall();
    /** @type {Record<string, any>} */ const byTheme = {};
    for (const id of THEME_IDS) {
      await wear(id);
      const r = await measure('#counter-stall');
      const label = `stall ${id} ${w}px`;
      if (shots) await page.screenshot({ path: `${shots}/theme-stall-${id}-${w}.png` });
      fits(r, label);
      assert.match(r.text, /Your market stall/);
      assert.match(r.text, /Stands 2 h 10 min more/, `${label}: the time left`);
      assert.ok(r.text.includes(`${goldOf(STALL_FEE)} gold`), `${label}: Renew at the band's fee`);
      assert.match(r.text, /Silver Longsword of the Lost Legion[\s\S]*Arrows × 30[\s\S]*Ebony Cuirass/, `${label}: the listings`);
      assert.match(r.text, /3 of 12/);
      for (const b of ['Pack up', 'Reprice', 'Take back', 'Add from pack', 'Open shop']) assert.ok(r.buttons.some((x) => x[0] === b), `${label}: ${b}`);
      byTheme[id] = r;
    }
    sameLayout(byTheme, `stall ${w}px`);
    await page.keyboard.press('Escape');
    await page.waitForSelector('#counter-stall', { state: 'detached' });
  }
  // Pack up asks first: no pack until the confirm, and keeping it standing takes the question away.
  await page.setViewportSize({ width: 1100, height: 760 });
  await wear('bunnyfall-grimoire');
  await openStall();
  await page.locator('#counter-stall').getByRole('button', { name: 'Pack up' }).click();
  assert.match(await page.locator('#counter-stall .cs-pack').innerText(), /Unsold goods go to the bank/);
  assert.ok(!(await page.evaluate(() => window.stallProbe.sent.some((b) => b.op === 'pack'))), 'no pack before the confirm');
  await page.getByRole('button', { name: 'Keep it standing' }).click();
  assert.equal(await page.locator('#counter-stall .cs-pack').isHidden(), true);
  // Reprice the cuirass: a field, then the new price is sent for that listing.
  await page.getByRole('button', { name: 'Reprice Ebony Cuirass' }).click();
  await page.getByRole('spinbutton', { name: /New price in gold for Ebony Cuirass/ }).fill('17000');
  await page.locator('#counter-stall').getByRole('button', { name: 'Set price' }).click();
  await page.waitForFunction(() => window.stallProbe.sent.some((b) => b.op === 'reprice'));
  assert.deepEqual(await page.evaluate(() => window.stallProbe.sent.filter((b) => b.op === 'reprice').map((b) => [b.listing, b.price])), [['S3', 17000]]);
  // Add from pack opens the home trader's own page with the stall as its vendor.
  await page.locator('#counter-stall').getByRole('button', { name: 'Add from pack' }).click();
  await page.waitForSelector('#counter-stall', { state: 'detached' });
  assert.deepEqual(await page.evaluate(() => window.stallProbe.pages), [{ vendor: { map: 1234, id: 'cstall-0123456789abcdef' }, own: true, owner: 'Shopkeep' }]);
  // Open shop: the shift opens with the stall as its trader, and the haggle window says which shop the stall counts as.
  await openStall();
  await page.locator('#counter-stall').getByRole('button', { name: 'Open shop' }).click();
  await page.waitForSelector('#counter-haggle');
  const stallShift = await page.evaluate(() => ({ ops: window.stallProbe.shift.map((b) => b.op), vendor: window.stallProbe.shift.find((b) => b.op === 'open')?.vendor,
    text: document.querySelector('#counter-haggle').textContent }));
  assert.deepEqual(stallShift.ops.slice(-2), ['open', 'next']);
  assert.deepEqual(stallShift.vendor, { map: 1234, id: 'cstall-0123456789abcdef' });
  assert.ok(stallShift.text.includes(`Your stall — counts as The Gilded Goat, Daggerfall (level ${GOAT.level})`), `the stall's label: ${stallShift.text}`);
  for (const w of WIDTHS) {
    await page.setViewportSize({ width: w, height: 760 });
    for (const id of THEME_IDS) { await wear(id); fits(await measure('#counter-haggle'), `stall haggle ${id} ${w}px`); }
  }
  // Packing up the stall under the live shift closes the shift, to the stall, and its haggle window with it.
  await page.evaluate(async () => {
    const p = window.stallProbe;
    await p.host.pack();
    p.shop.frame(0.016);
  });
  await page.waitForSelector('#counter-haggle', { state: 'detached' });
  const packedShift = await page.evaluate(() => window.stallProbe.shift.filter((b) => b.op === 'close').map((b) => b.vendor));
  assert.deepEqual(packedShift, [{ map: 1234, id: 'cstall-0123456789abcdef' }], 'the shift is closed at the packed stall');
  assert.deepEqual(errors, []);
  console.log(`PASS: trader rows; open reads the shelf, opens and calls the customer in; the haggle window with the shop line in ${THEME_IDS.length} themes at ${WIDTHS.join('/')}px, same place and size in each; Esc and Tab step away and the shop stays open; ask 110% sells 220 gold; close row between customers; the League clerk window in every theme at ${WIDTHS.join('/')}px buys a strongbox; reduced motion stills it; the decorator's League pieces tab in every theme places one; the market stall's owner window in every theme at ${WIDTHS.join('/')}px (time left, Renew at the band's fee, the listings, Pack up asks first, Reprice, Add from pack opens the trader page for the stall) and Open shop starts the shift at the stall with its "counts as" label; packing up the stall closes that shift and its haggle window.${shots ? ` Screenshots in ${shots}.` : ''}`);
} finally { await browser?.close(); await server.close(); }
