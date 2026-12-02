import test from 'node:test';
import assert from 'node:assert/strict';
import {
  engineSiteId, engineLocalPhase, engineCircleLook, engineWordNow, engineSkyAt, engineWaveFoes, engineStandPlaces, engineTrackerModel,
  engineTimerRows, engineShiftOf, sendEngine, engineReady, enginePhaseName, ENGINE_ROSTERS, engineBand, engineRejoins, engineOmenAsks,
  EF_HERE_MS, EF_IN_RETRY_MS, EF_OMEN_K, EF_RING_DIM, EF_STREAK_MS, EF_EDGE_GRACE_MS,
} from '../src/systems/engineFall/engineFallClient.js';
import { createEngineWaves, EF_LEASH_IN_M } from '../src/systems/engineFall/engineWaves.js';
import { EngineHeartPass } from '../src/render/engineHeartPass.js';
import { engineTimes, EF_CIRCLE_R, EF_GATHER_MS, EF_BREAK_MS } from '../src/net/engineFall/engineFallLaw.js';
import { EF_PHASES } from '../src/net/engineFall/engineLedgerLaw.js';
import { WOD_SITE_RE, isStarSite, starSiteId } from '../src/world/wodShared.js';
import { ENEMY_BASICS } from '../src/characters/enemyBasics.js';
import { efFrame } from '../src/net/onlineFrames/cells.js';
import { eventTimerRows } from '../src/worldEvents/eventTimers.js';
import { contentOn } from '../src/mods/contentOff.js';
import {
  engineBossLook, engineSlamAt, engineSlamPush, enginePushAt, engineThemeWanted, engineBossBarModel, engineLitNodes, engineSpotAt, sheetUv, createEngineBoss,
  EF_SKY_LIFT, EF_LOW_LIFT, EF_DROP_MS, EF_FOLD_MS, EF_FELL_MS, EF_THEME_M, EF_BAR_KEEP_MS,
} from '../src/systems/engineFall/engineBoss.js';
import { engineShardsTick, newShardJudge, engineShardQuads, EF_SHARD_GRACE_MS, EF_SAMPLE_GAP_MS } from '../src/systems/engineFall/engineShards.js';
import { engineHitWord, engineBossBoxes, engineBossMark, engineBossSpell, setEngineTarget, EF_HIT_MAX } from '../src/systems/engineFall/engineBossHits.js';
import { setPlayerAttackHook } from '../src/combat/formulas.js';
import { EF_BOSS_PHASES, EF_ARRIVE_MS, EF_HOP_MS } from '../src/net/engineFall/engineBossLaw.js';
import { shardsAt, dangersAt, castFireAt, castEndMs, nodeAt, EF_SHARD_R } from '../src/net/engineFall/enginePatterns.js';
import { ENGINE_FX_SHEETS } from '../src/systems/engineFall/engineFxSheets.js';
import { createEngineHeart } from '../src/systems/engineFall/engineHeartHost.js';
import { engineThemePlaying } from '../src/audio/engineAudio.js';
import { isMusicMuted } from '../src/audio/songPlayer.js';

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
  assert.equal(engineWordNow({ ...me, inside: false, held: false, edgeAt: 100_000 - EF_EDGE_GRACE_MS }), 'out');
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

// ---- Task 9: the Orrery Heart on screen ------------------------------------------------------------------------------

const BP = (name) => EF_BOSS_PHASES.indexOf(name);
const bossSt = (ph, o = {}) => ({ k: 'st', n: N, px: 1, py: 1, p: P('boss'), at: 0, w: 4, wz: 5, lv: 10, kn: 0, nf: 2, me: 1, ow: 0, bp: BP(ph), ba: 1000, hp: 900, mx: 1000, sky: 1, sp: 2, ha: 1000, ...o });

