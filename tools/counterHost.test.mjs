import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCounterHost } from '../src/trade/counter/counterHost.js';
import {
  counterKindName, counterGreeting, counterSummaryLine, counterTitleLine, counterRefusalText, counterElsewhereLine,
  counterLedgerLine, counterRetryLine, counterShopLine, counterWaitLine, counterBusyLine,
} from '../src/trade/counter/counterWords.js';
import { SKILLS } from '../src/characters/skills.js';
import { COUNTER_NEXT_MIN_S } from '../src/net/counterLaw.js';
import { accountRefusalText } from '../src/net/accountClient.js';

const flush = () => new Promise((r) => setImmediate(r));
const customer = (o = {}) => ({ index: 0, kind: 'commoner', want: 'L1', worth: 100, offer: 60, read: { lo: 80, hi: 110 }, res: 77, ...o });
const view = (o = {}) => ({ phase: 'haggle', index: 1, streak: 0, earned: 0, sold: 0, customer: customer(), dayLeft: 50_000, ...o });

/** A host over a fake act that records every body and answers from `script(body)` (data, or an Error to throw). */
function rig(script, o = {}) {
  // The client's faction store (changeReputation reads store.dict), not the save record's { ids, rep } arrays.
  const entity = { skillUses: new Array(35).fill(0), skills: new Array(35).fill(20), factionRep: { dict: new Map([[2004, { rep: 0 }]]) } };
  const bodies = [], said = [], shown = [], arrived = [], left = [];
  let cleared = 0, closed = 0, nowS = 1000, hour = 12;
  const host = createCounterHost({
    entity: () => entity, hour: () => hour, vendor: () => ({ map: 1234, id: 'v1' }), say: (s) => said.push(s),
    showWindow: (p) => shown.push(p), closeWindow: () => { closed++; }, nameOfWant: (id) => `item ${id}`,
    customers: { arrive: (res, kind) => arrived.push([res, kind]), leave: (happy) => left.push(happy), clear: () => { cleared++; } },
    now: () => nowS,
    act: async (body, apply) => {
      bodies.push(body);
      const data = script(body);
      if (data instanceof Error) throw data;
      if (data?.error) return { ok: false, ...data };
      const reply = { ok: true, data };
      apply?.(reply);
      return reply;
    },
    ...o,
  });
  return {
    host, entity, bodies, said, shown, arrived, left,
    get cleared() { return cleared; }, get closed() { return closed; },
    tick(s) { nowS += s; host.frame(s); },
    setHour(h) { hour = h; },
  };
}

test('open sends open then next, and the customer walks in', async () => {
  let v = 0;
  const r = rig((b) => {
    if (b.op === 'read') return { ok: true, version: v, view: null };
    if (b.op === 'open') return { ok: true, version: ++v, view: view({ phase: 'idle', index: 0, customer: null }) };
    if (b.op === 'next') return { ok: true, version: ++v, view: view({ customer: customer({ res: 4242, kind: 'noble' }) }) };
    throw new Error(b.op);
  });
  await r.host.open(); await flush();
  const ops = r.bodies.map((b) => b.op).filter((op) => op !== 'read');
  assert.deepEqual(ops, ['open', 'next']);
  assert.deepEqual(r.bodies.find((b) => b.op === 'open').vendor, { map: 1234, id: 'v1' });
  assert.deepEqual(r.arrived, [[4242, 'noble']]);
  assert.equal(r.shown.at(-1).view.customer.res, 4242);
  assert.equal(r.shown.at(-1).wantName, 'item L1');
  assert.equal(r.host.live(), true);
  const txns = r.bodies.map((b) => b.txn);
  assert.equal(new Set(txns).size, txns.length, 'each request carries a fresh txn');
});

/** A host already haggling with `c` (opened through read). */
async function haggling(c, answer) {
  let v = 3;
  const r = rig((b) => {
    if (b.op === 'read') return { ok: true, version: v, view: view({ customer: c }) };
    if (b.op === 'ask') { const a = answer(b); return a instanceof Error ? a : { ok: true, version: ++v, ...a }; }
    if (b.op === 'next') return { ok: true, version: ++v, view: view({ index: 2, customer: customer({ res: 9, index: 1 }) }) };
    throw new Error(b.op);
  });
  await r.host.read();
  return r;
}

