import test from 'node:test';
import assert from 'node:assert/strict';
import {
  engineSiteId, engineLocalPhase, engineCircleLook, engineWordNow, engineSkyAt, engineWaveFoes, engineStandPlaces, engineTrackerModel,
  engineTimerRows, engineShiftOf, sendEngine, engineReady, enginePhaseName, ENGINE_ROSTERS, engineBand,
  EF_HERE_MS, EF_IN_RETRY_MS, EF_OMEN_K, EF_RING_DIM, EF_STREAK_MS,
} from '../src/systems/engineFall/engineFallClient.js';
import { createEngineWaves } from '../src/systems/engineFall/engineWaves.js';
import { engineTimes, EF_CIRCLE_R, EF_GATHER_MS, EF_BREAK_MS } from '../src/net/engineFall/engineFallLaw.js';
import { EF_PHASES } from '../src/net/engineFall/engineLedgerLaw.js';
import { WOD_SITE_RE, isStarSite, starSiteId } from '../src/world/wodShared.js';
import { ENEMY_BASICS } from '../src/characters/enemyBasics.js';
import { efFrame } from '../src/net/onlineFrames/cells.js';
import { eventTimerRows } from '../src/worldEvents/eventTimers.js';
import { contentOn } from '../src/mods/contentOff.js';

const N = 246_500;
const P = (name) => EF_PHASES.indexOf(name);

test('a fall\'s foe site travels in the foe stream and is never a Starfall star\'s', () => {
  const s = engineSiteId(N, 512, 300);
  assert.ok(WOD_SITE_RE.test(s));
  assert.ok(isStarSite(s));
  assert.notEqual(s, starSiteId(512, 300, N, 0));
  assert.notEqual(engineSiteId(N, 512, 300), engineSiteId(N + 1, 512, 300));
});

test('the circle is bright while it enrols, dim while shut, gone once decided', () => {
  const look = (p) => engineCircleLook(enginePhaseName(P(p)));
  for (const p of ['waiting', 'gather', 'break']) assert.deepEqual(look(p), { open: true, fade: 1 });
  for (const p of ['wave', 'boss']) assert.deepEqual(look(p), { open: false, fade: EF_RING_DIM });
  for (const p of ['held', 'lost', 'faded']) assert.equal(look(p).fade, 0);
  const T = engineTimes(N);
  assert.equal(engineLocalPhase(N, null, T.omenAt - 1), 'none');
  assert.equal(engineLocalPhase(N, null, T.omenAt), 'omen');
  assert.equal(engineLocalPhase(N, null, T.fallAt), 'waiting');
  assert.equal(engineLocalPhase(N, null, T.closeAt), 'faded');
  assert.equal(engineLocalPhase(N, { p: P('wave') }, T.closeAt + 5), 'wave');
});

test('the words: in once inside an open circle, here while in, out on leaving or dying, never in again', () => {
  const base = { phase: 'waiting', inside: false, held: false, near: true, alive: true, me: false, out: false, now: 100_000, inAt: -Infinity, hereAt: -Infinity };
  assert.equal(engineWordNow({ ...base, inside: true, held: true }), 'in');
  assert.equal(engineWordNow({ ...base, inside: true, held: true, inAt: 100_000 - EF_IN_RETRY_MS + 1, hereAt: 100_000 }), null);
  assert.equal(engineWordNow({ ...base, phase: 'break', inside: true, held: true }), 'in');
  // Shut mid-wave: no in; a watcher still says here to hear the fall's state
  assert.equal(engineWordNow({ ...base, phase: 'wave', inside: true, held: true }), 'here');
  assert.equal(engineWordNow({ ...base, phase: 'wave', inside: true, held: true, near: false }), null);
  // Out for this fall: never in again
  assert.equal(engineWordNow({ ...base, inside: true, held: true, out: true, hereAt: 100_000 }), null);
  // Enrolled
  const me = { ...base, phase: 'wave', me: true, inside: true, held: true };
  assert.equal(engineWordNow({ ...me, hereAt: 100_000 - EF_HERE_MS }), 'here');
  assert.equal(engineWordNow({ ...me, hereAt: 100_000 - EF_HERE_MS + 1 }), null);
  assert.equal(engineWordNow({ ...me, inside: false, held: true, hereAt: 100_000 }), null, 'a step on the line is not a leave');
  assert.equal(engineWordNow({ ...me, inside: false, held: false }), 'out');
  assert.equal(engineWordNow({ ...me, alive: false }), 'out');
  assert.equal(engineWordNow({ ...me, phase: 'held', inside: false, held: false }), null);
  // Before the fall nothing is said in the cell
  assert.equal(engineWordNow({ ...base, phase: 'omen', inside: true, held: true }), null);
});

