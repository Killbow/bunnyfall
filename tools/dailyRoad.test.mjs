// The Daily Road (src/net/dailyRoad/dailyRoadLaw.js, server-account/src/dailyRoad.js): the day's errands, their
// progress read from the records other features keep, the pay and the swap. Runs on every real migration in node:sqlite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import {
  DAILY_ERRANDS, DAILY_BINS, DAILY_SLOTS, DAILY_ERRAND_PAY, DAILY_ALL_PAY, dailyErrandsFor, dailyBinErrands, dailyCanReroll, dailyResetAt,
} from '../src/net/dailyRoad/dailyRoadLaw.js';
import { MARKS_KINDS } from '../src/net/marksLaw.js';
import { dailyState, dailyClaim, dailyReroll } from '../server-account/src/dailyRoad.js';
import { yourRoadText } from '../src/systems/dailyRoad/dailyRoadWords.js';
import { legendGateXp } from '../src/net/legendLaw.js';

const MIGRATIONS = new URL('../server-account/migrations/', import.meta.url);
const DAY = 20_800;
const NOW = DAY * 86400 + 3600;
const ENV = { MARKS_OPEN: 'on' };

function fixture() {
  const sql = new DatabaseSync(':memory:');
  for (const f of readdirSync(MIGRATIONS).filter((n) => n.endsWith('.sql')).sort()) sql.exec(readFileSync(new URL(f, MIGRATIONS), 'utf8'));
  const stmt = (text, args = []) => {
    const runNow = () => { const r = sql.prepare(text).run(...args); return { meta: { changes: Number(r.changes) } }; };
    return {
      bind: (...values) => stmt(text, values),
      first: async () => sql.prepare(text).get(...args) ?? null,
      all: async () => ({ results: sql.prepare(text).all(...args) }),
      run: async () => runNow(),
      runNow,
      rows: () => ({ results: sql.prepare(text).all(...args) }),
    };
  };
  // A batch runs whole as one transaction, as D1 runs it; reads answer their rows like D1's batch does.
  const db = {
    prepare: stmt,
    batch: async (steps) => {
      sql.exec('BEGIN');
      try {
        const out = steps.map((s) => (/^\s*SELECT/i.test(s.text ?? '') ? s.rows() : s.runNow()));
        sql.exec('COMMIT');
        return out;
      } catch (e) { sql.exec('ROLLBACK'); throw e; }
    },
  };
  const wrapped = { ...db, prepare: (text) => { const s = stmt(text); return { ...s, text, bind: (...v) => ({ ...stmt(text, v), text }) }; } };
  for (const [id, handle] of [['acct', 'Walker'], ['guest', null]]) {
    sql.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES (?, ?, lower(?), 'guest', 1, 1)").run(id, handle, handle);
  }
  /** Inserts a row, filling any other NOT NULL column without a default with 0. */
  const put = (table, values) => {
    const cols = sql.prepare(`PRAGMA table_info(${table})`).all();
    const row = { ...values };
    for (const c of cols) if (c.notnull && c.dflt_value == null && !(c.name in row) && !c.pk) row[c.name] = /TEXT/i.test(c.type) ? 'x' : 0;
    for (const c of cols) if (c.pk && !(c.name in row)) row[c.name] = /TEXT/i.test(c.type) ? `k${Math.random()}` : Math.floor(Math.random() * 1e9);
    const keys = Object.keys(row);
    sql.prepare(`INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`).run(...keys.map((k) => row[k]));
  };
  const ctx = { db: wrapped, nowS: NOW };
  return { sql, ctx, put, acct: { id: 'acct', handle: 'Walker' }, guest: { id: 'guest', handle: null } };
}

