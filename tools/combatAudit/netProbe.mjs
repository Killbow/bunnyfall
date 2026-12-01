#!/usr/bin/env node
// Combat audit NET probe (diagnostic only; changes nothing at runtime).
// Feeds out-of-range values to the relay's own validators and referees, imported from production modules,
// and prints what each one accepts or clips. Run: node tools/combatAudit/netProbe.mjs
import { parseClient, validCastData, hitOwnerOf, hitSpellOf, peerFrameBudget, HIT_SPELL_SETTING_TOPS, HIT_HZ_MAX, HIT_ROOM_HZ_MAX, POSE_HZ_MAX, PARTY_MAX, CAST_SETTING_MAX, CAST_LEVEL_MAX } from '../../src/net/wire.js';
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
row('NET-01', 'parseClient(hit, dmg=1e308, z=1, p=1e9)', parsed.error ?? 'ACCEPTED', 'no field validation on the relay');
row('NET-01', 'hitOwnerOf(...) routes to', hitOwnerOf(evil));
row('NET-01', 'rate: client HIT_HZ_MAX / relay sender meter (pose) / per-target funnel', [HIT_HZ_MAX, POSE_HZ_MAX, HIT_ROOM_HZ_MAX]);
expect('NET-01', !parsed.error, 'expected the relay to accept any hit body (documents absence of a validator)');
row('NET-01', 'owner clamp PEER_HIT_DMG_MAX (exteriorFoes.js:126, dungeonContext.js:404)', 10000, 'one-shots any non-staff foe (the owner ignores a peer z:1 since S2.1)');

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
const fx = { type: 35, subType: -1, durationBase: 255, durationMod: 255, durationPerLevel: 255, chanceBase: 255, chanceMod: 255, chancePerLevel: 255, magnitudeBaseLow: 255, magnitudeBaseHigh: 255, magnitudeLevelBase: 255, magnitudeLevelHigh: 255, magnitudePerLevel: 255 };
const cast = validCastData({ to: 'peerB1234', level: CAST_LEVEL_MAX, spell: { element: 4, rangeType: 1, icon: 0, effects: [fx, { ...fx, type: 9, subType: 0 }, { ...fx, type: 10 }] } });
row('NET-CAST', `validCastData(Shield/Fortify/Heal all fields ${CAST_SETTING_MAX}, level ${CAST_LEVEL_MAX})`, cast ? 'ACCEPTED' : 'refused');
const gift = cast && allyCastSpell(cast.spell, { stranger: false });
row('NET-CAST', 'allyCastSpell keeps effects (party mate)', gift ? gift.effects.map((e) => [e.type, e.magnitudeBaseHigh, e.magnitudePerLevel]) : null);
row('NET-CAST', 'spellmaker SPINNER_RANGES magnitude/duration', { mb: SPINNER_RANGES.magnitudeBaseHigh, mpl: SPINNER_RANGES.magnitudePerLevel, db: SPINNER_RANGES.durationBase, dpl: SPINNER_RANGES.durationPerLevel });
row('NET-CAST', 'ally types / stranger types', { ally: [...ALLY_CAST_TYPES], stranger: [...STRANGER_CAST_TYPES] });
expect('NET-CAST', !!cast && !!gift && gift.effects.length === 3, 'receiver stopped accepting the gift (it should clamp, not refuse)');
{ // S2.2 (NET-05): the receiver clamps each power setting to the spellmaker's top; the per-level divisors stay as sent
  const topMag = (e, lv) => e.magnitudeBaseHigh + e.magnitudeLevelHigh * Math.floor(lv / Math.max(1, e.magnitudePerLevel));
  const per1 = validCastData({ to: 'peerB1234', level: CAST_LEVEL_MAX, spell: { element: 4, rangeType: 1, icon: 0, effects: [{ ...fx, magnitudePerLevel: 1, durationPerLevel: 1 }] } });
  const g1 = per1 && allyCastSpell(per1.spell, { stranger: false });
  const absorb = allyCastSpell({ effects: [{ ...fx, type: 20, subType: 255 }] }, { stranger: false });
  const within = gift && gift.effects.every((e) => ['magnitudeBaseHigh', 'magnitudeLevelHigh', 'durationBase', 'chanceBase'].every((k) => e[k] <= SPINNER_RANGES[k][1]));
  row('NET-CAST', 'gift settings after allyCastSpell: within SPINNER_RANGES tops', !!within);
  row('NET-CAST', 'Shield 255/255 per 1 at lv 30: top magnitude landed', g1 ? topMag(g1.effects[0], CAST_LEVEL_MAX) : null, 'was 7905; spellmaker top 100 + 100 x 30 = 3100');
  row('NET-CAST', 'Spell Absorption chanceBase 255 -> ', absorb?.effects[0]?.chanceBase, 'its own spinner top 50');
  expect('NET-CAST', !!within && g1 && topMag(g1.effects[0], CAST_LEVEL_MAX) === 3100 && absorb?.effects[0]?.chanceBase === 50, 'gift clamp changed');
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
