import test from 'node:test';
import assert from 'node:assert/strict';
import { planTake, REFUSAL } from '../src/items/itemTransfer.js';
import { packTradeRefusal } from '../src/trade/tradePack.js';
import { wagonHasTradeGoods, CARGO_TEXT, createModSwitchHold } from '../src/trade/overland/cargoLock.js';
import { mintLandGood, packFrom } from '../src/trade/overland/landGoods.js';
import { createHorseCartRuntime } from '../src/travel/horseCart.js';
import { WAGON_MODE, HORSE_MODE, TRANSPORT } from '../src/travel/horseCartLaw.js';
import { wildCanLose, takeWildDrop, takeWildDeath } from '../src/world/wild/wildDropLaw.js';

const crate = () => mintLandGood('salt', 3, packFrom(17, 200, 150));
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

test('a Wild death leaves land goods in the wagon', () => {
  const c = crate();
  const save = { items: [], goldPieces: 0, stats: { strength: 50 }, wagonItems: [c, { ...plain(), group: 'Weapons', templateIndex: 3, stackCount: 1, value: 50 }] };
  assert.equal(wildCanLose(c), false);
  assert.equal(takeWildDrop([], save.wagonItems).includes(c), false);
  takeWildDeath(save, 0);
  assert.ok(save.wagonItems.includes(c));
});

test('a driven loaded wagon is parked at departure, and the merchant goes on foot', () => {
  const said = []; const modes = []; let mode = TRANSPORT.Cart;
  const rt = createHorseCartRuntime({
    say: (s) => said.push(s), cargoLocked: () => true, settings: () => ({}), phys: {}, ready: () => true,
    transport: { hasCart: () => true, hasHorse: () => true, isOnShip: () => false, get: () => mode, set: (m) => { mode = m; modes.push(m); } },
    enterExit: { isPlayerInside: () => false },
    now: () => 0, gps: { scenePosition: () => [0, 0, 0], worldX: () => 1000, worldZ: () => 1000 },
    player: { position: () => [0, 0, 0], forward: () => [0, 0, 1] }, streaming: { ratio: () => 1, isReady: () => true, isInit: () => false },
  });
  rt.restoreSaveData({ ...rt.newSaveData(), Mode: WAGON_MODE.WithPlayer });
  assert.equal(rt.wagonGoesOnJourney(), false);
  assert.equal(rt.parkCargoWagon(), true);
  assert.deepEqual(modes, [TRANSPORT.Foot]);
  assert.deepEqual(said, [CARGO_TEXT.journey]);
  assert.equal(rt.getSaveData().Mode, WAGON_MODE.Deployed);
});

test('a locked following team is converted to wait at departure; an unlocked one is left alone', () => {
  for (const [locked, parked] of [[true, true], [false, false]]) {
    const said = [];
    const rt = createHorseCartRuntime({
      say: (s) => said.push(s), cargoLocked: () => locked, settings: () => ({}), phys: {}, now: () => 0,
      gps: { scenePosition: () => [0, 0, 0], worldX: () => 1000, worldZ: () => 1000 },
      player: { position: () => [0, 0, 0], forward: () => [0, 0, 1] }, streaming: { ratio: () => 1 },
      transport: { hasCart: () => true, hasHorse: () => true, isOnShip: () => false, get: () => TRANSPORT.Foot },
      enterExit: { isPlayerInside: () => false },
    });
    rt.restoreSaveData({ ...rt.newSaveData(), Mode: WAGON_MODE.FollowingPlayer, HorseMode: HORSE_MODE.HitchedToWagon });
    assert.equal(rt.parkCargoWagon(), parked);
    assert.equal(rt.getSaveData().Mode, parked ? WAGON_MODE.Deployed : WAGON_MODE.FollowingPlayer);
    assert.deepEqual(said, parked ? [CARGO_TEXT.journey] : []);
  }
});

