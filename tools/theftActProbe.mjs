import assert from 'node:assert/strict';
import { createTheftAct, glintsForPickpocketSkill } from '../src/justice/theftAct.js';
import { pickpocket } from '../src/talk/talk.js';
import { SKILL_COUNT } from '../src/characters/skills.js';
import { CRIMES } from '../src/justice/crimes.js';
import { banShopForTheft, shopTheftBanText, settleShoplift, shopliftAttempt, theftCaughtText, theftEmptyText } from '../src/justice/theft.js';
import { restorePlayer, snapshotPlayer } from '../src/saves/save.js';
import { NativeTradeWindow } from '../src/ui/nativeTrade.js';
import { projectTheftTarget, trackTheftVictim } from '../src/ui/theftChallenge.js';
import { interiorLootFrame, interiorLootOpen, mintInteriorShared } from '../src/world/interiorShared.js';
import { lookAt, mirrorProjectionX, perspective } from '../src/world/mat4.js';

assert.equal(glintsForPickpocketSkill(0), 4);
assert.equal(glintsForPickpocketSkill(50), 4);
assert.equal(glintsForPickpocketSkill(51), 3);
assert.equal(glintsForPickpocketSkill(100), 3);
assert.equal(glintsForPickpocketSkill(-1), 4);
assert.equal(glintsForPickpocketSkill(101), 3);

const clean = createTheftAct({ skill: 100, rng: () => 0 });
assert.equal(clean.state.glintS, 1.5);
assert.equal(clean.state.skillFraction, 1);
for (let i = 0; i < 3; i++) clean.tick(0, { attack: true, hit: true });
assert.deepEqual(clean.report(), { glints: 3, missed: false, detected: false, clean: true });
const missed = createTheftAct({ skill: 50, rng: () => 0 });
assert.equal(missed.state.glintS, 1.5);
missed.tick(0, { attack: true, hit: false });
assert.equal(missed.report()?.detected, true);
const timedOut = createTheftAct({ skill: 0, rng: () => 0 });
assert.equal(timedOut.state.glintS, 1.5);
assert.equal(timedOut.state.skillFraction, 0);
const firstGlint = timedOut.state.glint;
timedOut.tick(10);
assert.equal(timedOut.state.glint, firstGlint);
assert.equal(timedOut.state.glintLeft, null);
assert.equal(timedOut.report(), null);
timedOut.tick(10, { attack: true, hit: true });
assert.equal(timedOut.state.glintLeft, 1.5);
timedOut.tick(1.25);
assert.equal(timedOut.state.glintLeft, 0.25);
timedOut.tick(0.125, { attack: true, hit: true });
assert.equal(timedOut.state.glints, 2);
assert.equal(timedOut.state.glintLeft, 1.5);
timedOut.tick(1.25);
assert.equal(timedOut.report(), null);
timedOut.tick(0.25, { attack: true, hit: true });
assert.equal(timedOut.report()?.detected, true);
const player = { skills: new Array(SKILL_COUNT).fill(0), skillUses: new Array(SKILL_COUNT).fill(0), level: 1, crimeCommitted: CRIMES.None };
const failedLift = pickpocket(player, { rolls: () => 0.99 });
assert.equal(failedLift.success, false);
assert.equal(failedLift.message, "Couldn't get anything...");
assert.equal(player.crimeCommitted, CRIMES.None);

const ware = { templateIndex: -1, weightInKg: 12, value: 100 };
const shop = { basket: [ware], pickpocketSkill: 150, shopQuality: 15 };
assert.equal(shopliftAttempt({ ...shop, rolls: () => 0.1 }).failureChance, 28);
assert.equal(shopliftAttempt({ ...shop, rolls: () => 0.1 }).success, false);
assert.equal(shopliftAttempt({ ...shop, rolls: () => 0.9 }).success, true);
const shopLines = [], stolen = [];
const shopper = {}, today = 4051250, shopId = '1:7';
const banLine = 'You were recently caught stealing from here... maybe come back tomorrow.';
let guardsCalled = 0;
const hooks = {
  discardFailedTheft: true,
  crimeTheft: () => banShopForTheft(shopper, shopId, today),
  say: (line) => shopLines.push(line),
  spawnCityGuards: () => { guardsCalled++; },
};
const otherWare = { ...ware, value: 200 };
const settle = (roll, detected) => {
  const source = [ware, otherWare];
  settleShoplift({
    ...shopliftAttempt({ ...shop, rolls: () => roll }), detected, source, items: [ware], hooks,
    take: () => { source.shift(); stolen.push(ware); }, successText: () => 'Success.',
  });
  assert.deepEqual(source, [otherWare]);
};
settle(0.1, false);
assert.deepEqual(stolen, []);
assert.equal(guardsCalled, 0);
assert.equal(shopTheftBanText(shopper, shopId, today), null);
assert.deepEqual(shopLines.splice(0), [theftEmptyText()]);
settle(0.9, true);
assert.deepEqual(stolen, [ware]);
assert.equal(guardsCalled, 1);
assert.equal(shopTheftBanText(shopper, shopId, today), banLine);
assert.equal(shopTheftBanText(shopper, '1:8', today), null);
assert.equal(shopTheftBanText(shopper, '2:7', today), null);
assert.equal(shopTheftBanText({}, shopId, today), null);
assert.equal(shopTheftBanText(shopper, shopId, today + 1), null);
assert.deepEqual(shopLines.splice(0), ['Caught! Guards were called!', 'Success.']);
settle(0.1, true);
assert.deepEqual(stolen, [ware]);
assert.equal(guardsCalled, 2);
assert.deepEqual(shopLines.splice(0), [theftCaughtText(), theftEmptyText()]);

