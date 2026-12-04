// The Merchant's Counter in the owner's home (src/trade/counter/counterRoom.js): with the switch off or offline the
// room is inert (no shelf read, no service round trip, no shop on the trader); on, entering reads the shelf and the shift.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCounterRoom } from '../src/trade/counter/counterRoom.js';
import { VENDOR_STATION } from '../src/net/vendorLaw.js';

const flush = () => new Promise((r) => setImmediate(r));
const customer = { index: 0, kind: 'commoner', want: 'L1', worth: 100, offer: 60, read: null, res: 7 };

/** A room in a home with one trader, over a fake act and stock read that count what they are asked. */
function room({ on = true, act = true, inside = () => true, answer = (body) => ({ ok: true, version: 0, view: null }) } = {}) {
  const bodies = [], overlays = [], said = [];
  let stocks = 0;
  const r = createCounterRoom({
    act: act ? async (body, apply) => { bodies.push(body); const reply = { ok: true, data: answer(body) }; apply?.(reply); return reply; } : null,
    entity: () => ({ skillUses: new Array(35).fill(0), skills: new Array(35).fill(20) }), hour: () => 12,
    say: (s) => said.push(s), showOverlay: (o) => overlays.push(o),
    home: () => (inside() ? { map: 1234, pieces: [{ station: VENDOR_STATION, id: 'v1', pos: [1, 0, 1] }], origin: [0, 0, 0] } : null),
    door: () => [0, 0, 0], collider: () => null, residents: () => [],
    stock: async () => { stocks++; return { ok: true, data: { rows: [] } }; }, nameOf: () => 'a piece',
    renderer: null, getTexture: async () => null, uploadRecordFrame: () => {},
    runs: () => on,
  });
  return { r, bodies, overlays, said, get stocks() { return stocks; } };
}

test('switched off, entering a home reads no shelf, asks the service nothing and offers no shop', async () => {
  const t = room({ on: false });
  t.r.enter();
  for (let i = 0; i < 5; i++) t.r.frame(0.1);
  await flush();
  assert.equal(t.stocks, 0, 'no shelf read');
  assert.equal(t.bodies.length, 0, 'no service round trip');
  assert.equal(t.r.choice('v1', () => {}), null, 'the trader offers no shop choice');
  await t.r.host.read(); await t.r.host.open(); await flush();
  assert.equal(t.bodies.length, 0, 'the host stays inert too');
});

test('offline (no act), entering a home is inert as well', async () => {
  const t = room({ act: false });
  t.r.enter();
  for (let i = 0; i < 5; i++) t.r.frame(0.1);
  await flush();
  assert.equal(t.stocks, 0);
  assert.equal(t.r.choice('v1', () => {}), null);
});

test('switched on, entering reads the shelf once and then the shift', async () => {
  const t = room();
  t.r.enter();
  t.r.frame(0.1); await flush(); await flush();
  t.r.frame(0.1); await flush();
  assert.equal(t.stocks, 1);
  assert.deepEqual(t.bodies.map((b) => b.op), ['read']);
  const choice = t.r.choice('v1', () => {});
  assert.ok(choice && choice.options.some((o) => o.code === 'KeyO'), 'the owner gets the shop choice');
});

test('a shift read that lands after the player has left walks no customer in; coming back does', async () => {
  let inside = true;
  const t = room({
    inside: () => inside,
    answer: () => ({ ok: true, version: 3, view: { phase: 'haggle', index: 1, streak: 0, earned: 0, sold: 0, customer, dayLeft: 50_000, vendor: { map: 1234, id: 'v1' }, ledger: 0 } }),
  });
  t.r.enter();
  t.r.frame(0.1);
  // The player walks out before the shelf read and the shift read finish.
  inside = false; t.r.frame(0.1);
  await flush(); await flush(); await flush();
  assert.equal(t.bodies.length, 1);
  assert.equal(t.said.length, 0, 'no customer greets anyone outside the home');
  inside = true; t.r.enter(); t.r.frame(0.1);
  await flush(); await flush(); await flush();
  assert.equal(t.said.length, 1, 'back in the home, the customer walks in and greets');
});