test('a sale tallies Mercantile twice and raises League rep through apply', async () => {
  const r = await haggling(customer(), () => ({ outcome: 'sale', pct: 100, gold: 100, rep: 1, view: view({ phase: 'idle', customer: null, sold: 1, earned: 100 }) }));
  const before = r.entity.skillUses[SKILLS.Mercantile];
  let repInApply = null;
  // apply must land before act resolves (the world checkpoints right after apply).
  const actSeen = r.bodies.length;
  await r.host.ask(100);
  repInApply = r.entity.factionRep.dict.get(2004).rep;
  assert.equal(r.bodies.length, actSeen + 1);
  assert.equal(r.bodies.at(-1).pct, 100);
  assert.equal(r.entity.skillUses[SKILLS.Mercantile] - before, 2);
  assert.equal(repInApply, 1);
  assert.deepEqual(r.left, [true]);
  assert.ok(r.closed >= 1, 'the window closes when the customer leaves');
});

test('the apply callback carries the record changes', async () => {
  let applyRan = false, repAtApply = null;
  const entity = { skillUses: new Array(35).fill(0), skills: new Array(35).fill(20), factionRep: { dict: new Map([[2004, { rep: 0 }]]) } };
  const host = createCounterHost({
    entity: () => entity, hour: () => 12, vendor: () => ({ map: 1, id: 'v1' }), say: () => {}, showWindow: () => {}, closeWindow: () => {},
    nameOfWant: () => 'x', customers: null, now: () => 0,
    act: async (body, apply) => {
      if (body.op === 'read') return { ok: true, data: { ok: true, version: 1, view: view() } };
      const reply = { ok: true, data: { ok: true, version: 2, outcome: 'sale', pct: 120, gold: 120, rep: 2, view: view({ phase: 'idle', customer: null }) } };
      apply(reply); applyRan = true; repAtApply = entity.factionRep.dict.get(2004).rep;
      return reply;
    },
  });
  await host.read();
  await host.ask(120);
  assert.equal(applyRan, true);
  assert.equal(repAtApply, 2, 'rep is changed inside apply, before the checkpoint');
  assert.equal(entity.factionRep.dict.get(2004).rep, 2, 'and not applied twice');
  assert.equal(entity.skillUses[SKILLS.Mercantile], 2);
});

test('a noble who counters trains Etiquette once', async () => {
  const r = await haggling(customer({ kind: 'noble' }), () => ({ outcome: 'counter', offer: 80, view: view({ customer: customer({ kind: 'noble', offer: 80 }) }) }));
  await r.host.ask(150);
  assert.equal(r.entity.skillUses[SKILLS.Etiquette], 1);
  assert.equal(r.entity.skillUses[SKILLS.Mercantile], 1);
  assert.equal(r.entity.factionRep.dict.get(2004).rep, 0);
  assert.equal(r.left.length, 0, 'the customer stays at the counter');
  const last = r.shown.at(-1);
  assert.equal(last.view.customer.offer, 80);
  assert.equal(last.waiting, false);
  assert.ok(r.shown.some((p) => p.waiting === true), 'the window weighs the offer while the ask is out');
});

test('after a walk, the next customer waits for the walk-in gap', async () => {
  const r = await haggling(customer(), () => ({ outcome: 'walk', view: view({ phase: 'idle', customer: null }) }));
  await r.host.ask(200);
  assert.deepEqual(r.left, [false]);
  const nexts = () => r.bodies.filter((b) => b.op === 'next').length;
  // read() saw this customer at t=1000; the gap is counted from that walk-in.
  for (let s = 0; s < COUNTER_NEXT_MIN_S - 1; s++) { r.tick(1); await flush(); }
  assert.equal(nexts(), 0, 'no next before the gap');
  r.tick(1); await flush();
  assert.equal(nexts(), 1, 'next once the gap has passed');
  assert.deepEqual(r.arrived.at(-1), [9, 'commoner']);
  r.tick(1); await flush();
  assert.equal(nexts(), 1, 'only one next');
});

