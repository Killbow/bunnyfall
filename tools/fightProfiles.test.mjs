// E6 (renaissance): fight profiles by creature id. The table covers every creature that throws blows, the door keeps
// kit files and bosses to their own rules, and in the duel harness (tools/tellDuel.mjs --profiles, a small sample)
// each archetype leads the six on its own signature, which the same fights without profiles do not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { measureProfiles } from './tellDuel.mjs';
import { ARCHETYPES, PROFILE_OF, profileOf } from '../src/bestiary/profiles.js';
import { profileFor, profileBreaks, afterBlow, holdsBlow, offFacing, ROSTER_KEEP_S, setProfilesOn } from '../src/ai/profileTactics.js';
import { blowCooldown } from '../src/ai/tells.js';
import { STANCES } from '../src/bestiary/bestiaryLaw.js';
import { stanceTarget } from '../src/bestiary/stances.js';
import { BLOW_FAMILY, BLOW_EXEMPT } from '../src/ai/blowShapes.js';
import { DEX_ENEMY_NAME_TEXT } from '../src/mods/enemyExpansion/dexNames.js';
import { MOBILE_TYPES } from '../src/characters/mobileTypes.js';
import { tacticsStep, setTacticsClock, resetTactics, noteLocalPlayer } from '../src/ai/tactics.js';
import { contentOn } from '../src/mods/contentOff.js';
import { resetBlows } from '../src/ai/foeBlows.js';
import { setPref } from '../src/ui/uiPrefs.js';

test('every creature that throws blows, every class and every Enemy Expansion id has an archetype', () => {
  const classes = Object.values(MOBILE_TYPES).filter((id) => id >= 128 && id <= 146);
  const want = [...BLOW_FAMILY.keys(), ...classes, ...Object.keys(DEX_ENEMY_NAME_TEXT).map(Number)];
  for (const id of want) if (!BLOW_EXEMPT.has(id)) assert.ok(profileOf(id), `no profile for ${id}`);
  assert.equal(profileOf(39), null, 'the Horse is never hostile');
  for (const a of PROFILE_OF.values()) assert.ok(ARCHETYPES[a], a);
  for (const a of Object.values(ARCHETYPES)) assert.ok(STANCES.includes(a.stance), a.name);
  assert.equal(new Set(PROFILE_OF.values()).size, 6);
});

test('a kit file, Sifrit, a staff boss, a revenant and an arena bout keep their own rules', () => {
  assert.equal(profileFor({ mobileType: 7 })?.name, 'duelist');
  for (const extra of [{ sifrit: true }, { staffBoss: true }, { revenant: { rank: 1 } }, { bout: { id: 1 } }]) assert.equal(profileFor({ mobileType: 7, ...extra }), null);
  assert.equal(profileFor({ mobileType: 3144 }), null, 'a kit id has no profile');
});

test('stalks works round toward the target\'s back, the short way', () => {
  const at = stanceTarget({ fight: { stance: 'stalks' } }, { feet: [2.6, 0, 0] }, { target: [0, 0, 0], targetFwd: [0, 0, 1], now: 0 });
  assert.ok(at[2] < 0 && at[0] > 0, `toward the back on the side it stands, got ${at}`);
  assert.ok(Math.abs(Math.hypot(at[0], at[2]) - 2.6) < 1e-9);
  const behind = stanceTarget({ fight: { stance: 'stalks' } }, { feet: [0, 0, -2.6] }, { target: [0, 0, 0], targetFwd: [0, 0, 1], now: 0 });
  assert.ok(Math.abs(behind[0]) < 1e-9 && behind[2] < 0, 'already behind: it stays');
});

