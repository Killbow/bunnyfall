// BUNNYFALL (2026-12-12, surveyor escort): where the trapped surveyor stands, the relay's dig, lead, home and lost, the
// trail they walk, the page's escort (lead, renew, hurt, home, lost) and the account service's pay.
import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { mineSituation, mineSituationSpot, MINE_FIND_KINDS, MINE_FIND_PAY, MINE_SIT, MINE_SURVEYOR } from '../src/net/mine/mineSituations.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { tierOfRegion } from '../src/net/mine/mineTiers.js';
import { createMineState, stepMine } from '../src/net/mine/mineBrain.js';
import { validMineIn, validMineOut, mineWireState, relaySupportsMineSurveyor } from '../src/net/mine/mineWire.js';
import { mintFindReceipt } from '../src/net/mine/mineFindReceipt.js';
import { claimMineFind } from '../server-account/src/mineFind.js';
import { createSurveyorTrail, createMineSurveyor, SURVEYOR_WALK } from '../src/systems/mine/mineSurveyor.js';
import { createMineSituationStand } from '../src/systems/mine/mineSituationStand.js';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';

const R = MINE_CAVERN_FROM, NOW = 1_800_000_000, { subtle } = webcrypto, ME = 'acct-me-0001', YOU = 'acct-you-0002';
const L = (() => { for (let m = 1; m < 9000; m++) if (mineSituation(m, R) === 'surveyor') { const l = mineLayout(m, R); if (mineSituationSpot(l)) return l; } throw new Error('no surveyor cavern'); })();
const spot = mineSituationSpot(L);
const at = (/** @type {any} */ st, /** @type {any} */ op, dt = 1) => stepMine(st, op, NOW + dt);
const freed = () => { let st = createMineState(L, NOW); for (let i = 0; i < MINE_SIT.fixes; i++) st = at(st, { op: 'sit', a: 'fix' }).state; return st; };

test('the surveyor is trapped in the Deep, never in the den, and pays at the Deep\'s table', () => {
  assert.equal(spot.kind, 'surveyor');
  assert.equal(tierOfRegion(spot.s, L.sections.length), 1);
  assert.ok(!(L.den && L.den.s === spot.s && L.den.c === spot.c));
  assert.equal(spot.d, 3);
  assert.deepEqual([...MINE_FIND_KINDS], Object.keys(MINE_FIND_PAY));
});

test('planks shore the cave-in noisily; the last frees them; nobody leads them before', () => {
  let st = createMineState(L, NOW);
  assert.equal(at(st, { op: 'sit', a: 'lead', by: ME }).error, 'buried');
  const a = at(st, { op: 'sit', a: 'fix' });
  assert.ok(a.events.includes('sit:fix:1'));
  assert.ok(a.state.alarm[spot.s] > st.alarm[spot.s]);
  st = freed();
  assert.equal(st.sit.fix, MINE_SIT.fixes);
  assert.equal(at(st, { op: 'sit', a: 'fix' }).error, 'freed');
  assert.equal(at(st, { op: 'sit', a: 'take', by: ME }).error, 'away');
});

test('one account leads; a lead goes stale; only the leader brings them home or loses them; home pays each once', () => {
  let st = freed();
  assert.equal(at(st, { op: 'sit', a: 'lead', by: '' }).error, 'guest');
  const led = at(st, { op: 'sit', a: 'lead', by: ME });
  assert.deepEqual(led.events, ['sit:lead']);
  st = led.state;
  assert.deepEqual(at(st, { op: 'sit', a: 'lead', by: ME }, 30).events, []);   // a renewal
  assert.equal(at(st, { op: 'sit', a: 'lead', by: YOU }, 30).error, 'led');
  assert.equal(at(st, { op: 'sit', a: 'home', by: YOU }).error, 'not-lead');
  assert.equal(at(st, { op: 'sit', a: 'lead', by: YOU }, MINE_SURVEYOR.staleS + 2).state.sit.lead, YOU);
  const home = at(st, { op: 'sit', a: 'home', by: ME });
  assert.deepEqual(home.events, ['sit:home']);
  const take = at(home.state, { op: 'sit', a: 'take', by: YOU });
  assert.deepEqual(take.find, { k: MINE_FIND_KINDS.indexOf('surveyor'), d: 3, by: YOU });
  assert.equal(at(take.state, { op: 'sit', a: 'take', by: YOU }).error, 'took');
  assert.equal(at(home.state, { op: 'sit', a: 'lead', by: ME }).error, 'home');
  const lost = at(st, { op: 'sit', a: 'lost', by: ME }).state;
  assert.equal(at(lost, { op: 'sit', a: 'take', by: ME }).error, 'lost');
  assert.equal(at(lost, { op: 'sit', a: 'lead', by: YOU }).error, 'lost');
});

test('the wire carries the new presses and the escort\'s state; the page asks a world305 relay', () => {
  for (const a of ['lead', 'home', 'lost']) assert.deepEqual(validMineIn({ t: 'mn', k: 'sit', a }), { k: 'sit', a });
  assert.equal(validMineIn({ t: 'mn', k: 'sit', a: 'carry' }), null);
  const st = { ...freed(), sit: { fix: 3, until: 0, took: [ME], lead: ME, leadAt: NOW, home: 1 } };
  assert.ok(validMineOut({ t: 'mn', k: 'st', st: mineWireState(st, NOW), ev: ['sit:home'] }));
  assert.equal(validMineOut({ t: 'mn', k: 'st', st: mineWireState({ ...st, sit: { ...st.sit, home: 2 } }, NOW) }), null);
  assert.ok(relaySupportsMineSurveyor('world305') && !relaySupportsMineSurveyor('world304'));
});

