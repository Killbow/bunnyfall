// BUNNYFALL (2026-12-12, mine situations): the roll and where a situation stands, the relay's `sit` word, the rival
// prospectors, the find receipt, its claim at the account service, and the page's side.
import assert from 'node:assert/strict';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import { mineSituation, mineSituationSpot, mineChartHalls, MINE_SITUATION_ROLL, MINE_FIND_KINDS, MINE_FIND_PAY, MINE_SIT } from '../src/net/mine/mineSituations.js';
import { MINE_CAVERN_FROM } from '../src/net/mine/mineResets.js';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { tierOfRegion } from '../src/net/mine/mineTiers.js';
import { createMineState, stepMine } from '../src/net/mine/mineBrain.js';
import { validMineIn, validMineOut, mineWireState, relaySupportsMineSituations } from '../src/net/mine/mineWire.js';
import { mintFindReceipt, verifyFindReceipt, readFindReceipt, findReceiptId } from '../src/net/mine/mineFindReceipt.js';
import { claimMineFind } from '../server-account/src/mineFind.js';
import { WIDOW_MECH_CHANCE } from '../server-account/src/mineWidow.js';
import { createMineSituationStand, mineFindPaid, SIT_KEY } from '../src/systems/mine/mineSituationStand.js';
import { createMineClient } from '../src/systems/mine/mineClient.js';
import { mineFoesOf } from '../src/systems/mine/mineFoes.js';
import { MOBILE_TYPES } from '../src/characters/mobileTypes.js';
import { d1Sqlite, seedPlayer } from './lib/d1Sqlite.mjs';

const R = MINE_CAVERN_FROM, NOW = 1_800_000_000, { subtle } = webcrypto, ME = 'acct-me-0001', CHAR = 'char-0001';
const kp = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
/** The first cavern from `from` whose situation is `kind` and stands somewhere. */
const withSit = (/** @type {string} */ kind, from = 1) => {
  for (let m = from; m < from + 5000; m++) if (mineSituation(m, R) === kind) { const L = mineLayout(m, R); if (mineSituationSpot(L)) return L; }
  throw new Error(`no ${kind} cavern`);
};
const at = (/** @type {any} */ st, /** @type {any} */ op, dt = 1) => stepMine(st, op, NOW + dt);

test('a cavern reset rolls one situation or none, the same every time; a dome never', () => {
  const seen = new Map();
  for (let m = 1; m <= 2000; m++) {
    const k = mineSituation(m, R);
    assert.equal(mineSituation(m, R), k);
    seen.set(k, (seen.get(k) ?? 0) + 1);
    assert.equal(mineSituation(m, 3), null);
  }
  for (const [k] of MINE_SITUATION_ROLL) assert.ok(seen.get(k) > 0, `${k} never rolled`);
  assert.ok(seen.get(null) > 300 && seen.get(null) < 800);
  assert.deepEqual([...MINE_FIND_KINDS], Object.keys(MINE_FIND_PAY));
});

test('where each stands: the drill and the rivals in Deep halls, the geode deep, the survey post in the first hall', () => {
  const tier = (/** @type {any} */ L, /** @type {number} */ s) => tierOfRegion(s, L.sections.length);
  const d = withSit('societyDrill'), ds = mineSituationSpot(d);
  assert.equal(tier(d, ds.s), 1);
  assert.equal(d.sections[ds.s].chambers[ds.c].kind, 'hall');
  const r = withSit('rivals'), rs = mineSituationSpot(r);
  assert.equal(tier(r, rs.s), 1);
  assert.ok(rs.h >= 0 && r.halls[rs.h].s === rs.s && r.halls[rs.h].c === rs.c);
  const g = withSit('geode'), gs = mineSituationSpot(g);
  assert.ok(tier(g, gs.s) >= 1 && gs.d === 5);
  assert.ok(!(g.den && g.den.s === gs.s && g.den.c === gs.c));
  const c = withSit('charting'), cs = mineSituationSpot(c);
  assert.equal(cs.s, c.halls[0].s);
  assert.ok(!mineChartHalls(c).some((h) => c.halls[h].den));
});

