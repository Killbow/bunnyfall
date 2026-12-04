// The market stall's owner window and who gets it (src/ui/counterStallWindow.js): the owner's stall with its time left,
// renewal at the band's fee, packing up behind a confirm, the listings with Reprice and Take back, stocking through the
// home trader's page and opening the shop; a visitor, and the owner's other characters, get the single-trader page.
// The window's model is tested here; tools/counterUiProbe.mjs looks at the window itself in every theme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCounterStallPanel, counterStallUse } from '../src/ui/counterStallWindow.js';
import { createCounterStall } from '../src/trade/counter/counterStall.js';
import { stallLeftLine, counterRefusalText } from '../src/trade/counter/counterWords.js';
import { STALL_FEES, STALL_RENT_S, STALL_SLOTS } from '../src/net/counterStallLaw.js';

const NOW = 1_800_000_000, MAP = 1001, REGION = 17, ME = 'r' + 'a'.repeat(20);
const stallRow = (o = {}) => ({ id: 'cstall-0123456789abcdef', map: MAP, region: REGION, owner: 'Shopkeep', mine: true, px: 207, py: 213, at: [400, 3, 400], yaw: 0, until: NOW + 2 * 3600, ...o });
const listing = (id, name, price, units = 1) => ({ id, item: { shortName: name }, price, units, mine: true, expiresAt: NOW + 7200, region: REGION });

/** The stall host over a fake service; `read` answers this character's stall, `near` the stalls near. */
function stallHost({ read = stallRow(), near = [], answers = {} } = {}) {
  const sent = [];
  let clock = NOW;
  const answer = (b) => {
    sent.push(b);
    if (b.op === 'read') return { ok: true, data: { ok: true, stall: read, held: null, stock: 0 } };
    if (b.op === 'near') return { ok: true, data: { ok: true, stalls: near } };
    const a = answers[b.op]?.(b);
    return a?.error ? { ok: false, error: a.error } : { ok: true, data: { ok: true, ...(a ?? {}) } };
  };
  const host = createCounterStall({
    api: { counterStall: async (b) => answer(b) }, act: async (b, o) => { o?.reserve?.(); return answer(b); },
    character: () => ME, say: () => {}, bandOf: () => 'Thriving', wallet: () => ({ gold: 10_000, pay: () => () => {} }),
    pixel: () => ({ px: 207, py: 213 }), outside: () => true, runs: () => true, now: () => clock,
  });
  return { host, sent, tick: (s) => { clock += s; } };
}

