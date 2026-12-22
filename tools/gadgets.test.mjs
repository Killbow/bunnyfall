// The traversal toys' motion and throws (systems/gadgets/) on the real player motor and collider, over plain terrain.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Collider } from '../src/player/collider.js';
import { trs } from '../src/world/mat4.js';
import { PlayerMotor } from '../src/player/motor.js';
import { setStepOverride } from '../src/player/stepOverride.js';
import { gadgetMotionStep, gadgetMode, windSprings, toggleRide, drinkShrink, resetGadgetMotion } from '../src/systems/gadgets/gadgetMotion.js';
import { W, addZip, decoyLures, placeDecoy, worldStep, shiftGadgets } from '../src/systems/gadgets/gadgetWorld.js';
import { castSegment, gustAt, fireZipline } from '../src/systems/gadgets/gadgetThrow.js';
import { GADGET, SHRINK, BARREL } from '../src/systems/gadgets/gadgetIds.js';
import { validGadgetPose } from '../src/systems/gadgets/gadgetWire.js';
import { ownerGust, gustFields, GUST_OWNER_REACH_M } from '../src/systems/gadgets/gadgetOwner.js';
import { runTargetMachine, setTargetLure } from '../src/characters/enemyTargets.js';
import { validPose } from '../src/net/wire.js';
import { mintGadget, mintGadgetPiece, GADGET_ROWS, rollFancyGadget } from '../src/systems/gadgets/gadgetItems.js';
import { RECIPES } from '../src/net/recipeLaw.js';

const DT = 1 / 60;
let owned = new Set(Object.values(GADGET));
let hook = false;
setStepOverride((m, dt, input, yaw, pitch) => { worldStep(m.collider, dt); return gadgetMotionStep(m, dt, input, yaw, pitch, { has: (t) => owned.has(t), hookBusy: () => hook }); });

function body(heightAt = () => 0) {
  resetGadgetMotion(null);
  W.zips.length = 0; W.decoy = null;
  owned = new Set(Object.values(GADGET)); hook = false;
  const stats = { speed: 50, running: 30, swimming: 30, weaponGrip: () => 0 };
  const m = new PlayerMotor(new Collider(heightAt), stats);
  m.spawn(0, heightAt(0, 0), 0);
  for (let i = 0; i < 30; i++) m.update(DT, { forward: 0, strafe: 0 }, 0);
  return m;
}
const run = (m, n, input = {}, yaw = 0, pitch = 0) => { let top = -Infinity; for (let i = 0; i < n; i++) { m.update(DT, { forward: 0, strafe: 0, ...input }, yaw, pitch); top = Math.max(top, m.pos[1]); } return top; };
const press = (m, input = {}, yaw = 0, pitch = 0) => { run(m, 1, { ...input, jump: true }, yaw, pitch); run(m, 1, input, yaw, pitch); };

test('wound spring boots throw the next jump about five metres up, and a plain jump stays small', () => {
  const m = body();
  press(m); const plain = run(m, 60);
  assert.ok(plain < 1, `plain jump ${plain.toFixed(2)}`);
  run(m, 30);
  assert.equal(windSprings(false), null);
  press(m); const top = run(m, 120);
  assert.ok(top > 4 && top < 6.5, `spring jump rose ${top.toFixed(2)} m`);
  assert.ok(m.grounded, 'and landed');
  assert.ok(windSprings(false), 'the springs refuse to wind again straight away');
});

test('the glider opens on Jump in the air, carries the body far, and lands without the fall billed in full', () => {
  const m = body();
  m.spawn(0, 40, 0); run(m, 20);
  assert.equal(gadgetMode(), null);
  press(m, { forward: 1 }, 0, -0.2);
  assert.equal(gadgetMode(), 'glide');
  let landed = null;
  for (let i = 0; i < 60 * 30 && !landed; i++) { m.update(DT, { forward: 1, strafe: 0 }, 0, -0.2); if (m.grounded) landed = { z: m.pos[2], fell: m.landedFallDistance }; }
  assert.ok(landed, 'it came down');
  assert.ok(landed.z > 60, `glided ${landed.z.toFixed(1)} m forward from 40 m up`);
  assert.ok(landed.fell < 8, `the landing was billed as a ${landed.fell?.toFixed(2)} m fall`);
});

test('diving gains speed and pulling up trades it for height', () => {
  const m = body();
  m.spawn(0, 80, 0); run(m, 10);
  press(m, {}, 0, -0.9);
  run(m, 120, {}, 0, -0.9);
  const y0 = m.pos[1];
  const top = run(m, 60, {}, 0, 0.5);
  assert.ok(top > y0 + 1, `pulling up rose ${(top - y0).toFixed(2)} m after the dive`);
});

