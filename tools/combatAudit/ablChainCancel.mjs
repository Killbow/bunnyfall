// ABL-04 probe: an ability pressed while another is under way must wait out the first one's active time and recovery
// (fix plan R6.1: rig.js requestHotbarAbility queues the press, the engine refuses to replace a released cast). Each row
// presses the second ability as soon as the first has landed `n` beats and compares when its first beat lands with
// the first ability's own lock plus the second's first-beat time (naive = no cancel). `cancel` is how much earlier
// than naive the second beat lands; > one frame (8 ms) is a recovery cancel. Run: node tools/combatAudit/ablChainCancel.mjs
import { makeHero, makeWeapon, timeAbility, timeChain } from './ablRig.mjs';
const hero = makeHero({ rank: 100 });
const ls = makeWeapon(120);
const FRAME = 1.5 / 120; // the harness notices a free rig one frame late
const rows = [];
const row = (name, solo, ch, firstHit) => {
  const naive = solo.lockS + firstHit;
  const cancel = naive - ch.secondHitAt;
  rows.push({ name, cancel });
  console.log(name, JSON.stringify({ soloLock: solo.lockS?.toFixed(3), lastHit: solo.hits.at(-1)?.at.toFixed(3),
    pressedAt: ch.pressedAt?.toFixed(3), secondHitAt: ch.secondHitAt?.toFixed(3), naiveSecondHit: naive.toFixed(3),
    cancelS: cancel.toFixed(3), landedBeforePress: ch.landed, firstBeats: ch.firstBeats }));
};
const thrustSolo = timeAbility('weapon.longsword.extended-thrust', { hero, weapon: ls });
for (const [a, n] of [['weapon.longsword.kings-measure', 2], ['weapon.longsword.piercing-line', 1], ['combination.long-blade.short-blade.blade-weave', 2]]) {
  row(a, timeAbility(a, { hero, weapon: ls }), timeChain(a, 'weapon.longsword.extended-thrust', n, { hero, weapon: ls }), thrustSolo.hits[0].at);
}
const bare = null;
const jab = timeAbility('weapon.hand-to-hand.jab-chain', { hero, weapon: bare });
const fist = timeAbility('weapon.hand-to-hand.hundred-fist-ascension', { hero, weapon: bare });
row('hundred-fist', fist, timeChain('weapon.hand-to-hand.hundred-fist-ascension', 'weapon.hand-to-hand.jab-chain', 7, { hero, weapon: bare }), jab.hits[0].at);
// Pressed after the 2nd of 7 beats: the press waits, so all seven beats land before Jab Chain's first.
const mid = timeChain('weapon.hand-to-hand.hundred-fist-ascension', 'weapon.hand-to-hand.jab-chain', 2, { hero, weapon: bare });
console.log('hundred-fist pressed after beat 2', JSON.stringify(mid), mid.firstBeats === 7 && mid.secondHitAt > fist.lockS ? 'all 7 beats land first' : 'BEATS CUT SHORT');
const worst = Math.max(...rows.map(r => r.cancel));
console.log(`largest recovery cancel ${worst.toFixed(3)} s: ${worst > FRAME ? 'RECOVERY CANCEL' : 'none (within one frame)'}`);
