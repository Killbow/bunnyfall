// Run: node --test tools/eliteDungeonBanner.test.mjs
// The elite dungeon's line at the top of the screen: the defenders left before Sifrit's rift opens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEliteDungeonFight, edPortalText, edFallenOf, edProgressOf, edProgressText, ED_FALLEN_PREFIX, ED_SETTLE_S, ED_STOOD_S } from '../src/systems/eliteDungeons/edFight.js';
import { edKillsNeeded, ED_KILLS_MAX } from '../src/net/eliteDungeonLaw.js';

test('the line counts down to the rift, then says it is open, and is gone once she stands or falls', () => {
  assert.equal(edPortalText({ dead: 0, need: 30, met: false }), '30 defenders left to open Sifrit\'s rift (0 / 30)');
  assert.equal(edPortalText({ dead: 29, need: 30, met: false }), '1 defender left to open Sifrit\'s rift (29 / 30)');
  assert.equal(edPortalText({ dead: 31, need: 30, met: true }), 'Sifrit\'s rift is open');
  for (const s of [{ arena: true }, { sifritUp: true }, { defeated: true }, { claimed: true }]) assert.equal(edPortalText({ dead: 5, need: 30, met: false, ...s }), null, JSON.stringify(s));
});

test('the kept list reads back only whole indices', () => {
  assert.deepEqual([...edFallenOf(null)], []);
  assert.deepEqual([...edFallenOf('')], []);
  assert.deepEqual([...edFallenOf('0,3,x,-1,2.5,7')], [0, 3, 7]);
});

test('the kept progress reads the older bare list as one kill an index, and round-trips its own form', () => {
  assert.deepEqual(edProgressOf('0,3,7'), { kills: 3, down: new Set([0, 3, 7]) });
  assert.deepEqual(edProgressOf(null), { kills: 0, down: new Set() });
  assert.deepEqual(edProgressOf('{"k":12,"d":"4,5"}'), { kills: 12, down: new Set([4, 5]) });
  assert.deepEqual(edProgressOf('{"k":-3,"d":"4,5"}'), { kills: 2, down: new Set([4, 5]) }, 'never fewer kills than bodies down');
  assert.deepEqual(edProgressOf('{broken'), { kills: 0, down: new Set() });
  const p = { kills: 9, down: new Set([1, 2]) };
  assert.deepEqual(edProgressOf(edProgressText(p)), p);
});

/** A browser store in memory. */
function memoryStore() {
  const m = new Map();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => { m.set(k, v); }, remove: (k) => { m.delete(k); }, keys: () => [...m.keys()], m };
}

/** A hall of `n` layout defenders and the fight's host, with the banner's every call kept. */
function hall(n, store = memoryStore(), clock = { t: 0 }) {
  const foes = Array.from({ length: n }, () => ({ dead: false, entity: { edFoe: true } }));
  const loc = { eliteDungeon: { key: '1:0', name: 'Test Hall' } };
  const lines = [];
  const fight = createEliteDungeonFight({
    io: () => null, book: () => null, loc: () => loc, foes: () => foes, layoutCount: () => n,
    standNear: () => null, standAt: () => null, portal: () => true, feet: () => null,
    say: () => {}, bar: () => {}, banner: (text) => lines.push(text), store, now: () => clock.t,
  });
  /** Frames over `s` seconds, ten a second. */
  const run = (s) => { for (let k = 0; k < Math.round(s * 10); k++) { clock.t += 0.1; fight.frame(); } };
  return { foes, loc, lines, fight, clock, run };
}

test('the hall counts its defenders: each kill lowers the count, and the rift line follows the last', () => {
  const h = hall(90);
  const need = edKillsNeeded(90);
  assert.equal(need, ED_KILLS_MAX);
  h.fight.frame();
  assert.equal(h.lines.at(-1), `${need} defenders left to open Sifrit's rift (0 / ${need})`);
  for (let i = 0; i < 12; i++) h.foes[i].dead = true;
  h.fight.frame();
  assert.equal(h.lines.at(-1), `${need - 12} defenders left to open Sifrit's rift (12 / ${need})`);
  for (let i = 12; i < need; i++) h.foes[i].dead = true;
  h.fight.frame();
  assert.equal(h.lines.at(-1), 'Sifrit\'s rift is open');
});