test('the omen\'s streak creeps in, then plunges in its last seconds', () => {
  const T = engineTimes(N);
  assert.equal(engineSkyAt(N, T.omenAt - 1).sky, 'none');
  const a = engineSkyAt(N, T.omenAt + 60_000), b = engineSkyAt(N, T.fallAt - EF_STREAK_MS - 1);
  assert.equal(a.sky, 'omen');
  assert.ok(a.k > 0 && a.k < b.k && b.k <= EF_OMEN_K);
  const c = engineSkyAt(N, T.fallAt - 1000);
  assert.equal(c.sky, 'streak');
  assert.ok(c.k > EF_OMEN_K && c.k < 1);
  assert.deepEqual(engineSkyAt(N, T.fallAt), { sky: 'fallen', k: 1 });
});

test('a wave\'s roster is the fall\'s own roll, banded by level, and stands inside the circle', () => {
  assert.deepEqual(engineWaveFoes(N, 2, 7, 20), engineWaveFoes(N, 2, 7, 20));
  assert.equal(engineWaveFoes(N, 1, 5, 3).length, 5);
  assert.equal(engineWaveFoes(N, 1, 0, 3).length, 0);
  for (const band of Object.values(ENGINE_ROSTERS)) for (const wave of band) for (const t of wave) assert.ok(ENEMY_BASICS[t]?.maleTexture, `mobile ${t} stands`);
  assert.equal(engineBand(1), 1); assert.equal(engineBand(8), 2); assert.equal(engineBand(15), 3); assert.equal(engineBand(60), 3);
  for (const t of engineWaveFoes(N, 4, 12, 30)) assert.ok(ENGINE_ROSTERS[3][3].includes(t));
  const places = engineStandPlaces(N, 3, 9);
  assert.equal(places.length, 9);
  for (const [dx, dz] of places) assert.ok(Math.hypot(dx, dz) < EF_CIRCLE_R && Math.hypot(dx, dz) > 8);
});

test('the tracker says the phase, the wave, who is in and whether you are', () => {
  const T = engineTimes(N), site = { n: N, near: 'Daggerfall' };
  const st = (p, more = {}) => ({ k: 'st', n: N, px: 1, py: 1, p: P(p), at: T.fallAt + 1000, w: 0, wz: 0, lv: 12, kn: 0, nf: 2, me: 0, ow: 0, ...more });
  let m = engineTrackerModel(site, null, T.fallAt - 61_000);
  assert.match(m.phase, /1:01/);
  m = engineTrackerModel(site, null, T.fallAt + 5);
  assert.equal(m.near, 'Near Daggerfall');
  assert.ok(m.left && m.open && !m.fighters);
  m = engineTrackerModel(site, st('gather', { me: 1 }), T.fallAt + 1000 + EF_GATHER_MS - 30_000);
  assert.match(m.phase, /0:30/);
  assert.ok(m.me && m.you && m.fighters.includes('2'));
  m = engineTrackerModel(site, st('wave', { w: 2, wz: 9, kn: 4, lv: 23 }), T.fallAt + 90_000);
  assert.match(m.phase, /2.*4.*23/);
  assert.match(m.wave, /4.*9/);
  assert.ok(!m.open && m.you);
  const shut = m.you;
  m = engineTrackerModel(site, st('wave', { w: 2, wz: 9 }), T.fallAt + 90_000, { out: true });
  assert.notEqual(m.you, shut);
  m = engineTrackerModel(site, st('break', { w: 2 }), T.fallAt + 1000 + EF_BREAK_MS - 5000);
  assert.match(m.phase, /3.*0:05/);
  m = engineTrackerModel(site, st('held'), T.fallAt + 900_000, { cinders: 13 });
  assert.ok(m.held && !m.you && m.cinders.includes('13'));
});

