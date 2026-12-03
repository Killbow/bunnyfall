// The Merchant's Counter, Phase B, on the client: the League clerk's host (src/trade/counter/counterClerk.js) over a fake
// act shaped like realmGoldAct (it holds the purse through `reserve` and gives it back on a refusal), the rows the clerk
// window shows, and the flex pieces the decorator offers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCounterClerk, counterClerkView, counterShopNote } from '../src/trade/counter/counterClerk.js';
import { counterRefusalText } from '../src/trade/counter/counterWords.js';
import { COUNTER_UPGRADES, COUNTER_FLEX, COUNTER_SIGN_MODEL } from '../src/net/counterShopLaw.js';
import { accountRefusalText } from '../src/net/accountClient.js';

const MAP = 1001;
const house = (o = {}) => ({ map: MAP, building: 42, name: 'The Gilded Goat', level: 2, xp: 2000, next: { level: 3, xp: 5250 }, upgrades: [], ...o });
const readOf = (o = {}) => ({ ok: true, member: true, ledger: 120_000, titles: ['peddler', 'shopkeeper'], houses: [house(), house({ building: 44, name: undefined, level: 1, xp: 0, next: { level: 2, xp: 1750 } })], flex: ['coinpiles'], ...o });

/** A clerk over a fake act: `script(body)` answers data, `{ error }`, `{ unknown: true }`, or an Error to throw. */
function rig(script, o = {}) {
  const bodies = [], said = [];
  let gold = 100_000, paid = 0;
  const regions = [];
  const wallet = (region) => (regions.push(region), { gold, pay: (n) => { gold -= n; paid += n; return () => { gold += n; paid -= n; }; }, credit: (n) => { gold += n; } });
  const clerk = createCounterClerk({
    say: (s) => said.push(s), wallet, region: () => 3,
    homes: async () => [{ mapId: MAP, buildingKey: 42, title: 'The Gilded Goat', town: 'Daggerfall', region: 17 }, { mapId: MAP, buildingKey: 44, town: 'Daggerfall', region: 17 }],
    act: async (body, opts) => {
      bodies.push(body);
      const undo = opts?.reserve?.() ?? null;
      let r;
      try { r = script(body); } catch (e) { throw e; }
      if (r instanceof Error) throw r;
      if (r?.unknown) return { ok: false, error: 'offline', unknown: true };
      if (r?.error) { undo?.(); return { ok: false, ...r }; }
      return { ok: true, data: r };
    },
    ...o,
  });
  return { clerk, bodies, said, regions, get gold() { return gold; }, get paid() { return paid; } };
}

test('read keeps the answer; the view prices and gates every upgrade and piece from the law tables', async () => {
  const r = rig((b) => (b.op === 'read' ? readOf({ houses: [house({ upgrades: ['customers1'] })] }) : null));
  const data = await r.clerk.read();
  assert.equal(data.member, true);
  assert.equal(r.clerk.last().ledger, 120_000);
  const v = counterClerkView(r.clerk.last());
  const rows = v.houses[0].upgrades;
  assert.deepEqual(rows.map((u) => u.id), COUNTER_UPGRADES.map((u) => u.id));
  for (const u of COUNTER_UPGRADES) assert.equal(rows.find((x) => x.id === u.id).gold, u.gold, u.id);
  assert.deepEqual(rows.find((x) => x.id === 'customers1'), { id: 'customers1', name: 'More customers I', gold: 20_000, state: 'owned', need: null });
  assert.equal(rows.find((x) => x.id === 'clientele1').state, 'buy');
  assert.deepEqual([rows.find((x) => x.id === 'sign').state, rows.find((x) => x.id === 'sign').need], ['locked', 'Needs shop level 3']);
  assert.equal(rows.find((x) => x.id === 'customers2').need, 'Needs shop level 4');
  assert.equal(v.houses[0].line, 'Shop level 2: 2,000 of 5,250 experience toward level 3.');
  const flex = v.flex;
  assert.deepEqual(flex.map((f) => f.id), COUNTER_FLEX.map((f) => f.id));
  for (const f of COUNTER_FLEX) assert.equal(flex.find((x) => x.id === f.id).gold, f.gold, f.id);
  assert.equal(flex.find((x) => x.id === 'coinpiles').state, 'owned');
  assert.equal(flex.find((x) => x.id === 'strongbox').state, 'buy');
  assert.deepEqual([flex.find((x) => x.id === 'charter').state, flex.find((x) => x.id === 'charter').need], ['locked', 'Needs the title Merchant of the League']);
  // A level-4 house still needs the first of a pair before the second.
  const high = counterClerkView(readOf({ houses: [house({ level: 4, upgrades: [] })] })).houses[0].upgrades;
  assert.deepEqual([high.find((x) => x.id === 'customers2').state, high.find((x) => x.id === 'customers2').need], ['locked', 'Needs More customers I']);
});

