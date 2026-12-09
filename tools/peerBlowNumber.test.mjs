// Two real outdoor enemy pools: player A casts at an enemy player B runs. A's red number, labels, and Combat tab
// lines must come from B's answer and equal the health the enemy lost in B's game.
import test from 'node:test';
import assert from 'node:assert/strict';

const made = [];
const node = () => ({ className: '', textContent: '', id: '', dataset: {}, style: { setProperty() {} }, children: [], isConnected: true,
  classList: { contains: () => false, add() {}, remove() {} }, parentElement: null,
  append(c) { this.children.push(c); c.parentElement = this; }, prepend(c) { this.children.unshift(c); c.parentElement = this; },
  remove() {}, addEventListener() {}, setAttribute() {}, getBoundingClientRect: () => ({ height: 0, width: 0 }),
  get childElementCount() { return this.children.length; }, get firstElementChild() { return this.children[0] ?? null; },
  querySelector: () => null, querySelectorAll: () => [] });
globalThis.document = /** @type {any} */ ({ getElementById: () => null, createElement: () => { const n = node(); made.push(n); return n; }, body: node() });

const { createExteriorFoes } = await import('../src/characters/exteriorFoes.js');
const { createPlayerMagic } = await import('../src/magic/hostMagic.js');
const { makeEnemyEntity } = await import('../src/characters/enemyEntity.js');
const { ENEMY_BASICS } = await import('../src/characters/enemyBasics.js');
const { tickBossClock, bossClockS, bossWardNow } = await import('../src/characters/bossTraits.js');
const { registerCombatNotes } = await import('../src/combat/core/combatNotes.js');
const { combatLines } = await import('../src/ui/combatLog.js');
const { mountDefenseWords } = await import('../src/ui/defenseWords.js');
const { ELEMENTS } = await import('../src/magic/spellcast.js');

const { Fire, Frost } = ELEMENTS;
const DAEDROTH = 27, FIRE_DAEDRA = 26;
// An enemy archive with no records, so each copy is built from the game's own tables and needs no game files.
const EMPTY_ARCHIVE = new Uint8Array([0, 0, 0, 1]);
const any = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any()), apply: () => any(), construct: () => any() });
const playerOf = () => ({ isPlayer: true, level: 20, health: 500, maxHealth: 500, magicka: 500, maxMagicka: 500, items: [], activeEffects: [], skills: Array(35).fill(50), career: {},
  stats: { intelligence: 50, willpower: 50 } });
const effect = (mag) => ({ type: 4, subType: 0, durationBase: 0, durationMod: 0, durationPerLevel: 1, chanceBase: 0, chanceMod: 0, chancePerLevel: 1,
  magnitudeBaseLow: mag, magnitudeBaseHigh: mag, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1 });
const bolt = (element, mag) => ({ name: 'Bolt', element, rangeType: 2, icon: 0, effects: [effect(mag)] });
let clockMs = 1e6;

function poolOf(id, player, out) {
  const pool = createExteriorFoes({ renderer: any(), collider: any(), fetchBytes: async () => EMPTY_ARCHIVE,
    getTexture: any(), uploadRecordFrame: any(), playerEntity: player, audio: any(), onPlayerHurt: () => {}, currentMinute: () => 720, say: () => {}, rolls: () => 0.5 });
  pool.setNet({ room: () => 'cell:1', inRoom: () => true, selfId: () => id, now: () => clockMs, staleMs: 1e12, peers: () => [],
    toWire: (p) => p, toScene: (p) => p, onPeerHit: (hit) => { out.push(JSON.parse(JSON.stringify(hit))); return true; }, spellOnFoe: () => {} });
  return pool;
}

/** Player B's game runs one enemy, and player A's game holds its copy. */
async function twoGames(mobileType) {
  const toB = [], toA = [];
  const playerA = playerOf(), playerB = playerOf();
  const A = poolOf('strikerA', playerA, toB), B = poolOf('ownerB1', playerB, toA);
  const entity = makeEnemyEntity(mobileType, ENEMY_BASICS[mobileType], null, 20, () => 0.5);
  entity.mobileType = mobileType;
  entity.maxHealth = entity.health = 6000;
  const real = { seq: 1, mobileType, gender: 'male', entity, ai: { feet: [0, 0, 0], height: 2, radius: 0.5, speed: 0, yaw: 0, isHostile: true, moving: false } };
  B.foes.push(real);
  tickBossClock(clockMs);
  assert.equal(A.applyFoes('ownerB1', B.foesFrame(true, true)), true);
  for (let k = 0; k < 200 && !A.foes.length; k++) await new Promise((r) => setImmediate(r));
  const copy = A.foes[0];
  assert.ok(copy?.puppet === 'ownerB1', 'A holds a copy of B\'s enemy');
  const sinks = (f) => ({ hurt: (n, o) => A.damageFoe(f, n, null, null, { kind: 'spell', whole: !!o?.whole, round: !!o?.round, element: o?.element ?? null, cast: o?.cast ?? null, keepStacks: !!o?.keepStacks }) });
  const magic = createPlayerMagic({ renderer: {}, audio: {}, getTexture: () => null, collider: { raycast: () => Infinity },
    playerEntity: playerA, playerSinks: {}, say: () => {}, surfacePlayer: () => {}, foes: () => A.foes, foeSinks: sinks, absorbCtx: () => ({}), rolls: () => 0.99 });
  let castNo = 0;
  const reds = (from) => made.slice(from).filter((n) => /\bhitnum-health\b/.test(n.className)).map((n) => Number(String(n.textContent).replace('+', '')) || 0);
  const labels = (from) => made.slice(from).filter((n) => /\bhitnum-deftag\b/.test(n.className)).map((n) => n.textContent);
  /** One blow by A, B's game applying it, and B's answer reaching A. */
  function view(blow) {
    const from = made.length, before = real.entity.health, lines = [];
    registerCombatNotes('viewA', (note) => { if (!note.peer) lines.push(...combatLines(note)); });
    const stop = mountDefenseWords();
    try {
      blow();
      const early = { reds: reds(from), labels: labels(from), lines: [...lines] };
      for (const frame of toB.splice(0)) B.applyHit('strikerA', frame, null);
      const lost = before - real.entity.health;
      for (const frame of toA.splice(0)) A.applyHit('ownerB1', frame, null);
      return { early, lost, reds: reds(from), labels: labels(from), lines };
    } finally { stop(); registerCombatNotes('viewA', null); }
  }
  const cast = (element, mag) => view(() => magic.applySpellToFoe(bolt(element, mag), 20, copy, { entity: playerA, cast: ++castNo }, undefined, sinks(copy)));
  return { A, B, real, copy, cast, view };
}