test('read with a live haggle rebuilds the window and the customer once', async () => {
  const r = rig((b) => (b.op === 'read' ? { ok: true, version: 5, view: view({ customer: customer({ res: 31, kind: 'orc', read: null }) }) } : new Error(b.op)));
  await r.host.read(); await flush();
  assert.deepEqual(r.arrived, [[31, 'orc']]);
  assert.equal(r.shown.length, 1);
  assert.equal(r.shown[0].view.customer.kind, 'orc');
  assert.equal(r.host.live(), true);
  r.tick(30); await flush();
  assert.equal(r.bodies.filter((b) => b.op !== 'read').length, 0, 'a customer at the counter is not replaced');
});

test('a shift kept at another trader never walks in or opens the window here', async () => {
  const A = { map: 1234, id: 'v1' };
  const r = rig((b) => {
    if (b.op === 'read') return { ok: true, version: 5, view: view({ vendor: A, customer: customer({ res: 31, kind: 'orc' }) }) };
    return new Error(b.op);
  }, { vendor: () => ({ map: 1234, id: 'v2' }) });
  await r.host.read(); await flush();
  assert.deepEqual(r.arrived, [], 'no customer walks in at trader B');
  assert.equal(r.shown.length, 0, 'no haggle window');
  assert.equal(r.said.length, 0, 'no greeting');
  const row = r.host.offerRow();
  assert.ok(row?.disabled, 'no offer to open the shop here');
  assert.equal(row.label, counterElsewhereLine());
  row.action();
  assert.equal(r.said.at(-1), counterElsewhereLine());
  await r.host.open(); await flush();
  assert.equal(r.shown.length, 0, 'open here does not show the other shop\'s customer');
  assert.equal(r.bodies.filter((b) => b.op !== 'read').length, 0, 'nothing is sent to the other shop');
  r.tick(60); await flush();
  assert.equal(r.bodies.filter((b) => b.op !== 'read').length, 0, 'no automatic next from another home');
});

test('an idle shift kept at another trader calls no customer in here', async () => {
  const r = rig((b) => (b.op === 'read' ? { ok: true, version: 5, view: view({ phase: 'idle', customer: null, vendor: { map: 99, id: 'v1' } }) } : new Error(b.op)));
  await r.host.read(); await flush();
  r.tick(60); await flush();
  assert.equal(r.bodies.filter((b) => b.op !== 'read').length, 0);
  assert.equal(r.host.offerRow().label, counterElsewhereLine());
});

test('the shift at this trader walks in as before', async () => {
  const r = rig((b) => (b.op === 'read' ? { ok: true, version: 5, view: view({ vendor: { map: 1234, id: 'v1' }, customer: customer({ res: 31, kind: 'orc' }) }) } : new Error(b.op)));
  await r.host.read(); await flush();
  assert.deepEqual(r.arrived, [[31, 'orc']]);
  assert.equal(r.shown.length, 1);
  assert.match(r.host.offerRow().label, /back to the counter/);
});

test('the dial shows what a sale will pay: a counter-bought piece is capped at its price paid', async () => {
  const items = { L1: { counterBought: true, counterPaid: 40 }, L2: { templateIndex: 100 } };
  const r = rig((b) => (b.op === 'read' ? { ok: true, version: 1, view: view({ customer: customer({ worth: 100, offer: 60 }) }) } : new Error(b.op)),
    { itemOfWant: (id) => items[id] ?? null });
  await r.host.read();
  const { goldFor } = r.shown.at(-1);
  assert.equal(goldFor(150), 40);
  assert.equal(goldFor(30), 30);
  items.L1 = null;
  assert.equal(goldFor(150), 150, 'an unknown item falls back to worth x pct');
});

test('a counter-version resync does not walk the same customer in twice', async () => {
  let asked = 0;
  const r = rig((b) => {
    if (b.op === 'read') return { ok: true, version: 7, view: view({ customer: customer({ res: 55, index: 2 }) }) };
    if (b.op === 'ask') return asked++ ? { ok: true, version: 8, outcome: 'counter', offer: 70, view: view({ customer: customer({ res: 55, index: 2, offer: 70 }) }) } : { error: 'counter-version' };
    return new Error(b.op);
  });
  await r.host.read();
  const greeting = r.said[0];
  await r.host.ask(150); await flush();
  assert.equal(r.bodies.filter((b) => b.op === 'read').length, 2, 'the refusal re-read the shift');
  assert.deepEqual(r.arrived, [[55, 'commoner']], 'customers.arrive once in total');
  assert.equal(r.said.filter((s) => s === greeting).length, 1, 'the greeting is said once');
  assert.equal(r.shown.at(-1).view.customer.res, 55, 'the window is refreshed');
  await r.host.ask(150);
  assert.equal(r.bodies.at(-1).version, 7, 'the retry carries the version the resync read');
  assert.deepEqual(r.arrived, [[55, 'commoner']]);
  await r.host.read();
  assert.equal(r.arrived.length, 2, 'entering the home again (read) walks the customer back in');
});