test('the Heart\'s look follows the relay\'s boss phase: arrival, sky, crash, ground hops, the fall', () => {
  assert.equal(engineBossLook(null, 0), null);
  assert.equal(engineBossLook({ k: 'st', p: P('wave') }, 0), null, 'no boss before the boss phase');
  // arrival: out of the crater, up, down onto the ground at the slam
  const a = bossSt('arrive');
  assert.ok(engineBossLook(a, 1000).lift < 0, 'it starts under the crater');
  assert.ok(engineBossLook(a, 1000 + EF_ARRIVE_MS * 0.55).lift > EF_SKY_LIFT, 'it bursts above the sky height');
  const slam = engineBossLook(a, 1000 + EF_ARRIVE_MS);
  assert.ok(Math.abs(slam.lift - EF_LOW_LIFT) < 1e-9);
  assert.equal(slam.landAt, 1000 + EF_ARRIVE_MS);
  assert.equal(engineSlamAt(a), 1000 + EF_ARRIVE_MS);
  assert.equal(engineSlamAt(bossSt('sky', { ba: 4000, sky: 1 })), 4000, 'the first sky starts on the slam');
  assert.equal(engineSlamAt(bossSt('sky', { sky: 2 })), null);
  // sky: out of reach, cage shut, rings upright, not hurt; a later sky rises from its ground spot
  const s1 = engineBossLook(bossSt('sky'), 1000 + 5000);
  assert.deepEqual([s1.x, s1.z, s1.lift, s1.cage, s1.flat, s1.hurt], [0, 0, EF_SKY_LIFT, 0, 0, false]);
  const s2 = engineBossLook(bossSt('sky', { sky: 2, sp: 1 }), 1000);
  assert.deepEqual([Math.round(s2.x), Math.round(s2.z)], [Math.round(engineSpotAt(1).x), Math.round(engineSpotAt(1).z)]);
  assert.equal(s2.lift, EF_LOW_LIFT);
  // crash: it falls, lands, lays its rings down and opens its cage; it can be hurt
  const c0 = engineBossLook(bossSt('crash'), 1000);
  assert.equal(c0.lift, EF_SKY_LIFT); assert.equal(c0.hurt, true); assert.equal(c0.cage, 0);
  const c1 = engineBossLook(bossSt('crash'), 1000 + EF_DROP_MS + 2000);
  assert.deepEqual([c1.lift, c1.flat, c1.cage, c1.landAt], [EF_LOW_LIFT, 1, 1, 1000 + EF_DROP_MS]);
  // ground: on its spot, cage open; the rings fold to a point before each hop and open after it
  const g = bossSt('ground', { sp: 3, ha: 10_000 });
  const mid = engineBossLook(g, 10_000 + EF_HOP_MS / 2);
  assert.deepEqual([mid.x, mid.z].map((v) => Math.round(v) + 0), [0, -10]);
  assert.deepEqual([mid.fold, mid.cage, mid.hurt], [1, 1, true]);
  assert.equal(engineBossLook(g, 10_000).fold, 0, 'it has just opened here');
  assert.equal(engineBossLook(g, 10_000 + EF_FOLD_MS).fold, 1);
  assert.ok(engineBossLook(g, 10_000 + EF_HOP_MS - EF_FOLD_MS / 2).fold < 1, 'folding before the hop');
  assert.equal(engineBossLook(g, 10_000 + EF_HOP_MS).fold, 0);
  // fallen: where it last stood, sinking and fading from the moment it was seen to fall
  const memo = {};
  engineBossLook(g, 12_000, memo);
  const f0 = engineBossLook(bossSt('fallen', { hp: 0 }), 20_000, memo);
  assert.equal(memo.fellAt, 20_000);
  assert.deepEqual([Math.round(f0.x) + 0, Math.round(f0.z), f0.alpha, f0.hurt], [0, -10, 1, false]);
  assert.equal(engineBossLook(bossSt('fallen', { hp: 0 }), 20_000 + EF_FELL_MS, memo).alpha, 0);
});