/** A row that counts once towards each errand, for the account on DAY. */
const DONE = {
  duty: (put, a) => put('duty_entries', { run: Math.floor(Math.random() * 1e6), player: a, char_id: 'c', day: DAY, at: NOW }),
  shadow: (put, a) => put('boss_claims', { boss: 'shadow-hunter-harrow', char_id: 'c', k: Math.floor(Math.random() * 1e6), player: a, spoils: 'exclusive', at: NOW }),
  engine: (put, a) => put('engine_falls', { n: Math.floor(Math.random() * 1e6), account: a, waves: 4, boss: 1, at: NOW }),
  craftWrit: (put, a) => put('marks_ledger', { src_kind: 'mint', dst_kind: 'account', dst_id: a, kind: 'craft-writ', amount: 20, day: DAY, at: NOW, actor: a, rid: `craft:${Math.random()}` }),
  gather: (put, a) => put('node_harvests', { day: DAY, node: `n${Math.random()}`, kind: 'ore', player: a, char_id: 'c', profession: 'mining', material: 'iron', qty: 1, xp: 1, at: NOW, rid: `r${Math.random()}`, n: 'x' }),
  motherlode: (put, a) => put('marks_ledger', { src_kind: 'mint', dst_kind: 'account', dst_id: a, kind: 'motherlode', amount: 10, day: DAY, at: NOW, actor: a, rid: `lode:${Math.random()}` }),
  bounty: (put, a) => put('hunt_clears', { player: a, char_id: 'c', kind: 'board', key: `k${Math.random()}`, id: 'b', tier: 1, day: DAY, at: NOW }),
  writ: (put, a) => put('marks_ledger', { src_kind: 'mint', dst_kind: 'account', dst_id: a, kind: 'writ', amount: 30, day: DAY, at: NOW, actor: a, rid: `writ:${Math.random()}` }),
};

test('law: one errand a bin, the same for client and service, and a swap moves to the next in the bin', () => {
  assert.deepEqual(Object.keys(DONE).sort(), Object.keys(DAILY_ERRANDS).sort());
  const a = dailyErrandsFor(DAY, 'acct');
  assert.equal(a.length, DAILY_SLOTS);
  assert.deepEqual(a.map((e) => DAILY_ERRANDS[e.key].bin), [...DAILY_BINS]);
  assert.deepEqual(dailyErrandsFor(DAY, 'acct'), a, 'same day and account, same errands');
  for (let slot = 0; slot < DAILY_SLOTS; slot++) {
    const keys = dailyBinErrands(DAILY_BINS[slot]);
    const swapped = dailyErrandsFor(DAY, 'acct', slot);
    assert.equal(swapped[slot].key, keys[(keys.indexOf(a[slot].key) + 1) % keys.length]);
    assert.deepEqual(swapped.filter((e) => e.slot !== slot), a.filter((e) => e.slot !== slot));
    assert.equal(dailyCanReroll(slot), keys.length > 1);
  }
  // Over many accounts and days every errand comes up.
  const seen = new Set();
  for (let d = 0; d < 60; d++) for (const e of dailyErrandsFor(DAY + d, `a${d}`)) seen.add(e.key);
  assert.deepEqual([...seen].sort(), Object.keys(DAILY_ERRANDS).sort());
  assert.equal(MARKS_KINDS.daily, 'mint');
  assert.deepEqual(dailyErrandsFor(DAY, ''), []);
});

test('law: an errand whose content is switched off is never picked', () => {
  const off = { engineFall: false, 'bestiary.shadow-hunter-ysolde': false, 'bestiary.duty-grave-warden': true };
  for (let d = 0; d < 40; d++) assert.equal(dailyErrandsFor(DAY + d, 'acct', null, off)[0].key, 'duty');
  assert.equal(dailyCanReroll(0, off), false);
});

