// Phase 2, the fight verbs: chosen swing directions, the charged heavy swing, the dodge's cooldown and window, the
// fight state and its music link, and the procedural weapon pose.
import test from 'node:test';
import assert from 'node:assert/strict';
import { intentStrike, heavyStrike } from '../src/combat/swingIntent.js';
import { HEAVY, chargeLevel, heavyMult, heavyHoldS } from '../src/combat/heavySwing.js';
import { PlayerWeapon } from '../src/combat/playerWeapon.js';
import { DEFENCE } from '../src/combat/balance/defence.js';
import { dodgeIframes, dodgeReady, noteDodge, dodgeEvades, resetDodge, dodgeState } from '../src/combat/dodgeWindow.js';
import { noteFight, noteKill, combatEngaged, resetCombatState, COMBAT_STATE } from '../src/combat/combatState.js';
import { combatScoreFrame, COMBAT_SONGS } from '../src/audio/combatScore.js';
import { basicPose, PLAIN_SWING_SHARE } from '../src/combat/basicPose.js';
import { setPlayerDoor } from '../src/player/playerDoor.js';
import { createBench, hasArena2 } from './lib/bench.mjs';
import { tacticsNow } from '../src/ai/tacticsClock.js';

/** Step the weapon until its swing is over and it may swing again, without letting go of the button. */
function finishSwing(pw) {
  for (let i = 0; i < 400 && (pw.machine.state !== 'Idle' || pw.machine.now < pw.machine.cooldownUntil); i++) pw.update(0.02);
  assert.equal(pw.machine.state, 'Idle');
}

test('the movement keys choose the cut; no key alternates the side cuts, not chosen', () => {
  assert.deepEqual(intentStrike({ forwards: true }), { strike: 'StrikeDown', chosen: true });
  assert.deepEqual(intentStrike({ backwards: true }), { strike: 'StrikeUp', chosen: true });
  assert.deepEqual(intentStrike({ left: true }), { strike: 'StrikeLeft', chosen: true });
  assert.deepEqual(intentStrike({ right: true }), { strike: 'StrikeRight', chosen: true });
  assert.deepEqual(intentStrike({ forwards: true, left: true }), { strike: 'StrikeDownLeft', chosen: true });
  assert.deepEqual(intentStrike({ forwards: true, right: true }), { strike: 'StrikeDownRight', chosen: true });
  assert.deepEqual(intentStrike({ left: true, right: true }), { strike: 'StrikeRight', chosen: false }, 'opposed keys cancel');
  assert.deepEqual(intentStrike(null, 'StrikeRight'), { strike: 'StrikeLeft', chosen: false });
  assert.deepEqual(intentStrike(null, 'StrikeLeft'), { strike: 'StrikeRight', chosen: false });
  assert.equal(heavyStrike(null), 'StrikeDown');
  assert.equal(heavyStrike({ left: true }), 'StrikeLeft');
});

test('a click press swings the chosen cut and marks it chosen through a rig that answers "started"', () => {
  const pw = new PlayerWeapon();
  let started = null;
  const rig = (s) => { started = s; return pw.basicSwing(s) && 'started'; };
  pw.gesture(0, 0, true, 0.016, 1, { swingMode: 2, pressed: true, moveKeys: { forwards: true }, startMelee: rig });
  assert.equal(started, 'StrikeDown');
  assert.equal(pw.swingChosen, true, 'the FEEL-10 mark reaches the real rig path');
  pw.endLoadoutAttack(); pw.machine.cooldownUntil = -Infinity;
  pw.gesture(0, 0, false, 0.016, 1, { swingMode: 2, startMelee: rig });
  pw.gesture(0, 0, true, 0.016, 1, { swingMode: 2, pressed: true, moveKeys: null, startMelee: rig });
  assert.equal(pw.swingChosen, false, 'a keyless click swings with neutral mods');
});

/** Hold the button through idle frames for `seconds`, then release; returns what the release started. */
function chargeAndRelease(pw, seconds, moveKeys = null) {
  const started = [];
  const rig = (s) => { started.push({ s, heavy: pw._pendingHeavy }); return pw.basicSwing(s) && 'started'; };
  pw.gesture(0, 0, true, 0.016, 1, { swingMode: 1, pressed: true, startMelee: rig });
  finishSwing(pw);
  for (let t = 0; t < seconds; t += 0.05) pw.gesture(0, 0, true, 0.05, 1, { swingMode: 1, startMelee: rig });
  pw.gesture(0, 0, false, 0.016, 1, { swingMode: 1, moveKeys, startMelee: rig });
  return started;
}