test('the old Society drill: three planks start it, loud; a share once it is done, once an account', () => {
  const L = withSit('societyDrill');
  let st = createMineState(L, NOW);
  assert.equal(at(st, { op: 'sit', a: 'take', by: ME }).error, 'unmended');
  for (let i = 1; i < MINE_SIT.fixes; i++) { const r = at(st, { op: 'sit', a: 'fix' }, i); assert.deepEqual(r.events, [`sit:fix:${i}`]); st = r.state; }
  const run = at(st, { op: 'sit', a: 'fix' }, 10);
  assert.ok(run.events.includes('sit:run'));
  assert.ok(run.events.some((e) => e.startsWith('wave:')), 'the start calls a wave');
  st = run.state;
  assert.equal(st.sit.until, NOW + 10 + MINE_SIT.drillS);
  assert.equal(at(st, { op: 'sit', a: 'fix' }, 11).error, 'mended');
  assert.equal(at(st, { op: 'sit', a: 'take', by: ME }, 11).error, 'running');
  // a tick while it runs keeps the crowds coming
  const tick = stepMine(st, { op: 'tick', present: true, here: [], roll: 1, pick: 0 }, NOW + 70);
  assert.ok(tick.events.includes('sit:hum'));
  const done = NOW + 10 + MINE_SIT.drillS;
  const take = stepMine(st, { op: 'sit', a: 'take', by: ME }, done);
  assert.deepEqual(take.find, { k: 0, d: 2, by: ME });
  assert.equal(stepMine(take.state, { op: 'sit', a: 'take', by: ME }, done + 1).error, 'took');
  assert.equal(stepMine(take.state, { op: 'sit', a: 'take', by: '' }, done + 1).error, 'guest');
  assert.ok(stepMine(take.state, { op: 'sit', a: 'take', by: 'acct-two' }, done + 1).find);
  // a turnover starts the next reset without it
  assert.equal(stepMine(take.state, { op: 'tick', present: false }, NOW + 8 * 86400).state.sit, undefined);
});

test('the running drill calls its crowds by the minute, not on every word the relay ticks before', () => {
  const L = withSit('societyDrill');
  let st = createMineState(L, NOW);
  for (let i = 1; i <= MINE_SIT.fixes; i++) st = at(st, { op: 'sit', a: 'fix' }, i).state;
  const start = NOW + MINE_SIT.fixes, waves = (/** @type {string[]} */ ev) => ev.filter((e) => e.startsWith('wave:')).length;
  // the relay's word path (server/src/world/mine.js): a tick, kept only when it said something, then the word itself
  const word = (/** @type {any} */ s0, /** @type {any} */ op, /** @type {number} */ t) => {
    const tk = stepMine(s0, { op: 'tick' }, t), base = tk.events.length ? tk.state : s0, r = stepMine(base, op, t);
    return { state: r.error ? base : r.state, waves: waves(tk.events) + waves(r.events ?? []) };
  };
  // a press every second of the run, then the share: no more waves than the run's own minutes call
  let pressed = 0, s1 = st;
  for (let t = start + 1; t < start + MINE_SIT.drillS; t++) { const w = word(s1, { op: 'sit', a: 'take', by: ME }, t); s1 = w.state; pressed += w.waves; }
  let ticked = 0, s2 = st;
  for (let t = start + 60; t <= start + MINE_SIT.drillS + 60; t += 60) { const r = stepMine(s2, { op: 'tick', present: false }, t); s2 = r.state; ticked += waves(r.events); }
  assert.ok(pressed <= ticked + 1, `presses called ${pressed} waves, the minute ticks ${ticked}`);
  assert.ok(ticked >= 1 && ticked <= 3);
  assert.ok(!s1.big, 'nothing big wakes from pressing a running drill');
  // after the run, a tick adds nothing more
  const after = stepMine(s2, { op: 'tick', present: false }, start + MINE_SIT.drillS + 600);
  assert.ok(!after.events.includes('sit:hum'));
});

