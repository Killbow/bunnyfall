import test from 'node:test';
import assert from 'node:assert/strict';
import {
  counterTakes, counterPriceCap, dealCustomer, askCustomer, counterView, counterRead, counterGold,
  counterTitlesFor, counterTitleCrossed, counterNextTitle, counterRep, counterSkills, counterRuns, COUNTER_KINDS, COUNTER_SKILL, COUNTER_PCT_MIN, COUNTER_PCT_MAX,
} from '../src/net/counterLaw.js';
import { SKILLS } from '../src/characters/skills.js';

const shelf = [{ id: 'a', worth: 100, cap: 200 }];
const sk = (o = {}) => ({ merc: 0, personality: 50, rank: 0, member: false, skills: new Array(35).fill(0), ...o });
// 16 fixed bytes per test seed (splitmix32), standing in for the service's fresh random bytes.
const bytesOf = (n) => {
  let x = (n * 0x9e3779b9) >>> 0;
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i += 4) {
    x = (x + 0x9e3779b9) >>> 0;
    let z = x; z = Math.imul(z ^ (z >>> 16), 0x85ebca6b); z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35); z = (z ^ (z >>> 16)) >>> 0;
    out.set([z >>> 24, (z >>> 16) & 255, (z >>> 8) & 255, z & 255], i);
  }
  return out;
};
const deal = (seed, o = {}) => dealCustomer({ bytes: bytesOf(seed), index: 0, res: 5, region: 17, shelf, headroom: 1e6, skills: sk(), ...o });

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
  assert.deepEqual(deal(7, { index: 3, res: 11 }), deal(7, { index: 3, res: 11 }));
  assert.equal(deal(7, { res: 123456789 }).res, 123456789, 'res is the service\'s own draw, echoed');
  const sameButRes = { ...deal(7, { res: 1 }), res: 0 };
  assert.deepEqual(sameButRes, { ...deal(7, { res: 2 }), res: 0 }, 'res changes nothing else');
  assert.equal(deal(7, { index: 3 }).index, 3, 'the index is the shift\'s count, echoed');
  assert.ok(Array.from({ length: 20 }, (_, s) => JSON.stringify(deal(s))).some((c, _, all) => c !== all[0]), 'fresh bytes, a fresh customer');
  assert.equal(deal(7, { headroom: 199 }), null);
  assert.equal(deal(7, { headroom: 200 }).want, 'a');
});