test('the trail: they keep their distance, walk the leader\'s steps, and take a rope in one step', () => {
  const tr = createSurveyorTrail([0, 0, 0]);
  tr.lay([1, 0, 0]);
  assert.equal(tr.walk([1, 0, 0], 1), false);   // within the gap: they wait
  for (let x = 1; x <= 10; x += 0.5) tr.lay([x, 0, 0]);
  tr.walk([10, 0, 0], 1);
  assert.ok(Math.abs(tr.at()[0] - SURVEYOR_WALK.speed) < 1e-6);
  tr.lay([10, -30, 0]);   // down a rope
  for (let i = 0; i < 20; i++) tr.walk([10, -30, 0], 0.5);
  assert.deepEqual(tr.at(), [10, -30, 0]);
});

test('the leader\'s page walks them home and says so; a creature at their side wears them down until they fall', () => {
  const sent = [], said = [];
  let t = NOW;
  const foes = [];
  const mk = () => createMineSurveyor({ ctx: { foes, billboardBatches: [] }, layout: L, spot, at: spot.at.slice(), say: (x) => said.push(x), send: (k, f) => { sent.push(f.a); return true; }, me: () => ME, nowS: () => t });
  const sv = mk();
  assert.equal(sv.want(), 'fix');
  sv.state({ sit: { fix: 3, until: 0, took: [] } });
  assert.equal(sv.want(), 'lead');
  sv.state({ sit: { fix: 3, until: 0, took: [], lead: YOU, leadAt: NOW } });
  assert.equal(sv.want(), 'led');
  assert.equal(sv.at(), null);   // walking with someone else
  t = NOW + MINE_SURVEYOR.staleS;
  assert.deepEqual(sv.at(), spot.at);   // a stale lead: back waiting at the cave-in
  sv.state({ sit: { fix: 3, until: 0, took: [], lead: ME, leadAt: t } });
  // the leader walks straight to the mouth and they follow
  const m = L.mouth.at, from = spot.at;
  for (let i = 0; i <= 200; i++) { const k = i / 200; sv.frame([from[0] + (m[0] - from[0]) * k, from[1] + (m[1] - from[1]) * k, from[2] + (m[2] - from[2]) * k], 0.05); }
  for (let i = 0; i < 4000 && !sent.includes('home'); i++) { t += 0.1; sv.frame(m, 0.1); }
  assert.ok(sent.includes('home'));
  assert.ok(sent.includes('lead'));   // renewed on the way
  sv.state({ sit: { fix: 3, until: 0, took: [], lead: ME, leadAt: t, home: 1 } });
  assert.equal(sent.at(-1), 'take');   // its share asked at once
  // a second escort: a creature stands at their side
  sent.length = 0;
  const sv2 = mk();
  sv2.state({ sit: { fix: 3, until: 0, took: [], lead: ME, leadAt: t } });
  foes.push({ dead: false, ai: { feet: spot.at.slice(), isHostile: true }, entity: {} });
  for (let i = 0; i < 400 && !sent.includes('lost'); i++) sv2.frame(spot.at, 0.1);
  assert.ok(sent.includes('lost'));
  assert.ok(sv2.hp() <= 0);
});

test('the situation stand presses: a plank, then the lead; an old relay stands no surveyor', async () => {
  const sent = [];
  const deps = { ctx: {}, layout: L, say: () => {}, send: (k, f) => { sent.push(f.a); return true; }, plank: async () => true, me: () => ME, nowS: () => NOW };
  assert.equal(createMineSituationStand({ ...deps, surveyorOk: () => false }), null);
  const stand = createMineSituationStand(deps);
  await stand.press();
  assert.deepEqual(sent, ['fix']);
  stand.state({ sit: { fix: 3, until: 0, took: [] } });
  assert.equal(stand.name().subs[0], 'Lead them out');
  await stand.press();
  assert.deepEqual(sent, ['fix', 'lead']);
  stand.dispose();
});

test('the account service pays a surveyor share only where the reset rolled one', async () => {
  const kp = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const { db, sqlite } = d1Sqlite();
  seedPlayer(sqlite, ME, 'Miner');
  const ctx = { db, nowS: NOW, subtle }, env = { PROFESSIONS_OPEN: 'on' }, player = { id: ME, handle: 'Miner' }, k = MINE_FIND_KINDS.indexOf('surveyor');
  const ok = await claimMineFind(ctx, player, env, { receipt: await mintFindReceipt({ m: L.mineId, z: R, u: ME, k, d: 3 }, kp.privateKey, { subtle, nowS: NOW }), character: 'char-0001' }, kp.publicKey);
  assert.equal(ok.seals, MINE_FIND_PAY.surveyor.seals);
  const other = (() => { for (let m = 1; ; m++) if (mineSituation(m, R) !== 'surveyor') return m; })();
  const no = await claimMineFind(ctx, player, env, { receipt: await mintFindReceipt({ m: other, z: R, u: ME, k, d: 3 }, kp.privateKey, { subtle, nowS: NOW }), character: 'char-0001' }, kp.publicKey);
  assert.deepEqual(no, { error: 'receipt', why: 'kind' });
});