const quietUntilAnswered = (c) => assert.deepEqual(c.early, { reds: [], labels: [], lines: [] }, 'A shows nothing for the blow before B\'s answer arrives');
const shown = (c) => c.reds.reduce((s, n) => s + n, 0);

test('with a Ward up, A\'s number and labels match what B\'s enemy lost', async () => {
  const { real, cast } = await twoGames(FIRE_DAEDRA);
  const ward = bossWardNow(real.entity, bossClockS()).now;
  assert.ok(ward > 100, 'the Fire Daedra has its Flame Barrier');
  const small = cast(Frost, 8);
  quietUntilAnswered(small);
  assert.equal(small.lost, 0);
  assert.deepEqual(small.reds, [], 'no red number when the Barrier took the whole blow');
  assert.deepEqual(small.labels, ['x2', 'Absorbed']);
  assert.ok(small.lines.some((l) => /^The Flame Barrier on .+ takes \d+ \(wears twice as fast\)\.$/.test(l)), small.lines.join(' | '));
  assert.ok(!small.lines.some((l) => /^You hit/.test(l)), 'no hit line of A\'s own when the Barrier took it all');
  const roll = Math.round(bossWardNow(real.entity, bossClockS()).now);
  const breaking = cast(Frost, roll);
  quietUntilAnswered(breaking);
  assert.ok(breaking.lost > 0 && breaking.lost < roll, `the breaking blow loses part of its roll to the Barrier (lost ${breaking.lost} of ${roll})`);
  assert.equal(shown(breaking), breaking.lost, 'the breaking blow shows what got through');
  assert.ok(breaking.labels.includes('Shatter'), breaking.labels.join(' | '));
  assert.ok(breaking.lines.some((l) => /breaks\.$/.test(l)) && breaking.lines.some((l) => l.includes(`for ${breaking.lost} Frost`)), breaking.lines.join(' | '));
  const after = cast(Frost, 100);
  quietUntilAnswered(after);
  assert.ok(after.lost > 0);
  assert.equal(shown(after), after.lost, 'with the Barrier gone the number is the health lost');
});

test('after B also strikes the enemy, A\'s number is the split amount B\'s enemy lost', async () => {
  const { B, real, cast } = await twoGames(DAEDROTH);
  const alone = cast(Fire, 100);
  quietUntilAnswered(alone);
  assert.ok(alone.lost > 0 && alone.lost < 100, 'the Daedroth resists part of a Fire bolt');
  assert.equal(shown(alone), alone.lost);
  assert.ok(alone.labels.some((l) => /^Resisted \d+%$/.test(String(l))), alone.labels.join(' | '));
  assert.ok(alone.lines.some((l) => l.includes(`for ${alone.lost} Fire`) && /% resisted\)\.$/.test(l)), alone.lines.join(' | '));
  B.damageFoe(real, 10, [0, 0, 0]);
  const split = cast(Fire, 100);
  quietUntilAnswered(split);
  assert.ok(split.lost > 0 && split.lost < alone.lost, 'two fighters split the loss');
  assert.equal(shown(split), split.lost, 'the number is what the enemy lost after the split');
  assert.ok(split.lines.some((l) => l.includes(`for ${split.lost} Fire`)), split.lines.join(' | '));
});

test('a weapon blow of A\'s gets its labels and Combat tab lines from B\'s answer', async () => {
  const { A, copy, view } = await twoGames(FIRE_DAEDRA);
  const swing = view(() => A.damageFoe(copy, 30, [0, 0, 0], null, { kind: 'melee' }));
  quietUntilAnswered(swing);
  assert.equal(swing.lost, 0, 'the Flame Barrier takes the swing');
  assert.deepEqual(swing.labels, ['x2', 'Absorbed']);
  assert.deepEqual(swing.lines.filter((l) => /^You hit/.test(l)), [], 'no hit line of A\'s own for a blow the Barrier took');
  assert.ok(swing.lines.some((l) => /^The Flame Barrier on .+ takes 60 \(wears twice as fast\)\.$/.test(l)), swing.lines.join(' | '));
});