test('no 32-bit value determines a customer: inputs that share any one 32-bit word still differ', () => {
  const wide = [{ id: 'a', worth: 100, cap: 200 }, { id: 'b', worth: 150, cap: 300 }, { id: 'c', worth: 80, cap: 160 }];
  const see = (bytes) => JSON.stringify(dealCustomer({ bytes, index: 0, res: 5, region: 17, shelf: wide, headroom: 1e6, skills: sk() }));
  for (let s = 0; s < 200; s++) {
    const base = bytesOf(s);
    for (let w = 0; w < 4; w++) {
      // Keep word w, change the other 96 bits: the customer is not a function of that 32-bit word.
      const other = bytesOf(s + 100_000);
      other.set(base.subarray(w * 4, w * 4 + 4), w * 4);
      assert.notEqual(see(other), see(base), `seed ${s}, word ${w}`);
    }
    // One bit flipped anywhere in the 128 changes the customer too.
    const flipped = base.slice(); flipped[15] ^= 1;
    assert.notEqual(see(flipped), see(base), `seed ${s}, last bit`);
  }
  assert.throws(() => dealCustomer({ bytes: new Uint8Array(4), index: 0, res: 0, region: 17, shelf, headroom: 1e6, skills: sk() }), /16 bytes/);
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

test('the opening offer is 55%-80% of the budget, a multiple of 5, never under the minimum', () => {
  const f = new Set();
  for (let s = 0; s < 2000; s++) {
    const c = deal(s);
    const at = (pct) => Math.max(10, Math.floor(Math.floor(c.budget * pct / 100) / 5) * 5);
    assert.ok(c.offer % 5 === 0 && c.offer >= at(55) && c.offer <= at(80), `${c.offer} of ${c.budget}`);
    if (c.budget === 100) f.add(c.offer);
  }
  assert.ok(f.size >= 4, `offers for a budget of 100 vary: ${[...f]}`);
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
    const c = deal(s);
    assert.ok(c.readPick >= 0 && c.readPick < 1);
    const v = counterView(c, sk());
    for (const k of ['budget', 'patience', 'mood', 'cap', 'readPick']) assert.ok(!(k in v));
    assert.deepEqual(Object.keys(v).sort(), ['index', 'kind', 'offer', 'read', 'res', 'want', 'worth']);
  }
});

test('counterRead', () => {
  const orc = { kind: 'orc', budget: 150, res: 5 };
  const s = sk(); s.skills[SKILLS.Orcish] = 10;
  assert.equal(counterRead(orc, s), null);
  const m = sk({ merc: 100 });
  for (let b = 70; b <= 120; b++) for (const readPick of [0, 0.25, 0.5, 0.999]) {
    const r = counterRead({ kind: 'commoner', budget: b, readPick, res: b * 7919 }, m);
    assert.equal(r.hi - r.lo, 10);
    assert.ok(r.lo <= b && b <= r.hi && r.lo % 5 === 0 && r.hi % 5 === 0, `${b} ${readPick} ${JSON.stringify(r)}`);
  }
});

test('a customer\'s read window does not move when only res changes', () => {
  const m = sk({ merc: 40 });
  const spots = new Set();
  for (let s = 0; s < 200; s++) {
    const a = deal(s, { res: 1 }), b = deal(s, { res: 987654321 });
    assert.deepEqual(counterRead(a, m), counterRead(b, m));
    assert.deepEqual(counterRead(a, m), counterRead({ ...a, res: 42 }, m));
    if (a.kind === 'commoner' && a.budget === 100) spots.add(counterRead(a, m)?.lo);
  }
  for (let s = 0; s < 4000; s++) { const a = deal(s); if (a.kind === 'commoner' && a.budget === 100) spots.add(counterRead(a, m)?.lo); }
  assert.ok(spots.size > 1, 'the window sits by the secret draw, not by the budget alone');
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

test('League members earn half again the reputation, rounded up', () => {
  assert.equal(counterRep(95, 5, true), 0, 'no reputation below worth, member or not');
  assert.equal(counterRep(100, 0, true), 2);
  assert.equal(counterRep(150, 3, true), 3);
  assert.equal(counterRep(150, 3, false), 2);
});

test('counterNextTitle: the next title and its threshold, null once all are earned', () => {
  assert.deepEqual(counterNextTitle(0), { title: 'peddler', at: 10_000 });
  assert.deepEqual(counterNextTitle(9_999), { title: 'peddler', at: 10_000 });
  assert.deepEqual(counterNextTitle(10_000), { title: 'shopkeeper', at: 100_000 });
  assert.deepEqual(counterNextTitle(2_000_000), { title: 'coinsovereign', at: 10_000_000 });
  assert.equal(counterNextTitle(10_000_000), null);
  assert.deepEqual(counterNextTitle(NaN), { title: 'peddler', at: 10_000 });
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

// Phase B: the shop's inputs to the draw. Region 999 is home to no kind, so every creature is "far from home".
test('dealCustomer shop inputs', () => {
  const N = 4000;
  const draws = (shop) => Array.from({ length: N }, (_, i) => dealCustomer({ bytes: bytesOf(i + 1), index: 0, res: 5, region: 999, shelf, headroom: 1e6, skills: sk(), ...(shop ? { shop } : {}) }));
  const creature = (c) => COUNTER_KINDS.find((k) => k.id === c.kind).skill !== null && ![COUNTER_SKILL.Etiquette, COUNTER_SKILL.Streetwise].includes(COUNTER_KINDS.find((k) => k.id === c.kind).skill);
  const share = (cs, f) => cs.filter(f).length / cs.length;
  const mean = (cs) => cs.reduce((n, c) => n + c.budget, 0) / cs.length;
  const base = draws();
  assert.deepEqual(draws({ clientele: 0, sign: false }), base, 'absent shop is clientele 0, no sign, draw for draw');
  const signed = draws({ clientele: 0, sign: true });
  assert.ok(share(signed, creature) >= 1.5 * share(base, creature), 'the sign raises the creature share');
  for (const k of COUNTER_KINDS.filter((k) => k.skill !== null && k.skill !== COUNTER_SKILL.Etiquette && k.skill !== COUNTER_SKILL.Streetwise)) {
    assert.ok(base.some((c) => c.kind === k.id), `${k.id} appears without the sign`);
  }
  const c0 = draws({ clientele: 0, sign: false }), c1 = draws({ clientele: 1, sign: false }), c2 = draws({ clientele: 2, sign: false });
  assert.ok(mean(c0) < mean(c1) && mean(c1) < mean(c2), 'mean budget rises with clientele');
  const noble = (c) => c.kind === 'noble';
  assert.ok(share(c0, noble) < share(c1, noble) && share(c1, noble) < share(c2, noble), 'nobles come more often');
  for (const c of [...base, ...signed, ...c1, ...c2]) assert.ok(c.budget >= COUNTER_PCT_MIN && c.budget <= COUNTER_PCT_MAX);
});

test('stall inputs change nothing at home', () => {
  for (let s = 0; s < 200; s++) {
    const home = deal(s, { shop: { clientele: 0, sign: false } });
    assert.deepEqual(deal(s, { shop: { clientele: 0, sign: false, budget: 0, noble: 1 } }), home, `seed ${s}`);
    const rich = deal(s, { shop: { clientele: 0, sign: false, budget: 5 } });
    assert.equal(rich.kind, home.kind);
    if (home.budget + 5 < COUNTER_PCT_MAX) assert.equal(rich.budget, home.budget + 5, `seed ${s}`);
  }
  const nobles = (noble) => Array.from({ length: 2000 }, (_, s) => deal(s, { shop: { clientele: 0, sign: false, noble } })).filter((c) => c.kind === 'noble').length;
  assert.ok(nobles(1.5) > nobles(0.5), 'a noble crowd brings more nobles');
});