test('the slam pushes straight out to one metre inside the line, never out of the circle', () => {
  const R = EF_CIRCLE_R - 1;
  const p = engineSlamPush(3, 4);
  assert.ok(Math.abs(Math.hypot(p.x, p.z) - R) < 1e-9);
  assert.ok(Math.abs(p.x / p.z - 3 / 4) < 1e-9, 'straight out from the centre');
  assert.equal(engineSlamPush(R + 0.5, 0), null, 'already at the edge: no pull inward');
  const c = engineSlamPush(0, 0, R, Math.PI / 2);
  assert.ok(Math.abs(c.x - R) < 1e-9 && Math.abs(c.z) < 1e-9, 'on the centre: out along the yaw');
  assert.deepEqual(enginePushAt({ x: 1, z: 0 }, { x: R, z: 0 }, 0), { x: 1, z: 0 });
  assert.deepEqual(enginePushAt({ x: 1, z: 0 }, { x: R, z: 0 }, 1), { x: R, z: 0 });
  assert.ok(enginePushAt({ x: 1, z: 0 }, { x: R, z: 0 }, 0.5).x > 1 + (R - 1) / 2, 'fast out, slow in');
});

test('a shard you stand in hurts once; one you dodged does not; a watcher is never hurt', () => {
  const ring = { key: 'ring', at: 0, seed: 77, node: 0 };
  const T = castFireAt(ring) + 1200;
  const s = shardsAt(ring, T)[5];
  const me = { x: s.x, z: s.z, enrolled: true, alive: true };
  let J = newShardJudge();
  assert.equal(engineShardsTick([ring], T, me, J).hit, true, 'standing in it');
  assert.equal(engineShardsTick([ring], T + 16, me, J).hit, false, 'the same shard, the next frame: no second hit');
  // the same spot, not enrolled (a watcher) or dead: never hurt
  assert.equal(engineShardsTick([ring], T, { ...me, enrolled: false }, newShardJudge()).hit, false);
  assert.equal(engineShardsTick([ring], T, { ...me, alive: false }, newShardJudge()).hit, false);
  // dodged: a spot nothing touches at that moment
  let free = null;
  for (let x = -18; x <= 18 && !free; x += 0.5) for (let z = -18; z <= 18 && !free; z += 0.5) {
    if (dangersAt(ring, T).every((d) => Math.hypot(d.x - x, d.z - z) > d.r + 0.5)) free = { x, z };
  }
  assert.ok(free);
  assert.equal(engineShardsTick([ring], T, { ...free, enrolled: true, alive: true }, newShardJudge()).hit, false);
  // two shards touching at once are one hit (grace), and neither hurts later
  J = newShardJudge();
  const two = shardsAt(ring, castFireAt(ring) + 300).slice(5, 7);
  const between = { x: (two[0].x + two[1].x) / 2, z: (two[0].z + two[1].z) / 2, enrolled: true, alive: true };
  assert.ok(two.every((q) => Math.hypot(q.x - between.x, q.z - between.z) <= EF_SHARD_R), 'two shards close enough to touch at once');
  assert.equal(engineShardsTick([ring], castFireAt(ring) + 300, between, J).hit, true);
  assert.equal(J.spent.get(`ring:0:77:0`).ids.size, 2, 'both are spent');
  assert.equal(engineShardsTick([ring], castFireAt(ring) + 300 + EF_SHARD_GRACE_MS + 10, between, J).hit, false);
  // a long frame is judged in steps, so a shard does not slip through between two frames
  J = newShardJudge();
  engineShardsTick([ring], T - 120, { x: 50, z: 50, enrolled: true, alive: true }, J); // far away, to set the clock
  assert.equal(engineShardsTick([ring], T + 40, me, J).hit, true, 'the shard passed this spot inside the long frame');
  // past the gap (a stalled tab) only the frame's own moment counts
  J = newShardJudge();
  engineShardsTick([ring], T - EF_SAMPLE_GAP_MS - 400, { x: 50, z: 50, enrolled: true, alive: true }, J);
  assert.equal(engineShardsTick([ring], T + 400, me, J).hit, false);
});

