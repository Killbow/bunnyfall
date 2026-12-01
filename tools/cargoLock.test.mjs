import test from 'node:test';
import assert from 'node:assert/strict';
import { planTake, REFUSAL } from '../src/items/itemTransfer.js';
import { packTradeRefusal } from '../src/trade/tradePack.js';
import { wagonHasTradeGoods, CARGO_TEXT } from '../src/trade/overland/cargoLock.js';
import { mintLandGood } from '../src/trade/overland/landGoods.js';
import { createHorseCartRuntime } from '../src/travel/horseCart.js';

const crate = () => mintLandGood('salt', 3, 'Daggerfall');
const plain = () => ({ templateIndex: 1, group: 'UselessItems2', stackCount: 1, name: 'Rope' });
const empty = () => ({ items: [], wagonItems: [] });

test('planTake refuses a land good from the wagon', () => {
  const c = crate();
  const entity = { items: [], stats: { strength: 50 }, wagonItems: [c] };
  const r = planTake(c, { entity, bag: entity.items, usingWagon: true });
  assert.equal(r.ok, false);
  assert.equal(r.refusal.reason, 'tradeGoods');
  assert.equal(r.refusal, REFUSAL.tradeGoods);
  assert.equal(REFUSAL.tradeGoods.text, CARGO_TEXT.leave);
});

test('planTake allows ordinary wagon items', () => {
  const p = plain();
  const entity = { items: [], stats: { strength: 50 }, wagonItems: [crate(), p] };
  const r = planTake(p, { entity, bag: entity.items, usingWagon: true });
  assert.equal(r.ok, true);
});

test('planTake refuses a land good even as a dry run', () => {
  const c = crate();
  const entity = { items: [], stats: { strength: 50 }, wagonItems: [c] };
  assert.equal(planTake(c, { entity, bag: entity.items, usingWagon: true, dryRun: true }).ok, false);
});

test('packTradeRefusal refuses land goods outright', () => {
  assert.equal(packTradeRefusal(crate(), empty()), CARGO_TEXT.leave);
  assert.equal(packTradeRefusal(plain(), empty()), null);
});

test('wagonHasTradeGoods', () => {
  assert.equal(wagonHasTradeGoods({ wagonItems: [plain(), crate()] }), true);
  assert.equal(wagonHasTradeGoods({ wagonItems: [plain()] }), false);
  assert.equal(wagonHasTradeGoods({ wagonItems: [] }), false);
  assert.equal(wagonHasTradeGoods({}), false);
  assert.equal(wagonHasTradeGoods(null), false);
});

function runtime({ locked }) {
  const state = { locked, said: [] };
  const rt = createHorseCartRuntime({
    say: (s) => state.said.push(s), cargoLocked: () => state.locked, settings: () => ({ physicalPersistence: false }), phys: {},
    transport: { hasCart: () => true, hasHorse: () => false, isOnShip: () => false, get: () => 0 },
    enterExit: { isPlayerInside: () => false },
  });
  return { rt, state };
}

test('a loaded wagon cannot be summoned or sent away, and goes on no journey', () => {
  const { rt } = runtime({ locked: true });
  assert.deepEqual(rt.summonTransport(), { ok: false, text: CARGO_TEXT.summon });
  assert.deepEqual(rt.sendTransportAway(), { ok: false, text: CARGO_TEXT.sendAway });
  assert.equal(rt.wagonGoesOnJourney(), false);
});

test('an empty wagon is not locked: summon is answered by the ordinary rules', () => {
  const { rt } = runtime({ locked: false });
  assert.notEqual(rt.summonTransport().text, CARGO_TEXT.summon);
  assert.notEqual(rt.sendTransportAway().text, CARGO_TEXT.sendAway);
});

test('cargo keeps the wagon physical with persistence switched off, and says so', () => {
  const { rt, state } = runtime({ locked: true });
  assert.equal(rt.physicalPersistenceEnabled, true);
  rt.handleSettingsChanged();
  assert.deepEqual(state.said, [CARGO_TEXT.persistence]);
  state.locked = false;
  rt.handleSettingsChanged();
  assert.equal(rt.physicalPersistenceEnabled, false);
});
