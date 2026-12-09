// The answer a striker gets for a blow on an enemy another player runs: its wire fields, the owner's side, and the
// striker's side.
import test from 'node:test';
import assert from 'node:assert/strict';
import { blowAnswerFields, blowAnswerOf, answerPeerBlow, landBlowAnswer, BLOW_ANSWER_MAX } from '../src/net/blowAnswer.js';
import { registerCombatNotes, tellCombatNote } from '../src/combat/core/combatNotes.js';
import { combatLines } from '../src/ui/combatLog.js';
import { defenseWordsOf } from '../src/ui/defenseWords.js';
import { parseClient, MAX_FRAME_BYTES } from '../src/net/wire.js';
import { PARTY_ME } from '../src/party/partyScale.js';
import { createExteriorFoes } from '../src/characters/exteriorFoes.js';
import { makeEnemyEntity } from '../src/characters/enemyEntity.js';
import { ENEMY_BASICS } from '../src/characters/enemyBasics.js';
import { tickBossClock } from '../src/characters/bossTraits.js';

const Fire = 0, Frost = 1;
const FIRE_DAEDRA = 26, DAEDROTH = 27;
const noteOf = (o) => ({ type: 'hit', peer: true, by: 'peerB1', ally: false, kind: 'spell', element: Frost, round: false, dealt: 0, resisted: 0, attune: null, ward: null, ...o });
/** The parts of a note an answer carries. */
const carried = (n) => ({ kind: n.kind, element: n.kind === 'spell' ? n.element : null, round: !!n.round, dealt: Math.round(n.dealt), resisted: n.kind === 'spell' ? Math.round(n.resisted * 100) / 100 : 0,
  ward: n.ward ? { ward: n.ward.ward, wardX: n.ward.wardX >= 2 ? 2 : 1, broke: !!n.ward.broke, wardKind: n.ward.wardKind } : null, attune: n.attune });

test('an answer round-trips every part of the blow through a hit frame', () => {
  let seed = 12345;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  let sent = 0;
  for (let k = 0; k < 4000; k++) {
    const kind = ['spell', 'melee', 'arrow'][rnd(3)];
    const ward = rnd(2) ? { ward: 1 + rnd(5000), wardX: 1 + rnd(2), broke: !!rnd(2), wardKind: ['ward', 'arcane', 'flame', 'frost', 'iron'][rnd(5)] } : null;
    const attune = rnd(3) === 0 ? { change: ['add', 'switch', 'shed'][rnd(3)], el: rnd(5), n: rnd(4) } : null;
    const note = noteOf({ kind, element: kind === 'spell' ? rnd(5) : null, round: !!rnd(2), dealt: rnd(4) ? rnd(3000) : 0, resisted: rnd(71) / 100, ward, attune });
    const q = rnd(2) ? 1 + rnd(1e6) : null;
    const an = blowAnswerFields(note, q);
    const worth = note.dealt > 0 || (kind === 'spell' && note.resisted >= 0.005) || !!ward || !!attune;
    assert.equal(an !== null, worth, 'an answer goes only for a blow that did something');
    if (!an) continue;
    sent++;
    const text = JSON.stringify({ t: 'hit', data: { own: 1, to: 'strikerA', k: 'cell:1', i: 7, an } });
    assert.ok(text.length <= 160 && text.length <= MAX_FRAME_BYTES, `the answer stays small (${text.length} bytes)`);
    const frame = parseClient(text, { hasHello: true });
    assert.equal(frame.t, 'hit');
    const back = blowAnswerOf(frame.data.an);
    assert.ok(back, JSON.stringify(an));
    assert.deepEqual({ ...back, q: undefined }, { ...carried(note), q: undefined });
    assert.equal(back.q, q);
  }
  assert.ok(sent > 2000);
});