test('holding after a swing charges; a release past the minimum swings heavy, an early release swings nothing', () => {
  const pw = new PlayerWeapon();
  const full = chargeAndRelease(pw, HEAVY.fullS + 0.1, { left: true });
  assert.equal(full.length, 2, 'the opening swing and the heavy one; holding no longer repeats');
  assert.equal(full[1].s, 'StrikeLeft');
  assert.equal(full[1].heavy, 1);
  assert.equal(pw.heavy, 1);
  assert.equal(pw.swingTempo, HEAVY.tempo, 'a heavy swing is slower');
  const early = chargeAndRelease(new PlayerWeapon(), HEAVY.minS - 0.15);
  assert.equal(early.length, 1, 'an early release swings nothing');
  assert.equal(chargeLevel(HEAVY.minS - 0.01), 0);
  assert.ok(heavyMult(1) > heavyMult(0) && heavyMult(0) > 1);
  assert.ok(heavyHoldS(1) > heavyHoldS(0));
});

test('Click or Hold (mode 2) repeats while held even with heavy swings on, and never charges', () => {
  const pw = new PlayerWeapon();
  const started = [];
  const rig = (s) => { started.push(s); return pw.basicSwing(s) && 'started'; };
  pw.gesture(0, 0, true, 0.016, 1, { swingMode: 2, pressed: true, chargeOn: true, startMelee: rig });
  for (let i = 0; i < 3; i++) {
    finishSwing(pw);
    pw.gesture(0, 0, true, 0.05, 1, { swingMode: 2, chargeOn: true, startMelee: rig });
  }
  assert.equal(started.length, 4, 'the press and three repeats');
  assert.equal(pw.charge, null);
  pw.gesture(0, 0, false, 0.016, 1, { swingMode: 2, chargeOn: true, startMelee: rig });
  assert.equal(started.length, 4, 'a release swings nothing');
});

test('with heavy swings off, mode 2 repeats while held as in classic', () => {
  const pw = new PlayerWeapon();
  const started = [];
  const rig = (s) => { started.push(s); return pw.basicSwing(s) && 'started'; };
  pw.gesture(0, 0, true, 0.016, 1, { swingMode: 2, pressed: true, chargeOn: false, startMelee: rig });
  finishSwing(pw);
  pw.gesture(0, 0, true, 0.05, 1, { swingMode: 2, chargeOn: false, startMelee: rig });
  assert.equal(started.length, 2);
  assert.equal(pw.charge, null);
});

test('the dodge: a cooldown, no cost, and a window that grows with its length', (t) => {
  resetDodge();
  setPlayerDoor({ foes: () => [], feet: () => null, say() {} });
  t.after(() => { setPlayerDoor(null); resetDodge(); resetCombatState(); });
  const D = DEFENCE.DODGE;
  assert.ok(dodgeIframes(2.4) > dodgeIframes(1.2), 'a longer dodge is untouchable for longer');
  assert.equal(dodgeIframes(100), D.iframeMaxS);
  const player = { isPlayer: true, fatigue: 50 };
  assert.equal(dodgeReady(100), true);
  noteDodge(1.2, 100);
  assert.equal(player.fatigue, 50, 'no cost');
  assert.equal(dodgeReady(100 + D.cooldownS - 0.01), false);
  assert.equal(dodgeReady(100 + D.cooldownS), true);
  assert.equal(dodgeEvades(player, 100 + dodgeIframes(1.2) - 0.01), true);
  assert.equal(dodgeEvades(player, 100 + dodgeIframes(1.2) + 0.01), false);
  assert.equal(dodgeEvades({ isPlayer: true, peer: true }, 100.01), false, 'only the local player');
  assert.equal(dodgeState().evaded, 1);
});