test('a pack breaks at half its number down, a swarm only when one is left', () => {
  const run = (mobileType, n, down) => {
    const board = {}, ents = Array.from({ length: n }, (_, i) => ({ mobileType, health: i < down ? 0 : 10 })), ais = ents.map(() => ({}));
    ents.forEach((ent, i) => profileBreaks(ais[i], board, ent, 0));
    return profileBreaks(ais[n - 1], board, ents[n - 1], 1);
  };
  assert.equal(run(MOBILE_TYPES.GrizzlyBear, 4, 1), false);
  assert.equal(run(MOBILE_TYPES.GrizzlyBear, 4, 2), true);
  assert.equal(run(MOBILE_TYPES.Rat, 5, 3), false);
  assert.equal(run(MOBILE_TYPES.Rat, 5, 4), true);
  assert.equal(run(MOBILE_TYPES.Rat, 2, 1), false, 'two rats are not a swarm');
  assert.equal(run(MOBILE_TYPES.Orc, 4, 3), false, 'a duelist never breaks');
  const board = {}, gone = { mobileType: MOBILE_TYPES.GrizzlyBear, health: 0 }, me = { mobileType: MOBILE_TYPES.GrizzlyBear, health: 9 };
  profileBreaks({}, board, gone, 0);
  assert.equal(profileBreaks({ me: 1 }, board, me, ROSTER_KEEP_S + 1), false, 'the fallen are forgotten after a while');
});

test('after its blow a brute stands, a stalker backs off, a duelist goes on; a stalker waits for a back', () => {
  const T = { RECOVER_HOP: 0.4, BACKOFF: 2 };
  const s = {};
  assert.equal(afterBlow(s, { mobileType: MOBILE_TYPES.OrcWarlord }, 10, T, () => 0.5), true);
  assert.deepEqual([s.state, s.until, s.backUntil], ['recover', 11.5, 10]);
  assert.equal(afterBlow(s, { mobileType: MOBILE_TYPES.Nymph }, 10, T), true);
  assert.deepEqual([s.state, s.until, s.backUntil], ['backoff', 12, 12]);
  assert.equal(afterBlow({}, { mobileType: MOBILE_TYPES.Orc }, 10, T), false);
  const w = {}, nymph = { mobileType: MOBILE_TYPES.Nymph }, bear = { mobileType: MOBILE_TYPES.GrizzlyBear };
  assert.equal(holdsBlow(w, nymph, 0, 30, false), true);
  assert.equal(holdsBlow(w, nymph, 2.9, 90, false), true, 'beside is not behind');
  assert.equal(holdsBlow(w, nymph, 3, 30, false), false, 'its patience runs out');
  assert.equal(holdsBlow({}, nymph, 0, 120, false), false, 'a turned back: it strikes');
  assert.equal(holdsBlow({}, nymph, 0, null, false), false, 'no facing known (a peer): it strikes');
  assert.equal(holdsBlow({}, bear, 0, 30, true), true, 'a pack hunter with its pack waits for a side');
  assert.equal(holdsBlow({}, bear, 0, 70, true), false);
  assert.equal(holdsBlow({}, bear, 0, 30, false), false, 'alone it just bites');
  assert.equal(holdsBlow({}, { mobileType: MOBILE_TYPES.Orc }, 0, 0, true), false);
  assert.ok(Math.abs(offFacing([0, 0, -2], [0, 0, 0], [0, 0, 1]) - 180) < 1e-9);
  assert.ok(Math.abs(offFacing([2, 0, 0], [0, 0, 0], [0, 0, 1]) - 90) < 1e-9);
});

test('in the duel harness each archetype leads on its signature, and without profiles they do not', () => {
  const on = measureProfiles({ fights: 6, seconds: 40 });
  for (const [k, v] of Object.entries(on.verdict)) assert.ok(v.held, `${k} ${JSON.stringify(v)}`);
  const off = measureProfiles({ fights: 6, seconds: 40, profiles: false });
  // with enemies fleeing switched off, nobody breaks with or without profiles, so morale tells them apart no more
  for (const [k, v] of Object.entries(off.verdict)) if (k !== 'MORALE' || contentOn('enemiesFlee')) assert.equal(v.held, false, `${k} ${JSON.stringify(v)}`);
  const brute = (r) => r.rows.find((x) => x.arch === 'brute');
  assert.ok(brute(on).wind >= brute(off).wind * 1.1, `a brute winds up slower: ${brute(on).wind} against ${brute(off).wind}`);
});

