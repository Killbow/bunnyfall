// Run: node --test tools/eliteDungeonBanner.test.mjs
// The elite dungeon's line at the top of the screen: the defenders left before Sifrit's rift opens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEliteDungeonFight, edPortalText } from '../src/systems/eliteDungeons/edFight.js';
import { edKillsNeeded, ED_KILLS_MAX } from '../src/net/eliteDungeonLaw.js';

test('the line counts down to the rift, then says it is open, and is gone once she stands or falls', () => {
  assert.equal(edPortalText({ dead: 0, need: 30, met: false }), '30 defenders left to open Sifrit\'s rift (0 / 30)');
  assert.equal(edPortalText({ dead: 29, need: 30, met: false }), '1 defender left to open Sifrit\'s rift (29 / 30)');
  assert.equal(edPortalText({ dead: 31, need: 30, met: true }), 'Sifrit\'s rift is open');
  for (const s of [{ arena: true }, { sifritUp: true }, { defeated: true }, { claimed: true }]) assert.equal(edPortalText({ dead: 5, need: 30, met: false, ...s }), null, JSON.stringify(s));
});

/** A hall of `n` layout defenders and the fight's host, with the banner's every call kept. */
function hall(n) {
  const foes = Array.from({ length: n }, () => ({ dead: false, entity: { edFoe: true } }));
  const loc = { eliteDungeon: { key: '1:0', name: 'Test Hall' } };
  const lines = [];
  const fight = createEliteDungeonFight({
    io: () => null, book: () => null, loc: () => loc, foes: () => foes, layoutCount: () => n,
    standNear: () => null, standAt: () => null, portal: () => true, feet: () => null,
    say: () => {}, bar: () => {}, banner: (text) => lines.push(text),
  });
  return { foes, loc, lines, fight };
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

test('a defender that stands again counts again, until the rift has opened', () => {
  const h = hall(90);
  for (let i = 0; i < 20; i++) h.foes[i].dead = true;
  h.fight.frame();
  assert.equal(h.lines.at(-1), `10 defenders left to open Sifrit's rift (20 / 30)`);
  h.foes[0].dead = false;   // a respawn
  h.fight.frame();
  assert.equal(h.lines.at(-1), `11 defenders left to open Sifrit's rift (19 / 30)`);
  for (let i = 0; i < 30; i++) h.foes[i].dead = true;
  h.fight.frame();
  h.foes[0].dead = false;
  h.fight.frame();
  assert.equal(h.lines.at(-1), 'Sifrit\'s rift is open', 'once met, a respawn does not shut the rift');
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
