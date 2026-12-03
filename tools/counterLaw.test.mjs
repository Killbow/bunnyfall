import test from 'node:test';
import assert from 'node:assert/strict';
import {
  counterTakes, counterPriceCap, dealCustomer, askCustomer, counterView, counterRead, counterGold,
  counterTitlesFor, counterTitleCrossed, counterRep, counterSkills, counterRuns, COUNTER_KINDS, COUNTER_SKILL,
} from '../src/net/counterLaw.js';
import { SKILLS } from '../src/characters/skills.js';

const shelf = [{ id: 'a', worth: 100, cap: 200 }];
const sk = (o = {}) => ({ merc: 0, personality: 50, rank: 0, member: false, skills: new Array(35).fill(0), ...o });
const deal = (seed, o = {}) => dealCustomer({ seed, index: 0, region: 17, shelf, headroom: 1e6, skills: sk(), ...o });

test('counterTakes refuses what patrons refuse plus unpriced counter stock', () => {
  for (const it of [{ questItem: true }, { stolen: true }, { socketBought: [[0, 5]] }, { counterBought: true }]) assert.equal(counterTakes(it), false);
  assert.equal(counterTakes({ counterBought: true, counterPaid: 40 }), true);
  assert.equal(counterTakes({ templateIndex: 100 }), true);
});

test('counterPriceCap', () => {
  assert.equal(counterPriceCap({ counterBought: true, counterPaid: 40 }, 100), 40);
  assert.equal(counterPriceCap({}, 100), 200);
});

test('dealCustomer is deterministic and fits the headroom', () => {
  assert.deepEqual(deal(7), deal(7));
  assert.notEqual(deal(7, { index: 0 }).res, deal(7, { index: 1 }).res);
  assert.equal(deal(7, { headroom: 199 }), null);
  assert.equal(deal(7, { headroom: 200 }).want, 'a');
});

test('budget ranges and sway', () => {
  let n = 0;
  for (let s = 0; s < 2000; s++) {
    const c = deal(s);
    assert.ok(c.budget <= 200);
    if (c.kind === 'commoner') { n++; assert.ok(c.budget >= 70 && c.budget <= 120, `${c.budget}`); }
    const d = deal(s, { skills: sk({ merc: 100 }) });
    assert.ok(d.budget <= 200);
    if (d.kind === 'commoner') assert.ok(d.budget >= 90 && d.budget <= 140, `${d.budget}`);
  }
  assert.ok(n > 500);
});

test('home region favours its creatures', () => {
  const share = (region) => { let k = 0; for (let s = 0; s < 2000; s++) if (deal(s, { region }).kind === 'orc') k++; return k; };
  assert.ok(share(26) > share(17));
});

test('askCustomer', () => {
  const c = { budget: 120, mood: 10, patience: 2, offer: 80 };
  assert.deepEqual(askCustomer(c, 120), { outcome: 'sale', pct: 120 });
  const r = askCustomer(c, 125);
  assert.equal(r.outcome, 'counter');
  assert.equal(r.customer.patience, 1);
  assert.equal(r.offer, 100);
  assert.equal(c.patience, 2);
  assert.deepEqual(askCustomer(r.customer, 125), { outcome: 'walk' });
  assert.deepEqual(askCustomer(c, 135), { outcome: 'walk' });
  for (const bad of [7, 205, 'x', 122.5, NaN]) assert.deepEqual(askCustomer(c, bad), { error: 'counter-bad' });
});

test('counterView never leaks the secret', () => {
  for (let s = 0; s < 200; s++) {
    const v = counterView(deal(s), sk());
    for (const k of ['budget', 'patience', 'mood', 'cap']) assert.ok(!(k in v));
    assert.deepEqual(Object.keys(v).sort(), ['index', 'kind', 'offer', 'read', 'res', 'want', 'worth']);
  }
});

test('counterRead', () => {
  const orc = { kind: 'orc', budget: 150, res: 5 };
  const s = sk(); s.skills[SKILLS.Orcish] = 10;
  assert.equal(counterRead(orc, s), null);
  const m = sk({ merc: 100 });
  for (let b = 70; b <= 120; b++) {
    const r = counterRead({ kind: 'commoner', budget: b, res: b * 7919 }, m);
    assert.equal(r.hi - r.lo, 10);
    assert.ok(r.lo <= b && b <= r.hi && r.lo % 5 === 0 && r.hi % 5 === 0);
  }
});

test('counterGold, reputation, titles', () => {
  assert.equal(counterGold(40, 100, 150), 40);
  assert.equal(counterGold(500, 100, 150), 150);
  assert.deepEqual(counterTitlesFor(99_999), ['peddler']);
  assert.equal(counterTitleCrossed(9_000, 10_500), 'peddler');
  assert.equal(counterTitleCrossed(10_500, 11_000), null);
  assert.equal(counterRep(95, 5), 0);
  assert.equal(counterRep(100, 0), 1);
  assert.equal(counterRep(150, 3), 2);
});

test('counterSkills and the switch', () => {
  const r = counterSkills({ skills: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 250], stats: {}, modData: { BunnyGuilds: { merchants: { rank: 3, joinedAt: 1 } } } });
  assert.equal(r.merc, 100); assert.equal(r.personality, 50); assert.equal(r.rank, 3); assert.equal(r.member, true);
  assert.equal(counterSkills({}).member, false);
  assert.equal(typeof counterRuns(), 'boolean');
  assert.equal(COUNTER_KINDS.length, 12);
});

test('COUNTER_SKILL ids match the game skills', () => {
  for (const [name, id] of Object.entries(COUNTER_SKILL)) assert.equal(id, SKILLS[name], name);
});