test('every errand reads its own record, counts only its account and day, and stops at its need', async () => {
  for (const key of Object.keys(DAILY_ERRANDS)) {
    const f = fixture();
    // Find an account whose fight, craft or town slot draws this errand today.
    const bin = DAILY_ERRANDS[key].bin;
    let id = null;
    for (let i = 0; i < 500 && !id; i++) if (dailyErrandsFor(DAY, `p${i}`).some((e) => e.key === key)) id = `p${i}`;
    assert.ok(id, key);
    f.sql.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES (?, ?, lower(?), 'guest', 1, 1)").run(id, id, id);
    const me = { id, handle: id };
    const row = async () => (await dailyState(f.ctx, me, ENV)).errands.find((e) => e.key === key);
    assert.equal((await row()).have, 0);
    DONE[key](f.put, 'acct');   // someone else's record
    assert.equal((await row()).have, 0, `${key}: another account's record counts`);
    for (let i = 0; i < DAILY_ERRANDS[key].need + 1; i++) DONE[key](f.put, id);
    const r = await row();
    assert.equal(r.have, r.need, key);
    assert.equal(r.done, true, key);
    assert.equal(DAILY_BINS.indexOf(bin), r.slot);
    // Yesterday's records do not count today.
    const next = await dailyState({ ...f.ctx, nowS: NOW + 86400 }, me, ENV);
    const same = next.errands.find((e) => e.key === key);
    if (same) assert.equal(same.have, 0, `${key}: yesterday counts today`);
  }
});

test('claim pays each done errand once, then the bonus with the third', async () => {
  const f = fixture();
  const s0 = await dailyState(f.ctx, f.acct, ENV);
  assert.equal(s0.held, null);
  assert.equal(s0.resetsAt, dailyResetAt(DAY));
  assert.deepEqual(await dailyClaim(f.ctx, f.acct, ENV, { slot: 0 }), { error: 'daily-not-done' });
  assert.deepEqual(await dailyClaim(f.ctx, f.acct, ENV, { slot: 3 }), { error: 'daily-slot' });
  for (const e of s0.errands) for (let i = 0; i < e.need; i++) DONE[e.key](f.put, 'acct');
  // The records just made may pay Argents of their own (a writ's line), so the pay is read from the balance's rise.
  const start = Number(f.sql.prepare("SELECT COALESCE(SUM(balance), 0) AS b FROM marks WHERE account = 'acct'").get().b);
  const one = await dailyClaim(f.ctx, f.acct, ENV, { slot: 0 });
  assert.equal(one.paid, DAILY_ERRAND_PAY);
  assert.equal(one.bonus, 0);
  assert.equal(one.balance, start + DAILY_ERRAND_PAY);
  assert.deepEqual(await dailyClaim(f.ctx, f.acct, ENV, { slot: 0 }), { error: 'daily-paid' });
  await dailyClaim(f.ctx, f.acct, ENV, { slot: 1 });
  const last = await dailyClaim(f.ctx, f.acct, ENV, { slot: 2 });
  assert.equal(last.bonus, DAILY_ALL_PAY);
  assert.equal(last.balance, start + 3 * DAILY_ERRAND_PAY + DAILY_ALL_PAY);
  assert.equal(last.state.allPaid, true);
  const lines = f.sql.prepare("SELECT rid, amount FROM marks_ledger WHERE kind = 'daily' ORDER BY rid").all();
  assert.deepEqual(lines.map((l) => l.rid), [`daily:${DAY}:0`, `daily:${DAY}:1`, `daily:${DAY}:2`, `daily:${DAY}:all`]);
  // The next day starts over.
  const tomorrow = await dailyState({ ...f.ctx, nowS: NOW + 86400 }, f.acct, ENV);
  assert.ok(tomorrow.errands.every((e) => !e.paid && !e.done));
});

test('a guest sees the errands but is not paid, and Argents switched off hold the pay', async () => {
  const f = fixture();
  const s = await dailyState(f.ctx, f.guest, ENV);
  assert.equal(s.errands.length, DAILY_SLOTS);
  assert.equal(s.held, 'marks-need-account');
  assert.deepEqual(await dailyClaim(f.ctx, f.guest, ENV, { slot: 0 }), { error: 'marks-need-account' });
  assert.equal((await dailyState(f.ctx, f.acct, { MARKS_OPEN: 'off' })).held, 'marks-closed');
  assert.deepEqual(await dailyClaim(f.ctx, f.acct, { MARKS_OPEN: 'off' }, { slot: 0 }), { error: 'marks-closed' });
});