test('wagonGoesOnJourney: an unlocked driven wagon goes, a locked one stays', () => {
  for (const [locked, goes] of [[false, true], [true, false]]) {
    const rt = createHorseCartRuntime({
      say: () => {}, cargoLocked: () => locked, settings: () => ({}), phys: {}, streaming: { ratio: () => 1 },
      transport: { hasCart: () => true, hasHorse: () => false, isOnShip: () => false, get: () => TRANSPORT.Cart },
      enterExit: { isPlayerInside: () => false },
    });
    rt.restoreSaveData({ ...rt.newSaveData(), Mode: WAGON_MODE.WithPlayer });
    assert.equal(rt.wagonGoesOnJourney(), goes);
  }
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

function teamRig({ wagonMode, horseMode, transport = TRANSPORT.Foot, locked = true }) {
  const said = [];
  const rt = createHorseCartRuntime({
    say: (s) => said.push(s), cargoLocked: () => locked, settings: () => ({}), phys: {}, now: () => 0, ready: () => true,
    gps: { scenePosition: () => [0, 0, 0], worldX: () => 1000, worldZ: () => 1000 },
    player: { position: () => [0, 0, 0], forward: () => [0, 0, 1] }, streaming: { ratio: () => 1, isReady: () => true, isInit: () => false },
    transport: { hasCart: () => true, hasHorse: () => true, isOnShip: () => false, get: () => transport, set: () => {} },
    enterExit: { isPlayerInside: () => false },
  });
  rt.restoreSaveData({ ...rt.newSaveData(), Mode: wagonMode, HorseMode: horseMode });
  return { rt, said };
}

test('parkCargoWagon is idempotent: the one seam at the top of _teleportToPixel may follow handlePreFastTravel', () => {
  const { rt, said } = teamRig({ wagonMode: WAGON_MODE.FollowingPlayer, horseMode: HORSE_MODE.HitchedToWagon });
  assert.equal(rt.parkCargoWagon(), true);
  const after = JSON.stringify(rt.getSaveData());
  assert.equal(rt.parkCargoWagon(), false);
  assert.equal(rt.parkCargoWagon(), false);
  assert.equal(JSON.stringify(rt.getSaveData()), after);
  assert.deepEqual(said, [CARGO_TEXT.journey]);
});

test('a lone following horse is left alone while the loaded wagon stands elsewhere', () => {
  const { rt, said } = teamRig({ wagonMode: WAGON_MODE.Deployed, horseMode: HORSE_MODE.FollowingPlayer });
  assert.equal(rt.parkCargoWagon(), false);
  assert.equal(rt.getSaveData().HorseMode, HORSE_MODE.FollowingPlayer);
  assert.equal(rt.getSaveData().Mode, WAGON_MODE.Deployed);
  assert.deepEqual(said, []);
});

test('the mod switch is held on while the wagon holds trade goods, with one notice', () => {
  const st = { enabled: false, loaded: true, said: [] };
  const on = createModSwitchHold({ enabled: () => st.enabled, loaded: () => st.loaded, say: (s) => st.said.push(s) });
  assert.equal(on(), true);
  assert.equal(on(), true);
  assert.deepEqual(st.said, [CARGO_TEXT.modStaysOn]);
  st.loaded = false;
  assert.equal(on(), false, 'an empty wagon lets the mod switch off');
  st.loaded = true;
  assert.equal(on(), true);
  assert.equal(st.said.length, 2, 'told again after a fresh load of goods');
  st.enabled = true;
  assert.equal(on(), true);
  assert.equal(st.said.length, 2);
  st.enabled = false; st.loaded = false;
  assert.equal(on(), false);
});

const merchant = (wagonItems = []) => ({ items: [], stats: { strength: 50 }, wagonItems });

test('a crate taken from a camp pile goes straight into the wagon when it is in reach', async () => {
  const { setWagonReach } = await import('../src/trade/overland/cargoLock.js');
  const { applyTransfer } = await import('../src/items/itemTransfer.js');
  setWagonReach(() => true);
  const c = crate();
  const pile = [c, plain()];
  const entity = merchant([plain()]);
  const plan = planTake(c, { entity, bag: entity.items });
  assert.equal(plan.ok, true);
  assert.equal(plan.amount, 3);
  assert.equal(plan.wagon, true);
  applyTransfer(c, plan, pile, entity.items, { entity, toPlayer: true });
  assert.equal(entity.items.length, 0, 'never in the pack');
  assert.ok(entity.wagonItems.some((it) => it.templateIndex === c.templateIndex && it.stackCount === 3));
  assert.equal(pile.includes(c), false);
});

test('a crate in a pile is refused while the wagon is out of reach, dry run included', async () => {
  const { setWagonReach } = await import('../src/trade/overland/cargoLock.js');
  setWagonReach(() => false);
  const c = crate();
  const entity = merchant();
  for (const dryRun of [false, true]) {
    const r = planTake(c, { entity, bag: entity.items, dryRun });
    assert.equal(r.ok, false);
    assert.equal(r.refusal.reason, 'tradeGoodsReach');
    assert.equal(r.refusal.text, CARGO_TEXT.bringWagon);
  }
});

test('a crate from a pile fills only the room the wagon has', async () => {
  const { setWagonReach } = await import('../src/trade/overland/cargoLock.js');
  setWagonReach(() => true);
  const c = mintLandGood('salt', 3, packFrom(17, 200, 150));
  const full = merchant([{ templateIndex: 1, group: 'UselessItems2', stackCount: 1, name: 'Anvil', weightInKg: 750 }]);
  const r = planTake(c, { entity: full, bag: full.items });
  assert.equal(r.ok, false);
  assert.equal(r.refusal, REFUSAL.wagonFull);
});

test('a land good in the pack (an old save) can go only into the wagon', async () => {
  const { planStore } = await import('../src/items/itemTransfer.js');
  const { shiftDrop } = await import('../src/items/physicalItems.js');
  const c = crate();
  assert.equal(planStore(c, { remote: [] }).refusal, REFUSAL.tradeGoods);
  assert.equal(planStore(c, { remote: [], dryRun: true }).refusal, REFUSAL.tradeGoods);
  assert.equal(planStore(c, { remote: [], usingWagon: true }).ok, true);
  const items = [c];
  const r = shiftDrop(c, { items, entity: merchant(), drop: () => assert.fail('dropped') });
  assert.equal(r.refusal, REFUSAL.tradeGoods);
  assert.deepEqual(items, [c]);
});