test('a slam hurts once, inside its disc, only while it lands', () => {
  const slam = { key: 'slam', at: 0, seed: 3, node: 2, aim: { x: 5, z: -4 } };
  const hit = castFireAt(slam);
  const J = newShardJudge();
  assert.equal(engineShardsTick([slam], hit - 50, { x: 5, z: -4, enrolled: true, alive: true }, J).hit, false, 'the warning does not hurt');
  assert.equal(engineShardsTick([slam], hit + 10, { x: 5, z: -4, enrolled: true, alive: true }, J).hit, true);
  assert.equal(engineShardsTick([slam], hit + 40, { x: 5, z: -4, enrolled: true, alive: true }, J).hit, false);
  assert.equal(engineShardsTick([slam], hit + 10, { x: 12, z: -4, enrolled: true, alive: true }, newShardJudge()).hit, false, 'outside its disc');
});

test('every live shard and warning is drawn for anyone near, at chest height', () => {
  const lanes = { key: 'lanes', at: 0, seed: 9, node: 1 };
  const view = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const before = engineShardQuads([lanes], 100, [100, 50, 200], view, () => 50);
  assert.ok(before.length > 0 && before.every((q) => q.url.endsWith('warning.png')), 'the lanes are marked before they fire');
  const T = castFireAt(lanes) + 500;
  const quads = engineShardQuads([lanes], T, [100, 50, 200], view, () => 50);
  const shards = quads.filter((q) => q.url.endsWith('shard.png'));
  assert.equal(shards.length, shardsAt(lanes, T).length);
  assert.ok(shards.every((q) => Math.abs(q.c[1] - 51.3) < 1e-9));
  assert.equal(engineShardQuads([lanes], castEndMs(lanes) + 500, [100, 50, 200], view, () => 50).length, 0, 'gone once over');
  const d = ENGINE_FX_SHEETS.shard;
  assert.deepEqual(sheetUv(d, 0), [0, 0, 1 / d.cols, 1 / Math.ceil(d.frames / d.cols)]);
});

test('the theme plays from the slam until the fall is decided, within reach of the circle', () => {
  const a = bossSt('arrive'), slamAt = engineSlamAt(a);
  assert.equal(engineThemeWanted({ st: a, phase: 'boss', now: slamAt - 1, d: 10, slamAt }), false, 'not before the slam');
  assert.equal(engineThemeWanted({ st: a, phase: 'boss', now: slamAt, d: 10, slamAt }), true);
  for (const ph of ['sky', 'crash', 'ground']) assert.equal(engineThemeWanted({ st: bossSt(ph), phase: 'boss', now: 9e9, d: EF_THEME_M, slamAt: null }), true, ph);
  assert.equal(engineThemeWanted({ st: bossSt('sky'), phase: 'boss', now: 9e9, d: EF_THEME_M + 1, slamAt: null }), false, 'too far');
  assert.equal(engineThemeWanted({ st: bossSt('fallen'), phase: 'held', now: 9e9, d: 5, slamAt: null }), false, 'fallen');
  assert.equal(engineThemeWanted({ st: bossSt('ground'), phase: 'lost', now: 9e9, d: 5, slamAt: null }), false, 'lost');
});

test('the bar shows the relay\'s health, out of reach in the sky, and fades after the fall', () => {
  const sky = engineBossBarModel(bossSt('sky', { hp: 500 }), 0);
  assert.equal(sky.frac, 0.5); assert.equal(sky.warded, true); assert.deepEqual(sky.spent, [true, false]);
  const ground = engineBossBarModel(bossSt('ground', { hp: 300 }), 0);
  assert.equal(ground.warded, false); assert.deepEqual(ground.spent, [true, true]);
  const fell = engineBossBarModel(bossSt('fallen', { hp: 0 }), 1000, 1000);
  assert.equal(fell.fallen, true); assert.equal(fell.frac, 0);
  assert.equal(engineBossBarModel(bossSt('fallen', { hp: 0 }), 1000 + EF_BAR_KEEP_MS + 1, 1000), null);
  assert.equal(engineBossBarModel({ k: 'st', p: P('wave') }, 0), null);
});