test('an answer outside the bounds is refused whole', () => {
  const good = { d: 40, el: Frost, rs: 15, wd: 88, wx: 1, wb: 1, wk: 'flame', at: [0, Frost, 2], q: 9 };
  assert.ok(blowAnswerOf(good));
  for (const bad of [null, [], 'x', {}, { d: -1 }, { d: 1.5 }, { d: BLOW_ANSWER_MAX + 1 }, { d: '40' }, { ...good, kn: 3 }, { ...good, kn: 1 }, { ...good, el: 5 }, { ...good, rs: 101 }, { ...good, rs: 0 },
    { ...good, wd: 0 }, { ...good, wx: 2 }, { ...good, wb: true }, { ...good, wk: 'Flame Barrier' }, { ...good, at: [3, 0, 1] }, { ...good, at: [0, 5, 1] }, { ...good, at: [0, 0, 10] }, { ...good, at: [0, 0] },
    { ...good, q: 0 }, { ...good, q: 1.5 }, { ...good, rd: 2 }, { d: 5, wb: 1 }, { d: 5, wk: 'flame' }]) assert.equal(blowAnswerOf(bad), null, JSON.stringify(bad));
});

test('an answered attunement count above the most reads as the most', () => {
  assert.equal(blowAnswerOf({ d: 40, el: Frost, at: [0, Frost, 9] }).attune.n, 3);
  assert.equal(blowAnswerOf({ d: 40, el: Frost, at: [0, Frost, 2] }).attune.n, 2);
  const told = [];
  registerCombatNotes('test', (n) => told.push(n));
  try {
    const copy = { entity: {}, mobileType: 0 };
    assert.equal(landBlowAnswer(copy, { d: 40, el: Frost, at: [0, Frost, 9] }), true);
    assert.ok(combatLines({ ...told.at(-1), name: 'Fire Daedra' }).includes('Fire Daedra resists Frost more (3/3).'));
  } finally { registerCombatNotes('test', null); }
});

const any = () => new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any()), apply: () => any(), construct: () => any() });
function ownerWith(mobileType) {
  const out = [];
  const player = { isPlayer: true, level: 20, health: 500, maxHealth: 500, items: [], activeEffects: [], skills: Array(35).fill(50), career: {}, stats: {} };
  const pool = createExteriorFoes({ renderer: any(), collider: any(), fetchBytes: async () => new Uint8Array(0), getTexture: any(), uploadRecordFrame: any(), playerEntity: player, audio: any(),
    onPlayerHurt: () => {}, currentMinute: () => 720, say: () => {}, rolls: () => 0.5 });
  pool.setNet({ room: () => 'cell:1', inRoom: () => true, selfId: () => 'ownerB1', now: () => 1e6, staleMs: 1e12, peers: () => [],
    toWire: (p) => p, toScene: (p) => p, onPeerHit: (hit) => { out.push(hit); return true; }, spellOnFoe: () => {} });
  const entity = makeEnemyEntity(mobileType, ENEMY_BASICS[mobileType], null, 20, () => 0.5);
  entity.mobileType = mobileType;
  entity.maxHealth = entity.health = 6000;
  const f = { seq: 4, mobileType, gender: 'male', entity, ai: { feet: [0, 0, 0], height: 2, radius: 0.5, speed: 0, yaw: 0, isHostile: true, moving: false } };
  pool.foes.push(f);
  tickBossClock(1e6);
  const hit = (frame) => { const before = entity.health; pool.applyHit('strikerA', { i: f.seq, k: 'cell:1', p: [0, 0, 0], ...frame }, null); return before - entity.health; };
  return { pool, f, out, hit };
}

