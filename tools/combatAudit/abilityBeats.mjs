// R6.4 (fix plan Review focus 5): no legitimate ability beat is dropped by the owner's per-blow and per-second bounds.
// Every damaging weapon, combination and racial ability is timed through the PRODUCTION rig (ablRig.mjs, rank-100 hero
// of its own race, online lane), its beats and arrows become the frames a striker sends, and the PRODUCTION owner's judge
// (src/net/peerBlowLaw.js createPeerBlowJudge, enforce mode, signed level 30) reads them while the striker repeats the
// use back to back for 60 s with no cooldown (a worst case: a real rotation waits out cooldowns and swings between).
// A beat lands on every body its delivery may reach (target cap, cleave, burst; at most 16). Two sequencings:
// `per use` (R6.4: rig.js markers keep one `q` for the whole use) and `per beat` (each beat its own run's q, as a host
// would send without the hold). Accept: per use, 0 refused and 0 clipped for every ability.
// Run: node tools/combatAudit/abilityBeats.mjs
globalThis.location = { search: '?online' };
const { makeHero, makeWeapon, timeAbility } = await import('./ablRig.mjs');
globalThis.location = { search: '?online' };
const { ABILITIES } = await import('../../src/combat/abilities/registry.js');
const { milestoneDelivery } = await import('../../src/combat/abilities/milestones.js');
const { combinationDelivery } = await import('../../src/combat/abilities/combinations.js');
const { racialDelivery } = await import('../../src/combat/abilities/racialProfiles.js');
const { abilitiesEnabled } = await import('../../src/combat/abilities/progress.js');
const { createPeerBlowJudge } = await import('../../src/net/peerBlowLaw.js');
const { raceByKey } = await import('../../src/characters/races.js');

if (!abilitiesEnabled()) { console.log('abilities are off online (contentOff.js combatAbilities): nothing to measure'); process.exit(0); }

const bodiesOf = (d) => Math.min(16, Math.max(1, d.targetCap ?? 0, d.burstCap ?? 0, d.cleave?.targets ?? 0,
  ...(d.stages ?? []).map(s => s.targetCap ?? 0)));
const SECONDS = 60, LEVEL = 30;
const rows = [];
for (const a of ABILITIES) {
  if (a.category === 'utility') continue;
  const weaponTpl = a.templates?.[0] ?? 'bare';
  const weapon = makeWeapon(weaponTpl);
  const d = milestoneDelivery(a.id) ?? combinationDelivery(a.id, weapon) ?? racialDelivery(a.id);
  if (!d || d.kind === 'self') continue;
  const hero = makeHero({ rank: 100 });
  hero._online = true;
  hero.items.push({ templateIndex: 131, group: 'Weapons', stackCount: 999 }); // arrows for the ranged abilities
  if (a.race) { hero.race = a.race; hero.raceId = raceByKey(a.race)?.id ?? hero.raceId; }
  const ranged = d.equipment === 'ranged' || !!d.ammo;
  if (a.race && d.equipment === 'ranged' && weaponTpl === 'bare') continue;
  const adv = d.advance || d.stages?.[0]?.advance;
  const t = timeAbility(a.id, { hero, weapon: a.race && ranged ? makeWeapon(129) : weapon, foeDist: adv ? 3.2 : ranged ? 12 : 1.8 });
  if (!t.ok || t.lockS == null) { rows.push({ id: a.id, note: `not timed: ${t.why ?? 'no lock'}` }); continue; }
  const beats = [...t.hits.map(h => ({ at: h.at, dmg: Math.max(1, h.damage || 40) })),
    ...t.shots.slice(0, d.rain?.perTarget ?? Infinity).map(s => ({ at: s.at + 0.2, dmg: Math.round(40 * (s.technique?.mult ?? 1)) }))];
  if (!beats.length) continue;
  const bodies = bodiesOf(d);
  const period = Math.max(t.lockS, ...beats.map(b => b.at)) + 0.05;
  const res = {};
  for (const mode of ['use', 'beat']) {
    const judge = createPeerBlowJudge({ log: () => {} });
    const foes = Array.from({ length: bodies }, (_, i) => ({ i }));
    let q = 1;
    for (let start = 0; start + period <= SECONDS; start += period) {
      const useQ = q++;
      for (const b of beats) {
        const beatQ = mode === 'use' ? useQ : q++;
        for (const foe of foes) judge.judge({ from: 'striker', foe, kind: ranged ? 'arrow' : 'melee', dmg: b.dmg, q: beatQ, cl: LEVEL, enforce: true, now: (start + b.at) * 1000 });
      }
    }
    res[mode] = { frames: judge.stats.frames, refused: judge.stats.refused, clipped: judge.stats.clipped };
  }
  rows.push({ id: a.id, beats: beats.length, bodies, period, ...res });
}
let worst = 0, timed = 0;
console.log('ability'.padEnd(52), 'beats bodies  use s   frames  per use: refused clipped   per beat: refused clipped');
for (const r of rows) {
  if (r.note) { console.log(r.id.padEnd(52), r.note); continue; }
  timed++;
  worst = Math.max(worst, r.use.refused + r.use.clipped);
  if (r.use.refused + r.use.clipped || r.beat.refused + r.beat.clipped || r.beats > 1 || r.bodies > 1) {
    console.log(r.id.padEnd(52), String(r.beats).padStart(5), String(r.bodies).padStart(6), r.period.toFixed(2).padStart(6),
      String(r.use.frames).padStart(8), String(r.use.refused).padStart(16), String(r.use.clipped).padStart(7),
      String(r.beat.refused).padStart(18), String(r.beat.clipped).padStart(7));
  }
}
const pass = timed > 0 && worst === 0;
console.log(`${timed} damaging abilities timed (single-beat, single-body rows without a drop are not listed); per use: ${worst ? `${worst} frames dropped or clipped in the worst row` : 'no beat dropped or clipped'}: ${pass ? 'PASS' : 'MISS'}`);
if (!pass) process.exitCode = 1;