test('upgrade sends one txn, holds the purse, and lands the house the answer gives', async () => {
  const r = rig((b) => (b.op === 'read' ? readOf() : { ok: true, gold: 20_000, house: house({ upgrades: ['customers1'] }), realm: { seq: 2 } }));
  await r.clerk.read();
  const out = await r.clerk.upgrade(MAP, 42, 'customers1');
  assert.equal(out.ok, true);
  const buys = r.bodies.filter((b) => b.op === 'upgrade');
  assert.equal(buys.length, 1);
  assert.deepEqual({ map: buys[0].map, building: buys[0].building, id: buys[0].id }, { map: MAP, building: 42, id: 'customers1' });
  assert.match(buys[0].txn, /^[A-Za-z0-9_-]{8,80}$/);
  assert.equal(r.paid, 20_000);
  assert.deepEqual(r.regions, [17], "an upgrade is paid in its house's region");
  assert.deepEqual(r.clerk.last().houses[0].upgrades, ['customers1']);
  assert.equal(r.clerk.houseName(r.clerk.last().houses[0]), 'The Gilded Goat, Daggerfall');
  assert.equal(r.clerk.houseName(r.clerk.last().houses[1]), 'Your house, Daggerfall');
  assert.match(r.said.at(-1), /More customers I/);
  assert.match(r.said.at(-1), /20,000 gold/);
});

test('upgrade resends the same txn after a transient failure, and pays once', async () => {
  const answers = [{ unknown: true }, new Error('socket'), { ok: true, gold: 20_000, house: house({ upgrades: ['customers1'] }), realm: { seq: 2 }, replayed: true }];
  const r = rig((b) => (b.op === 'read' ? readOf() : answers.shift()));
  await r.clerk.read();
  assert.equal((await r.clerk.upgrade(MAP, 42, 'customers1')).unknown, true);
  assert.equal((await r.clerk.upgrade(MAP, 42, 'customers1')).unknown, true);
  assert.equal((await r.clerk.upgrade(MAP, 42, 'customers1')).ok, true);
  const txns = r.bodies.filter((b) => b.op === 'upgrade').map((b) => b.txn);
  assert.equal(txns.length, 3);
  assert.equal(new Set(txns).size, 1, 'the same txn every time');
  assert.equal(r.paid, 20_000, 'the purse is held once');
  // The next purchase is a new request.
  await r.clerk.upgrade(MAP, 42, 'clientele1');
  assert.notEqual(r.bodies.at(-1).txn, txns[0]);
});

test('a refusal gives the purse back and drops the txn', async () => {
  let refuse = true;
  const r = rig((b) => (b.op === 'read' ? readOf() : refuse ? { error: 'counter-level' } : { ok: true, gold: 40_000, house: house({ upgrades: ['clientele1'] }), realm: { seq: 2 } }));
  await r.clerk.read();
  await r.clerk.upgrade(MAP, 42, 'clientele1');
  assert.equal(r.paid, 0);
  assert.equal(r.said.at(-1), counterRefusalText('counter-level'));
  refuse = false;
  await r.clerk.upgrade(MAP, 42, 'clientele1');
  const [a, b] = r.bodies.filter((x) => x.op === 'upgrade');
  assert.notEqual(a.txn, b.txn);
  assert.equal(r.paid, 40_000);
});