function panelRig({ stall = stallRow(), rows = [listing('L1', 'Silver Longsword', 420), listing('L2', 'Arrows', 2, 30)], until } = {}) {
  const h = stallHost({ read: until ? { ...stall, until } : stall, answers: { pack: () => ({ packed: stall.id }), reprice: (b) => ({ price: b.price }), renew: () => ({ gold: 1500, stall: { ...stall, until: (until ?? stall.until) + STALL_RENT_S } }) } });
  const calls = { stock: [], take: [], page: [], opened: 0 };
  const panel = createCounterStallPanel({
    host: h.host, now: () => NOW, bandOf: () => 'Thriving', nameOf: (it) => it.shortName,
    stock: async (v) => { calls.stock.push(v); return { ok: true, data: { rows } }; },
    take: async (row) => { calls.take.push(row.id); return { ok: true, text: 'back' }; },
    stockPage: (v) => { calls.page.push(v); return true; },
    shop: () => ({ label: 'O: open the shop', action: () => { calls.opened++; } }),
  }, until ? { ...stall, until } : stall);
  return { panel, h, calls };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

test('the owner sees their stall', async () => {
  const { panel, h, calls } = panelRig();
  await h.host.read();
  await panel.load();
  const v = panel.view();
  assert.equal(v.left, stallLeftLine(2 * 3600));
  assert.deepEqual(v.rows.map((r) => [r.id, r.name, r.price, r.units]), [['L1', 'Silver Longsword', 420, 1], ['L2', 'Arrows', 2, 30]]);
  assert.equal(v.slots, `2 of ${STALL_SLOTS}`);
  assert.deepEqual(calls.stock, [{ map: MAP, id: 'cstall-0123456789abcdef' }], 'the listings are the stall vendor\'s');
  assert.ok(v.renew.label.includes(STALL_FEES.Thriving.toLocaleString('en-US')), `Renew shows the band's fee: ${v.renew.label}`);
  assert.equal(v.renew.disabled, false);
  assert.equal(v.shop.label, 'Open shop');
  // Renewing pays and the time left grows.
  await panel.renew();
  assert.equal(h.sent.filter((b) => b.op === 'renew').length, 1);
  assert.equal(panel.view().left, stallLeftLine(2 * 3600 + STALL_RENT_S));
  // Reprice, Take back, Add from pack and Open shop.
  await panel.reprice('L1', 500);
  assert.deepEqual(h.sent.filter((b) => b.op === 'reprice').map((b) => [b.listing, b.price]), [['L1', 500]]);
  await panel.take('L2');
  assert.deepEqual(calls.take, ['L2']);
  panel.addFromPack();
  assert.deepEqual(calls.page, [{ map: MAP, id: 'cstall-0123456789abcdef' }]);
  panel.openShop();
  assert.equal(calls.opened, 1);
});

test('renewing too early is shut with the stall-ahead line', async () => {
  const { panel, h } = panelRig({ until: NOW + STALL_RENT_S + 60 });
  await h.host.read();
  const v = panel.view();
  assert.equal(v.renew.disabled, true);
  assert.equal(v.renew.note, counterRefusalText('stall-ahead'));
  await panel.renew();
  assert.equal(h.sent.filter((b) => b.op === 'renew').length, 0, 'a shut renewal sends nothing');
});

test('pack up asks first', async () => {
  const { panel, h } = panelRig();
  await h.host.read();
  const packs = () => h.sent.filter((b) => b.op === 'pack').length;
  panel.askPack();
  assert.equal(panel.view().packing, true);
  assert.match(panel.view().packAsk, /Unsold goods go to the bank/);
  assert.equal(packs(), 0, 'no pack call until the confirm');
  panel.cancelPack();
  assert.equal(panel.view().packing, false);
  assert.equal(packs(), 0);
  panel.askPack();
  const out = await panel.confirmPack();
  assert.equal(out.ok, true);
  assert.equal(packs(), 1);
  assert.equal(panel.view().gone, true, 'a packed stall\'s window has nothing left to tend');
});

test('a visitor gets the trader page', async () => {
  // This character's own stall stands; another stall near is another player's; a third is the account's other character's
  // (the service marks it `mine`, the account's), whose controls this character must not see.
  const other = stallRow({ id: 'cstall-fedcba9876543210', owner: 'Brynja', mine: false });
  const sibling = stallRow({ id: 'cstall-00112233445566ff', owner: 'Alt', mine: true });
  const h = stallHost({ read: stallRow(), near: [other, sibling] });
  await h.host.read();
  h.host.near(); await flush();
  const pages = [], owners = [];
  const use = counterStallUse({ host: h.host, traderPage: (o) => { pages.push(o); return true; }, openOwner: (s) => { owners.push(s.id); } });
  use(other);
  assert.deepEqual(pages, [{ vendor: { map: MAP, id: other.id }, own: false, owner: 'Brynja' }], 'the single-trader page with that vendor');
  assert.deepEqual(owners, [], 'not the owner window');
  use(sibling);
  assert.equal(pages.length, 2, 'the account\'s other character gets the visitor view');
  assert.equal(h.host.isMine(sibling), false);
  use(stallRow());
  assert.deepEqual(owners, ['cstall-0123456789abcdef'], 'the stall\'s own character gets the owner window');
});

test('a stall pressed in steal mode opens nothing', async () => {
  const { createCounterStallWorld } = await import('../src/trade/counter/counterStallWorld.js');
  const { stallStealLine } = await import('../src/trade/counter/counterWords.js');
  const other = stallRow({ id: 'cstall-fedcba9876543210', owner: 'Brynja', mine: false });
  const said = [], pages = [];
  const world = createCounterStallWorld({
    renderer: null, getGpuMesh: async () => null, act: null, character: () => ME, say: (l) => said.push(l), wallet: () => null, bandOf: () => 'Steady',
    api: { counterStall: async (b) => ({ ok: true, data: b.op === 'near' ? { ok: true, stalls: [other] } : { ok: true, stall: null, held: null } }) },
    state: { worldCoords: (p) => ({ x: 207 * 32768 + p[0] * 40, z: (499 - 213) * 32768 + p[2] * 40 }), pixelTranslation: () => [0, 0, 0] },
    built: new Map([['207,213', {}]]), locationAt: () => null, doors: () => [], tileAt: () => null, groundY: () => 0,
    outside: () => true, feet: () => [400, 0, 398], facing: () => 0, now: () => NOW, runs: () => true,
    traderPage: (o) => { pages.push(o); return true; },
  });
  world.exteriorSim(0, 0.016); await flush(); world.exteriorSim(0, 0.016);
  const key = `yard:stall|${other.id}`;
  assert.ok(world.withTargets([]).some((t) => t.key === key), 'the stall stands as a target');
  assert.equal(world.activate(key, 'steal'), true);
  assert.deepEqual(pages, [], 'no trader page for a thief');
  assert.deepEqual(said, [stallStealLine()]);
  assert.equal(world.activate(key, 'grab'), true);
  assert.deepEqual(pages, [{ vendor: { map: MAP, id: other.id }, own: false, owner: 'Brynja' }], 'a plain press browses');
  world.dispose();
});

test('the shift at your stall opens with the stall as its trader, and only standing at it', async () => {
  const { createCounterStallShop } = await import('../src/trade/counter/counterStallShop.js');
  const h = stallHost({ read: stallRow() });
  await h.host.read();
  const bodies = [], said = [];
  const customer = { index: 0, kind: 'commoner', want: 'L1', worth: 100, offer: 60, read: null, res: 7 };
  const act = async (body, apply) => {
    bodies.push(body);
    const data = body.op === 'read' ? { version: 0, view: null }
      : body.op === 'open' ? { version: 1, view: { phase: 'idle', index: 0, customer: null, vendor: body.vendor, stall: true, house: null, shop: { level: 1, xp: 0, next: null, cap: 50000 } } }
        : body.op === 'next' ? { version: 2, view: { phase: 'haggle', index: 1, customer, vendor: body.vendor, stall: true, house: null, shop: { level: 1, xp: 0, next: null, cap: 50000 } } }
          : { version: 3, view: null };
    const r = { ok: true, data };
    apply?.(r);
    return r;
  };
  let feet = [0, 0, 20];
  const shop = createCounterStallShop({
    stall: h.host, pose: () => ({ pos: [0, 0, 0], yaw: 0 }), feet: () => feet, groundY: () => 0,
    act, entity: () => ({ skillUses: new Array(35).fill(0), skills: new Array(35).fill(20) }), hour: () => 12, say: (l) => said.push(l),
    stock: async () => ({ ok: true, data: { rows: [listing('L1', 'Silver Longsword', 420)] } }), nameOf: (it) => it.shortName,
    bandOf: () => 'Thriving', renderer: null, getTexture: async () => null, now: () => NOW, runs: () => true,
  });
  // Twenty metres off: the stall's shift has no row, and opening it says to stand at the stall.
  shop.frame(0.016);
  assert.equal(shop.room.host.offerRow(), null);
  await shop.room.host.open();
  assert.deepEqual(said, [counterRefusalText('counter-place', { stall: true })]);
  assert.equal(bodies.length, 0);
  // At the stall: coming up reads the shift; the shop opens with the stall as its vendor and calls a customer up.
  feet = [0, 0, -3];
  shop.frame(0.016);
  await flush(); await flush();
  assert.deepEqual(bodies.map((b) => b.op), ['read']);
  assert.equal(shop.room.host.offerRow().label, 'O: open the shop');
  await shop.room.host.open();
  assert.deepEqual(bodies.map((b) => b.op), ['read', 'open', 'next']);
  assert.deepEqual(bodies[1].vendor, { map: MAP, id: 'cstall-0123456789abcdef' });
  assert.ok(said.some((l) => /Silver Longsword/.test(l)), `the customer names the piece: ${said}`);
  shop.dispose();
});

/** A stall shift over a scripted service, open and with a customer at the counter. */
async function liveStallShift({ answers = {} } = {}) {
  const { createCounterStallShop } = await import('../src/trade/counter/counterStallShop.js');
  const h = stallHost({ read: stallRow(), answers: { pack: () => ({ packed: stallRow().id }), ...answers } });
  await h.host.read();
  const bodies = [], said = [];
  let clock = NOW;
  const customer = { index: 0, kind: 'commoner', want: 'L1', worth: 100, offer: 60, read: null, res: 7 };
  const view = (o) => ({ index: 0, streak: 0, earned: 0, sold: 0, vendor: { map: MAP, id: 'cstall-0123456789abcdef' }, stall: true, house: null, shop: { level: 1, xp: 0, next: null, cap: 50000 }, ...o });
  const act = async (body, apply) => {
    bodies.push(body);
    const data = body.op === 'read' ? { version: 0, view: null } : body.op === 'open' ? { version: 1, view: view({ phase: 'idle', customer: null }) }
      : body.op === 'next' ? { version: 2, view: view({ phase: 'haggle', customer }) } : { version: 3, view: view({ phase: 'done', customer: null }) };
    const r = { ok: true, data };
    apply?.(r);
    return r;
  };
  let feet = [0, 0, -3];
  const shop = createCounterStallShop({
    stall: h.host, pose: () => ({ pos: [0, 0, 0], yaw: 0 }), feet: () => feet, groundY: () => 0,
    act, entity: () => ({ skillUses: new Array(35).fill(0), skills: new Array(35).fill(20) }), hour: () => 12, say: (l) => said.push(l),
    stock: async () => ({ ok: true, data: { rows: [listing('L1', 'Silver Longsword', 420)] } }), nameOf: (it) => it.shortName,
    bandOf: () => 'Thriving', renderer: null, getTexture: async () => null, now: () => clock, runs: () => true,
  });
  shop.frame(0.016);
  await flush(); await flush();
  await shop.room.host.open();
  assert.equal(shop.room.host.live(), true);
  return { shop, h, bodies, said, setFeet: (f) => { feet = f; }, tick: (s) => { clock += s; h.tick(s); } };
}

test('packing up the stall under a live shift closes the shift', async () => {
  const t = await liveStallShift();
  assert.equal((await t.h.host.pack()).ok, true);
  t.shop.frame(0.016);
  await flush(); await flush();
  const closes = t.bodies.filter((b) => b.op === 'close');
  assert.equal(closes.length, 1, 'one close');
  assert.deepEqual(closes[0].vendor, { map: MAP, id: 'cstall-0123456789abcdef' }, 'sent to the stall the shift was kept at');
  assert.equal(t.shop.room.host.live(), false, 'the shift has ended (its window closes with it)');
  assert.ok(t.said.some((l) => /The shop closes/.test(l)), `the summary is said: ${t.said}`);
  for (let i = 0; i < 5; i++) t.shop.frame(0.016);
  await flush();
  assert.equal(t.bodies.filter((b) => b.op === 'close').length, 1, 'and no more closes after it');
});

test('a rental that runs out under a live shift closes the shift, even with the player away from it', async () => {
  const t = await liveStallShift();
  t.setFeet([0, 0, 40]);
  t.tick(2 * 3600 + 1);
  t.shop.frame(0.016);
  await flush(); await flush();
  const closes = t.bodies.filter((b) => b.op === 'close');
  assert.equal(closes.length, 1);
  assert.deepEqual(closes[0].vendor, { map: MAP, id: 'cstall-0123456789abcdef' });
  assert.equal(t.shop.room.host.live(), false);
});

test('the home trader can close a shift kept at a stall', async () => {
  const { createCounterHost } = await import('../src/trade/counter/counterHost.js');
  const stallVendor = { map: MAP, id: 'cstall-0123456789abcdef' };
  const bodies = [];
  const host = createCounterHost({
    entity: () => null, hour: () => 12, say: () => {}, showWindow: () => {}, closeWindow: () => {}, nameOfWant: () => 'a piece', customers: null, runs: () => true,
    vendor: () => ({ map: 1234, id: 'trader01' }),
    act: async (body) => { bodies.push(body); return { ok: true, data: body.op === 'read' ? { version: 4, view: { phase: 'idle', index: 1, customer: null, vendor: stallVendor, stall: true, house: null } } : { version: 5, view: { phase: 'done', index: 1, customer: null, vendor: stallVendor } } }; },
  });
  await host.read();
  const row = host.offerRow();
  assert.equal(row.disabled, undefined);
  assert.match(row.label, /close the shop at your market stall/);
  row.action(); await flush();
  assert.deepEqual(bodies.at(-1), { ...bodies.at(-1), op: 'close', vendor: stallVendor });
  assert.equal(host.live(), false);
});

test('switched off, the stall draws nothing and loads nothing', async () => {
  const { createCounterStallWorld } = await import('../src/trade/counter/counterStallWorld.js');
  let loads = 0;
  const world = createCounterStallWorld({
    renderer: { drawMesh() {} }, getGpuMesh: async () => { loads++; return null; }, getTexture: async () => { loads++; return null; }, uploadRecord: () => { loads++; },
    act: null, character: () => ME, say: () => {}, wallet: () => null, bandOf: () => 'Steady', api: { counterStall: async () => ({ ok: true, data: { ok: true, stalls: [] } }) },
    state: { worldCoords: (p) => ({ x: 207 * 32768 + p[0] * 40, z: (499 - 213) * 32768 + p[2] * 40 }), pixelTranslation: () => [0, 0, 0] },
    built: new Map(), locationAt: () => null, doors: () => [], tileAt: () => null, groundY: () => 0,
    outside: () => true, feet: () => [400, 0, 398], facing: () => 0, now: () => NOW, runs: () => false,
  });
  world.exteriorSim(0, 0.016); world.exteriorDraw(); await flush();
  assert.equal(loads, 0);
  world.dispose();
});