assert.equal(banShopForTheft(shopper, shopId, today), false);
assert.equal(banShopForTheft(shopper, '1:8', today), true);
const save = JSON.parse(JSON.stringify(snapshotPlayer(shopper)));
const restored = {};
restorePlayer(restored, save, null, { load: false });
assert.equal(shopTheftBanText(restored, shopId, today), banLine);
assert.equal(shopTheftBanText(restored, '1:8', today), banLine);
assert.equal(banShopForTheft(restored, '2:7', today + 1), true);
assert.equal(shopTheftBanText(restored, shopId, today + 1), null);
assert.equal(shopTheftBanText(restored, '2:7', today + 1), banLine);
delete save.shopTheftBans;
restorePlayer(restored, save, null, { load: false });
assert.equal(shopTheftBanText(restored, '2:7', today + 1), null);

for (const [roll, success, discardFailedTheft, count = 1] of [[0.1, false, true], [0.9, true, true], [0.1, false, false], [0.1, false, true, 4]]) {
  const item = { ...ware, stackCount: count };
  const shelf = [otherWare, item], pack = [], published = [];
  const room = { shelves: [{ items: shelf, stockedDate: 1 }] };
  const entity = { items: pack };
  const shared = mintInteriorShared('interior:m1.1', {
    net: { entity: () => entity, selfId: () => 'test', seat: () => 'test', send: (data) => published.push(data) },
  });
  const trade = new NativeTradeWindow({
    ...hooks, discardFailedTheft, icons: {}, entity, shelfItems: () => shelf, packItems: () => pack,
    pickpocketSkill: () => 150, priceCtx: () => ({ quality: 15 }),
  });
  interiorLootOpen(room, 'shelf:0', trade, shared);
  trade.cost = () => ({ cost: 100 });
  trade._moveCount(item, count === 4 ? 2 : 1, shelf, trade.basket);
  const originalRandom = Math.random;
  try {
    Math.random = () => roll;
    trade._doSteal();
  } finally {
    Math.random = originalRandom;
  }
  interiorLootFrame(room, shared);
  assert.equal(trade.done, true);
  assert.deepEqual(pack, success ? [item] : []);
  assert.deepEqual(shelf, (success || discardFailedTheft) && count === 1 ? [otherWare] : [otherWare, item]);
  if (count === 4) assert.equal(item.stackCount, 2);
  assert.deepEqual(published.at(-1).l[0].r, shelf);
  assert.equal(!!item.stolen, success);
  assert.equal(guardsCalled, 2);
}

const canvas = { getBoundingClientRect: () => ({ left: 24, top: 40, width: 800, height: 600 }) };
const eye = [0, 1.5, 0];
const proj = mirrorProjectionX(perspective(Math.PI / 3, 4 / 3, 0.05, 20));
const view = lookAt(eye, [0, 1.5, 1], [0, 1, 0]);
const project = (at) => projectTheftTarget(canvas, at, proj, view);
let feet = [0, 0, 2];
const anchor = trackTheftVictim(project, feet, () => feet, eye, [0, 0, 2], 2);
assert.deepEqual(anchor(), project([0, 1.5, 2]));
assert.equal(anchor().x, 424);
feet = [0.5, 0, 2];
assert.ok(anchor().x > 424);
feet = [0, 0, -2];
assert.equal(anchor(), null);
feet = null;
assert.equal(anchor(), null);
console.log('PASS: theft scaling, deadlines, shared shop stock, daily shop bans, and victim anchors');
