// The Borrowed Skins (systems/druid/): spell records and costs, the book, forms, Entangle, the bear, groves, the flower.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DRUID_KINDS, DRUID_BOOK_ID, FORMS, FORM, ENTANGLE, GROVE, druidIndexOf, formCode, formOfCode } from '../src/systems/druid/druidIds.js';
import { druidSpell, druidKindOf, teachDruidKit, knownDruidKinds } from '../src/systems/druid/druidSpells.js';
import { formMods, formScale, wornForm } from '../src/systems/druid/druidForms.js';
import { sporeTick, capRing } from '../src/systems/druid/druidZones.js';
import { wayTo, senseFoes, FLOWER_TEXT } from '../src/systems/druid/druidFlower.js';
import { groveOfCell, grovesNear, groveLayout, groveProbePoints, PIXEL_NATIVE } from '../src/systems/druid/druidGroves.js';
import { installDruids, _druidRuntimeForTests } from '../src/systems/druid/druidRuntime.js';
import { calculateCastCost } from '../src/magic/spellcost.js';
import { PORT_BOOKS } from '../src/items/portBooks.js';
import { getRandomBookID } from '../src/items/books.js';
import { tellBookRead } from '../src/items/bookRead.js';
import { tellSpellLanded } from '../src/magic/spellPower.js';
import { tellPlayerCast } from '../src/magic/playerCasts.js';
import { playerEntity, playerDamageMods } from '../src/characters/playerEntity.js';
import { validPose } from '../src/net/wire.js';

installDruids();
const skilled = (level, skill) => ({ isPlayer: true, level, skillOverrides: Object.fromEntries(Array.from({ length: 35 }, (_, i) => [i, skill])) });

test('the nine druid spells have their own pinned indexes and read back as druid spells', () => {
  const seen = new Set();
  for (const k of DRUID_KINDS) {
    const sp = druidSpell(k);
    assert.ok(sp, k);
    assert.equal(sp.index, druidIndexOf(k));
    assert.equal(druidKindOf(sp), k);
    assert.ok(!seen.has(sp.index), `${k} index repeats`);
    seen.add(sp.index);
  }
  assert.equal(druidKindOf({ index: 12 }), null);
});

test('druid spells cost a level-1 caster no more than 60 magicka', () => {
  for (const k of DRUID_KINDS) {
    const sp = calculateCastCost(druidSpell(k), skilled(1, 30), { online: true }).sp;
    assert.ok(sp > 0 && sp <= 60, `${k} costs ${sp}`);
  }
});

test('forms last 20 seconds at level 1 and 5 seconds more per level', () => {
  const slot = druidSpell('bat').effects[0];
  const rounds = (lv) => slot.durationBase + slot.durationMod * Math.max(1, Math.floor(lv / slot.durationPerLevel));
  assert.equal(rounds(1) * 5, 20);
  assert.equal(rounds(2) * 5, 25);
  assert.equal(rounds(10) * 5, 65);
});

test('teaching the kit adds each spell once', () => {
  const e = { spells: [druidSpell('bear')] };
  assert.equal(teachDruidKit(e), DRUID_KINDS.length - 1);
  assert.equal(teachDruidKit(e), 0);
  assert.deepEqual(knownDruidKinds(e), [...DRUID_KINDS]);
});

test('The Borrowed Skins is a port book that random book picks can draw', () => {
  assert.equal(PORT_BOOKS.get(DRUID_BOOK_ID)?.title, 'The Borrowed Skins');
  assert.equal(getRandomBookID(() => 0.99999), DRUID_BOOK_ID);
});

test('reading the book teaches the player every druid spell', () => {
  const had = playerEntity.spells;
  playerEntity.spells = [];
  try {
    tellBookRead({ message: DRUID_BOOK_ID });
    assert.equal(knownDruidKinds(playerEntity).length, DRUID_KINDS.length);
    tellBookRead({ message: 1 });
    assert.equal(playerEntity.spells.length, DRUID_KINDS.length);
  } finally { playerEntity.spells = had; }
});