test('a refused resend gives back the purse its first send held', async () => {
  const answers = [new Error('socket'), { error: 'counter-not-owner' }];
  const r = rig((b) => (b.op === 'read' ? readOf() : answers.shift()));
  await r.clerk.read();
  await r.clerk.upgrade(MAP, 42, 'customers1');
  assert.equal(r.paid, 20_000);
  await r.clerk.upgrade(MAP, 42, 'customers1');
  assert.equal(r.paid, 0);
});

test('a counter-member answer shows the members-only line', async () => {
  const r = rig((b) => (b.op === 'read' ? readOf() : { error: 'counter-member' }));
  await r.clerk.read();
  await r.clerk.flex('strongbox');
  assert.equal(r.said.at(-1), 'The League sells only to its own.');
  assert.equal(counterClerkView(readOf({ member: false })).member, false);
});

test('flex buys a piece once and the decorator offers it in any home; the sign only where the house has it', async () => {
  const r = rig((b) => (b.op === 'read' ? readOf({ houses: [house({ upgrades: ['sign'], level: 3 }), house({ building: 44 })] }) : { ok: true, gold: 50_000, flex: ['coinpiles', 'strongbox'], realm: { seq: 2 } }));
  await r.clerk.read();
  assert.equal(r.clerk.flexHere(MAP, 44).pieces.map((f) => f.id).join(), 'coinpiles');
  await r.clerk.flex('strongbox');
  const fl = r.bodies.find((b) => b.op === 'flex');
  assert.equal(fl.id, 'strongbox');
  assert.equal(r.paid, 50_000);
  assert.deepEqual(r.regions, [3], 'a flex piece is paid where the character stands');
  assert.deepEqual(r.clerk.flexHere(MAP, 44).pieces.map((f) => f.id), ['coinpiles', 'strongbox']);
  assert.equal(r.clerk.flexHere(MAP, 44).sign, null);
  assert.deepEqual(r.clerk.flexHere(MAP, 42).sign, { id: 'sign', name: 'Shop sign', model: COUNTER_SIGN_MODEL });
  assert.equal(r.clerk.flexHere(9, 9).sign, null, "a house the read does not list (another character's) has no sign");
});

test('short of gold, nothing is sent', async () => {
  const r = rig((b) => (b.op === 'read' ? readOf() : { ok: true }));
  await r.clerk.read();
  await r.clerk.upgrade(MAP, 42, 'shelf2');
  assert.equal(r.bodies.filter((b) => b.op !== 'read').length, 0);
  assert.equal(r.said.at(-1), accountRefusalText('realm-gold'));
});

test('counter-off after a lost answer reads again and keeps the purse held', async () => {
  let off = false;
  const answers = [{ unknown: true }, { error: 'counter-off' }];
  const r = rig((b) => (b.op === 'read' ? (off ? { error: 'counter-off' } : readOf()) : (off = answers.length === 1, answers.shift())));
  await r.clerk.read();
  await r.clerk.upgrade(MAP, 42, 'customers1');
  await r.clerk.upgrade(MAP, 42, 'customers1');
  assert.equal(r.bodies.at(-1).op, 'read');
  assert.equal(r.clerk.last(), null);
  assert.equal(r.paid, 20_000, 'whether the first landed is unknown: the record is read again on rejoining');
  assert.equal(r.said.at(-1), counterRefusalText('counter-off'));
});

test('switched off, the clerk asks nothing and the decorator offers nothing', async () => {
  const r = rig(() => { throw new Error('no request expected'); }, { runs: () => false });
  assert.equal(await r.clerk.read(), null);
  await r.clerk.upgrade(MAP, 42, 'customers1');
  assert.equal(r.bodies.length, 0);
  assert.equal(r.clerk.flexHere(MAP, 42), null);
});

