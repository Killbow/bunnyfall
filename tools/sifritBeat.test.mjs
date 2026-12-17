// E4 (renaissance FOES-06): Sifrit's director in step. Two clients in one process, each with its own local clock, its
// own player and its own copy of her (the owner's and a puppet), the beat crossing through its wire form with a delay.
// Every step both play must be the same mechanic, aimed at the same player, landing at the same shared time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSifritDirector } from '../src/systems/sifrit/sifritDirector.js';
import { beatWire, validBeat, beatTime, beatAgo, stepAims, BEAT_T_MOD, BEAT_FRESH_S } from '../src/systems/sifrit/sifritBeat.js';
import { resetBlows } from '../src/ai/foeBlows.js';
import { SIFRIT_ID, sifritHpFor } from '../src/systems/sifrit/sifritLaw.js';
import { validFoeRecord } from '../src/net/wire.js';

const DT = 0.05;
const SHARED0 = BEAT_T_MOD - 30000;   // the shared clock wraps on the wire during the fight

function client({ id, feet, owner, epoch, party, synced = true, roll = 0.3125, sees = false, hold = null }) {
  let t = epoch;
  const entity = { sifrit: true, health: 1000, maxHealth: 1000 };
  // As in her court: both copies are the layout's (no `puppet` mark); the host says which one another client runs, and
  // that copy's own senses see nobody (its owner's brain does).
  const boss = { mobileType: SIFRIT_ID, entity, ai: { feet: [0, 0, 0], target: owner || !synced || sees ? {} : null, inSight: owner || !synced || sees } };
  const hurts = [], seen = new Map(), withdrawn = { n: 0 };
  const d = createSifritDirector({ foes: () => [boss], feet: () => feet, hurt: (share) => hurts.push([t, share]), say: () => {}, now: () => t, rng: () => roll, runByAnother: (f) => f === boss && !owner,
    ...(synced ? { selfId: () => id, party: () => party(), sharedNow: () => sharedNow() } : {}) });
  let shared = SHARED0;
  const sharedNow = () => shared;
  return {
    id, boss, entity, hurts, seen, withdrawn, d,
    // One frame at shared time `s` (ms): this client's local (foes') clock is the shared one shifted by its own epoch,
    // and stands still while a window holds its foes.
    frame(s) {
      const dt = (s - shared) / 1000;
      if (!(hold && s >= SHARED0 + hold[0] * 1000 && s < SHARED0 + hold[1] * 1000)) t += dt;
      shared = s;
      d.frame('court');
      const now = new Set();
      const msOf = (z) => (z.landMs ?? Math.round((z.land - epoch) * 1000 + SHARED0));
      for (const z of d.timeline()) now.add(`${z.id}@${msOf(z)}`);
      for (const [k, z] of seen) if (!now.has(k) && z.landShared > s) { seen.delete(k); withdrawn.n++; }   // withdrawn before it landed
      for (const z of d.timeline()) { const k = `${z.id}@${msOf(z)}`; if (!seen.has(k)) seen.set(k, { ...z, landShared: msOf(z) }); }
    },
    local: () => t,
  };
}

function court({ seconds = 140, lagMs = 120, synced = true, joinAt = 0, stopAt = Infinity, bFeet = [-5, 0, 4], healthLagMs = 0, hitch = null, bSees = false, bHold = null } = {}) {
  resetBlows();
  const A = client({ id: 'pa', feet: [6, 0, 1], owner: true, epoch: 1000, party: () => [{ id: 'pb', feet: B.feetNow }], synced });
  const B = client({ id: 'pb', feet: bFeet, owner: false, epoch: 37.5, party: () => [{ id: 'pa', feet: [6, 0, 1] }], synced, roll: 0.75, sees: bSees, hold: bHold });
  B.feetNow = bFeet;
  A.boss.entity.maxHealth = B.boss.entity.maxHealth = 1000;
  const wire = [];
  for (let s = SHARED0; s < SHARED0 + seconds * 1000; s += DT * 1000) {
    const sm = s % BEAT_T_MOD;
    if (!hitch || s < SHARED0 + hitch[0] * 1000 || s >= SHARED0 + hitch[1] * 1000) A.frame(s);   // the owner's page may stall
    // the owner's record: the beat in its wire form, delivered `lagMs` later through the client's door (validFoeRecord)
    if (s < SHARED0 + stopAt * 1000 && A.entity.sifritBeat) wire.push([s + lagMs, beatWire(A.entity.sifritBeat)]);
    while (wire.length && wire[0][0] <= s) { const [, w] = wire.shift(); const b = validBeat(validFoeRecord({ i: 1, t: SIFRIT_ID, h: 100, sd: w })?.sd); if (b && s >= SHARED0 + joinAt * 1000) B.entity.sifritBeat = { ...b, heard: B.local() }; }
    if (s >= SHARED0 + joinAt * 1000) B.frame(s);
    if (s > SHARED0 + 70000) A.entity.health = 300;   // hurt, then Twisted Iron; her health reaches the follower's copy late
    if (s > SHARED0 + 70000 + healthLagMs) B.entity.health = 300;
    void sm;
  }
  return { A, B };
}
const steps = (c) => [...c.seen.values()].map((z) => `${z.id}|${z.shape}|${z.at.map((v) => v.toFixed(2))}|${z.yaw == null ? '-' : z.yaw.toFixed(3)}|${Math.round(z.landShared / 10)}`).sort();