test('the glider does not open near the ground, nor while the hook pulls', () => {
  const m = body();
  press(m); run(m, 10); press(m);
  assert.equal(gadgetMode(), null);
  m.spawn(0, 30, 0); run(m, 10); hook = true; press(m);
  assert.equal(gadgetMode(), null);
});

test('a zipline carries a rider downhill to its end', () => {
  const m = body();
  addZip([0, 12, 0], [0, 4, 30]);
  m.spawn(0, 12 - m.height - 0.25, 0.5);
  run(m, 1);
  assert.equal(gadgetMode(), 'zip');
  run(m, 60 * 6);
  assert.notEqual(gadgetMode(), 'zip');
  assert.ok(m.pos[2] > 25, `rode to z ${m.pos[2].toFixed(1)}`);
});

test('a zipline grabbed from a rooftop carries the rider off it instead of ending at once', () => {
  const m = body();
  m.collider.addMesh('roof', [-3, 8, -3, 3, 8, -3, 3, 8, 3, -3, 8, 3], [0, 2, 1, 0, 3, 2], trs(0, 0, 0, 0, 0, 0));
  m.spawn(0, 8, 0);
  run(m, 30);
  assert.ok(m.grounded && Math.abs(m.pos[1] - 8) < 0.05, 'stands on the roof');
  addZip([0, 8 + m.height + 0.25, 0], [0, 1.4, 28]);
  press(m);
  assert.equal(gadgetMode(), 'zip');
  run(m, 60 * 6);
  assert.notEqual(gadgetMode(), 'zip');
  assert.ok(m.pos[2] > 20, `rode to z ${m.pos[2].toFixed(1)}`);
});

test('a zipline fires at what the player looks at, and refuses an empty sky', () => {
  const m = body();
  assert.equal(fireZipline(m, [0, -0.3, 0.95]), null);
  assert.equal(W.zips.length, 1);
  assert.ok(fireZipline(m, [0, 1, 0]));
});

test('the slope board runs downhill and steers by looking', () => {
  const m = body((x, z) => -z * 0.3);
  assert.match(toggleRide(m, 'board'), /board/);
  assert.equal(gadgetMode(), 'board');
  run(m, 60 * 3);
  assert.ok(m.pos[2] > 8, `slid ${m.pos[2].toFixed(1)} m downhill`);
  const x0 = m.pos[0];
  run(m, 60, {}, 0.8);
  assert.ok(m.pos[0] > x0 + 1, 'looking right carves right');
  toggleRide(m, 'board');
  assert.equal(gadgetMode(), null);
});

test('the board will not go on indoors, and the barrel shrinks the body until climbed out', () => {
  // A floor of mesh with no terrain under it, as in a dungeon.
  const m = body();
  m.collider.heightAt = () => -Infinity;
  m.collider.addMesh('floor', [-50, 0, -50, 50, 0, -50, 50, 0, 50, -50, 0, 50], [0, 2, 1, 0, 3, 2], trs(0, 0, 0, 0, 0, 0));
  run(m, 30);
  assert.ok(m.grounded, 'stands on the mesh floor');
  assert.match(toggleRide(m, 'board'), /no slope/);
  const n = body();
  toggleRide(n, 'barrel');
  assert.equal(gadgetMode(), 'barrel');
  assert.ok(Math.abs(n.height - 1.8 * BARREL.scale) < 1e-6);
  press(n);
  assert.equal(gadgetMode(), null);
  assert.ok(Math.abs(n.height - 1.8) < 1e-6);
});

test('a shrink potion makes the body small and grows it back', () => {
  const m = body();
  drinkShrink();
  run(m, 2);
  assert.ok(Math.abs(m.height - 1.8 * SHRINK.scale) < 1e-6, `height ${m.height}`);
  run(m, Math.ceil(SHRINK.lifeS / DT) + 5);
  assert.ok(Math.abs(m.height - 1.8) < 1e-6);
});

test('a gust at the feet throws the player upward', () => {
  const m = body();
  gustAt(m, [m.pos[0], m.pos[1] + 0.2, m.pos[2]]);
  const top = run(m, 90);
  assert.ok(top > 2.5, `rose ${top.toFixed(2)} m`);
});

test('the throw cast finds bare ground', () => {
  const c = new Collider(() => 0);
  const hit = castSegment(c, [0, 5, 0], [0, -1, 0], 10);
  assert.ok(hit && Math.abs(hit.dist - 5) < 0.6);
  assert.equal(castSegment(c, [0, 5, 0], [0, 1, 0], 10), null);
});