test('a worn shape travels in the pose as dk 1..5, and the wire drops anything else', () => {
  const base = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  for (const k of FORMS) {
    assert.equal(formOfCode(formCode(k)), k);
    assert.equal(validPose({ ...base, dk: formCode(k) })?.dk, formCode(k));
  }
  assert.equal(validPose({ ...base, dk: 9 })?.dk, undefined);
  assert.equal(validPose({ ...base, dk: 'bear' })?.dk, undefined);
});

test('form mods and sizes', () => {
  assert.equal(formMods('bear')?.stats?.strength, FORM.bear.strength);
  assert.ok(formMods('spider')?.skills);
  assert.equal(formScale('rat'), FORM.rat.scale);
  assert.equal(formScale('bear'), 1);
  assert.equal(formMods(null), null);
});

test('the newest druid shape is the one worn', () => {
  const e = { activeEffects: [
    { bundleSpellIndex: druidIndexOf('bear'), bundleId: 3, roundsRemaining: 2 },
    { bundleSpellIndex: druidIndexOf('bat'), bundleId: 7, roundsRemaining: 2 },
  ] };
  assert.equal(wornForm(e), 'bat');
});

test('the bear\'s extra health takes damage first, then runs out', () => {
  const R = _druidRuntimeForTests;
  const was = playerEntity.activeEffects;
  playerEntity.activeEffects = [{ bundleSpellIndex: druidIndexOf('bear'), bundleId: 99, roundsRemaining: 3 }];
  R.bearPool = 20;
  try {
    assert.equal(playerDamageMods(playerEntity, 5), 0);
    assert.equal(R.bearPool, 15);
    assert.equal(playerDamageMods(playerEntity, 30), 15);
    assert.equal(R.bearPool, 0);
    assert.equal(playerDamageMods(playerEntity, 10), 10);
    R.bearPool = 20;
    playerEntity.activeEffects = [];
    assert.equal(playerDamageMods(playerEntity, 10), 10);
  } finally { playerEntity.activeEffects = was; R.bearPool = 0; }
});

test('Entangle holds the slow for the whole spell and roots on a chance', () => {
  const foe = { activeEffects: [{ kind: 'slowed', roundsRemaining: 2, bundleId: 1 }] };
  const real = Math.random;
  Math.random = () => 0;
  try { tellSpellLanded({ caster: playerEntity, target: foe, foe: null, spell: druidSpell('entangle'), self: false }); } finally { Math.random = real; }
  assert.equal(foe.activeEffects.find((a) => a.kind === 'slowed').roundsRemaining, ENTANGLE.slowRounds);
  assert.ok(foe.activeEffects.some((a) => a.kind === 'paralyze'));
  const other = { activeEffects: [] };
  tellSpellLanded({ caster: playerEntity, target: other, foe: null, spell: druidSpell('spores'), self: false });
  assert.equal(other.activeEffects.length, 0);
});

test('spore damage grows with level, and the caps ring the patch', () => {
  assert.ok(sporeTick(10) > sporeTick(1));
  const ring = capRing(8, 4);
  assert.equal(ring.length, 8);
  for (const [x, z] of ring) assert.ok(Math.hypot(x, z) <= 4.01);
});

test('the flower points the right way', () => {
  const fwd = [0, 0, 1];
  assert.equal(wayTo([0, 0, 0], [0, 0, 20], fwd), FLOWER_TEXT.ahead());
  assert.equal(wayTo([0, 0, 0], [0, 0, -20], fwd), FLOWER_TEXT.behind());
  assert.equal(wayTo([0, 0, 0], [20, 0, 0], fwd), FLOWER_TEXT.right());
  assert.equal(wayTo([0, 0, 0], [-20, 0, 0], fwd), FLOWER_TEXT.left());
  assert.equal(wayTo([0, 0, 0], [1, -10, 0], fwd), FLOWER_TEXT.below());
});