test('a geode at any time; the survey once every hall but the den is reached; rivals once, on their hall', () => {
  const g = withSit('geode');
  assert.deepEqual(at(createMineState(g, NOW), { op: 'sit', a: 'take', by: ME }).find, { k: 1, d: 5, by: ME });
  const c = withSit('charting');
  let st = createMineState(c, NOW);
  assert.equal(at(st, { op: 'sit', a: 'take', by: ME }).error, 'uncharted');
  for (const h of mineChartHalls(c)) st = at(st, { op: 'reach', h }).state;
  assert.deepEqual(at(st, { op: 'sit', a: 'take', by: ME }).find, { k: 2, d: 0, by: ME });
  const r = withSit('rivals'), spot = mineSituationSpot(r);
  st = createMineState(r, NOW);
  assert.equal(at(st, { op: 'sit', a: 'take', by: ME }).error, 'no-sit');
  const first = at(st, { op: 'reach', h: spot.h });
  assert.ok(first.events.some((e) => e === `rivals:${spot.s}:${spot.c}:${MINE_SIT.rivalsBase + 1}`));
  assert.deepEqual(at(first.state, { op: 'reach', h: spot.h }).events, []);
  // the rivals are people, by tier
  assert.ok(mineFoesOf(spot.s, 'rivals').every((t) => t >= MOBILE_TYPES.Spellsword - 1 || t === MOBILE_TYPES.Thief || t === MOBILE_TYPES.Rogue));
});

test('the wire: the sit word, the state and its events fit; the page asks a world303 relay', () => {
  assert.deepEqual(validMineIn({ t: 'mn', k: 'sit', a: 'fix' }), { k: 'sit', a: 'fix' });
  assert.equal(validMineIn({ t: 'mn', k: 'sit', a: 'steal' }), null);
  const L = withSit('societyDrill');
  let st = createMineState(L, NOW);
  for (let i = 1; i <= MINE_SIT.fixes; i++) { const r = at(st, { op: 'sit', a: 'fix' }, i); st = r.state; assert.ok(r.events.every((e) => e.length <= 16)); }
  assert.ok(validMineOut({ t: 'mn', k: 'st', st: mineWireState(st, NOW) }));
  assert.equal(validMineOut({ t: 'mn', k: 'st', st: mineWireState({ ...st, sit: { fix: 1, until: -1, took: [] } }, NOW) }), null);
  assert.ok(relaySupportsMineSituations('world303') && !relaySupportsMineSituations('world302'));
});

test('a find receipt is signed for one account and read back; a tampered one fails', async () => {
  const r = await mintFindReceipt({ m: 1234, z: R, u: ME, k: 1, d: 5 }, kp.privateKey, { subtle, nowS: NOW });
  assert.ok(r.startsWith('f1.'));
  const v = await verifyFindReceipt(r, kp.publicKey, { subtle, nowS: NOW + 5 });
  assert.equal(v.ok, true);
  assert.equal(findReceiptId(v.claims), `1234:${R}:${ME}:1`);
  assert.equal(readFindReceipt(r).k, 1);
  const [p0, body, sig] = r.split('.');
  const bad = JSON.parse(Buffer.from(body, 'base64url').toString());
  bad.k = 0;
  assert.equal((await verifyFindReceipt(`${p0}.${Buffer.from(JSON.stringify(bad)).toString('base64url')}.${sig}`, kp.publicKey, { subtle, nowS: NOW })).ok, false);
  await assert.rejects(mintFindReceipt({ m: 1234, z: R, u: ME, k: 9, d: 5 }, kp.privateKey, { subtle, nowS: NOW }));
});