test('the board names the fall once its site is known, keeps it live while it burns, then shows the next', () => {
  const T = engineTimes(N), site = { n: N, px: 400, py: 200, near: 'Wayrest' };
  let rows = engineTimerRows(T.omenAt + 1000, null, 'omen');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].where, null);
  assert.equal(rows[0].at, T.fallAt);
  rows = engineTimerRows(T.omenAt + 70_000, site, 'omen');
  assert.equal(rows[0].where, 'Near Wayrest');
  assert.equal(rows[0].px, 400);
  rows = engineTimerRows(T.fallAt + 1000, site, 'gather');
  assert.equal(rows[0].live, true);
  assert.equal(rows[0].until, T.closeAt);
  assert.equal(rows[1].id, `engine:${N + 1}`);
  rows = engineTimerRows(T.fallAt + 1000, site, 'held');
  assert.deepEqual(rows.map((r) => r.id), [`engine:${N + 1}`]);
  rows = engineTimerRows(T.closeAt + 60_000, site, 'wave');
  assert.equal(rows[0].live, true, 'a fight past the close stays on the board');
  // eventTimerRows keeps the rows only while the switch is on
  const kept = eventTimerRows({ now: T.fallAt + 1000, engine: engineTimerRows(T.fallAt + 1000, site, 'gather') }).filter((r) => r.kind === 'engine');
  assert.equal(kept.length, contentOn('engineFall') ? 2 : 0);
});

test('the dev shift is read only in a dev build', () => {
  assert.equal(engineShiftOf('?online&efShift=-3600000', true), -3_600_000);
  assert.equal(engineShiftOf('?online&efShift=-3600000', false), 0);
  assert.equal(engineShiftOf('?efShift=abc', true), 0);
  assert.equal(engineShiftOf('', true), 0);
});

function fakeSession({ room = 'world:5,5', engineOk = true, halo = null } = {}) {
  const sent = [];
  const ws = { send: (s) => sent.push(JSON.parse(s)) };
  const s = {
    room, engineOk, status: 'open', _ws: ws, _welcomed: new Set([ws]), stats: { sent: 0 }, _now: () => 1000, posed: 0,
    _mine: (cell) => cell === room, _haloFor: (cell) => (halo && halo.room === cell ? halo : undefined), _haloCurrent: () => { s.posed++; },
  };
  if (halo) s._welcomed.add(halo.ws);
  return { s, sent, ws };
}

test('ef words leave on the right socket, through the wire\'s law, and only to a relay that knows them', () => {
  const { s: hub, sent: hubSent } = fakeSession({ room: 'chat:world' });
  assert.ok(engineReady(hub));
  assert.ok(sendEngine(hub, { k: 'site?', n: N }));
  assert.ok(sendEngine(hub, { k: 'call', n: N, px: 12, py: 34 }));
  assert.deepEqual(hubSent, [{ t: 'ef', k: 'site?', n: N }, { t: 'ef', k: 'call', n: N, px: 12, py: 34 }]);
  assert.equal(sendEngine(hub, { k: 'call', n: N, px: 1200, py: 34 }), false, 'a word the wire refuses is never sent');
  const hsent = [];
  const halo = { room: 'world:6,5', status: 'open', ws: { send: (x) => hsent.push(JSON.parse(x)) } };
  const { s: cell, sent: cellSent } = fakeSession({ halo });
  assert.ok(sendEngine(cell, { k: 'in', n: N, px: 3, py: 4, lv: 12 }, 'world:5,5'));
  assert.equal(cellSent.length, 1);
  assert.ok(sendEngine(cell, { k: 'here', n: N, px: 3, py: 4 }, 'world:6,5'));
  assert.deepEqual(hsent, [{ t: 'ef', k: 'here', n: N, px: 3, py: 4 }]);
  assert.equal(cell.posed, 2, 'a cell word first brings the socket my pose');
  assert.equal(sendEngine(cell, { k: 'here', n: N, px: 3, py: 4 }, 'world:9,9'), false);
  const { s: old, sent: oldSent } = fakeSession({ engineOk: false });
  assert.equal(sendEngine(old, { k: 'here', n: N, px: 3, py: 4 }, 'world:5,5'), false);
  assert.equal(oldSent.length, 0);
  // The relay's bucket: a burst, then refused until it refills
  const { s: busy } = fakeSession();
  let ok = 0;
  for (let i = 0; i < 40; i++) if (sendEngine(busy, { k: 'here', n: N, px: 3, py: 4 }, 'world:5,5')) ok++;
  assert.equal(ok, 16);
});