test('a respawn takes nothing back, and a respawned defender killed again counts again', () => {
  const store = memoryStore();
  const h = hall(90, store);
  for (let i = 0; i < 20; i++) h.foes[i].dead = true;
  h.run(ED_SETTLE_S + 1);
  assert.equal(h.lines.at(-1), `10 defenders left to open Sifrit's rift (20 / 30)`);
  h.foes[0].dead = false;   // a respawn
  h.run(ED_STOOD_S + 1);
  assert.equal(h.lines.at(-1), `10 defenders left to open Sifrit's rift (20 / 30)`, 'a respawn takes nothing back');
  h.foes[0].dead = true;   // the same defender, killed again
  h.run(0.2);
  assert.equal(h.lines.at(-1), `9 defenders left to open Sifrit's rift (21 / 30)`, 'the second death is another kill');
  h.run(1);
  assert.equal(h.lines.at(-1), `9 defenders left to open Sifrit's rift (21 / 30)`, 'one body counts once');
});

test('a small hall can always be finished: every defender killed, then its respawns, opens the rift', () => {
  // 26 defenders, as in the report: the requirement is 16, and this clears it twice over on respawns alone.
  const h = hall(26);
  assert.equal(edKillsNeeded(26), 16);
  for (let i = 0; i < 10; i++) h.foes[i].dead = true;   // ten found, sixteen never found
  h.run(ED_SETTLE_S + 1);
  for (let wave = 0; wave < 2; wave++) {
    for (let i = 0; i < 10; i++) h.foes[i].dead = false;   // the same ten respawn
    h.run(ED_STOOD_S + 1);
    for (let i = 0; i < 10; i++) h.foes[i].dead = true;
    h.run(0.2);
  }
  assert.equal(h.lines.at(-1), 'Sifrit\'s rift is open');
});

test('a body seen briefly standing (a copy waiting for the room\'s word) is not a respawn', () => {
  const store = memoryStore();
  const h = hall(90, store);
  for (let i = 0; i < 20; i++) h.foes[i].dead = true;
  h.run(ED_SETTLE_S + 1);
  for (const pause of [ED_STOOD_S - 1]) {
    h.foes[3].dead = false;
    h.run(pause);
    h.foes[3].dead = true;
    h.run(0.5);
  }
  assert.equal(h.lines.at(-1), `10 defenders left to open Sifrit's rift (20 / 30)`);
});

test('the count survives a second visit, and a joiner\'s copy standing every foe at first counts nothing twice', () => {
  const store = memoryStore();
  const h = hall(90, store);
  for (let i = 0; i < 20; i++) h.foes[i].dead = true;
  h.run(1);
  assert.equal(JSON.parse(store.m.get(ED_FALLEN_PREFIX + '1:0')).k, 20);
  // A second visit: every defender stands while the room's frame is on its way, then the twenty are told dead.
  const again = hall(90, store);
  again.run(ED_SETTLE_S - 2);
  for (let i = 0; i < 20; i++) again.foes[i].dead = true;
  again.run(2);
  assert.equal(again.lines.at(-1), `10 defenders left to open Sifrit's rift (20 / 30)`);
  for (let i = 20; i < 30; i++) again.foes[i].dead = true;
  again.run(0.2);
  assert.equal(again.lines.at(-1), 'Sifrit\'s rift is open');
});

test('a second visit after the hall respawned keeps the count and counts the new kills', () => {
  const store = memoryStore();
  const h = hall(90, store);
  for (let i = 0; i < 20; i++) h.foes[i].dead = true;
  h.run(1);
  const again = hall(90, store);   // every defender standing again
  again.run(ED_SETTLE_S + ED_STOOD_S + 1);
  assert.equal(again.lines.at(-1), `10 defenders left to open Sifrit's rift (20 / 30)`);
  for (let i = 0; i < 10; i++) again.foes[i].dead = true;   // ten of the same, killed again
  again.run(0.2);
  assert.equal(again.lines.at(-1), 'Sifrit\'s rift is open');
});

test('an older kept list still counts', () => {
  const store = memoryStore();
  store.set(ED_FALLEN_PREFIX + '1:0', Array.from({ length: 25 }, (_, i) => i).join(','));
  const h = hall(90, store);
  h.run(0.2);
  assert.equal(h.lines.at(-1), `5 defenders left to open Sifrit's rift (25 / 30)`);
});

test('no line outside an elite dungeon, and the line is taken down on leaving', () => {
  const h = hall(60);
  h.fight.frame();
  assert.ok(h.lines.at(-1));
  delete h.loc.eliteDungeon;
  h.fight.frame();
  assert.equal(h.lines.at(-1), null);
  const before = h.lines.length;
  h.fight.frame();
  assert.equal(h.lines.length, before, 'nothing redrawn while there is nothing to show');
});