test('the account service pays a find once an account: ore by rank, Survey Seals and XP; the wrong kind is refused', async () => {
  const { db, sqlite } = d1Sqlite();
  seedPlayer(sqlite, ME, 'Miner');
  const ctx = { db, nowS: NOW, subtle }, env = { PROFESSIONS_OPEN: 'on' }, player = { id: ME, handle: 'Miner' };
  const g = withSit('geode');
  const r = await mintFindReceipt({ m: g.mineId, z: R, u: ME, k: 1, d: 5 }, kp.privateKey, { subtle, nowS: NOW });
  const a = await claimMineFind(ctx, player, env, { receipt: r, character: CHAR }, kp.publicKey);
  assert.equal(a.paid, MINE_FIND_PAY.geode.ore);
  assert.equal(a.ore, 'metal:iron');
  assert.equal(a.seals, MINE_FIND_PAY.geode.seals);
  assert.equal(sqlite.prepare('SELECT society_seals AS s FROM players WHERE id = ?').get(ME).s, MINE_FIND_PAY.geode.seals);
  assert.equal(sqlite.prepare("SELECT xp FROM prof_tracks WHERE player = ? AND char_id = ? AND profession = 'mining'").get(ME, CHAR).xp, MINE_FIND_PAY.geode.xp);
  assert.deepEqual(await claimMineFind(ctx, player, env, { receipt: r, character: 'char-0002' }, kp.publicKey), { paid: 0, why: 'claimed' });
  assert.equal(sqlite.prepare('SELECT society_seals AS s FROM players WHERE id = ?').get(ME).s, MINE_FIND_PAY.geode.seals);
  // a survey pays Seals and XP, no ore
  const c = withSit('charting');
  const s = await claimMineFind(ctx, player, env, { receipt: await mintFindReceipt({ m: c.mineId, z: R, u: ME, k: 2, d: 0 }, kp.privateKey, { subtle, nowS: NOW }), character: CHAR }, kp.publicKey);
  assert.equal(s.paid, 0);
  assert.equal(s.ore, null);
  assert.equal(s.seals, MINE_FIND_PAY.charting.seals);
  // a receipt for a find that mine's reset did not roll
  const wrong = await mintFindReceipt({ m: g.mineId, z: R, u: ME, k: 0, d: 2 }, kp.privateKey, { subtle, nowS: NOW });
  assert.deepEqual(await claimMineFind(ctx, player, env, { receipt: wrong, character: CHAR }, kp.publicKey), { error: 'receipt', why: 'kind' });
  assert.equal((await claimMineFind(ctx, { id: 'acct-other', handle: 'X' }, env, { receipt: r, character: CHAR }, kp.publicKey)).error, 'not-yours');
});

test('the deep beast also rolls for a mech part on the service\'s own dice; other finds never do', async () => {
  const fills = (/** @type {number} */ x) => (/** @type {Uint32Array} */ b) => { b.fill(Math.ceil(x * 4294967296)); return b; };
  const parts = (/** @type {any} */ sqlite) => sqlite.prepare('SELECT parts FROM mine_mech_parts WHERE player = ? AND char_id = ?').get(ME, CHAR)?.parts ?? 0;
  const env = { PROFESSIONS_OPEN: 'on' }, player = { id: ME, handle: 'Miner' };
  const L = withSit('geode');
  for (const [x, want] of /** @type {Array<[number, number]>} */ ([[WIDOW_MECH_CHANCE - 0.001, 1], [WIDOW_MECH_CHANCE, 0]])) {
    const { db, sqlite } = d1Sqlite();
    seedPlayer(sqlite, ME, 'Miner');
    const ctx = { db, nowS: NOW, subtle, rand: fills(x) };
    const beast = await mintFindReceipt({ m: L.mineId, z: R, u: ME, k: 3, d: 4 }, kp.privateKey, { subtle, nowS: NOW });
    const a = await claimMineFind(ctx, player, env, { receipt: beast, character: CHAR }, kp.publicKey);
    assert.equal(a.kind, 'beast');
    assert.equal(a.mech, want);
    assert.equal(parts(sqlite), want);
    // claimed twice pays nothing more
    await claimMineFind(ctx, player, env, { receipt: beast, character: CHAR }, kp.publicKey);
    assert.equal(parts(sqlite), want);
    // a geode never pays a part, however lucky the roll
    const geode = await mintFindReceipt({ m: L.mineId, z: R, u: ME, k: 1, d: 5 }, kp.privateKey, { subtle, nowS: NOW });
    assert.equal((await claimMineFind({ ...ctx, rand: fills(0) }, player, env, { receipt: geode, character: CHAR }, kp.publicKey)).mech, 0);
    assert.equal(parts(sqlite), want);
  }
  assert.equal(mineFindPaid({ paid: 6, ore: 'metal:iron', seals: 5, xp: 250, mech: 1 }, (o) => o).includes('a mech part'), true);
});