test('the decorator primes one read, not one per view', async () => {
  const r = rig((b) => (b.op === 'read' ? readOf() : null));
  assert.equal(r.clerk.flexHere(MAP, 42), null);
  assert.equal(r.clerk.flexHere(MAP, 42), null);
  await new Promise((res) => setImmediate(res));
  assert.equal(r.bodies.filter((b) => b.op === 'read').length, 1);
  assert.ok(r.clerk.flexHere(MAP, 42));
});

test('a failed read backs off: the decorator asks again only after the delay, never once a frame', async () => {
  for (const fail of [{ error: 'server' }, new Error('down'), { error: 'counter-member' }]) {
    let at = 1000;
    let down = true;
    const r = rig((b) => (b.op === 'read' ? (down ? fail : readOf()) : null), { now: () => at });
    const reads = () => r.bodies.filter((b) => b.op === 'read').length;
    const settle = () => new Promise((res) => setImmediate(res));
    assert.equal(r.clerk.flexHere(MAP, 42), null);
    await settle();
    assert.equal(reads(), 1);
    // A frame's worth of views for most of the back-off: no second request.
    for (let i = 0; i < 120; i++) { at += 0.2; assert.equal(r.clerk.flexHere(MAP, 42), null); await settle(); }
    assert.equal(reads(), 1, `${fail.message ?? fail.error}: not re-sent within the back-off`);
    at += 10;
    down = false;
    assert.equal(r.clerk.flexHere(MAP, 42), null);
    await settle();
    assert.equal(reads(), 2, 'asked again once the back-off has passed');
    assert.ok(r.clerk.flexHere(MAP, 42));
  }
});

test('the sale and transfer note: a house with a shop above level 1 or an upgrade', async () => {
  assert.equal(counterShopNote(house()), "This house's shop (level 2 and its upgrades) goes with it.");
  assert.equal(counterShopNote(house({ level: 1, upgrades: ['customers1'] })), "This house's shop (level 1 and its upgrades) goes with it.");
  assert.equal(counterShopNote(house({ level: 1 })), null);
  assert.equal(counterShopNote(null), null);
  const r = rig((b) => (b.op === 'read' ? readOf() : null));
  assert.equal(await r.clerk.shopNote(MAP, 42), "This house's shop (level 2 and its upgrades) goes with it.");
  assert.equal(await r.clerk.shopNote(MAP, 44), null);
  assert.equal(r.bodies.length, 1, 'a fresh read serves the second ask');
});

test('the transfer confirmation says the shop goes with the house', async () => {
  const { openHomeTransfer } = await import('../src/ui/homeTransferWindow.js');
  const flush = () => new Promise((res) => setImmediate(res));
  const shown = [], sent = [];
  const host = { onlineHomes: { transfer: async (b) => { sent.push(b); return { ok: true, data: { matches: [{ char: 'r9', name: 'Zed', account: 'bo', own: false, note: '' }] } }; } } };
  openHomeTransfer(MAP, 42, host, () => {}, String, null, (w) => shown.push(w), Promise.resolve(counterShopNote(house())));
  await flush();
  shown.at(-1).onSubmit('Zed');
  await flush(); await flush();
  shown.at(-1).onSubmit('50');
  shown.at(-1).input('KeyY'); shown.at(-1).input('KeyY');
  assert.deepEqual(shown.at(-1).lines.slice(-1), ["This house's shop (level 2 and its upgrades) goes with it."]);
  // A house with no grown shop says nothing more.
  openHomeTransfer(MAP, 44, host, () => {}, String, null, (w) => shown.push(w), Promise.resolve(null));
  await flush();
  shown.at(-1).onSubmit('Zed');
  await flush(); await flush();
  shown.at(-1).onSubmit('50');
  shown.at(-1).input('KeyY'); shown.at(-1).input('KeyY');
  assert.equal(shown.at(-1).lines.length, 1);
});