test('a thrown act keeps the same txn on the retry', async () => {
  let fail = true;
  const r = await haggling(customer(), () => {
    if (fail) { fail = false; return new Error('lost'); }
    return { outcome: 'counter', offer: 70, view: view({ customer: customer({ offer: 70 }) }) };
  });
  await r.host.ask(150);
  const first = r.bodies.at(-1);
  assert.equal(r.entity.skillUses[SKILLS.Mercantile], 0, 'nothing tallied on a lost answer');
  await r.host.ask(150);
  const second = r.bodies.at(-1);
  assert.equal(second.op, 'ask');
  assert.equal(second.txn, first.txn, 'the unanswered request is retried with its txn');
  assert.equal(r.entity.skillUses[SKILLS.Mercantile], 1);
  await r.host.ask(140);
  assert.notEqual(r.bodies.at(-1).txn, first.txn, 'an answered request frees its txn');
});

test('after a lost ask the window shows that ask\'s percentage, and any later ask re-sends it', async () => {
  let fail = true;
  const r = await haggling(customer(), () => {
    if (fail) { fail = false; return new Error('lost'); }
    return { outcome: 'counter', offer: 70, view: view({ customer: customer({ offer: 70 }) }) };
  });
  await r.host.ask(150);
  assert.equal(r.shown.at(-1).retryPct, 150, 'the dial is reset to the ask being retried');
  assert.equal(counterRetryLine(150), 'Retrying your ask of 150%.');
  await r.host.ask(120);
  assert.equal(r.bodies.at(-1).pct, 150, 'the retry carries the old ask, which the window showed');
  assert.equal(r.shown.at(-1).retryPct, null, 'answered: the dial is the player\'s again');
});

test('a next answered after the player left the shop walks nobody in and opens no window', async () => {
  let inShop = true, release, kept = view({ phase: 'idle', index: 0, customer: null, vendor: { map: 1234, id: 'v1' } });
  const late = new Promise((res) => { release = res; });
  const shown = [], arrived = [];
  const host = createCounterHost({
    entity: () => ({ skillUses: new Array(35).fill(0) }), hour: () => 12, vendor: () => (inShop ? { map: 1234, id: 'v1' } : null),
    say: () => {}, showWindow: (p) => shown.push(p), closeWindow: () => {}, nameOfWant: (id) => id, standsHere: () => inShop,
    customers: { arrive: (res, kind) => arrived.push([res, kind]), leave: () => {}, clear: () => {} },
    now: () => 10_000,
    act: async (body) => {
      if (body.op === 'read') return { ok: true, data: { ok: true, version: 1, view: kept } };
      await late;
      kept = view({ vendor: { map: 1234, id: 'v1' } });
      return { ok: true, data: { ok: true, version: 2, view: kept } };
    },
  });
  await host.read();
  host.frame(0.1);   // the walk-in gap has passed: `next` goes out
  inShop = false;    // and the player walks out of the home before it is answered
  release(); await flush(); await flush();
  assert.equal(shown.length, 0, 'no window outside the shop');
  assert.equal(arrived.length, 0, 'no customer walks in outside the shop');
  inShop = true;
  await host.read(); await flush();
  assert.equal(arrived.length, 1, 'coming back in walks the customer in');
  assert.equal(shown.length, 1);
});

test('switched off, the host reads nothing and offers no row', async () => {
  const r = rig(() => { throw new Error('no request expected'); }, { runs: () => false });
  await r.host.read();
  assert.equal(r.bodies.length, 0);
  assert.equal(r.host.offerRow(), null);
  await r.host.open();
  assert.equal(r.bodies.length, 0);
  assert.equal(r.said.at(-1), counterRefusalText('counter-off'));
});