test('the owner answers the striker alone, with the health its enemy lost', () => {
  const { pool, f, out, hit } = ownerWith(DAEDROTH);
  const lost = hit({ kind: 'spell', dmg: 80, q: 31, el: Fire });
  assert.equal(out.length, 1);
  assert.deepEqual({ to: out[0].to, k: out[0].k, i: out[0].i }, { to: 'strikerA', k: 'cell:1', i: 4 }, 'the answer names the striker and the enemy');
  assert.equal(out[0].an.d, lost);
  assert.equal(out[0].an.q, 31);
  assert.deepEqual(out[0].an.at, [0, Fire, 1], 'and says Attunement rose');
  pool.damageFoe(f, 10, [0, 0, 0]);
  out.length = 0;
  const split = hit({ kind: 'spell', dmg: 80, q: 32, el: Fire });
  assert.ok(split > 0 && split < lost, 'the owner\'s own blow splits the loss');
  assert.equal(out[0].an.d, split, 'the answer carries the amount after the split');
  out.length = 0;
  hit({ kind: 'melee', dmg: 25, q: 33, al: 1, ac: 2 });
  assert.deepEqual(out, [], 'a companion\'s blow gets no answer');
  const swing = hit({ kind: 'melee', dmg: 30, q: 34 });
  assert.deepEqual([out.length, out[0].an.kn, out[0].an.d], [1, 1, swing], 'a weapon blow is answered too');
});

test('the owner\'s answer says what a Ward took and when it broke', () => {
  const { out, hit } = ownerWith(FIRE_DAEDRA);
  assert.equal(hit({ kind: 'spell', dmg: 8, q: 41, el: Frost }), 0);
  assert.deepEqual({ ...out[0].an, at: undefined }, { d: 0, q: 41, el: Frost, wd: 16, wx: 1, wk: 'flame', at: undefined });
  out.length = 0;
  const lost = hit({ kind: 'spell', dmg: 3000, q: 42, el: Frost });
  assert.ok(lost > 0 && lost < 3000);
  assert.deepEqual([out[0].an.d, out[0].an.wb], [lost, 1]);
});

test('the striker\'s game tells an answered blow as its own', () => {
  const notes = [];
  registerCombatNotes('test', (n) => notes.push(n));
  try {
    const copy = { seq: 4, mobileType: FIRE_DAEDRA, ai: { feet: [0, 0, 0], height: 2 }, entity: { mobileType: FIRE_DAEDRA, health: 900 } };
    assert.equal(landBlowAnswer(copy, { d: 126, q: 7, el: Frost, rs: 15, wd: 88, wx: 1, wb: 1, wk: 'flame', at: [0, Frost, 2] }), true);
    const n = notes.at(-1);
    assert.deepEqual([n.type, n.by, n.peer, n.ally, n.kind, n.cast, n.dealt, n.foe], ['hit', PARTY_ME, false, false, 'spell', 7, 126, copy]);
    assert.deepEqual(defenseWordsOf(n), ['Resisted 15%', 'Shatter']);
    assert.deepEqual(combatLines(n), ['You hit Fire Daedra for 126 Frost (15% resisted).', 'The Flame Barrier on Fire Daedra takes 88 (wears twice as fast).',
      'The Flame Barrier on Fire Daedra breaks.', 'Fire Daedra resists Frost more (2/3).']);
    assert.equal(landBlowAnswer(copy, { d: 0, wd: 16, wx: 1, wk: 'flame' }), true);
    assert.deepEqual(defenseWordsOf(notes.at(-1)), ['x2', 'Absorbed']);
    assert.deepEqual(combatLines(notes.at(-1)), ['The Flame Barrier on Fire Daedra takes 16 (wears twice as fast).']);
    const count = notes.length;
    assert.equal(landBlowAnswer(copy, { d: -4 }), false);
    assert.equal(landBlowAnswer(null, { d: 4 }), false);
    assert.equal(notes.length, count, 'a refused answer tells nothing');
  } finally { registerCombatNotes('test', null); }
});

test('answerPeerBlow answers a blow that told no note with the health it took', () => {
  const guard = { health: 100 }, sent = [];
  answerPeerBlow({ from: 'strikerA', q: 5, entity: guard, kind: 'spell', element: Fire }, () => { guard.health -= 30; }, (an) => sent.push(an));
  assert.deepEqual(sent, [{ d: 30, q: 5, el: Fire }]);
  sent.length = 0;
  answerPeerBlow({ from: 'strikerA', entity: guard }, () => { tellCombatNote(noteOf({ by: 'someoneElse', dealt: 9 })); }, (an) => sent.push(an));
  assert.deepEqual(sent, [], 'another player\'s blow is not answered to this striker');
});