test('a decoy lures a hostile foe until it is struck, and shifts with the origin', () => {
  placeDecoy([0, 0, 0], null);
  const foe = { ai: { isHostile: true, feet: [3, 0, 0] }, entity: { health: 20 } };
  assert.equal(decoyLures(foe), true);
  assert.equal(decoyLures({ ...foe, companion: 1 }), false);
  foe.entity.health = 15;
  assert.equal(decoyLures(foe), false);
  assert.equal(decoyLures(foe), false, 'once struck, it stays off');
  shiftGadgets([10, 0, 0]);
  assert.deepEqual(W.decoy.at, [10, 0, 0]);
});

test('the gz pose field passes validPose and drops anything malformed', () => {
  const gz = { s: 2 | 8, e: [3, 1, 10.123, 2, -4, 5], z: [0, 1, 2, 3, 4, 5], d: [1, 2, 3] };
  const p = validPose({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, gz });
  assert.deepEqual(p.gz, { s: 10, e: [3, 1, 10.12, 2, -4, 5], z: [0, 1, 2, 3, 4, 5], d: [1, 2, 3] });
  assert.equal(validPose({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }).gz, undefined);
  assert.equal(validGadgetPose({ s: 7, e: [0, 1, 0, 0, 0, 0], z: [1, 2], d: ['a', 1, 2] }, 1e9, 1e5), null);
});

test('every crafted gadget recipe mints its batch, and found versions have no recipe', () => {
  const crafted = RECIPES.filter((r) => GADGET_ROWS.some((g) => g.index === r.templateIndex));
  assert.equal(crafted.length, 9);
  for (const r of crafted) {
    const it = mintGadgetPiece(r, '0123456789abcdef', 'Bun');
    assert.equal(it.templateIndex, r.templateIndex);
    assert.equal(it.provenance, '0123456789abcdef');
  }
  for (const t of [GADGET.SilkwingGlider, GADGET.ThunderBoots, GADGET.HomingBlinkStone, GADGET.ShrinkPotion]) assert.ok(!crafted.some((r) => r.templateIndex === t));
  assert.equal(mintGadget(GADGET.Fireworks, 5).stackCount, 5);
  assert.equal(mintGadget(GADGET.GliderCloak, 5).stackCount, 1);
});

test('dungeon piles can hold the fancy gadgets and a pair of shrink potions', () => {
  const always = rollFancyGadget([], () => 0);
  assert.deepEqual(always.map((i) => i.templateIndex), [GADGET.SilkwingGlider, GADGET.ThunderBoots, GADGET.HomingBlinkStone, GADGET.ShrinkPotion]);
  assert.equal(always[3].stackCount, 2);
  assert.equal(rollFancyGadget([], () => 0.99).length, 0);
});

test('a gust on a foe another client runs reaches its owner as a direction and a capped speed', () => {
  const foe = { ai: { feet: [0, 0, 0] }, entity: { health: 20 } };
  const rec = gustFields([0.6, 0, 0.8], 999);
  assert.equal(ownerGust(foe, rec, { peerFeet: [GUST_OWNER_REACH_M + 1, 0, 0], now: 10 }), false, 'too far off');
  assert.equal(ownerGust(foe, rec, { peerFeet: [5, 0, 0], now: 10 }), true);
  assert.deepEqual(foe.ai.knockbackDir.map((v) => +v.toFixed(2)), [0.53, 0.48, 0.7]);
  assert.ok(Number.isFinite(foe.ai.staggerUntil), 'dazed');
  const first = foe.ai.knockbackSpeed;
  assert.equal(ownerGust(foe, rec, { peerFeet: [5, 0, 0], now: 10.2 }), false, 'one push per half second');
  assert.equal(ownerGust({ ai: { feet: [0, 0, 0] }, puppet: 'x' }, rec, { peerFeet: [0, 0, 0], now: 20 }), false, 'never a puppet');
  assert.equal(ownerGust({ ai: { feet: [0, 0, 0] } }, { gu: 1, dx: 3, dz: 0, sp: 4 }, { peerFeet: [0, 0, 0], now: 20 }), false, 'not a unit direction');
  const fair = { ai: { feet: [0, 0, 0] } };
  ownerGust(fair, gustFields([1, 0, 0], 14), { peerFeet: [0, 0, 0], now: 30 });
  assert.equal(first, fair.ai.knockbackSpeed, 'speed capped at the gust\'s own');
});

test('a lured foe forgets peers as well as the local player', () => {
  setTargetLure(() => true);
  try {
    const peer = { isPeer: true, isPlayer: true, id: 'p', feet: [1, 0, 0] };
    const self = { ai: { isHostile: true, feet: [0, 0, 0], target: peer, secondaryTarget: peer, classicTargetUpdateTimer: 0 }, entity: { health: 10 } };
    assert.equal(runTargetMachine(self, [peer], null, 0), null);
    assert.equal(self.ai.target, null);
    assert.equal(self.ai.secondaryTarget, null);
  } finally { setTargetLure(null); }
});