test('a node lights from its cast\'s start until just after it fires', () => {
  const c = { key: 'spiral', at: 1000, seed: 1, node: 5 };
  assert.equal(engineLitNodes([c], 999)[5], false);
  assert.equal(engineLitNodes([c], 1000)[5], true);
  assert.equal(engineLitNodes([c], castFireAt(c) + 100)[5], true);
  assert.equal(engineLitNodes([c], castFireAt(c) + 400)[5], false);
  assert.ok(Math.abs(Math.hypot(nodeAt(5).x, nodeAt(5).z) - 2) < 1e-9);
});

test('blows reach the relay only while the host offers the Heart, as whole numbers the wire carries', () => {
  assert.equal(engineHitWord(0.4), 0);
  assert.equal(engineHitWord(12.6), 13);
  assert.equal(engineHitWord(1e9), EF_HIT_MAX);
  assert.equal(engineHitWord(NaN), 0);
  setEngineTarget(null);
  assert.equal(engineBossBoxes(null), null, 'nothing to meet');
  assert.equal(engineBossMark(), null);
  setEngineTarget({ body: () => ({ feet: [10, 0, 20], height: 3.4, radius: 1.4 }), land: () => true, share: () => 0.5, collider: () => null, audio: () => null, hitEffects: () => null });
  const boxes = engineBossBoxes([{ id: 'x' }]);
  assert.equal(boxes.length, 2);
  assert.deepEqual(boxes[1].box.c, [10, 1.7, 20]);
  assert.deepEqual(engineBossMark().feet, [10, 0, 20]);
  setEngineTarget(null);
});

test('a damage spell that lands on the Heart goes to the relay and shows its number', () => {
  const sent = [], shown = [];
  setEngineTarget({ body: () => ({ feet: [0, 0, 0], height: 3.4, radius: 1.4 }), land: (n) => { sent.push(n); return true; }, share: () => 0.9, collider: () => null, audio: () => null, hitEffects: () => null });
  setPlayerAttackHook((r) => shown.push(r));
  const bolt = { name: 'Bolt', element: 4, rangeType: 4, icon: 0, effects: [{ type: 4, subType: 0, chanceBase: 0, chanceMod: 0, chancePerLevel: 1, durationBase: 0, durationMod: 0, durationPerLevel: 1,
    magnitudeBaseLow: 20, magnitudeBaseHigh: 30, magnitudeLevelBase: 2, magnitudeLevelHigh: 3, magnitudePerLevel: 1 }] };
  try {
    for (let i = 0; i < 30; i++) engineBossSpell(bolt);
    assert.ok(sent.length > 0, 'some casts land (the rest are saved, as on any foe)');
    assert.equal(shown.length, sent.length, 'every landed cast shows a number');
    assert.ok(shown.every((r) => r.hit && r.damage >= 1));
  } finally { setPlayerAttackHook(null); setEngineTarget(null); }
});