test('the ledger line names the next title and its threshold, or that all are earned', () => {
  assert.equal(counterLedgerLine(0), 'League ledger: 0 gold. Next title: Peddler at 10,000 gold.');
  assert.equal(counterLedgerLine(12_345), 'League ledger: 12,345 gold. Next title: Shopkeeper at 100,000 gold.');
  assert.equal(counterLedgerLine(10_000_000), 'League ledger: 10,000,000 gold. Every League title is yours.');
});

test('an unknown answer keeps the txn, a refusal does not', async () => {
  const answers = [{ unknown: true }, { error: 'counter-rate' }];
  const r = rig(() => null, {
    act: async (body, apply) => {
      if (body.op === 'read') return { ok: true, data: { ok: true, version: 1, view: view() } };
      r.bodies.push(body);
      const a = answers.shift();
      if (a) return { ok: false, error: a.error ?? 'offline', unknown: a.unknown };
      const reply = { ok: true, data: { ok: true, version: 2, outcome: 'counter', offer: 70, view: view() } };
      apply(reply); return reply;
    },
  });
  await r.host.read();
  await r.host.ask(150); await r.host.ask(150); await r.host.ask(150);
  const [a, b, c] = r.bodies.slice(-3);
  assert.equal(a.txn, b.txn);
  assert.notEqual(b.txn, c.txn);
  assert.ok(r.said.includes(counterRefusalText('counter-rate')));
});

test('busy blocks a second request while one is out', async () => {
  let release;
  const r = rig((b) => (b.op === 'read' ? { ok: true, version: 1, view: view() } : null), {
    act: async (body, apply) => {
      if (body.op === 'read') return { ok: true, data: { ok: true, version: 1, view: view() } };
      r.bodies.push(body);
      await new Promise((res) => { release = res; });
      const reply = { ok: true, data: { ok: true, version: 2, outcome: 'counter', offer: 70, view: view() } };
      apply(reply); return reply;
    },
  });
  await r.host.read();
  const p = r.host.ask(150);
  await r.host.ask(160);
  assert.equal(r.bodies.length, 1);
  release(); await p;
});

test('the sixth customer leaving ends the shift with a summary', async () => {
  const r = await haggling(customer({ index: 5 }), () => ({ outcome: 'sale', pct: 110, gold: 110, title: 'peddler', view: view({ phase: 'done', index: 6, customer: null, sold: 4, earned: 900 }) }));
  await r.host.ask(110); await flush();
  assert.ok(r.said.includes(counterSummaryLine({ sold: 4, earned: 900 })));
  assert.ok(r.said.includes(counterTitleLine('peddler')));
  assert.ok(r.cleared >= 1);
  assert.equal(r.host.live(), false);
  r.tick(60); await flush();
  assert.equal(r.bodies.filter((b) => b.op === 'next').length, 0);
});

test('a next that hits the cap ends the shift', async () => {
  let v = 0;
  const r = rig((b) => {
    if (b.op === 'read') return { ok: true, version: v, view: null };
    if (b.op === 'open') return { ok: true, version: ++v, view: view({ phase: 'idle', index: 0, customer: null }) };
    if (b.op === 'next') return { ok: true, ended: 'cap', version: ++v, view: view({ phase: 'done', index: 0, customer: null }) };
    throw new Error(b.op);
  });
  await r.host.open(); await flush();
  assert.ok(r.said.includes(counterSummaryLine({ sold: 0, earned: 0 })));
  assert.equal(r.host.live(), false);
  assert.equal(r.arrived.length, 0);
});

test('offerRow follows the business hours', () => {
  const r = rig(() => null);
  const row = r.host.offerRow();
  assert.ok(row && typeof row.action === 'function');
  assert.match(row.label, /open the shop/);
  r.setHour(20);
  const closed = r.host.offerRow();
  assert.ok(closed?.disabled);
  closed.action();
  assert.ok(r.said.at(-1).includes('between 9 and 17'));
  const offline = createCounterHost({ entity: () => ({}), hour: () => 12, act: null, vendor: () => ({ map: 1, id: 'v' }), say: () => {},
    showWindow: () => {}, closeWindow: () => {}, nameOfWant: () => '', customers: null });
  assert.equal(offline.offerRow(), null);
  const away = createCounterHost({ entity: () => ({}), hour: () => 12, act: async () => null, vendor: () => null, say: () => {},
    showWindow: () => {}, closeWindow: () => {}, nameOfWant: () => '', customers: null });
  assert.equal(away.offerRow(), null);
});