/** A page's situation stand over a plan, its calls recorded. */
function standOver(/** @type {any} */ L, /** @type {any} */ o = {}) {
  const log = { said: [], sent: [], foes: [], planks: o.planks ?? 1, laid: 0 };
  const ctx = { collider: null, dynamicDraws: [], layRemains: () => { log.laid++; return {}; }, rollLootPile: () => [{ group: 'Currency', stackCount: 5 }] };
  const stand = createMineSituationStand({
    ctx, layout: L, say: (x) => log.said.push(x), send: (k, f) => { log.sent.push({ k, ...f }); return true; }, me: () => ('me' in o ? o.me : ME),
    plank: async () => { if (log.planks <= 0) return false; log.planks--; return true; }, foes: (s, c, n) => log.foes.push([s, c, n]), nowS: () => o.now ?? NOW,
  });
  return { stand, log };
}

test('the page: the drill is mended a plank at a time, then shared; the survey counts its halls', async () => {
  const L = withSit('societyDrill');
  const { stand, log } = standOver(L, { planks: 1 });
  assert.equal(stand.targets()[0].key, SIT_KEY);
  let st = createMineState(L, NOW);
  stand.state(st);
  assert.match(stand.name().subs[0], /0 of 3/);
  await stand.press();
  assert.deepEqual(log.sent, [{ k: 'sit', a: 'fix' }]);
  await stand.press();   // out of planks
  assert.equal(log.sent.length, 1);
  assert.match(log.said.at(-1), /plank/i);
  for (let i = 1; i <= MINE_SIT.fixes; i++) st = at(st, { op: 'sit', a: 'fix' }, i).state;
  stand.state(st);
  assert.match(stand.name().subs[0], /Running/);
  const done = standOver(L, { now: st.sit.until + 1 });
  done.stand.state(st);
  assert.match(done.stand.name().subs[0], /share/i);
  await done.stand.press();
  assert.deepEqual(done.log.sent, [{ k: 'sit', a: 'take' }]);
  const c = withSit('charting'), post = standOver(c);
  post.stand.state(createMineState(c, NOW));
  assert.match(post.stand.name().subs[0], new RegExp(`${mineChartHalls(c).length} halls`));
});

test('the page: rivals heard stand the band and lay their camp; a guest is told it needs an account', async () => {
  const r = withSit('rivals'), spot = mineSituationSpot(r), { stand, log } = standOver(r);
  assert.equal(log.laid, 1);
  assert.deepEqual(stand.targets(), []);
  stand.heard([`rivals:${spot.s}:${spot.c}:4`]);
  assert.deepEqual(log.foes, [[spot.s, spot.c, 4]]);
  const g = withSit('geode'), guest = standOver(g, { me: null });
  guest.stand.state(createMineState(g, NOW));
  await guest.stand.press();
  assert.deepEqual(guest.log.sent, []);
});

test('the client claims a find receipt at its route and says the share', async () => {
  const L = mineLayout(withSit('geode').mineId, R), said = [];
  const claimed = [];
  const client = createMineClient({ layout: L, say: (x) => said.push(x), send: () => true, planks: () => 0, spend: async () => true, shake: () => {}, fade: () => {}, closeWindows: () => {}, leave: () => {},
    claim: async () => { throw new Error('a haul route'); }, claimFind: async (rc) => { claimed.push(rc); return { ok: true, data: { paid: 4, ore: 'metal:iron', seals: 4, xp: 150, kind: 'geode' } }; } });
  client.heard({ k: 'rc', r: 'f1.abc.def' });
  await new Promise((go) => setTimeout(go, 10));
  assert.deepEqual(claimed, ['f1.abc.def']);
  assert.match(said.at(-1), /4 Iron.*4 Survey Seals.*150 mining XP/);
});