test('the drawer lays out the Heart\'s layers for each phase, and its body only while it can be hurt', () => {
  const boss = createEngineBoss({ groundAt: () => 50 });
  const view = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], heart = [100, 50, 200];
  const names = (qs) => qs.map((q) => q.url.split('/').pop());
  const sky = boss.quads(bossSt('sky'), 6000, heart, view, [{ key: 'ring', at: 5800, seed: 1, node: 3 }]);
  assert.ok(['core.png', 'cage-closed.png', 'ring-a.png', 'ring-b.png'].every((n) => names(sky).includes(n)));
  const core = sky.find((q) => q.url.endsWith('core.png'));
  assert.deepEqual(core.c, [100, 50 + EF_SKY_LIFT, 200]);
  assert.equal(sky.filter((q) => q.url.endsWith('node-lit.png') && q.mode === 'add').length >= 2, true, 'the lit node, on its ring and where its shards leave');
  assert.equal(boss.body(bossSt('sky'), 6000, heart), null, 'out of reach');
  const crash = boss.quads(bossSt('crash'), 1000 + EF_DROP_MS + 500, heart, view, []);
  assert.ok(names(crash).includes('cage-open.png'));
  const ringA = crash.find((q) => q.url.endsWith('ring-a.png'));
  assert.ok(Math.abs(ringA.ay[1]) < 1e-9 && Math.abs(ringA.ax[1]) < 1e-9, 'the rings lie flat');
  assert.ok(names(crash).includes('slam.png'), 'the crash lands with a shockwave');
  assert.deepEqual(boss.body(bossSt('crash'), 1000 + EF_DROP_MS + 2000, heart).feet, [100, 50, 200]);
  const g = bossSt('ground', { sp: 0, ha: 20_000 });
  assert.equal(boss.quads(g, 20_000, heart, view, []).some((q) => q.url.endsWith('core.png')), false, 'folded to a point');
  assert.equal(boss.body(g, 20_000, heart), null, 'nothing to strike while folded');
  assert.deepEqual(boss.body(g, 23_000, heart).feet, [110, 50, 200]);
  const fell = boss.quads(bossSt('fallen', { hp: 0 }), 30_000, heart, view, []);
  assert.ok(names(fell).includes('core.png'), 'it still stands as it starts to cool');
  assert.ok(names(boss.quads(bossSt('fallen', { hp: 0 }), 30_400, heart, view, [])).includes('cinders.png'), 'the nodes cool into cinders');
  assert.equal(boss.body(bossSt('fallen', { hp: 0 }), 30_400, heart), null);
});

test('leaving the fall while the theme is still starting never lets it begin, and the game\'s music stays on', async () => {
  // a fake Web Audio whose resume waits until the test lets it go
  let release = () => {};
  const started = [];
  class FakeContext {
    constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; }
    resume() { return new Promise((r) => { release = () => { this.state = 'running'; r(); }; }); }
    decodeAudioData() { return Promise.resolve({ duration: 37 }); }
    createBufferSource() { return { connect() {}, start() { started.push(1); }, stop() {} }; }
    createGain() { return { connect() {}, gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime() {} } }; }
  }
  const was = { AudioContext: globalThis.AudioContext, fetch: globalThis.fetch };
  globalThis.AudioContext = /** @type {any} */ (FakeContext);
  globalThis.fetch = /** @type {any} */ (async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }));
  try {
    const heart = createEngineHeart({ renderer: null, groundAt: () => 0, audio: null, player: () => null, collider: () => null, hitEffects: () => null, session: () => null, hidden: () => false, now: () => 5000 });
    const site = { n: N, px: 1, py: 1, key: `${N}@1,1`, cell: 'x' };
    // the first sky: the slam has landed, the player stands near, so the theme is asked for
    heart.step({ t: 5000, site, st: bossSt('sky', { ba: 4000, sky: 1 }), phase: 'boss', casts: [], heart: [0, 0, 0], feet: [0, 0, 30], me: false, alive: true, yaw: 0 });
    await new Promise((r) => setTimeout(r, 0));
    heart.drop(); // the fall is left (switched off, the session lost) while resume() still waits
    release();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(engineThemePlaying(), false);
    assert.equal(started.length, 0, 'no loop began after the drop');
    assert.equal(isMusicMuted(), false, 'the game\'s music was never muted');
    heart.dispose();
  } finally {
    globalThis.AudioContext = was.AudioContext;
    globalThis.fetch = was.fetch;
  }
});

// ---- Final review fixes ----------------------------------------------------------------------------------------------