test('the beat crosses the wire whole and the start reads back across the wrap', () => {
  const b = { n: 7, t: beatTime(BEAT_T_MOD + 1234), seed: 0xdeadbeef, flags: 3 };
  assert.deepEqual(validBeat(beatWire(b)), b);
  assert.equal(b.t, 1234);
  assert.deepEqual(validFoeRecord({ i: 3, t: SIFRIT_ID, sd: beatWire(b) }).sd, beatWire(b), 'the foe record keeps it');
  assert.equal(validFoeRecord({ i: 3, t: SIFRIT_ID, sd: [0, 0, 0, 9] }), null);
  for (const bad of [null, [1, 2, 3], [1, 2, 3, 4.5], [-1, 0, 0, 0], [0, BEAT_T_MOD, 0, 0], [0, 0, 2 ** 32, 0], [0, 0, 0, 4], ['1', 0, 0, 0]]) assert.equal(validBeat(bad), null, JSON.stringify(bad));
  assert.ok(Math.abs(beatAgo(BEAT_T_MOD - 500, BEAT_T_MOD + 1500) - 2) < 1e-9, 'two seconds ago, across the wrap');
  assert.ok(Math.abs(beatAgo(1000, 500) + 0.5) < 1e-9, 'half a second from now');
});

test('the focus is drawn from the court in one order, whoever builds it', () => {
  const pa = { id: 'pa', feet: [1, 0, 1] }, pb = { id: 'pb', feet: [2, 0, 2] }, pc = { id: 'pc', feet: [3, 0, 3] };
  for (let n = 0; n < 20; n++) {
    const x = stepAims([pa, pb, pc], 99, n), y = stepAims([pc, pa, pb], 99, n);
    assert.equal(x.focus.id, y.focus.id);
    assert.deepEqual(x.others.map((p) => p.id), y.others.map((p) => p.id));
  }
  const focuses = new Set(Array.from({ length: 40 }, (_, n) => stepAims([pa, pb, pc], 7, n).focus.id));
  assert.equal(focuses.size, 3, 'every player is a focus in turn');
});

test('two clients play the same fight: each step\'s zones, aims and landings agree', () => {
  const { A, B } = court();
  const a = steps(A), b = steps(B);
  assert.ok(a.length > 40, `a long fight (${a.length} zones)`);
  assert.deepEqual(b, a);
  assert.ok(a.some((z) => z.startsWith('iron|')), 'Twisted Iron came, on both');
  assert.ok(a.some((z) => z.startsWith('spray1|')), 'Demon Spray marks the other player too');
});

test('without the beat each client plays its own copy, and they differ', () => {
  const { A, B } = court({ synced: false });
  assert.notDeepEqual(steps(B), steps(A));
});

test('a player who arrives mid-fight joins the step in play, and nothing landed before they came is judged', () => {
  // Arrive between a Savage Tendrils' first landing (the tendril) and its second (the donut or the line).
  const ref = [...court({ seconds: 60 }).A.seen.values()];
  const tendril = ref.find((z) => z.id === 'tendril'), second = ref.find((z) => (z.id === 'donut' || z.id === 'line') && z.landShared > tendril.landShared);
  const joinAt = ((tendril.landShared + second.landShared) / 2 - SHARED0) / 1000;
  const { A, B } = court({ seconds: 90, joinAt, bFeet: [tendril.at[0], 0, tendril.at[1]] });   // standing where it fell
  const from = SHARED0 + joinAt * 1000;
  const mine = steps(B), theirs = steps(A).filter((k) => mine.includes(k) || Number(k.split('|').pop()) * 10 > from);
  assert.deepEqual(mine, theirs, 'from the step in play on, the same zones');
  assert.ok(![...B.seen.values()].some((z) => z.id === 'tendril' && Math.abs(z.landShared - tendril.landShared) < 1 && !z.skipped), 'the tendril had landed before they came: never judged');
  assert.ok(mine.some((k) => k.startsWith(`${second.id}|`)), 'the rest of that step is played');
  assert.ok(B.hurts.every(([t]) => t >= 37.5 + joinAt + 0.2), `no damage from before they came: ${JSON.stringify(B.hurts.slice(0, 2))}`);
});