test('words: names, gestures and refusals', () => {
  assert.equal(counterKindName('noble'), 'Noble');
  assert.match(counterGreeting('orc', 'Axe', 50, null), /gestures/);
  assert.doesNotMatch(counterGreeting('orc', 'Axe', 50, { lo: 1, hi: 2 }), /gestures/);
  assert.doesNotMatch(counterGreeting('noble', 'Axe', 50, null), /gestures/, 'only creatures gesture');
  for (const code of ['counter-bad', 'counter-empty', 'counter-expired', 'counter-not-yours', 'counter-off', 'counter-other-shift',
    'counter-place', 'counter-rate', 'counter-too-soon', 'counter-version', 'no-data', 'prof-need-account']) {
    assert.notEqual(counterRefusalText(code), accountRefusalText('server'), code);
  }
  for (const code of ['market-closed', 'market-gold-full', 'lease', 'seq']) assert.equal(counterRefusalText(code), accountRefusalText(code));
});

const shop = { level: 2, xp: 2100, next: { level: 3, xp: 5250 }, cap: 62_500 };

test('the haggle window carries the shop line: its level, experience and the next threshold', async () => {
  const r = rig((b) => (b.op === 'read' ? { ok: true, version: 1, view: view({ shop }) } : null));
  await r.host.read();
  assert.equal(r.shown.at(-1).shopLine, 'Shop level 2: 2,100 of 5,250 experience toward level 3.');
  assert.equal(r.host.shopLine(), counterShopLine(shop));
  assert.equal(counterShopLine({ level: 5, xp: 14_200, next: null }), 'Shop level 5: 14,200 experience, the highest level.');
  assert.equal(counterShopLine(null), '');
});

test('a counter-cooldown refusal says how long until the shop can open, and the row waits', async () => {
  const r = rig((b) => {
    if (b.op === 'read') return { ok: true, version: 0, view: null };
    if (b.op === 'open') return { error: 'counter-cooldown', until: 1000 + 401 };
    throw new Error(b.op);
  });
  await r.host.open();
  assert.equal(r.said.at(-1), counterWaitLine(401));
  assert.equal(counterWaitLine(401), 'Your shop can open again in 7 minutes.');
  assert.equal(counterWaitLine(30), 'Your shop can open again in 1 minute.');
  const row = r.host.offerRow();
  assert.ok(row.disabled);
  assert.equal(row.label, counterWaitLine(401));
  r.tick(402);
  assert.match(r.host.offerRow().label, /open the shop/);
});

test('a read that says the account is busy or cooling down shows why on the trader row', async () => {
  let gate = { busy: true };
  const r = rig((b) => (b.op === 'read' ? { ok: true, version: 0, view: null, ...gate } : null));
  await r.host.read();
  assert.deepEqual([r.host.offerRow().label, r.host.offerRow().disabled], [counterBusyLine(), true]);
  gate = { until: 1000 + 120 };
  await r.host.read();
  assert.deepEqual([r.host.offerRow().label, r.host.offerRow().disabled], [counterWaitLine(120), true]);
  assert.equal(r.bodies.filter((b) => b.op === 'open').length, 0);
});

test('closing the shop starts the cooldown on the trader row', async () => {
  const r = rig((b) => {
    if (b.op === 'read') return { ok: true, version: 3, view: view() };
    if (b.op === 'close') return { ok: true, version: 4, view: view({ phase: 'done', customer: null }) };
    throw new Error(b.op);
  });
  await r.host.read();
  await r.host.close();
  assert.equal(r.host.offerRow().disabled, true);
  assert.equal(r.host.offerRow().label, counterWaitLine(600));
});

test('words: the Phase B refusals', () => {
  for (const code of ['counter-account-busy', 'counter-cooldown', 'counter-member', 'counter-not-owner', 'counter-level', 'counter-requires',
    'counter-owned', 'counter-title', 'counter-no-upgrade', 'counter-no-flex']) {
    assert.notEqual(counterRefusalText(code), accountRefusalText('server'), code);
  }
  assert.equal(counterRefusalText('counter-member'), 'The League sells only to its own.');
  assert.equal(counterRefusalText('counter-cooldown', { left: 61 }), counterWaitLine(61));
});