test('my receipt is heard from the hub as well as from the fall\'s cell', () => {
  const got = [];
  const s = { _deliver: (_k, fn) => fn(), onEngine: (w, room) => got.push([w.k, room]) };
  efFrame.call(s, { t: 'ef', k: 'rc', r: 'n1.abc.def' }, 'chat:world');
  efFrame.call(s, { t: 'ef', k: 'rc', r: 'n1.abc.def' }, 'world:1,1');
  efFrame.call(s, { t: 'ef', k: 'rc', r: 'j1.abc.def' }, 'chat:world');
  efFrame.call(s, { t: 'ef', k: 'rc', r: 'n1.abc.def' }, 'region:3');
  assert.deepEqual(got, [['rc', 'chat:world'], ['rc', 'world:1,1']]);
  // Heard at the hub's hello before the host hooked `onEngine`: held for it, once each
  const early = { _deliver: (_k, fn) => fn(), onEngine: null };
  efFrame.call(early, { t: 'ef', k: 'rc', r: 'n1.abc.def' }, 'chat:world');
  efFrame.call(early, { t: 'ef', k: 'rc', r: 'n1.abc.def' }, 'chat:world');
  efFrame.call(early, { t: 'ef', k: 'st', n: N, px: 1, py: 2, p: 1, at: 5, w: 0, wz: 0, lv: 3, kn: 0, nf: 1, me: 1, ow: 1 }, 'world:1,1');
  assert.deepEqual(early._efRcHeld, ['n1.abc.def']);
});

test('a step past the line is a leave only after the grace, and a death at once', () => {
  assert.equal(EF_EDGE_GRACE_MS, 3000);
  const me = { phase: 'wave', inside: false, held: false, near: true, alive: true, me: true, out: false, now: 100_000, inAt: -Infinity, hereAt: 100_000 };
  assert.equal(engineWordNow({ ...me, edgeAt: 100_000 }), null, 'just stepped out');
  assert.equal(engineWordNow({ ...me, edgeAt: 100_000 - EF_EDGE_GRACE_MS + 1 }), null);
  assert.equal(engineWordNow({ ...me, edgeAt: 100_000 - EF_EDGE_GRACE_MS + 1, hereAt: 100_000 - EF_HERE_MS }), 'here', 'still in while the grace runs');
  assert.equal(engineWordNow({ ...me, edgeAt: 100_000 - EF_EDGE_GRACE_MS }), 'out');
  assert.equal(engineWordNow({ ...me, edgeAt: NaN }), null, 'no edge time, no leave');
  assert.equal(engineWordNow({ ...me, edgeAt: 100_000, alive: false }), 'out');
});

test('the tracker warns at the edge while the grace runs', () => {
  const T = engineTimes(N), site = { n: N, near: 'Daggerfall' };
  const st = { k: 'st', n: N, px: 1, py: 1, p: P('wave'), at: T.fallAt + 1000, w: 1, wz: 5, kn: 0, nf: 2, lv: 12, me: 1, ow: 0 };
  const inside = engineTrackerModel(site, st, T.fallAt + 90_000);
  const edge = engineTrackerModel(site, st, T.fallAt + 90_000, { edge: 2100 });
  assert.ok(!inside.edge && edge.edge);
  assert.notEqual(edge.you, inside.you);
  assert.match(edge.you, /0:03/);
  // Only one who is in is warned
  assert.ok(!engineTrackerModel(site, { ...st, me: 0 }, T.fallAt + 90_000, { edge: 2100 }).edge);
});

test('before the first wave a step out is not for the fall', () => {
  for (const ph of ['waiting', 'gather']) assert.equal(engineRejoins(ph), true, ph);
  for (const ph of ['wave', 'break', 'boss', 'held', 'lost', 'faded', 'omen', 'none']) assert.equal(engineRejoins(ph), false, ph);
  // So one who stepped out of the gather says `in` again on stepping back
  const base = { phase: 'gather', inside: true, held: true, near: true, alive: true, me: false, out: !engineRejoins('gather'), now: 100_000, inAt: 90_000, hereAt: 90_000, edgeAt: NaN };
  assert.equal(engineWordNow(base), 'in');
});

