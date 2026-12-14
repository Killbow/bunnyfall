// Forts of Daggerfall, "The Occupied Town" (FODMOC01): the world host's occupy() stands the band in the player's town,
// matched by the town's map pixel (the DFLocation keeps its map id in mapTableData), stands again whoever a jump let go,
// and leaves the dead dead. Run: node --test tools/fortOccupy.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createFortQuestWorld } from '../src/mods/forts/quests/fortQuestWorld.js';
import { setFortQuestHost, resetFortQuestBus } from '../src/mods/forts/quests/fortQuestBus.js';
import { noteQuestMachine } from '../src/quests/staffQuest.js';

after(() => { setFortQuestHost(null); resetFortQuestBus(); noteQuestMachine(null); });

const PX = 747, PY = 353, MAP_ID = 0x1500000 | (PY * 1000 + PX);   // flag bits above the pixel number, as classic map ids carry

function world() {
  const list = [];
  let n = 0;
  const said = [];
  const w = {
    foes: {
      list: () => list,
      spawn: async (type, feet) => { const f = { mobileType: type, ai: { feet: [...feet], isHostile: false, makeHostileToPlayer() { this.isHostile = true; } }, entity: { health: 10, maxHealth: 10 } }; list.push(f); return f; },
      remove: (f) => { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1); },
    },
    town: () => ({ px: PX, py: PY, loc: { name: 'Rhogunnu-Gora', mapTableData: { mapId: MAP_ID } } }),
    street: (near) => [near[0] + 5 + (n++ % 7), near[1], near[2] + 3],
    feet: () => [0, 0, 0],
    ground: () => 0,
    ready: () => true,
    say: (t) => said.push(t),
    day: () => 100,
    region: () => ({ name: 'Totambu', index: 0 }),
  };
  return { w, list, said, clear: () => list.splice(0) };
}
const garrison = { sessions: () => [] };
const foe = (spawnCount, foeType) => ({ spawnCount, killCount: 0, foeType, displayName: '', symbol: { name: 'band' }, parentQuest: { uid: 1 } });
const machine = { _registerBehaviour() {} };
const tick = () => new Promise((r) => setTimeout(r, 0));

test('occupy stands the band and its captain in the town the player is in', async () => {
  noteQuestMachine(machine);
  const { w, list, said } = world();
  const { host } = createFortQuestWorld(w, garrison);
  const band = foe(5, 1432), leader = foe(1, 1447);
  band.displayName = 'Menevia'; leader.displayName = 'Captain Test';
  const quest = { uid: 8 };
  assert.equal(host.occupy(PY * 1000 + PX, quest, { band, leader, region: 'Menevia' }), true);
  await tick();
  assert.equal(list.length, 6);
  assert.ok(list.every((f) => f.ai.isHostile));
  assert.match(said[0], /Menevia/);
  // Another tick stands nobody new.
  host.occupy(PY * 1000 + PX, quest, { band, leader, region: 'Menevia' });
  await tick();
  assert.equal(list.length, 6);
});

test('occupy does nothing in another town', async () => {
  noteQuestMachine(machine);
  const { w, list } = world();
  const { host } = createFortQuestWorld(w, garrison);
  assert.equal(host.occupy(PY * 1000 + PX + 1, { uid: 9 }, { band: foe(4, 1432), leader: foe(1, 1447), region: 'Menevia' }), false);
  await tick();
  assert.equal(list.length, 0);
});

test('after a jump lets the live foes go, the ones still alive stand again; the dead stay dead', async () => {
  noteQuestMachine(machine);
  const { w, list, clear } = world();
  const { host } = createFortQuestWorld(w, garrison);
  const band = foe(4, 1432), leader = foe(1, 1447), quest = { uid: 10 }, o = { band, leader, region: 'Menevia' };
  host.occupy(PY * 1000 + PX, quest, o);
  await tick();
  assert.equal(list.length, 5);
  band.killCount = 2;   // two fell and were counted
  clear();              // fast travel: every live foe is let go
  host.occupy(PY * 1000 + PX, quest, o);
  await tick();
  assert.equal(list.length, 3);
});

test('once his men are dead, a far captain comes out to face the player', async () => {
  noteQuestMachine(machine);
  const { w, list, said } = world();
  const { host } = createFortQuestWorld(w, garrison);
  const band = foe(2, 1432), leader = foe(1, 1447), quest = { uid: 11 }, o = { band, leader, region: 'Menevia' };
  leader.displayName = 'Captain Far';
  host.occupy(PY * 1000 + PX, quest, o);
  await tick();
  const cap = list.find((f) => f.mobileType === 1447);
  cap.ai.feet = [80, 0, 80];
  band.killCount = 2;
  host.occupy(PY * 1000 + PX, quest, o);
  assert.ok(Math.hypot(cap.ai.feet[0], cap.ai.feet[2]) < 20);
  assert.ok(said.some((t) => t === 'Captain Far comes out to face you!'));
});

test('the tick keeps the town soldiers (a town is no open fort)', async () => {
  noteQuestMachine(machine);
  const { w, list } = world();
  const { host, addon } = createFortQuestWorld(w, garrison);
  const band = foe(3, 1432), leader = foe(1, 1447), quest = { uid: 12 }, o = { band, leader, region: 'Menevia' };
  host.occupy(PY * 1000 + PX, quest, o);
  await tick();
  assert.equal(list.length, 4);
  for (let i = 0; i < 4; i++) addon.exteriorSim(0, 1);
  assert.equal(list.length, 4);
});