test('ef frames in: the site from the hub alone, the fall\'s state from a cell alone', () => {
  const got = [];
  const s = { _deliver: (_k, fn) => fn(), onEngine: (w, room) => got.push([w.k, room]) };
  efFrame.call(s, { t: 'ef', k: 'site', n: N, px: 1, py: 2 }, 'chat:world');
  efFrame.call(s, { t: 'ef', k: 'site', n: N, px: 1, py: 2 }, 'world:1,1');
  const st = { t: 'ef', k: 'st', n: N, px: 1, py: 2, p: 1, at: 5, w: 0, wz: 0, lv: 3, kn: 0, nf: 1, me: 1, ow: 1 };
  efFrame.call(s, st, 'world:1,1');
  efFrame.call(s, st, 'chat:world');
  efFrame.call(s, { ...st, lv: 99 }, 'world:1,1');
  assert.deepEqual(got, [['site', 'chat:world'], ['st', 'world:1,1']]);
});

function fakeFoes() {
  const spawned = [];
  const foes = {
    foes: [],
    spawnFoe(career, pos, o) { const f = { mobileType: career, site: o.site, level: o.level, dead: false, puppet: null, ai: { feet: [...pos] }, batch: {} }; spawned.push(f); foes.foes.push(f); return Promise.resolve(f); },
    removeFoe(f) { foes.foes.splice(foes.foes.indexOf(f), 1); },
    reclaimSite() {},
  };
  return { foes, spawned, alive: () => foes.foes.filter((f) => !f.dead) };
}
const settle = () => new Promise((r) => setTimeout(r, 0));
function owner({ t0 = 0 } = {}) {
  const pool = fakeFoes(), said = [], clock = { t: t0 };
  // The relay's side, as the ledger law keeps it: `kn` is this wave's kills.
  const relay = { kn: 0 };
  const waves = createEngineWaves({ foes: pool.foes, now: () => clock.t, grantOk: () => true, standOn: () => ({ y: 0, hitDist: 0.2 }), camp: {},
    say: (w) => { said.push(w); if (w.k === 'kill') relay.kn++; return true; } });
  return { ...pool, said, clock, relay, waves };
}

test('the owner stands each wave at the fall\'s level from the relay\'s per-wave kills, says each kill once, and the clear', async () => {
  const O = owner(), site = engineSiteId(N, 1, 2), heart = [0, 0, 0];
  const st = (w, wz, lv) => ({ n: N, px: 1, py: 2, p: P('wave'), w, wz, kn: O.relay.kn, lv, me: 1, ow: 1 });
  const tick = (s, dt = 100) => { O.clock.t += dt; O.waves.tick(site, heart, s(), true); };
  // Wave 1: one kill already counted by a previous owner
  O.relay.kn = 1;
  tick(() => st(1, 5, 17));
  await settle();
  assert.equal(O.spawned.length, 4, 'wz less this wave\'s kills');
  assert.ok(O.spawned.every((f) => f.level === 17 && f.site === site));
  assert.ok(O.spawned.every((f) => f.batch.tint), 'star-touched');
  O.spawned[0].dead = true; O.spawned[1].dead = true;
  tick(() => st(1, 5, 17)); tick(() => st(1, 5, 17));
  assert.deepEqual(O.said, [{ k: 'kill', w: 1 }, { k: 'kill', w: 1 }]);
  // A foe that strays past the leash walks back in
  O.spawned[2].ai.feet = [EF_CIRCLE_R + 10, 0, 0];
  tick(() => st(1, 5, 17));
  assert.ok(O.spawned[2].ai.follow?.efLeash);
  O.spawned[2].ai.feet = [2, 0, 0];
  tick(() => st(1, 5, 17));
  assert.equal(O.spawned[2].ai.follow, null);
  O.spawned[2].dead = true; O.spawned[3].dead = true;
  tick(() => st(1, 5, 17), 2000);
  assert.deepEqual(O.said.slice(2), [{ k: 'kill', w: 1 }, { k: 'kill', w: 1 }, { k: 'clear', w: 1 }]);
  assert.equal(O.relay.kn, 5);
  tick(() => st(1, 5, 17), 2000);
  assert.equal(O.said.length, 5, 'the clear is said once');
  // Waves 2 and 3: the law starts each wave's count at 0, so each stands its full size
  for (const [w, wz] of [[2, 6], [3, 7]]) {
    O.relay.kn = 0;
    const before = O.spawned.length, saidBefore = O.said.length;
    tick(() => st(w, wz, 18));
    await settle();
    assert.equal(O.spawned.length - before, wz, `wave ${w} stands all ${wz}`);
    for (const f of O.spawned.slice(before)) f.dead = true;
    tick(() => st(w, wz, 18), 2000);
    assert.equal(O.relay.kn, wz);
    assert.deepEqual(O.said.slice(saidBefore).at(-1), { k: 'clear', w });
    assert.equal(O.said.slice(saidBefore).filter((x) => x.k === 'kill').length, wz);
  }
  // Handed on: the relay's `ow: 0` lets the live ones go at once
  O.relay.kn = 0;
  tick(() => st(4, 3, 18));
  await settle();
  assert.equal(O.alive().length, 3);
  O.waves.tick(site, heart, { ...st(4, 3, 18), ow: 0 }, false);
  assert.equal(O.alive().length, 0);
});