test('an archetype\'s cadence scales its cooldown between blows', () => {
  const cool = (mobileType) => blowCooldown({ mobileType }, 0.5);
  setProfilesOn(false);
  const classic = cool(MOBILE_TYPES.OrcWarlord);
  setProfilesOn(true);
  assert.equal(cool(MOBILE_TYPES.OrcWarlord), classic * ARCHETYPES.brute.cadence);
  assert.equal(cool(MOBILE_TYPES.Orc), classic * ARCHETYPES.duelist.cadence);
  assert.equal(cool(MOBILE_TYPES.Rat), classic * ARCHETYPES.swarm.cadence);
});

// The brain itself (ai/tactics.js), stepped on a fake clock with a scripted roll: the hooks the harness cannot reach.
function brain(t, mobileType, { z = -2, health = 100, roll = 0.99 } = {}) {
  setPref('enhancedAI', true);
  let now = 0;
  setTacticsClock(() => now);
  resetTactics(); resetBlows();
  noteLocalPlayer([0, 0, 0], [0, 0, 1]);
  t.mock.method(Math, 'random', () => roll);
  t.after(() => { resetTactics(); resetBlows(); setTacticsClock(null); });
  const entity = { mobileType, team: 'Monster', health, maxHealth: 100, level: 12 };
  const ai = { feet: [0, 0, z], yaw: 0, height: 1.8, _dist: Math.abs(z), collider: { raycast(o, d) { return d[1] < 0 ? o[1] : Infinity; } },
    speed: 3, isHostile: true, canAct: true, inSight: true, detected: true, predictedTargetPos: [0, 0, 0], stopDistance: 2.25,
    vitals: () => entity, fled: null, flee(from, seconds) { this.fled = seconds; } };
  // Stepped every 0.05 s up to `to`: a brain not stepped for BLOW_STALE drops its wind-up.
  const step = (to) => { let r; do { now = Math.min(to, now + 0.05); r = tacticsStep(ai, -ai.feet[0], -ai.feet[2]); } while (now < to); return r; };
  return { ai, entity, step };
}

test('hurt alone, a duelist backs off and a brute does not', (t) => {
  for (const [type, want] of [[MOBILE_TYPES.Orc, 'backoff'], [MOBILE_TYPES.OrcWarlord, 'engage']]) {
    const r = brain(t, type);
    r.step(0); r.entity.health = 70; r.step(0.5);
    assert.equal(r.ai._tac.state, want, `type ${type}`);
  }
});

test('a caster alone and nearly dead fights on: enemies fleeing is switched off (mods/contentOff.js)', (t) => {
  assert.equal(contentOn('enemiesFlee'), false);
  const r = brain(t, MOBILE_TYPES.OrcShaman, { health: 5 });
  r.step(0);
  assert.equal(r.ai.fled, null);
});

test('a brute whose blow lands, or misses and is punished, then stands still for its recovery', (t) => {
  const r = brain(t, MOBILE_TYPES.OrcWarlord, { roll: 0 });
  r.step(0);
  const b = r.ai._tac.blow;
  assert.ok(b, 'a wind-up');
  r.step(b.land + 0.01);
  assert.equal(r.ai._tac.state, 'recover', 'landed: it stands');
  assert.ok(r.ai._tac.until - (b.land + 0.01) >= ARCHETYPES.brute.recover[0] - 1e-9);
  const m = brain(t, MOBILE_TYPES.OrcWarlord, { roll: 0 });
  m.step(0);
  const miss = m.ai._tac.blow;
  noteLocalPlayer([6, 0, 6], [0, 0, 1]);
  m.step(miss.land + 0.01);
  assert.equal(m.ai._tac.state, 'overreach');
  const end = m.ai._tac.until + 0.01;
  m.step(end);
  assert.equal(m.ai._tac.state, 'recover');
  assert.ok(Math.abs(m.ai._tac.backUntil - end) < 1e-9, 'no hop back');
  assert.ok(m.ai._tac.until - end >= ARCHETYPES.brute.recover[0] - 1e-9);
});