test('one swap a day, never of a paid errand', async () => {
  const f = fixture();
  const s0 = await dailyState(f.ctx, f.acct, ENV);
  for (let i = 0; i < s0.errands[0].need; i++) DONE[s0.errands[0].key](f.put, 'acct');
  await dailyClaim(f.ctx, f.acct, ENV, { slot: 0 });
  assert.deepEqual(await dailyReroll(f.ctx, f.acct, ENV, { slot: 0 }), { error: 'daily-paid' });
  const r = await dailyReroll(f.ctx, f.acct, ENV, { slot: 1 });
  assert.equal(r.ok, true);
  assert.notEqual(r.state.errands[1].key, s0.errands[1].key);
  assert.equal(r.state.rerolled, 1);
  assert.ok(r.state.errands.every((e) => e.swap === false));
  assert.deepEqual(await dailyReroll(f.ctx, f.acct, ENV, { slot: 2 }), { error: 'daily-rerolled' });
  // The swap is the account's: the same day reads the swapped errand again.
  assert.equal((await dailyState(f.ctx, f.acct, ENV)).errands[1].key, r.state.errands[1].key);
});

test('your road: a running chapter first, then the next Legend gate', () => {
  assert.match(yourRoadText({ legend: 2, xp: 0, running: ['LG03'] }), /chapter 3/);
  assert.match(yourRoadText({ legend: 0, xp: 0, running: [] }), /Renown 10/);
  assert.match(yourRoadText({ legend: 0, xp: legendGateXp(1), running: [] }), /chapter 1 is open/);
  assert.match(yourRoadText({ legend: 5, xp: legendGateXp(5), running: [] }), /chapter 6 opens with more Renown XP/);
  assert.match(yourRoadText({ legend: 10, xp: legendGateXp(10), running: [] }), /all ten/);
  assert.equal(yourRoadText({ legend: null, xp: 0, running: [] }), null);
});

test('Show on map: the nearest seen hall, the live star, or why there is none', async () => {
  const { errandSpot, hallTownsOf } = await import('../src/systems/dailyRoad/dailyRoadPins.js');
  const towns = hallTownsOf({ buildings: {
    '17:Daggerfall': { a: { factionId: 2005 }, b: { factionId: 2006 } },
    '20:Wayrest': { c: { factionId: 2005 } },
    '20:Ash Hollow': { d: { factionId: 0 } },
    'junk': { e: { factionId: 2005 } },
  } });
  assert.deepEqual(towns.map((x) => x.name).sort(), ['Daggerfall', 'Wayrest']);
  const pix = { Daggerfall: { x: 200, y: 150 }, Wayrest: { x: 800, y: 120 } };
  const pixelOf = (_r, n) => pix[n] ?? null;
  assert.equal(errandSpot('bounty', { here: { x: 780, y: 130 }, towns, pixelOf }).town, 'Wayrest');
  assert.equal(errandSpot('duty', { here: { x: 210, y: 150 }, towns, pixelOf }).town, 'Daggerfall');
  assert.equal(errandSpot('craftWrit', { here: { x: 780, y: 130 }, towns, pixelOf }).town, 'Daggerfall');
  assert.deepEqual(errandSpot('craftWrit', { here: null, towns: towns.filter((x) => x.name === 'Wayrest'), pixelOf }), { why: 'no-hall' });
  assert.deepEqual(errandSpot('engine', { here: null, towns, pixelOf, engines: [{ px: 5, py: 6 }] }), { x: 5, y: 6 });
  assert.deepEqual(errandSpot('engine', { here: null, towns, pixelOf }), { why: 'no-star' });
  for (const k of ['gather', 'shadow', 'motherlode', 'writ']) assert.deepEqual(errandSpot(k, { here: null, towns, pixelOf }), { why: 'nowhere' });
});