test('an owner taking over a wave whose every kill is counted says the clear at once', async () => {
  const O = owner(), site = engineSiteId(N, 1, 2);
  O.relay.kn = 5;
  O.waves.tick(site, [0, 0, 0], { n: N, px: 1, py: 2, p: P('wave'), w: 2, wz: 5, kn: 5, lv: 9, me: 1, ow: 1 }, true);
  await settle();
  assert.equal(O.spawned.length, 0);
  assert.deepEqual(O.said, [{ k: 'clear', w: 2 }]);
  O.clock.t += 6000;
  O.waves.tick(site, [0, 0, 0], { n: N, px: 1, py: 2, p: P('wave'), w: 2, wz: 5, kn: 5, lv: 9, me: 1, ow: 1 }, true);
  await settle();
  assert.equal(O.spawned.length, 0, 'nothing is stood again');
  assert.equal(O.said.length, 1);
});

test('a moment the owner cannot act pauses the wave; only a long one, or the relay, lets it go', async () => {
  const O = owner(), site = engineSiteId(N, 1, 2), heart = [0, 0, 0];
  const st = { n: N, px: 1, py: 2, p: P('wave'), w: 1, wz: 4, kn: 0, lv: 9, me: 1, ow: 1 };
  O.waves.tick(site, heart, st, true, true);
  await settle();
  assert.equal(O.alive().length, 4);
  // A reconnect: not able for 14 s, a foe dies meanwhile
  for (let i = 0; i < 14; i++) { O.clock.t += 1000; O.waves.tick(site, heart, st, true, false); }
  O.spawned[0].dead = true;
  O.clock.t += 500; O.waves.tick(site, heart, st, true, false);
  assert.equal(O.alive().length, 3, 'the wave is kept, nothing stood again');
  assert.equal(O.spawned.length, 4);
  // Back: the kill counted while away is said
  O.clock.t += 100; O.waves.tick(site, heart, st, true, true);
  assert.deepEqual(O.said, [{ k: 'kill', w: 1 }]);
  assert.equal(O.spawned.length, 4);
  // Away past EF_AWAY_MS: let go
  for (let i = 0; i < 16; i++) { O.clock.t += 1000; O.waves.tick(site, heart, st, true, false); }
  assert.equal(O.alive().length, 0);
  // Death or `out` (owner false) lets go at once
  const P2 = owner(), st2 = { ...st };
  P2.waves.tick(site, heart, st2, true, true);
  await settle();
  assert.equal(P2.alive().length, 4);
  P2.clock.t += 16; P2.waves.tick(site, heart, st2, false, true);
  assert.equal(P2.alive().length, 0);
});