test('the fight state: on with a blow, off after calm; a kill with no foe near ends it sooner', (t) => {
  let foes = [{ entity: { health: 10 }, ai: { feet: [5, 0, 0] } }];
  setPlayerDoor({ foes: () => foes, feet: () => [0, 0, 0] });
  t.after(() => { setPlayerDoor(null); resetCombatState(); });
  resetCombatState();
  assert.equal(combatEngaged(10), false);
  noteFight(10);
  assert.equal(combatEngaged(10 + COMBAT_STATE.calmS - 0.1), true);
  assert.equal(combatEngaged(10 + COMBAT_STATE.calmS + 0.1), false);
  noteKill(50);
  assert.equal(combatEngaged(50 + COMBAT_STATE.calmAfterKillS + 0.1), true, 'a live foe near keeps the fight');
  foes = [];
  assert.equal(combatEngaged(50 + COMBAT_STATE.calmAfterKillS + 0.2), false, 'the last foe down ends it');
});

test('the fight music holds the chain while engaged and lets go once', () => {
  const calls = [];
  const music = { registerSong: (n) => calls.push(['reg', n]), playSong: (n) => calls.push(['play', n]), fadeOut: () => calls.push(['fade']) };
  assert.equal(combatScoreFrame(music, { engaged: false }), false);
  assert.equal(calls.length, 0);
  assert.equal(combatScoreFrame(music, { engaged: true, deep: true }), true);
  assert.deepEqual(calls.filter(([k]) => k === 'reg').map(([, n]) => n), [COMBAT_SONGS.open, COMBAT_SONGS.deep]);
  assert.deepEqual(calls.at(-1), ['play', COMBAT_SONGS.deep]);
  assert.equal(combatScoreFrame(music, { engaged: false }), false);
  assert.deepEqual(calls.at(-1), ['fade']);
  combatScoreFrame(music, { engaged: false });
  assert.equal(calls.filter(([k]) => k === 'fade').length, 1, 'fades once');
});

test('the weapon pose: a heavy swing moves more than a plain one; charging draws back', () => {
  const pw = new PlayerWeapon();
  assert.equal(basicPose(pw, { strength: 1, now: 0 }), null, 'at rest, nothing');
  pw.charge = { held: HEAVY.fullS / 2 };
  const drawn = basicPose(pw, { strength: 1, now: 1 });
  assert.ok(drawn.y < 0 && drawn.scale > 1, 'drawn up and closer');
  pw.charge = null;
  assert.equal(basicPose(pw, { strength: 1, now: 2 }), null, 'no pose at rest without a charge, guard or not');
  pw.charge = { held: HEAVY.fullS };
  assert.equal(basicPose(pw, { strength: 0, now: 3 }), null, 'Technique motion off: no pose');
  pw.charge = null;
  const swingPeak = (heavy) => {
    const w = new PlayerWeapon();
    w._pendingHeavy = heavy;
    w.basicSwing('StrikeDown');
    basicPose(w, { strength: 1, now: 0 });
    let most = 0;
    for (let at = 0; at < 0.6; at += 0.02) { const p = basicPose(w, { strength: 1, now: at }); if (p) most = Math.max(most, Math.abs(p.y)); }
    return most;
  };
  const plain = swingPeak(null), heavy = swingPeak(1);
  assert.ok(plain > 0 && heavy > plain, `${plain} < ${heavy}`);
  assert.ok(Math.abs(plain / heavy - PLAIN_SWING_SHARE) < 0.05);
});

test('a heavy swing lands harder than a plain one and holds the foe, through the real resolveHit', { skip: !hasArena2() && 'needs ARENA2' }, async () => {
  const b = await createBench({ preset: 'nord-warrior' });
  const strikeWith = (heavy) => {
    b.until(() => b.machine.state === 'Idle' && b.machine.now >= b.machine.cooldownUntil, 5);
    const rat = b.foe(0, { at: [0, 0, 1.4], health: 5000 });
    b.weapon._pendingHeavy = heavy;
    assert.ok(b.weapon.basicSwing('StrikeLeft'));
    b.weapon.swingChosen = false;
    b.until(() => b.blowLanded(), 3);
    const hits = b.strike({ rolls: () => 0 }).filter((h) => h.foe === rat);
    const out = { damage: hits[0]?.damage ?? 0, held: (rat.ai?.staggerUntil ?? 0) - tacticsNow() };
    rat.dead = true;
    return out;
  };
  const plain = strikeWith(null), heavy = strikeWith(1);
  assert.ok(plain.damage > 0);
  assert.equal(heavy.damage, Math.round(plain.damage * heavyMult(1)));
  assert.ok(heavy.held > plain.held, `the heavy blow holds the rat (${plain.held} vs ${heavy.held})`);
});