test('the flower counts undead and animals near her and finds the nearest', () => {
  const foes = [
    { ai: { feet: [5, 0, 0] }, entity: { mobileType: 0 } },
    { ai: { feet: [50, 0, 0] }, entity: { mobileType: 15 } },
    { ai: { feet: [500, 0, 0] }, entity: { mobileType: 15 } },
    { ai: { feet: [2, 0, 0] }, entity: { mobileType: 0 }, dead: true },
  ];
  const s = senseFoes(foes, [0, 0, 0]);
  assert.equal(s.metres, 5);
  assert.equal(s.animals, 1);
  assert.equal(s.undead, 1);
});

test('groves are the same for everyone, spread out, and laid out inside their cell', () => {
  let found = 0;
  for (let cx = 0; cx < 40; cx++) for (let cz = 0; cz < 40; cz++) {
    const a = groveOfCell(cx, cz), b = groveOfCell(cx, cz);
    assert.deepEqual(a, b);
    if (!a) continue;
    found++;
    const cell = GROVE.cellPixels * PIXEL_NATIVE;
    assert.ok(a.x >= cx * cell && a.x < (cx + 1) * cell);
    assert.deepEqual(groveLayout(a), groveLayout(b));
  }
  assert.ok(found > 1600 * 0.35 && found < 1600 * 0.65, `found ${found}`);
  const g = grovesNear({ x: 10 * GROVE.cellPixels * PIXEL_NATIVE, z: 10 * GROVE.cellPixels * PIXEL_NATIVE }, 4000);
  assert.ok(g.length > 0);
  const site = g[0], parts = groveLayout(site);
  assert.equal(parts.filter((p) => p.part === 'keeper').length, 1);
  assert.equal(parts.filter((p) => p.part === 'stone').length, GROVE.stones);
  assert.equal(groveProbePoints(site).length, 9);
});

test('a shape still counts when its classic effect was already running from another spell', () => {
  const was = playerEntity.activeEffects, lv = playerEntity.level;
  // Spore Bloom's Free Action is running; the bear's Free Action would renew it instead of starting its own entry.
  playerEntity.activeEffects = [{ kind: 'freeAction', bundleSpellIndex: druidIndexOf('spores'), bundleId: 1, roundsRemaining: 3 }];
  playerEntity.level = 2;
  try {
    tellPlayerCast(playerEntity, druidSpell('bear'), 0);
    const mark = playerEntity.activeEffects.find((a) => a.bundleSpellIndex === druidIndexOf('bear'));
    assert.ok(mark, 'bear entry');
    assert.equal(mark.roundsRemaining, 3 + 2 - 1);
    assert.equal(wornForm(playerEntity), 'bear');
    assert.ok(_druidRuntimeForTests.bearPool > 0);
  } finally { playerEntity.activeEffects = was; playerEntity.level = lv; _druidRuntimeForTests.bearPool = 0; }
});

test('the druid art archive is registered once and every picture it names is in public/art', async () => {
  const { pseudoArchiveOwner, pseudoArchiveCollisions } = await import('../src/world/eliteGates/pseudoArchives.js');
  const { DRUID_ART_FILES } = await import('../src/systems/druid/druidArt.js');
  const { DRUID_ART_ARCHIVE, ART } = await import('../src/systems/druid/druidIds.js');
  const { existsSync } = await import('node:fs');
  assert.equal(pseudoArchiveOwner(DRUID_ART_ARCHIVE)?.name, 'DRUID_ART_ARCHIVE');
  assert.deepEqual(pseudoArchiveCollisions(), []);
  for (const frames of DRUID_ART_FILES) for (const f of frames) assert.ok(existsSync(new URL(`../public/art/bunnyfall-druid/${f}.png`, import.meta.url)), f);
  for (const a of [ART.flower, ART.puff, ART.mushroomRing, ...ART.stones]) {
    assert.equal(a[0], DRUID_ART_ARCHIVE);
    assert.ok(a[1] < DRUID_ART_FILES.length);
  }
  assert.equal(DRUID_ART_FILES[ART.puff[1]].length, 4);
});
