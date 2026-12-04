#!/usr/bin/env node
// Combat audit NET probe (diagnostic only; changes nothing at runtime).
// Feeds out-of-range values to the relay's own validators and referees, imported from production modules,
// and prints what each one accepts or clips. Run: node tools/combatAudit/netProbe.mjs
import { parseClient, validCastData, hitOwnerOf, hitSpellOf, peerFrameBudget, HIT_SPELL_SETTING_TOPS, HIT_HZ_MAX, HIT_ROOM_HZ_MAX, POSE_HZ_MAX, PARTY_MAX, CAST_SETTING_MAX, CAST_LEVEL_MAX, tokenGate, hitPairGate, hitViaOf, hitLevelOver, HIT_LEVEL_SLACK, hitHandsOf, castSeen, hitCastMask, HIT_CAST_WINDOW_MS } from '../../src/net/wire.js';
import { createPeerBlowJudge, peerFrameTop, peerSpellLevel, peerReachM, blowSeqNow, spellTopAt, PEER_BLOW, PEER_HIT_TOP } from '../../src/net/peerBlowLaw.js';
import { hitFanOut } from '../../server/src/room/frameShapes.js';
import { traitShareOf, giveBossTraits, bossStrike } from '../../src/characters/bossTraits.js';
import { registry } from '../../src/bestiary/registry.js';
import { WEAPON_REACH } from '../../src/combat/playerWeapon.js';
import { ARROW_FLIGHT_SPEED, MISSILE_LIFESPAN_S } from '../../src/magic/spellcast.js';
import { PEER_HIT_DMG_MAX } from '../../src/characters/exteriorFoes.js';
import { spendPurse, spendBlow, dpsRef, HIT_CAP_X, BUCKET_DEPTH_X, BUCKET_RATE_X, GATE_HIT_HZ_MAX } from '../../src/net/gateBrain.js';
import { newFighter, refereeBlow, refereeCast, siegeBlowMax, armsOf, armsOk, SIEGE_HIT, SIEGE_HARM } from '../../src/net/siegeRef.js';
import { partyFoeLoses, partyToughness, partyDamageFactor, _resetPartyScaleForTests } from '../../src/party/partyScale.js';
import { allyCastSpell, ALLY_CAST_TYPES, STRANGER_CAST_TYPES } from '../../src/magic/allyCast.js';
import { SPINNER_RANGES } from '../../src/magic/spellMaker.js';
import { guardSifritHealth, sifritTitanDamage, sifritHpFor, sifritBudget } from '../../src/systems/sifrit/sifritLaw.js';
import { staffBossHit } from '../../src/characters/eliteFoes.js';
import { honorSkillMultiplier, HONOR_SKILL_MULT_MAX, HONOR_POINT_MS, HONOR_POINTS_DAY_MAX } from '../../src/party/honorLaw.js';
import { withHonorCredit } from '../../server/src/social/honor.js';
import { newRaidLedger, foldRaidWord, raidSeenKill, raidCorpsesOf } from '../../src/net/raidLaw.js';
import { egTallyHeal } from '../../src/net/eliteGates/egTally.js';
import { foeHealthBound, FOE_BOUND_ROWS, foeCurveHealthMost } from '../../src/net/foeBounds.js';
import { installEnemyExpansion, dexRead } from '../../src/mods/enemyExpansion/dexInstall.js';
import { ENEMY_BASICS, enemyEntityType } from '../../src/characters/enemyBasics.js';
import { makeEnemyEntity } from '../../src/characters/enemyEntity.js';
import { FOES, bossBudgetTake, bossPartyFactor } from '../../src/combat/balance/foes.js';