test('when the owner goes quiet, the follower carries on with the same steps at the same times', () => {
  const full = court({ seconds: 80 }), cut = court({ seconds: 80, stopAt: 40 });
  const after = (c) => steps(c).filter((k) => Number(k.split('|').pop()) * 10 >= SHARED0 + 42000);
  assert.ok(after(full.A).length > 5);
  assert.deepEqual(after(cut.B), after(full.A));
});

test('the follower takes the owner\'s word on Twisted Iron while its own view of her health lags', () => {
  const { A, B } = court({ seconds: 90, healthLagMs: 30000 });
  assert.ok(steps(A).some((k) => k.startsWith('iron|')));
  assert.deepEqual(steps(B), steps(A));
  assert.equal(B.withdrawn.n, 0, 'the owner\'s word came within the grace: nothing of its own was shown and withdrawn');
});

test('a follower that has heard no beat waits for the owner before playing its own copy', () => {
  // It sees her 1.3 s after the owner does; the owner's first beat reaches it 5 s late.
  const { A, B } = court({ seconds: 30, lagMs: 5000, joinAt: 1.3, bSees: true });   // a copy whose own senses see players
  const theirs = steps(A);
  assert.ok(steps(B).length > 0);
  for (const k of steps(B)) assert.ok(theirs.includes(k), `a step of its own: ${k}`);
});

test('only the client that runs her sizes her health to the court', () => {
  const sized = (another) => {
    const boss = { mobileType: SIFRIT_ID, entity: { sifrit: true, health: 500, maxHealth: 1000 }, ai: { feet: [0, 0, 0], target: {}, inSight: true } };
    createSifritDirector({ foes: () => [boss], feet: () => [3, 0, 0], peers: () => [[4, 0, 0]], hurt: () => {}, say: () => {}, now: () => 0, runByAnother: () => another }).frame('court');
    return boss.entity.maxHealth;
  };
  assert.equal(sized(true), 1000, 'a copy another client runs keeps the health its stream says');
  assert.equal(sized(false), sifritHpFor(2), 'the runner sizes her for two');
});

test('when the owner\'s page stalls past a step\'s time, both still play it from its due time', () => {
  // Her fourth step (a Void) is due 27.12 s in; the owner's page stalls from 26.9 s to 31 s, so the follower plays it
  // from its own copy at its due time, and the owner, back, begins it at that same time.
  const { A, B } = court({ seconds: 70, hitch: [26.9, 31] });
  assert.deepEqual(steps(B), steps(A));
});

test('a step the follower chose while the owner was quiet is replaced by the owner\'s when they differ', () => {
  // Her health falls below the Iron mark at 70 s on the owner's copy and only at 100 s on the follower's. Her ninth step is
  // due 74.56 s in; the owner's page stalls across it, so the follower plays a step of its own (no Iron, at the calm
  // pace), then hears the owner's Twisted Iron before anything of its own has landed.
  const { A, B } = court({ seconds: 100, healthLagMs: 30000, hitch: [74.3, 76.1] });
  assert.ok(steps(A).some((k) => k.startsWith('iron|')));
  assert.deepEqual(steps(B), steps(A));
});

test('after the owner\'s Twisted Iron, a follower carrying on alone never plays a second one', () => {
  const full = court({ seconds: 130 }), cut = court({ seconds: 130, stopAt: 82 });
  const after = (c) => steps(c).filter((k) => Number(k.split('|').pop()) * 10 >= SHARED0 + 84000);
  assert.ok(steps(full.A).filter((k) => k.startsWith('iron|')).length === 1);
  assert.ok(after(full.A).length > 5);
  assert.deepEqual(after(cut.B), after(full.A));
});

test('a window that holds one player\'s foes does not pause the court\'s fight for that player', () => {
  const { A, B } = court({ seconds: 70, bHold: [20, 26] });
  assert.deepEqual(steps(B), steps(A));
});

test('a page that hears the relay\'s clock mid-fight begins afresh on it, not through a run of steps long past', () => {
  let t = 5, shared = null;
  const boss = { mobileType: SIFRIT_ID, entity: { sifrit: true, health: 1000, maxHealth: 1000 }, ai: { feet: [0, 0, 0], target: {}, inSight: true } };
  const d = createSifritDirector({ foes: () => [boss], feet: () => [3, 0, 0], hurt: () => {}, say: () => {}, now: () => t, rng: () => 0.5, runByAnother: () => false, sharedNow: () => shared });
  let afterSwitch = 0;
  for (let k = 0; k < 600; k++) {
    t += 0.05;
    if (k === 300) shared = 1.7e12;   // the clock heard, 15 s in
    if (shared != null) shared += 50;
    d.frame('court');
    if (shared != null) afterSwitch += d.timeline().filter((z) => !z.skipped).length;
  }
  assert.ok(afterSwitch > 0, 'her fight goes on, from a fresh start on the shared clock');
});
