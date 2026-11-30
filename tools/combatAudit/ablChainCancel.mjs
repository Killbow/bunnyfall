// ABL audit evidence: an ability press during another ability skips its recovery (rig.js requestHotbarAbility interrupts and queues). Run: node tools/combatAudit/ablChainCancel.mjs
import { makeHero, makeWeapon, timeAbility, timeChain } from './ablRig.mjs';
const hero = makeHero({ rank: 100 });
const ls = makeWeapon(120);
for (const [a, n] of [['weapon.longsword.kings-measure', 2], ['weapon.longsword.piercing-line', 1], ['combination.long-blade.short-blade.blade-weave', 2]]) {
  const solo = timeAbility(a, { hero, weapon: ls });
  const thrustSolo = timeAbility('weapon.longsword.extended-thrust', { hero, weapon: ls });
  const ch = timeChain(a, 'weapon.longsword.extended-thrust', n, { hero, weapon: ls });
  console.log(a, JSON.stringify({ soloLock: solo.lockS?.toFixed(3), lastHit: solo.hits.at(-1)?.at.toFixed(3), chain: ch,
    thrustFirstHitAfterPress: thrustSolo.hits[0].at.toFixed(3), naiveSecondHit: (solo.lockS + thrustSolo.hits[0].at).toFixed(3) }));
}
const bare = null;
const solo = timeAbility('weapon.hand-to-hand.hundred-fist-ascension', { hero, weapon: bare });
const ch = timeChain('weapon.hand-to-hand.hundred-fist-ascension', 'weapon.hand-to-hand.jab-chain', 7, { hero, weapon: bare });
const jab = timeAbility('weapon.hand-to-hand.jab-chain', { hero, weapon: bare });
console.log('hundred-fist', JSON.stringify({ soloLock: solo.lockS, lastHit: solo.hits.at(-1).at, chain: ch, naiveSecondHit: solo.lockS + jab.hits[0].at }));
// Cancel mid-ability: press Jab Chain after Hundred-Fist's 2nd beat.
const mid = timeChain('weapon.hand-to-hand.hundred-fist-ascension', 'weapon.hand-to-hand.jab-chain', 2, { hero, weapon: bare });
console.log('hundred-fist cut after beat 2', JSON.stringify(mid));