let fails = 0;
const row = (id, what, got, note = '') => console.log(`${id.padEnd(8)} ${what.padEnd(58)} ${JSON.stringify(got)}${note ? `  # ${note}` : ''}`);
const expect = (id, cond, msg) => { if (!cond) { fails++; console.log(`  !! ${id}: ${msg}`); } };

console.log('--- 1. relay `hit` frame: what parseClient checks (relay forwards it to the owner as-is) ---');
const evil = { to: 'peerA1234', i: 3, dmg: 1e308, z: 1, kind: 'spell', p: [1e9, 0, 0] };
const parsed = parseClient(JSON.stringify({ t: 'hit', data: evil }), { hasHello: true });
row('NET-01', 'parseClient(hit, dmg=1e308, z=1, p=1e9)', parsed.error ?? 'ACCEPTED', 'the relay forwards the body; the owner judges it (1c)');
row('NET-01', 'hitOwnerOf(...) routes to', hitOwnerOf(evil));
row('NET-01', 'rate: client HIT_HZ_MAX / relay sender meter (pose) / owner room funnel', [HIT_HZ_MAX, POSE_HZ_MAX, HIT_ROOM_HZ_MAX]);
expect('NET-01', !parsed.error, 'expected the relay to forward any hit body (the owner validates)');
{ // R5.1: the relay stamps the striker's signed level and the enforce word beside the body, never inside it
  const body = { to: 'peerA1234', i: 3, dmg: 40, kind: 'melee', lv: 30 }, sent = JSON.stringify({ t: 'hit', data: body });
  const out = hitFanOut('peerB1234', body, sent.length, 3, true), via = hitViaOf(JSON.parse(out));
  const forged = hitViaOf({ t: 'hit', id: 'peerB1234', data: { ...body, cl: 999, pb: 1 } });
  const clPb = (v) => ({ cl: v.cl, pb: v.pb });
  row('NET-01', 'relay fan of a blow from a level-3 striker, enforcing: owner reads', clPb(via), `body untouched; a cl/pb inside the body reads as ${JSON.stringify(clPb(forged))}`);
  row('NET-01', `relay measure: strike spell lv 30 from signed 3 (slack ${HIT_LEVEL_SLACK}) / lv 8`, [hitLevelOver({ lv: 30 }, 3), hitLevelOver({ lv: 8 }, 3)]);
  expect('NET-01', via.cl === 3 && via.pb === true && forged.cl === null && forged.pb === false && hitLevelOver({ lv: 30 }, 3) && !hitLevelOver({ lv: 8 }, 3), 'relay stamps changed');
  expect('NET-01', PEER_HIT_TOP === PEER_HIT_DMG_MAX, 'peerBlowLaw PEER_HIT_TOP drifted from exteriorFoes PEER_HIT_DMG_MAX');
}

console.log('\n--- 1a. NET-08: the relay funnel to one owner (8 strikers at the client gate, HIT_HZ_MAX each, and one flooding at 50 Hz, 10 s) ---');
{
  const run = (pairs) => {
    let room = null, dropped = 0, landed = 0, flood = 0;
    const pb = new Map();
    for (let t = 0; t < 10_000; t += 5) {
      for (let s = 0; s < 9; s++) {
        const hz = s === 8 ? 50 : HIT_HZ_MAX;
        if (Math.floor(t * hz / 1000) === Math.floor((t - 5) * hz / 1000)) continue;
        if (pairs) { const g = hitPairGate(pb.get(s) ?? null, t); pb.set(s, g.bucket); if (!g.pass) { if (s < 8) dropped++; continue; } }
        const g = tokenGate(room, t, pairs ? HIT_ROOM_HZ_MAX : 60); room = g.bucket;
        if (!g.pass) { if (s < 8) dropped++; continue; }
        if (s < 8) landed++; else flood++;
      }
    }
    return { landed, dropped, flood };
  };
  const before = run(false), after = run(true);
  row('NET-08', 'before (one 60 Hz funnel per owner): honest landed / dropped / flood landed', [before.landed, before.dropped, before.flood]);
  row('NET-08', `after (${HIT_HZ_MAX} Hz pair buckets, ${HIT_ROOM_HZ_MAX} Hz room): honest landed / dropped / flood landed`, [after.landed, after.dropped, after.flood]);
  expect('NET-08', before.dropped > 0 && after.dropped === 0 && after.flood <= HIT_HZ_MAX * 10 + HIT_HZ_MAX * 3, 'the per-striker funnel changed');
}

console.log('\n--- 1c. NET-01: the owner judges a peer blow (peerBlowLaw.js) - before = measure (lands as it did), after = enforce ---');
{
  expect('NET-01', PEER_BLOW.meleeM === WEAPON_REACH && PEER_BLOW.rangedM >= ARROW_FLIGHT_SPEED * MISSILE_LIFESPAN_S, 'reach constants drifted from playerWeapon/spellcast');
  const foe = () => ({ ai: { feet: [0, 0, 0], speed: 0 } });
  const blow = (j, f, o) => j.judge({ from: 'peerA1234', foe: f, kind: 'melee', dmg: 0, now: 1_000_000, foeAt: f.ai.feet, foeMps: f.ai.speed, ...o });
  const both = (fn) => [false, true].map((enforce) => fn(createPeerBlowJudge(), enforce));
  const [a0, a1] = both((j, enforce) => { const f = foe(); const v = blow(j, f, { dmg: 10000, cl: 1, enforce, at: [50, 0, 0], pose: [50, 0, 0] }); return v.ok ? v.blow : 'refused'; });
  row('NET-01', `(a) level-1 striker, 10000 melee from 50 m (reach ${peerReachM('melee')} m + lag): measure / enforce`, [a0, a1], 'was: 10000 lands from anywhere');
  const [b0, b1] = both((j, enforce) => { const f = foe(); return blow(j, f, { dmg: 10000, cl: 1, enforce, at: [2, 0, 0], pose: [2, 0, 0] }).blow; });
  row('NET-01', `(b) level-1 striker, 10000 at 2 m: measure / enforce (frame top ${peerFrameTop(1)})`, [b0, b1]);
  const [c0, c1] = both((j, enforce) => { const f = foe(); let sum = 0; for (let k = 0; k < 200; k++) { const v = j.judge({ from: 'peerA1234', foe: f, kind: 'melee', dmg: 10000, cl: 30, enforce, now: 1_000_000 + k * 50, foeAt: f.ai.feet, at: [1, 0, 0], pose: [1, 0, 0] }); if (v.ok) sum += v.blow; } return sum; });
  const lv30 = spellTopAt(30 + HIT_LEVEL_SLACK);
  row('NET-01', '(c) level-30 striker, 10000 at 20 Hz for 10 s on one foe: measure / enforce', [c0, c1], `purse ${PEER_BLOW.depthX * lv30} + ${PEER_BLOW.rateX * lv30}/s, ${PEER_BLOW.hz} actions/s`);
  const [d0, d1] = both((j, enforce) => { const f = foe(); return blow(j, f, { dmg: 10000, cl: null, enforce, at: [2, 0, 0] }).blow; });
  row('NET-01', '(d) unsigned striker (an older relay), 10000 at 2 m: measure / enforce', [d0, d1], `levelUnknown ${PEER_BLOW.levelUnknown}`);
  expect('NET-01', a0 === 10000 && a1 === 'refused' && b0 === 10000 && b1 === peerFrameTop(1) && c0 === 2_000_000 && c1 <= PEER_BLOW.depthX * lv30 + 10 * PEER_BLOW.rateX * lv30 && d1 === PEER_HIT_TOP, 'NET-01 owner judge changed');
  // (e) honest, enforced: the post-R4 extreme tier (L45 online, max write 1,144, 1,370 dps over 5 s) for 60 s from an
  // older client (no q) at its full 10 Hz gate arriving in 3 s bursts; a 16-body cleave under one q; each second at
  // level 30 from 200 m a top 3-effect cast (3 writes of 2 x a spellmaker top: the online composite's x2.0, past any
  // magicka an honest mage holds) and a top strike spell re-rolled here (3 x 3,100)
  const honest = createPeerBlowJudge(), f1 = foe(), f2 = foe(), f3 = foe();
  let refusedH = 0, clippedH = 0;
  const put = (o) => { const v = honest.judge({ from: 'peerH1234', kind: 'melee', now: 0, enforce: true, at: [1.5, 0, 0], pose: [1.5, 0, 0], ...o, foeAt: o.foe.ai.feet }); if (!v.ok) refusedH++; else if (v.blow < o.dmg) clippedH++; return v; };
  for (let k = 0; k < 600; k++) put({ foe: f1, dmg: 1144, cl: 45, now: 2_000_000 + Math.floor(k / 30) * 3000 + (k % 30) });
  for (let k = 0; k < 16; k++) { const fk = { ai: { feet: [k % 4, 0, Math.floor(k / 4)] } }; put({ foe: fk, dmg: 900, cl: 45, q: 12345, now: 2_100_000, at: [0, 0, 0], pose: [0, 0, 0] }); }
  for (let k = 0; k < 60; k++) {
    for (let e = 0; e < 3; e++) put({ foe: f2, kind: 'spell', dmg: 2 * spellTopAt(30), cl: 30, q: 1000 + k, now: 3_000_000 + k * 1000 + e, at: [200, 0, 0], pose: [200, 0, 0] });
    const v = put({ foe: f3, kind: 'spell', dmg: 0, cl: 30, q: 5000 + k, now: 3_000_000 + k * 1000 + 500, at: [200, 0, 0], pose: [200, 0, 0] });
    for (let e = 0; e < 3; e++) { const w = spellTopAt(30); if (v.budget(w) < w) clippedH++; }
  }
  row('NET-01', '(e) honest: extreme tier 60 s bursty old client; 16-body cleave; each second at L30 a top 3-effect cast on one foe and a top strike spell on another: refused / clipped', [refusedH, clippedH]);
  expect('NET-01', refusedH === 0 && clippedH === 0, 'an honest blow is refused or clipped');
  // (f) the strike spell level tied to the signed level (moved from S2.1), and the blow sequence on outgoing frames
  const j = createPeerBlowJudge(), lvs = [false, true].map((enforce) => blow(j, foe(), { dmg: 0, cl: 3, enforce }).level(30));
  const s1 = blowSeqNow(), s2 = blowSeqNow();
  await Promise.resolve();
  const s3 = blowSeqNow();
  row('NET-01', '(f) strike spell lv 30 from signed 3: measure / enforce; unsigned', [...lvs, peerSpellLevel(30, null)]);
  row('NET-01', '(f) blow sequence: same run / next run / above the cast ids', [s1 === s2, s3 !== s1, s1 > 0x1fffffff]);
  expect('NET-01', lvs[0] === 30 && lvs[1] === 3 + HIT_LEVEL_SLACK && peerSpellLevel(30, null) === 30 && s1 === s2 && s3 !== s1, 'level tie or blow sequence changed');
}

console.log('\n--- 1d. NET-13: boss traits the owner can judge (a shaft on blade-turning, a spell on the Magebreaker Sentinel) ---');
{
  const blade = { maxHealth: 2000 }; giveBossTraits(blade, ['bladeturning'], { own: false });
  const sentinel = { mobileType: registry.bySlug('magebreaker-sentinel').id, maxHealth: 2000 };
  const shares = [traitShareOf(blade, 'arrow'), traitShareOf(blade, 'melee'), traitShareOf(sentinel, 'spell'), traitShareOf({}, 'arrow')];
  row('NET-13', 'trait share: shaft on blade-turning / swing (weapon unknown) / spell on Sentinel / plain foe', shares);
  const j = createPeerBlowJudge(), f = { ai: { feet: [0, 0, 0] } };
  const v = j.judge({ from: 'peerA1234', foe: f, kind: 'arrow', dmg: 10000, cl: 30, enforce: true, now: 0, foeAt: f.ai.feet, share: shares[0] });
  row('NET-13', 'level-30 striker skipping blade-turning, a 10000 shaft: lands', v.blow, `frame top x share = ${peerFrameTop(30, shares[0])}`);
  expect('NET-13', shares[0] === 0.5 && shares[1] === 1 && shares[2] < 1 && shares[3] === 1 && v.blow === peerFrameTop(30, 0.5), 'owner trait share changed');
}

console.log('\n--- 1e. NET-13 (F3, M9): the relay stamps a swing\'s hands and a spell\'s recent elements; the owner bounds by them ---');
{
  const W = (t, slot, group = 'Weapons') => ({ templateIndex: t, group, equipSlot: slot });
  const LONGSWORD = 120, MACE = 124, KITE = 111;
  const hands = [
    hitHandsOf({ items: [W(LONGSWORD, 19), W(KITE, 21, 'Armor')] }, {}),
    hitHandsOf({ items: [W(MACE, 19)] }, {}),
    hitHandsOf({ items: [W(LONGSWORD, 19), W(MACE, 21)] }, {}),
    hitHandsOf({ items: [] }, {}),
    hitHandsOf({ items: [W(LONGSWORD, 19), W(MACE, 19)] }, { wb: 1 }),
    hitHandsOf(null, {}),
  ];
  row('NET-13', 'relay hands: sword+shield / mace / sword+mace / bare / sword (beast) / no look', hands);
  expect('NET-13', JSON.stringify(hands) === JSON.stringify([[LONGSWORD], [MACE], [LONGSWORD, MACE], [-1], [LONGSWORD, -1], null]), 'relay hands changed');
  // the relay's cast record: a fire caster for two minutes, then one frost cast (q 77, a DoT); two more minutes of fire,
  // the frost DoT still ticking
  let rec = null;
  for (let t = 0; t < 120_000; t += 1000) rec = castSeen(rec, 0, t);
  const fireOnly = hitCastMask(rec, 0, 70, 120_000);
  rec = castSeen(rec, 1, 121_000);
  const both = hitCastMask(rec, 1, 77, 121_500);
  for (let t = 122_000; t < 300_000; t += 1000) rec = castSeen(rec, 0, t);
  const dotLater = hitCastMask(rec, 0, 77, 300_000), freshFire = hitCastMask(rec, 0, 78, 300_000);
  row('NET-13', `relay elements (fire=1, frost=2): fire caster / one frost cast / ${HIT_CAST_WINDOW_MS / 1000}+ s on: its DoT, a new fire cast / no record`, [fireOnly, both, dotLater, freshFire, hitCastMask(null, 0, 1, 0)]);
  expect('NET-13', fireOnly === 1 && both === 3 && dotLater === 3 && freshFire === 1 && hitCastMask(null, 0, 1, 0) === null, 'relay cast record changed');
  // the fan carries the stamps beside the body; the same words inside the body are not read
  const body = { to: 'peerA1234', i: 3, dmg: 40, kind: 'melee', hw: [MACE], ce: 31 }, sent = JSON.stringify({ t: 'hit', data: body });
  const fanned = hitViaOf(JSON.parse(hitFanOut('peerB1234', body, sent.length, 30, true, { hw: [LONGSWORD, -1], ce: 5 }) ?? 'null'));
  const inBody = hitViaOf(JSON.parse(hitFanOut('peerB1234', body, sent.length, 30, true) ?? 'null'));
  row('NET-13', 'relay fan: stamps read / a body\'s own hw, ce read as', [fanned.hw, fanned.ce, inBody.hw, inBody.ce]);
  expect('NET-13', JSON.stringify(fanned.hw) === JSON.stringify([LONGSWORD, -1]) && fanned.ce === 5 && inBody.hw === null && inBody.ce === null, 'relay stamps changed');
  // the owner's share
  const blade = { maxHealth: 2000 }; giveBossTraits(blade, ['bladeturning'], { own: false });
  const stone = { maxHealth: 2000 }; giveBossTraits(stone, ['stoneskin'], { own: false });
  const flame = { maxHealth: 2000 }; giveBossTraits(flame, ['flameproof'], { own: false });
  const sh = [
    traitShareOf(blade, 'melee', { hw: [LONGSWORD] }), traitShareOf(blade, 'melee', { hw: [MACE] }), traitShareOf(blade, 'melee', { hw: [LONGSWORD, MACE] }), traitShareOf(blade, 'melee', { hw: [-1] }),
    traitShareOf(stone, 'melee', { hw: [MACE] }), traitShareOf(stone, 'melee', { hw: [-1] }), traitShareOf(stone, 'melee', { hw: [LONGSWORD, -1] }),
    traitShareOf(flame, 'spell', { ce: 1 }), traitShareOf(flame, 'spell', { ce: 3 }), traitShareOf(flame, 'spell', { ce: 2 }),
    traitShareOf(blade, 'melee', null), traitShareOf(flame, 'spell', null),
  ];
  row('NET-13', 'share: blade-turning sword/mace/both/fist; stoneskin mace/fist/sword+claws; flameproof fire/fire+frost/frost; unstamped swing, spell', sh);
  expect('NET-13', JSON.stringify(sh) === JSON.stringify([0.5, 1, 1, 1, 0.5, 0.5, 1, 0.25, 1, 1, 1, 1]), 'owner stamped share changed');
  // before (R5.1: the kind alone, i.e. an older relay) / after (F3: the stamps), enforced, a level-30 cheat skipping the trait with 10000
  const foe = () => ({ ai: { feet: [0, 0, 0] } });
  const land = (entity, kind, via) => { const j = createPeerBlowJudge(), f = foe(); return j.judge({ from: 'peerA1234', foe: f, kind, dmg: 10000, cl: 30, enforce: true, now: 0, foeAt: f.ai.feet, share: traitShareOf(entity, kind, via) }).blow; };
  const cheat = [[blade, 'melee', { hw: [LONGSWORD] }], [stone, 'melee', { hw: [MACE] }], [flame, 'spell', { ce: 1 }]].map(([e, k, v]) => [land(e, k, null), land(e, k, v)]);
  row('NET-13', 'cheat 10000 at L30, unstamped/stamped: sword on blade-turning, mace on stoneskin, fire on flameproof', cheat, 'R5.1 bounded only a shaft (5000)');
  expect('NET-13', cheat[0][0] === 10000 && cheat[0][1] === 5000 && cheat[1][1] === 5000 && cheat[2][0] === 10000 && cheat[2][1] === 2500, 'NET-13 swing/element bound changed');
  // honest, enforced, stamped: the extreme tier (1,144 a blow, 10 Hz for 60 s) halved by its own client on a blade-turning
  // foe, with a top 3-effect strike spell at L30 every second (the share bounds the blow, not the spell); a fire+frost
  // caster's top writes (2 x a spellmaker top) on a flameproof foe, its frost unresisted; a fire-only caster's, quartered
  let refused = 0, clipped = 0;
  const put = (j, o, writes = []) => {
    const v = j.judge({ from: 'peerH1234', kind: 'melee', enforce: true, at: [1.5, 0, 0], pose: [1.5, 0, 0], foeAt: o.foe.ai.feet, ...o });
    if (!v.ok) refused++; else if (v.blow < o.dmg) clipped++;
    for (const w of writes) if (v.budget(w) < w) clipped++;
  };
  { const j = createPeerBlowJudge(), f = foe(), top = spellTopAt(30), share = traitShareOf(blade, 'melee', { hw: [LONGSWORD] });
    const dmg = bossStrike(blade, 1144, { kind: 'melee', weapon: { templateIndex: LONGSWORD } }).damage;
    for (let k = 0; k < 600; k++) put(j, { foe: f, dmg, cl: 45, now: k * 100, share }, k % 10 ? [] : [top, top, top]); }
  { const j = createPeerBlowJudge(), f = foe(), w = 2 * spellTopAt(30);
    for (let k = 0; k < 60; k++) for (let e = 0; e < 3; e++) put(j, { foe: f, kind: 'spell', dmg: w, cl: 30, q: 1000 + k, now: k * 1000 + e, at: [200, 0, 0], pose: [200, 0, 0], share: traitShareOf(flame, 'spell', { ce: 3 }) }); }
  { const j = createPeerBlowJudge(), f = foe(), w = bossStrike(flame, 2 * spellTopAt(30), { kind: 'spell', element: 0 }).damage;
    for (let k = 0; k < 60; k++) for (let e = 0; e < 3; e++) put(j, { foe: f, kind: 'spell', dmg: w, cl: 30, q: 2000 + k, now: k * 1000 + e, at: [200, 0, 0], pose: [200, 0, 0], share: traitShareOf(flame, 'spell', { ce: 1 }) }); }
  row('NET-13', 'honest stamped, enforced (sword + strike spell on blade-turning; fire+frost, fire-only casters on flameproof): refused / clipped', [refused, clipped]);
  expect('NET-13', refused === 0 && clipped === 0, 'an honest stamped blow is refused or clipped');
}

console.log('\n--- 1b. strike spell on a hit frame (`sp`, `lv`): the owner hitSpellOf (S2.1, NET-14) ---');
{
  const tops = Object.fromEntries(Object.keys(HIT_SPELL_SETTING_TOPS).map((k) => [k, SPINNER_RANGES[k][1]]));
  row('NET-14', 'HIT_SPELL_SETTING_TOPS = SPINNER_RANGES tops', JSON.stringify(tops) === JSON.stringify(HIT_SPELL_SETTING_TOPS));
  expect('NET-14', JSON.stringify(tops) === JSON.stringify(HIT_SPELL_SETTING_TOPS), 'wire.js strike-spell tops drifted from the spellmaker');
  const sfx = (v, s = {}) => ({ type: 4, subType: 0, magnitudeBaseLow: v, magnitudeBaseHigh: v, magnitudeLevelBase: v, magnitudeLevelHigh: v, magnitudePerLevel: 1, ...s });
  const hit = (effects) => ({ to: 'peerA1234', i: 3, dmg: 0, kind: 'spell', lv: 30, sp: { name: 'x', element: 4, rangeType: 0, icon: 0, effects } });
  const forged = hitSpellOf(hit([sfx(255), sfx(255), sfx(255)]));
  const legal = hitSpellOf(hit([sfx(100), sfx(100), sfx(100)]));
  const jam = hitSpellOf(hit([sfx(10, { durationBase: 1, durationMod: 1, durationPerLevel: 25 })]));
  const dis = hitSpellOf(hit([{ type: 5, subType: 255, chanceBase: 100 }]));
  row('NET-14', 'forged 3x Damage Health 255 / legal top 100 / perLevel 25 (Door Jam) / Disintegrate chance 100', [forged ? 'ACCEPTED' : 'dropped', legal ? 'accepted' : 'DROPPED', jam ? 'accepted' : 'DROPPED', dis ? 'accepted' : 'DROPPED']);
  expect('NET-14', !forged && !!legal && !!jam && !!dis, 'strike-spell bound changed');
  const cap = peerFrameBudget(500, 10000);
  const writes = [cap(4000), cap(4000), cap(4000), cap(9000, { round: true }), cap(50000, { round: true }), cap(70000)];
  row('NET-14', 'peerFrameBudget(blow 500, 10000): 3 writes of 4000, rounds 9000/50000, a Disintegrate', writes, 'blow + spell <= 10000; a round alone; a peer kill is a blow');
  expect('NET-14', writes.join() === '4000,4000,1500,9000,10000,0', 'per-frame budget changed');
}

console.log('\n--- 2. relay boss purse (gateBrain spendPurse/spendBlow, used by gate, sd, eg, ketch) ---');
for (const lv of [1, 30, 60, 9999]) {
  const now = 1_000_000;
  const p = { lv, bucket: BUCKET_DEPTH_X * dpsRef(lv), bucketAt: now, clipped: 0, dealt: 0, rate: GATE_HIT_HZ_MAX, rateAt: now };
  const got = spendPurse(p, 1e12, 1e12, now);
  row('NET-RB', `lv=${lv} single blow of 1e12`, Math.round(got), `cap HIT_CAP_X*dpsRef=${HIT_CAP_X * dpsRef(lv)}`);
  expect('NET-RB', got <= HIT_CAP_X * dpsRef(lv) + 1e-9, 'purse let a blow past HIT_CAP_X');
  // sustained: 4 Hz for 60 s
  let total = 0, t = now; for (let k = 0; k < 240; k++) { t += 250; if (spendBlow(p, t, null, 'b')) total += spendPurse(p, 1e12, 1e12, t); }
  row('NET-RB', `lv=${lv} 60 s at 4 Hz with 1e12 claims: dealt`, Math.round(total), `ceiling ~ depth+60*rate*ref = ${Math.round((BUCKET_DEPTH_X + 60 * BUCKET_RATE_X) * dpsRef(lv))}`);
}
{ // seq reuse: same seq lets up to 8 distinct bodies per rate token, never the same body twice
  const now = 2_000_000, p = { lv: 60, bucket: 0, bucketAt: now, rate: 0, rateAt: now, clipped: 0, dealt: 0 };
  p.rate = 1; const a = spendBlow(p, now, 7, 'b'), b = spendBlow(p, now + 10, 7, 'b'), c = spendBlow(p, now + 10, 7, 'e1');
  row('NET-RB', 'spendBlow same seq: first, same body again, other body', [a, b, c], 'cleave grouping; no double-hit on one body');
  expect('NET-RB', a && !b && c, 'seq grouping changed');
}

console.log('\n--- 3. PvP referee (siegeRef: duel, wild zone, siege) ---');
{
  const now = 5_000_000, A = newFighter(60, now), B = newFighter(60, now);
  const held = { w: 123, m: 9 };   // Dai-Katana, Daedric: the most a claimed look can name
  const r1 = refereeBlow(A, B, { from: { x: 0, y: 0, z: 0 }, at: { x: 1, y: 0, z: 0 }, held, d: 1e9, r: SIEGE_HIT.Melee }, now);
  row('NET-PVP', 'melee claim 1e9 with Daedric Dai-Katana', r1.dealt, `siegeBlowMax=${siegeBlowMax(123, 9)}, harm window ${SIEGE_HARM.max}/${SIEGE_HARM.windowMs}ms`);
  expect('NET-PVP', r1.dealt <= siegeBlowMax(123, 9), 'blow max exceeded');
  let tot = r1.dealt; for (let k = 1; k <= 19; k++) tot += refereeBlow(A, B, { from: { x: 0, y: 0, z: 0 }, at: { x: 1, y: 0, z: 0 }, held, d: 1e9, r: SIEGE_HIT.Melee }, now + k * 250).dealt;
  row('NET-PVP', '20 claims of 1e9 at 4 Hz inside one 5 s window', tot, `B.max=${B.max}`);
  expect('NET-PVP', tot <= SIEGE_HARM.max, 'harm ceiling exceeded');
  const C = newFighter(1, now), D = newFighter(1, now);
  const heal = refereeCast(C, C, { from: { x: 0, y: 0, z: 0 }, at: { x: 0, y: 0, z: 0 }, d: 1e9, heal: true }, now);
  row('NET-PVP', 'self-heal claim 1e9 (at full hp)', heal.dealt);
  // S2.3 (RNG-02): the crossbow (563) and Royal Ballista (564) loose refereed shafts with a blow top of their own
  for (const w of [563, 564]) {
    const E = newFighter(60, now + 10_000), F = newFighter(60, now + 10_000);
    const shot = refereeBlow(E, F, { from: { x: 0, y: 0, z: 0 }, at: { x: 20, y: 0, z: 0 }, held: { w, m: 9 }, d: 1e9, r: SIEGE_HIT.Shaft }, now + 10_000);
    const swing = refereeBlow(E, F, { from: { x: 0, y: 0, z: 0 }, at: { x: 1, y: 0, z: 0 }, held: { w, m: 9 }, d: 1e9, r: SIEGE_HIT.Melee }, now + 10_500);
    row('NET-PVP', `template ${w} Daedric: siegeBlowMax / shaft dealt / swing`, [siegeBlowMax(w, 9), shot.dealt, swing.why ?? swing.dealt]);
    expect('NET-PVP', siegeBlowMax(w, 9) > 0 && shot.dealt > 0 && swing.why === 'weapon', `${w} no longer refereed as a shaft weapon`);
  }
  const arms = armsOf([{ group: 'Weapons', templateIndex: 563, material: 9 }], () => true);
  row('NET-PVP', 'armsOf(Daedric crossbow) -> token arms claim', arms, 'reach 36 capped at ARMS_TOP_MAX 32, bow flag 1');
  expect('NET-PVP', armsOk(arms) && arms[1] === 1, 'a crossbow arms claim the token would refuse');
  void D;
}

console.log('\n--- 4. ally `cast` frame: wire bound vs spellmaker bound ---');
const fx = { type: 35, subType: -1, durationBase: CAST_SETTING_MAX, durationMod: CAST_SETTING_MAX, durationPerLevel: CAST_SETTING_MAX, chanceBase: CAST_SETTING_MAX, chanceMod: CAST_SETTING_MAX, chancePerLevel: CAST_SETTING_MAX, magnitudeBaseLow: CAST_SETTING_MAX, magnitudeBaseHigh: CAST_SETTING_MAX, magnitudeLevelBase: CAST_SETTING_MAX, magnitudeLevelHigh: CAST_SETTING_MAX, magnitudePerLevel: CAST_SETTING_MAX };
const cast = validCastData({ to: 'peerB1234', level: CAST_LEVEL_MAX, spell: { element: 4, rangeType: 1, icon: 0, effects: [fx, { ...fx, type: 9, subType: 0 }, { ...fx, type: 10 }] } });
row('NET-CAST', `validCastData(Shield/Fortify/Heal all fields ${CAST_SETTING_MAX}, level ${CAST_LEVEL_MAX})`, cast ? 'ACCEPTED' : 'refused');
const gift = cast && allyCastSpell(cast.spell, { stranger: false });
row('NET-CAST', 'allyCastSpell keeps effects (party mate)', gift ? gift.effects.map((e) => [e.type, e.magnitudeBaseHigh, e.magnitudePerLevel]) : null);
row('NET-CAST', 'spellmaker SPINNER_RANGES magnitude/duration', { mb: SPINNER_RANGES.magnitudeBaseHigh, mpl: SPINNER_RANGES.magnitudePerLevel, db: SPINNER_RANGES.durationBase, dpl: SPINNER_RANGES.durationPerLevel });
row('NET-CAST', 'ally types / stranger types', { ally: [...ALLY_CAST_TYPES], stranger: [...STRANGER_CAST_TYPES] });
expect('NET-CAST', !!cast && !!gift && gift.effects.length === 3, 'receiver stopped accepting the gift (it should clamp, not refuse)');
{ // S2.2 (NET-05): the receiver clamps each power setting to Method D bounds; the per-level divisors stay as sent.
  const topMag = (e, lv) => e.magnitudeBaseHigh + e.magnitudeLevelHigh * Math.floor(lv / Math.max(1, e.magnitudePerLevel));
  const per1 = validCastData({ to: 'peerB1234', level: CAST_LEVEL_MAX, spell: { element: 4, rangeType: 1, icon: 0, effects: [{ ...fx, magnitudePerLevel: 1, durationPerLevel: 1 }] } });
  const g1 = per1 && allyCastSpell(per1.spell, { stranger: false });
  const scaleGift = allyCastSpell({ effects: [{ ...fx, magnitudeBaseLow: 100, magnitudeBaseHigh: 100, magnitudeLevelBase: 100, magnitudeLevelHigh: 100, magnitudePerLevel: 1 }] }, { stranger: false });
  const absorb = allyCastSpell({ effects: [{ ...fx, type: 20, subType: 255 }] }, { stranger: false });
  const overBase = allyCastSpell({ effects: [{ ...fx, magnitudeBaseHigh: 999 }] }, { stranger: false });
  const within = gift && gift.effects.every((e) => ['magnitudeBaseHigh', 'magnitudeLevelHigh', 'durationBase', 'chanceBase'].every((k) => e[k] <= SPINNER_RANGES[k][1])
    && (e.durationBase ?? 0) + (e.durationMod ?? 0) <= 120
    && (e.magnitudeBaseHigh ?? 0) + 4 * (e.magnitudeLevelHigh ?? 0) <= 500);
  const wantTop = 500;
  const wantScaleTop = 100 + 100 * CAST_LEVEL_MAX;
  row('NET-CAST', 'gift settings after allyCastSpell: within Method D spellmaker bounds', !!within);
  row('NET-CAST', `Shield ${CAST_SETTING_MAX}/${CAST_SETTING_MAX} per 1 at lv ${CAST_LEVEL_MAX}: base-max clamped / 100+100/lv scaling`, [g1 ? topMag(g1.effects[0], CAST_LEVEL_MAX) : null, scaleGift ? topMag(scaleGift.effects[0], CAST_LEVEL_MAX) : null], `500 flat / 100 + 100 x ${CAST_LEVEL_MAX} = ${wantScaleTop}`);
  row('NET-CAST', 'Spell Absorption chanceBase 500 -> ', absorb?.effects[0]?.chanceBase, 'its own spinner top 50');
  expect('NET-CAST', !!within && g1 && topMag(g1.effects[0], CAST_LEVEL_MAX) === wantTop && scaleGift && topMag(scaleGift.effects[0], CAST_LEVEL_MAX) === wantScaleTop && overBase?.effects[0]?.magnitudeBaseHigh === 500 && absorb?.effects[0]?.chanceBase === 50, 'gift clamp changed');
}

console.log('\n--- 5. party toughness and the peer-asserted whole flag ---');
_resetPartyScaleForTests();
for (const n of [1, 2, 4, 8]) row('NET-PS', `n=${n}: toughness / foe damage factor / honest 1000 lands`, [partyToughness(n), partyDamageFactor(n), partyFoeLoses({}, 1000, n)], 'a peer z:1 is ignored at the owner (S2.1); only its own roll is whole');

console.log('\n--- 6. Sifrit and staff boss caps (R4.4: the per-fighter budget) ---');
{
  const e = { sifrit: true, maxHealth: sifritHpFor(4), health: sifritHpFor(4) };
  guardSifritHealth(e);
  e.health = 0;
  row('NET-SIF', `guarded Sifrit (max ${e.maxHealth}) health=0 write`, e.health, 'one write takes at most 2%');
  expect('NET-SIF', e.health >= e.maxHealth * 0.98 - 1, 'guard did not cap');
  for (let k = 0; k < 60; k++) e.health -= 1e9;
  row('NET-SIF', '60 more writes of -1e9 (e.g. 60 peer hits at 20 Hz = 3 s)', e.health, 'per-WRITE cap, not per-time: 50 writes kill her');
  row('NET-SIF', 'guard rule sifritTitanDamage(1e9) vs retired staffBossHit(1e9, max, 4 fighters)', [sifritTitanDamage(e, 1e9), staffBossHit(1e9, e.maxHealth, 4)], 'R4.4: the doors budget per fighter; the guard only meets writes past the door');
}
{ // R4.4 (13 C6, NET-04): the door's per-fighter budget, as the relay purse does it - per fighter and second, not per write.
  const b = sifritBudget(4), e = { sifrit: true, maxHealth: sifritHpFor(4), health: sifritHpFor(4), bossBudget: { ...b } };
  let one = 0, two = 0;
  for (let k = 0; k < 1200; k++) { one += bossBudgetTake(e, 'peerA', 1e9, 1_000_000 + k * 50); }
  const f = { sifrit: true, maxHealth: sifritHpFor(4), health: sifritHpFor(4), bossBudget: { ...b } };
  for (let k = 0; k < 1200; k++) for (const who of ['peerA', 'peerB']) two += bossBudgetTake(f, who, 1e9, 1_000_000 + k * 50);
  const ceiling = (FOES.BOSS.depthS + 60) * b.dps * (bossPartyFactor(4) / bossPartyFactor(1));
  row('NET-SIF', `one peer claiming 1e9 at 20 Hz for 60 s on Sifrit sized for 4 (budget ${b.dps.toFixed(1)}/s)`, Math.round(one), `ceiling (depth + 60 s) x budget x her party size over 1 = ${Math.round(ceiling)}`);
  row('NET-SIF', 'two peers doing the same', Math.round(two), 'each its own purse; toughness counts both');
  expect('NET-SIF', one <= ceiling + 1 && two <= 2 * ceiling + 1 && one > 0, 'the boss budget let a peer past its purse');
}

console.log('\n--- 7. Honor skill multiplier and points (party, over the hub; R5.2 / WP-31: STA-06, NET-07) ---');
{
  const mults = Array.from({ length: PARTY_MAX }, (_, k) => honorSkillMultiplier(k));
  row('NET-07', `honorSkillMultiplier(0..${PARTY_MAX - 1} nearby)`, mults, `top x${HONOR_SKILL_MULT_MAX} (was 1 + 0.5 n, x4.5 at 7)`);
  expect('NET-07', Math.max(...mults) === 2 && HONOR_SKILL_MULT_MAX === 2, 'the Honor skill multiplier passed x2.0');
  // Two idle alts farming all day: 144 eligible ten-minute spans credit HONOR_POINTS_DAY_MAX; nothing earned is taken.
  const day = 20_000 * 86_400_000;
  let rec = { honor: 100, honorMs: 300_000 };
  for (let k = 0; k < 144; k++) rec = withHonorCredit(rec, HONOR_POINT_MS, day + k * HONOR_POINT_MS);
  const next = withHonorCredit(rec, HONOR_POINT_MS, day + 86_400_000);
  row('NET-07', '24 h of eligible party time (144 points) from Honor 100', [rec.honor, rec.honorMs, next.honor], `day budget ${HONOR_POINTS_DAY_MAX}; the next day credits again`);
  expect('NET-07', rec.honor === 100 + HONOR_POINTS_DAY_MAX && rec.honorMs === 300_000 && next.honor === rec.honor + 1, 'the Honor day budget did not hold or took earned Honor');
}

console.log('\n--- 7b. raid cleanse needs relay-seen kills (R5.2 / WP-31: NET-11) ---');
{
  const w = { key: '3:41:120', st: 120 * 1440 + 60, tg: 20, ty: 0, px: 10, py: 20 };
  const led = newRaidLedger(w, 0, 'acctA');
  const counted = foldRaidWord(led, 'acctA', 'A', { n: 20, s: 1 }, 30_000).credited;
  row('NET-11', 'one client claims 20 kills after 30 s, the relay saw no corpse', counted, 'was 20 (rate bound only)');
  const frame = { f: Array.from({ length: 20 }, (_, i) => ({ i: i + 1, d: 1 })).concat([{ i: 99, d: 0 }]), rz: Array.from({ length: 21 }, (_, i) => [i < 20 ? i + 1 : 99, w.key]) };
  for (const [, c] of raidCorpsesOf('peerA', frame)) raidSeenKill(led, c);
  for (const [, c] of raidCorpsesOf('peerA', frame)) raidSeenKill(led, c);
  const later = foldRaidWord(led, 'acctA', 'A', { n: 20, s: 1 }, 31_000).credited;
  row('NET-11', 'the runner\'s foes frame (sent twice) shows 20 raider corpses and one live raider', [led.sk.length, later, led.n], 'corpses counted once; the word credits up to them');
  const legacy = { ...newRaidLedger(w, 0, 'acctA') }; delete legacy.sk;
  const old = foldRaidWord(legacy, 'acctA', 'A', { n: 20, s: 1 }, 30_000).credited;
  row('NET-11', 'a ledger saved before R5.2 (no sk)', old, 'keeps the old rule, so a raid open at deploy still closes');
  expect('NET-11', counted === 0 && led.sk.length === 20 && later === 20 && old === 20, 'raid kill credit no longer follows relay-seen corpses');
}

console.log('\n--- 7c. elite-gate mender credit from the relay\'s view (R5.2 / WP-31: NET-12) ---');
{
  const B = () => ({ end: false, F: null, mem: { hurt: { in: true, lv: 20 }, mate: { in: true, lv: 20 } } });
  const unseen = B(), seen = B();
  const a = egTallyHeal(unseen, 'hurt', [['mate', 300]], 1_000, () => false);
  const b = egTallyHeal(seen, 'hurt', [['mate', 300]], 1_000, () => true);
  row('NET-12', 'healed client credits its mate 300 with no relay-seen cast / with one', [a, unseen.mem.mate.ht ?? 0, b, seen.mem.mate.ht ?? 0], 'was credited either way');
  expect('NET-12', a === 0 && !(unseen.mem.mate.ht > 0) && b > 0, 'mender credit without a relay-seen cast');
}

console.log('\n--- 8. relay foe health bounds vs the enemy curve (R4.3, 13 C5; foeBounds.js) ---');
{
  installEnemyExpansion({ log: () => {} });
  // Every Enemy Expansion monster row, both profiles (DEX, MUDEX), inside its bound row (health, level span).
  const rowMiss = [];
  for (const mudex of [false, true]) {
    const read = dexRead({ log: () => {}, mudex });
    const rows = [...[...read.enemies].map(([id, e]) => [id, e.row]), ...[...read.classic].filter(([, c]) => c.row).map(([id, c]) => [id, c.row])];
    for (const [id, r] of rows) {
      if (enemyEntityType(id) !== 'monster') continue;
      const b = FOE_BOUND_ROWS.get(id);
      if (!b || r.maxHealth > b[0] || r.level > b[1] || r.level < (b[3] ?? b[2])) rowMiss.push(`${id}${mudex ? 'm' : ''}`);
    }
  }
  row('NET-FB', 'DEX/MUDEX monster rows (new and edited classic) inside FOE_BOUND_ROWS', rowMiss.length ? rowMiss : 'all');
  expect('NET-FB', !rowMiss.length, 'a DEX monster row escapes its relay bound');
  // An honest plain foe of every monster kind at the level cap, highest roll: under its street bound.
  const over = [];
  for (const id of Object.keys(ENEMY_BASICS).map(Number)) {
    if (enemyEntityType(id) !== 'monster' || !FOE_BOUND_ROWS.has(id) || !ENEMY_BASICS[id]?.maleTexture) continue;
    const e = makeEnemyEntity(id, ENEMY_BASICS[id], null, FOES.CURVE.levelMost, () => 0.999999);
    const mx = foeHealthBound({ t: id, k: e.maxHealth }, { lane: 'street', wild: false, camp: false });
    if (!(mx >= e.maxHealth)) over.push(`${id}:${e.maxHealth}>${mx}`);
  }
  row('NET-FB', `honest plain monsters at encounter level ${FOES.CURVE.levelMost} over their street bound`, over.length ? over : 'none');
  expect('NET-FB', !over.length, 'the curve grows a monster past what the relay accepts');
  const rat = makeEnemyEntity(0, ENEMY_BASICS[0], null, FOES.CURVE.levelMost, () => 0.999999);
  const ratBound = foeHealthBound({ t: 0, k: 1 }, { lane: 'street', wild: false, camp: false });
  row('NET-FB', 'Rat (0) at level 45: honest max health / street bound / curve factor', [rat.maxHealth, ratBound, +foeCurveHealthMost(FOE_BOUND_ROWS.get(0)[2]).toFixed(2)], 'spec A asked for a bound >= 175 at level 45');
  expect('NET-FB', ratBound >= 175 && ratBound >= rat.maxHealth, 'Rat bound under the spec A figure');
}

console.log(fails ? `\n${fails} expectation(s) changed - re-read the NET findings` : '\nall probe expectations hold (findings reproduce)');
process.exitCode = fails ? 1 : 0;
