import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engineShardHurts } from '../src/systems/engineFall/engineBossHits.js';
import { playerEntity } from '../src/characters/playerEntity.js';
import { playerDamageFlash } from '../src/ui/damageFlash.js';

function hit({ shield }) {
  const keep = { health: playerEntity.health, maxHealth: playerEntity.maxHealth, effects: playerEntity.activeEffects, flash: playerDamageFlash.flash };
  const played = [], flashes = [];
  playerEntity.maxHealth = 100; playerEntity.health = 100;
  playerEntity.activeEffects = shield ? [{ kind: 'shield', shieldRemaining: shield, roundsRemaining: 10 }] : [];
  playerDamageFlash.flash = () => flashes.push(1);
  try {
    const lost = engineShardHurts({ playOneShot: (clip) => played.push(clip) });
    return { lost, played: played.length, flashes: flashes.length, health: playerEntity.health };
  } finally {
    playerEntity.health = keep.health; playerEntity.maxHealth = keep.maxHealth; playerEntity.activeEffects = keep.effects; playerDamageFlash.flash = keep.flash;
  }
}

test('a shard a shield soaks whole still shows a hit: the hit sound and the red flash, no wound', () => {
  const r = hit({ shield: 1000 });
  assert.equal(r.health, 100, 'the shield took it');
  assert.equal(r.lost, 0);
  assert.equal(r.flashes, 1, 'the flash');
  assert.ok(r.played >= 1, 'the hit sound');
});

test('a shard with no shield wounds, flashes and sounds as before', () => {
  const r = hit({ shield: 0 });
  assert.ok(r.lost > 0 && r.health < 100);
  assert.equal(r.flashes, 1);
  assert.ok(r.played >= 1);
});

test('the chat marks the open tab `on` (as framed tab rows read it) and docks Letters with `shown`', () => {
  const panel = readFileSync(new URL('../src/ui/chatPanel.js', import.meta.url), 'utf8');
  assert.match(panel, /tab\.id === log\.active && view === 'chat' \? ' active on' : ''/);
  assert.match(panel, /dfchat-letters-tab\$\{dockLetters \? ' shown' : ''\}\$\{view === 'letters' \? ' active on' : ''\}/);
  assert.doesNotMatch(panel, /dockLetters \? ' on'/);
  const drawer = readFileSync(new URL('../src/ui/chatDrawer.js', import.meta.url), 'utf8');
  assert.match(drawer, /\.dfchat-letters-tab\.shown \{ display: inline-block; \}/);
  assert.doesNotMatch(drawer, /\.dfchat-letters-tab\.on\b/);
});