test('the omen\'s words are asked for, indoors as out, from the omen until the site is known or the fall closes', () => {
  const T = engineTimes(N);
  assert.equal(engineOmenAsks(T, T.omenAt - 1, false), false);
  assert.equal(engineOmenAsks(T, T.omenAt, false), true);
  assert.equal(engineOmenAsks(T, T.fallAt, false), true);
  assert.equal(engineOmenAsks(T, T.omenAt + 1000, true), false, 'the site is known');
  assert.equal(engineOmenAsks(T, T.closeAt, false), false);
});

test('a wave foe is leashed before it reaches the line, so it and its loot stay inside', async () => {
  const O = owner(), site = engineSiteId(N, 1, 2), heart = [0, 0, 0];
  const st = { n: N, px: 1, py: 2, p: P('wave'), w: 1, wz: 2, kn: 0, lv: 9, me: 1, ow: 1 };
  O.waves.tick(site, heart, st, true);
  await settle();
  const [f] = O.spawned;
  assert.ok(EF_LEASH_IN_M > 0);
  f.ai.feet = [EF_CIRCLE_R - EF_LEASH_IN_M - 0.5, 0, 0];
  O.clock.t += 16; O.waves.tick(site, heart, st, true);
  assert.equal(f.ai.follow ?? null, null, 'well inside: free to chase');
  f.ai.feet = [EF_CIRCLE_R - EF_LEASH_IN_M + 0.5, 0, 0];
  O.clock.t += 16; O.waves.tick(site, heart, st, true);
  assert.ok(f.ai.follow?.efLeash, 'turned back before the line');
});

test('a wave foe removed without dying counts as dead, so the clear never stalls', async () => {
  const O = owner(), site = engineSiteId(N, 1, 2), heart = [0, 0, 0];
  const st = () => ({ n: N, px: 1, py: 2, p: P('wave'), w: 1, wz: 3, kn: O.relay.kn, lv: 9, me: 1, ow: 1 });
  O.waves.tick(site, heart, st(), true);
  await settle();
  assert.equal(O.spawned.length, 3);
  O.spawned[0].dead = true; O.spawned[1].dead = true;
  O.foes.removeFoe(O.spawned[2]); // lost to something else: a claim, a cull
  // A frame that cannot act does not count it yet
  O.clock.t += 100; O.waves.tick(site, heart, st(), true, false);
  assert.ok(!O.said.some((w) => w.k === 'clear'));
  O.clock.t += 100; O.waves.tick(site, heart, st(), true, true);
  O.clock.t += 2000; O.waves.tick(site, heart, st(), true, true);
  assert.deepEqual(O.said, [{ k: 'kill', w: 1 }, { k: 'kill', w: 1 }, { k: 'kill', w: 1 }, { k: 'clear', w: 1 }]);
});

test('a picture that loads after the Heart\'s pass is gone binds nothing', () => {
  const calls = [];
  const gl = new Proxy({}, { get: (_t, k) => (typeof k === 'string' && /^[A-Z_0-9]+$/.test(k) ? k : (...a) => { calls.push(k); return k === 'createTexture' ? { tex: 1 } : null; }) });
  const was = globalThis.Image;
  const imgs = [];
  globalThis.Image = class { constructor() { imgs.push(this); this.naturalWidth = 4; this.naturalHeight = 4; } };
  try {
    const pass = Object.assign(Object.create(EngineHeartPass.prototype), { gl, pics: new Map(), buf: {}, vao: {}, program: {} });
    const rec = pass.pic('heart.png');
    pass.dispose();
    calls.length = 0;
    imgs[0].onload();
    assert.deepEqual(calls, [], 'no texture is bound or filled after dispose');
    assert.equal(rec.ready, false);
    // A live pass still fills its picture
    const live = Object.assign(Object.create(EngineHeartPass.prototype), { gl, pics: new Map(), buf: {}, vao: {}, program: {} });
    const got = live.pic('heart.png');
    imgs[1].onload();
    assert.ok(calls.includes('texImage2D'));
    assert.equal(got.ready, true);
  } finally { globalThis.Image = was; }
});
