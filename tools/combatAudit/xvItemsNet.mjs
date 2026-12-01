#!/usr/bin/env node
// Cross-validation XV-A (items and network), 2026-11-30. Diagnostic only: imports production modules, changes nothing.
// Checks the external spec claims recorded in docs/combat-audit/work/XV-items-net.md.
// Run: node tools/combatAudit/xvItemsNet.mjs
// Deterministic: Math.random is a seeded mulberry32 while production code runs.

const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let _rng = mulberry32(1);
Math.random = () => _rng();
const seed = (s) => { _rng = mulberry32(s); };
const rolls = () => _rng();

const row = (id, what, got, note = '') => console.log(`${id.padEnd(9)} ${what.padEnd(66)} ${JSON.stringify(got)}${note ? `  # ${note}` : ''}`);

const { parseClient, hitSpellOf, peerFrameBudget, CAST_LEVEL_MAX, CAST_SETTING_MAX, CAST_EFFECTS_MAX } = await import('../../src/net/wire.js');
const { applySpell } = await import('../../src/magic/effects.js');
const { SPINNER_RANGES } = await import('../../src/magic/spellMaker.js');
const { guardSifritHealth, sifritTitanDamage, sifritImmuneToKill, sifritHpFor } = await import('../../src/systems/sifrit/sifritLaw.js');
const { staffBossBudget } = await import('../../src/characters/eliteFoes.js');
const { bossBudgetTake } = await import('../../src/combat/balance/foes.js');
const { cromwarkTitanDamage } = await import('../../src/world/wild/cromwarkRoster.js');
const { PEER_HIT_DMG_MAX } = await import('../../src/characters/exteriorFoes.js');

// ---------------------------------------------------------------------------------------------------------------
console.log('=== 1.1 strike-spell payload (`sp`, `lv`) on hit / own frames ===');
const fx = (type, subType, s = {}) => ({ type, subType, durationBase: 0, durationMod: 0, durationPerLevel: 0, chanceBase: 0, chanceMod: 0, chancePerLevel: 0,
  magnitudeBaseLow: 0, magnitudeBaseHigh: 0, magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 0, ...s });
const dmgFx = (v, per = 1) => fx(4, 0, { magnitudeBaseLow: v, magnitudeBaseHigh: v, magnitudeLevelBase: v, magnitudeLevelHigh: v, magnitudePerLevel: per });
const disFx = () => fx(5, 255, { chanceBase: 100 });
const forgedHit = (effects, lv, rangeType = 0) => ({ to: 'peerA1234', k: 'cell:1:1', i: 3, dmg: 0, kind: 'spell', lv, sp: { name: 'x', element: 4, rangeType, icon: 0, effects } });

// a. the relay: parseClient forwards a hit body without looking at it
{
  const parsed = parseClient(JSON.stringify({ t: 'hit', data: forgedHit([dmgFx(255), dmgFx(255), dmgFx(255)], 99) }), { hasHello: true });
  row('XV-1.1a', 'relay parseClient(hit with sp, lv 99, settings 255)', parsed.error ?? 'ACCEPTED');
  const own = parseClient(JSON.stringify({ t: 'own', data: forgedHit([disFx()], 30) }), { hasHello: true });
  row('XV-1.1a', 'relay parseClient(own with sp Disintegrate)', own.error ?? 'ACCEPTED');
}
// b. the owner's validator: hitSpellOf (wire.js) bounds
{
  const lv99 = hitSpellOf(forgedHit([dmgFx(255)], 99));
  const lv30 = hitSpellOf(forgedHit([dmgFx(255), dmgFx(255), dmgFx(255)], 30));
  const four = hitSpellOf(forgedHit([dmgFx(255), dmgFx(255), dmgFx(255), dmgFx(255)], 30));
  const s256 = hitSpellOf(forgedHit([dmgFx(256)], 30));
  const dis = hitSpellOf(forgedHit([disFx(), disFx(), disFx()], 30));
  row('XV-1.1b', `hitSpellOf lv 99 (CAST_LEVEL_MAX=${CAST_LEVEL_MAX})`, lv99 === null ? 'REJECTED' : 'accepted', 'spec says lv 99 lands; it does not');
  row('XV-1.1b', 'hitSpellOf lv 30, 3x Damage Health settings 255', lv30 ? 'ACCEPTED' : 'rejected', `CAST_SETTING_MAX=${CAST_SETTING_MAX}, spellmaker max ${SPINNER_RANGES.magnitudeLevelHigh[1]}`);
  row('XV-1.1b', `hitSpellOf 4 effects (CAST_EFFECTS_MAX=${CAST_EFFECTS_MAX})`, four === null ? 'REJECTED' : 'accepted');
  row('XV-1.1b', 'hitSpellOf setting 256', s256 === null ? 'REJECTED' : 'accepted');
  row('XV-1.1b', 'hitSpellOf 3x Disintegrate (type 5, sub 255, chance 100)', dis ? 'ACCEPTED' : 'rejected');
}
// c. the real spell engine (effects.js applySpell), with the peer stand-in caster the owner uses
//    (onlineSessionWorld.js:160 and dungeonContext.js:5986: caster = { entity: { level } }).
const foeEntity = (hp) => ({ health: hp, maxHealth: hp, level: 20, activeEffects: [], stats: {}, items: [], mobileType: 1000 });
function land(effects, lv, rangeType, hp = 1e6, s = 7, target = foeEntity(hp), door = (n) => n) {
  seed(s);
  const sp = hitSpellOf(forgedHit(effects, lv, rangeType));
  if (!sp) return { rejected: true };
  const writes = [];
  const sinks = { hurt: (n, o) => { writes.push({ n, whole: !!o?.whole }); target.health -= door(n, o); }, heal: () => {}, drainMagicka: () => {}, drainFatigue: () => {} };
  const r = applySpell(sp.spell, sp.level, target, sinks, rolls, { entity: { level: sp.level } }, { peerCaster: 'peerA1234' });
  return { writes, total: writes.reduce((a, w) => a + w.n, 0), r };
}
{
  // Since S2.1 (fix plan R1) the owner's hitSpellOf drops a record past the spellmaker's tops, so the forged rows read
  // "dropped"; a legal record lands through the frame's one bound (peerFrameBudget, PEER_HIT_DMG_MAX with the blow).
  const shown = (x) => (x.rejected ? 'dropped (hitSpellOf)' : { total: x.total, writes: x.writes.map((w) => w.n) });
  const forged = land([dmgFx(255), dmgFx(255), dmgFx(255)], 30, 0);
  const legal = land([dmgFx(100, 1), dmgFx(100, 1), dmgFx(100, 1)], 30, 0);
  const forgedSave = land([dmgFx(255), dmgFx(255), dmgFx(255)], 30, 2);
  row('XV-1.1c', 'forged dmg:0 frame, 3x DH 255/255 per 1, lv 30, range 0 (no save)', shown(forged), `PEER_HIT_DMG_MAX=${PEER_HIT_DMG_MAX}`);
  row('XV-1.1c', 'same, rangeType 2 (save and resist roll on a plain foe)', shown(forgedSave));
  const cap = peerFrameBudget(0, PEER_HIT_DMG_MAX);
  row('XV-1.1c', 'legal spellmaker max, 3x DH 100/100 per 1, lv 30, range 0', { total: legal.total, landed: legal.writes.reduce((a, w) => a + cap(w.n), 0) }, 'SPINNER_RANGES top, inside the frame bound');
  row('XV-1.1c', 'spec number: lv 99, 3 x (255 + 255*99)', 3 * (255 + 255 * 99), 'not reachable: lv > 30 is rejected');
  const dot = land([fx(1, 0, { magnitudeBaseLow: 255, magnitudeBaseHigh: 255, magnitudeLevelBase: 255, magnitudeLevelHigh: 255, magnitudePerLevel: 1, durationBase: 255, durationMod: 0, durationPerLevel: 1 })], 30, 0);
  row('XV-1.1c', 'forged Continuous Damage 255, duration 255', dot.rejected ? 'dropped (hitSpellOf)' : { continuous: dot.r?.continuous ?? 0, firstRound: dot.total });
}
// d. Disintegrate (chance 100 is a legal spinner value): the owner rolls it, and since S2.1 the peer sink lands its
//    whole write as a blow inside the frame bound, and not at all on Sifrit. Door model: exteriorFoes.js peerSpellSinks
//    and dungeonContext.js landPeerBlow are closures; their helpers are applied here in the order they apply them.
{
  const d = land([disFx(), disFx(), disFx()], 30, 0, 50_000);
  row('XV-1.1d', 'forged 3x Disintegrate on a 50000 hp foe: sink writes', d.rejected ? 'dropped' : d.writes.map((w) => `${w.n}${w.whole ? ' whole' : ''}`));
  const peerWrite = (entity, door) => { const c = peerFrameBudget(0, PEER_HIT_DMG_MAX); return (n, o) => (o?.whole && sifritImmuneToKill(entity, true) ? 0 : door(c(n, o))); };
  const sifHp = sifritHpFor(4);
  const sif = { sifrit: true, health: sifHp, maxHealth: sifHp, staffBoss: { purple: true }, activeEffects: [] };
  guardSifritHealth(sif);
  land([disFx(), disFx(), disFx()], 30, 0, sifHp, 7, sif, peerWrite(sif, (n) => sifritTitanDamage(sif, n)));
  row('XV-1.1d', `Sifrit (4p, ${sifHp} hp) after one peer 3x Disintegrate frame`, { hp: sif.health, lostPct: Math.round(1000 * (sifHp - sif.health) / sifHp) / 10 }, 'was 6% (16168); immune for peers too');
  const own = { sifrit: true, health: sifHp, maxHealth: sifHp };
  row('XV-1.1d', 'same Disintegrate cast by the owner herself', sifritImmuneToKill(own, true) ? 'IMMUNE (no damage)' : 'lands');
  const bossHp = 2000;
  // R4.4 (13 C6): both doors take a staff boss's blow through its per-fighter budget (bossBudgetTake): a fresh peer's
  // purse holds 3 s of the budget, the rest waits in its bank. Before: spell x0.1 then staffBossHit 1% / fighters (20).
  const sb = { maxHealth: bossHp, health: bossHp, bossBudget: { ...staffBossBudget(bossHp, 30) } };
  const ext = bossBudgetTake(sb, 'peerA', Math.min(bossHp, PEER_HIT_DMG_MAX), 0);
  row('XV-1.1d', `staff boss ${bossHp} hp (either door), one peer Disintegrate-sized write`, { lost: ext, budget: +sb.bossBudget.dps.toFixed(1) }, 'R4.4: the purse (was 20 outdoors, 2000 underground)');
  const titan = { maxHealth: 8000, health: 8000 };
  row('XV-1.1d', 'exterior door, Cromwark titanheart 8000 hp, peer Disintegrate write', { lost: cromwarkTitanDamage(titan, Math.min(titan.health, PEER_HIT_DMG_MAX)) }, 'was 8000 (whole skipped the 25% cap)');
}
// e. regression check for the NET-14 fix: does any classic SPELLS.STD record carry a setting above the spinner top?
{
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { readSpellsStd } = await import('../../src/formats/spellsStd.js');
  const arena2 = process.env.ARENA2_PATH ?? '../bunnyfall-data/ARENA2';
  const stdPath = path.resolve(arena2, 'SPELLS.STD');
  if (!fs.existsSync(stdPath)) row('XV-1.1e', 'SPELLS.STD', 'not found', stdPath);
  else {
    const { bunnySpells } = await import('../../src/magic/bunnySpells.js');
    const { signatureSpell } = await import('../../src/magic/signatureSpells.js');
    const { PATHS } = await import('../../src/characters/arcanePaths.js');
    const book = [...readSpellsStd(fs.readFileSync(stdPath)), ...bunnySpells(), ...PATHS.map((q) => signatureSpell(q.id))];
    const over = [];
    for (const s of book) {
      for (const e of s.effects ?? []) {
        for (const [k, [, hi]] of Object.entries(SPINNER_RANGES)) if ((e[k] ?? 0) > hi) over.push(`${s.name}:${e.type},${e.subType}:${k}=${e[k]}`);
      }
    }
    row('XV-1.1e', `SPELLS.STD + Bunnyfall + signature records (${book.length}) with a setting above SPINNER_RANGES`, over.length, over.slice(0, 6).join(' | '));
    // S2.1: the records an honest client can strike with must all pass the owner's hitSpellOf, vampire disciplines too.
    const { DISCIPLINES } = await import('../../src/systems/vampire/disciplineLaw.js');
    const disc = DISCIPLINES.map((q) => ({ name: q.id, element: q.element, rangeType: q.range, effects: q.slots.map((x) => ({ type: x.type, subType: x.subType, ...x.settings })) }));
    const { hitSpellFields } = await import('../../src/net/wire.js');
    // the striker's own send path (hitSpellFields), then the owner's check (hitSpellOf)
    const dropped = [...book, ...disc].filter((s) => { const f = hitSpellFields(s, 30); return !!f && !hitSpellOf(f); });
    row('XV-1.1e', `honest records (${book.length} + ${disc.length} disciplines) hitSpellOf drops (S2.1)`, dropped.length, dropped.slice(0, 6).map((s) => s.name).join(' | '));
  }
}

// ---------------------------------------------------------------------------------------------------------------
console.log('\n=== 1.2 /v1/prof/temper re-signs the record with `g` (mods) and `x` (look); the market re-mint keeps both (S1.2, EQP-13) ===');
{
  const { RECIPES } = await import('../../src/net/recipeLaw.js');
  const { mintProductRecord, readProductRecord, modsOf, lookOf, MINT_VERSION } = await import('../../src/net/productRecord.js');
  const { mintPiece, temperItem, asMinted } = await import('../../src/professions/smithItems.js');
  const { itemMaxDamage } = await import('../../src/characters/weapons.js');
  const { itemArmorValue } = await import('../../src/items/armorMaterials.js');
  const env = { subtle: null, nowS: 1_800_000_000 };   // unsigned records (privateKey null): same claims, no signature
  const cases = [['weapon', RECIPES.find((r) => r.kind === 'weapon' && r.material >= 1)], ['plate', RECIPES.find((r) => r.kind === 'plate')]];
  for (const [kind, r] of cases) {
    if (!r) { row('XV-1.2', `${kind} recipe`, 'none found'); continue; }
    const prov = 'a1b2c3d4e5f60718';
    const g = [12, 20, 15, 10];   // h, t, l, a inside CRAFTWORK_SWING 40
    const x = kind === 'plate' ? 2 : undefined;
    const base = { p: prov, s: 'acct1234', h: 'char1234', r: r.id, q: 1, m: null, c: 4242, v: MINT_VERSION };
    let crafted = null;
    try { crafted = await mintProductRecord({ ...base, g, ...(x !== undefined ? { x } : {}) }, null, env); } catch (e) { row('XV-1.2', `${r.id} mint`, String(e.message)); continue; }
    const c = readProductRecord(crafted);
    // server-account/src/profCraft.js temperPiece, the claim set passed on temper (S1.2: x and g kept; before: neither)
    const tempered = await mintProductRecord({ p: c.p, s: c.s, h: c.h, r: c.r, q: 2, m: c.m, c: c.c, a: c.a === 1, u: c.u ?? null, f: c.f ?? null, v: c.v ?? null, x: c.x ?? null, g: c.g ?? null }, null, env);
    const oldTempered = await mintProductRecord({ p: c.p, s: c.s, h: c.h, r: c.r, q: 2, m: c.m, c: c.c, a: c.a === 1, u: c.u ?? null, f: c.f ?? null, v: c.v ?? null }, null, env);
    row('XV-1.2', `${r.id}: record mods/look before -> after temper`, { before: [modsOf(crafted), lookOf(crafted)], after: [modsOf(tempered), lookOf(tempered)] });
    seed(11);
    const item = mintPiece({ recipe: r.id, quality: 1, seed: 4242, version: MINT_VERSION, look: x ?? null, mods: { h: g[0], t: g[1], l: g[2], a: g[3] } }, prov);
    const before = { craftMods: item.craftMods, maxCondition: item.maxCondition, weight: item.weightInKg, dmg: item.group === 'Weapons' ? itemMaxDamage(item) : undefined, av: item.group === 'Armor' ? itemArmorValue(item) : undefined, asMinted: asMinted(item) };
    const honest = mintPiece({ recipe: r.id, quality: 2, seed: 4242, version: MINT_VERSION, look: x ?? null, mods: { h: g[0], t: g[1], l: g[2], a: g[3] } }, prov);
    const ok = temperItem(item, { quality: 2, record: tempered }, rolls);
    const after = { ok, craftMods: item.craftMods, maxCondition: item.maxCondition, weight: item.weightInKg, dmg: item.group === 'Weapons' ? itemMaxDamage(item) : undefined, av: item.group === 'Armor' ? itemArmorValue(item) : undefined };
    row('XV-1.2', `${r.id}: piece before temper (q1)`, before);
    row('XV-1.2', `${r.id}: piece after temper with the re-signed record (q2)`, after, after.maxCondition === honest.maxCondition && after.weight === honest.weightInKg ? 'FIXED (S1.2): t/l kept' : 'DEFECT (EQP-13)');
    // a piece whose record a temper re-signed before S1.2 (no g): the piece's own craftMods stand in
    const old = mintPiece({ recipe: r.id, quality: 1, seed: 4242, version: MINT_VERSION, look: x ?? null, mods: { h: g[0], t: g[1], l: g[2], a: g[3] } }, prov);
    temperItem(old, { quality: 2, record: oldTempered }, rolls);
    row('XV-1.2', `${r.id}: temper with a record that lost g (re-signed before S1.2)`, { craftMods: old.craftMods, maxCondition: old.maxCondition, weight: old.weightInKg });
    row('XV-1.2', `${r.id}: q2 minted with its mods (what g would give)`, { maxCondition: honest.maxCondition, weight: honest.weightInKg });
    // a future judge rule that compares item.craftMods with modsOf(row.record) (EQP-01's fix as written)
    const convicts = JSON.stringify(item.craftMods ?? null) !== JSON.stringify(modsOf(tempered));
    row('XV-1.2', `${r.id}: EQP-01-style compare(item.craftMods, modsOf(record)) after temper`, convicts ? 'MISMATCH (would convict)' : 'match');
  }
  // the market re-mints a listed piece from server-account/src/marketShared.js pieceOf (the real one, from a products row)
  const { pieceOf } = await import('../../server-account/src/marketShared.js');
  for (const kind of ['weapon', 'plate']) {
    const r = RECIPES.find((q) => q.kind === kind && (kind !== 'weapon' || q.material >= 1));
    const g = [12, 20, 15, 10], x = kind === 'plate' ? 2 : null, prov = 'a1b2c3d4e5f60718';
    const record = await mintProductRecord({ p: prov, s: 'acct1234', h: 'char1234', r: r.id, q: 1, m: null, c: 4242, v: MINT_VERSION, g, ...(x == null ? {} : { x }) }, null, env);
    const piece = pieceOf({ provenance: prov, recipe: r.id, quality: 1, seed: 4242, maker: null, marked: 0, template: r.templateIndex, material: r.material ?? 0, record }, 1000);
    const sold = mintPiece(piece, prov);
    const made = mintPiece({ recipe: r.id, quality: 1, seed: 4242, version: MINT_VERSION, look: x, mods: { h: g[0], t: g[1], l: g[2], a: g[3] } }, prov);
    const same = JSON.stringify(sold.craftMods) === JSON.stringify(made.craftMods) && sold.maxCondition === made.maxCondition && sold.name === made.name;
    row('XV-1.2', `${r.id}: market re-mint from pieceOf: mods / look / craftMods`, [piece.mods ?? null, piece.look ?? null, sold.craftMods ?? null], same ? 'FIXED (S1.2): same piece as crafted' : 'DEFECT (EQP-13): plainer than crafted');
  }
}

// ---------------------------------------------------------------------------------------------------------------
console.log('\n=== 1.3 live-obtainable templates and shop records the account worker\'s item law does not know ===');
{
  const { execFileSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const pathMod = await import('node:path');
  const ROOT = pathMod.resolve(pathMod.dirname(fileURLToPath(import.meta.url)), '../..');
  const runChild = (code, input = '') => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: ROOT, input, encoding: 'utf8', maxBuffer: 64 << 20 }).trim().split('\n').pop());
  // Client side, in its own process: every module that registers a custom template, plus the shop pieces as players get them.
  const client = runChild(`
    const mods = ['src/cards/iliacItems.js','src/items/ayleidStones.js','src/items/crossbow.js','src/items/gems.js','src/items/walletItem.js','src/mods/rriInstall.js',
      'src/professions/foragingInstall.js','src/professions/profTemplates.js','src/systems/eliteGates/weirKey.js','src/systems/festival/soulCake.js','src/systems/heavyGear.js',
      'src/systems/legacy/heirloom.js','src/systems/livingWorld/keepsake.js','src/systems/lockpick/lockpickItem.js','src/systems/naval/comeSailAwayItems.js',
      'src/systems/naval/navalStores.js','src/systems/naval/tradeGoods.js','src/systems/naval/treasureCharts.js','src/systems/necromancy/necromancy.js',
      'src/systems/scrolls/spellScrolls.js','src/systems/starfall/starglass.js','src/systems/survival/items.js','src/systems/survival/restItems.js',
      'src/systems/upkeep/upkeepItemRows.js','src/systems/vampire/thralls.js','src/underwater/deepWatersFishItems.js','src/world/wild/nyxShop.js','src/worldEvents/gateSpoils.js',
      'src/items/sentinelShop.js'];
    let s = 1; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const { customTemplateRows } = await import('./src/items/itemTemplates.js');
    const from = {}; const failed = [];
    for (const m of mods) { const before = new Set(customTemplateRows().map((t) => t.index)); try { await import('./' + m); } catch (e) { failed.push(m + ': ' + String(e.message).slice(0, 80)); }
      for (const t of customTemplateRows()) if (!before.has(t.index)) from[t.index] = t.name + ', first registered while importing ' + m; }
    const items = [];
    const nyx = await import('./src/world/wild/nyxShop.js');
    items.push({ src: 'nyx coin', it: nyx.nyxCoins(5) });
    for (const g of nyx.NYX_GEAR) items.push({ src: 'nyx gear ' + g.id, it: nyx.mintNyxGear(g) });
    for (const g of nyx.NYX_GARMENTS) items.push({ src: 'nyx garment ' + g.id, it: nyx.mintNyxGarment(g, 'male') });
    const nec = await import('./src/systems/necromancy/necromancy.js');
    items.push({ src: 'necromancy corpse', it: nec.mintCorpses(2) });
    const thr = await import('./src/systems/vampire/thralls.js');
    items.push({ src: 'vial of vitae', it: thr.mintVial(0, 50) });
    const sen = await import('./src/items/sentinelShop.js'); const { SENTINEL_OFFERS } = await import('./src/net/sentinelLaw.js');
    for (const o of SENTINEL_OFFERS) { const it = sen.sentinelPiece(o.id); if (it) items.push({ src: 'sentinel ' + o.id, it }); }
    const { REWARDS } = await import('./src/net/hopersHold.js'); const lr = await import('./src/items/lootRarity.js'); const { createWeapon } = await import('./src/combat/enemyEquipment.js');
    await import('./src/items/lawShopRows.js');   // the imprint records (S1.1; src/world/wild/hopersHold.js needs the UI)
    for (const r of REWARDS.filter((x) => x.kind === 'imprint')) { const base = { group: 'Weapons', ...createWeapon(120, 6) }; const it = lr.applyRarity(base, 'rare', Math.random); it.isIdentified = true; it.imprint = r.id; items.push({ src: 'hopers imprint ' + r.id, it }); }
    console.log(JSON.stringify({ from, failed, items }));`);
  if (client.failed.length) row('XV-1.3', 'client modules that failed to import in node', client.failed);
  // Worker side, in a clean process: the account service's whole import graph, then its own law and judge.
  const worker = runChild(`
    let buf = ''; for await (const c of process.stdin) buf += c; const { from, items } = JSON.parse(buf);
    await import('./server-account/src/index.js');
    const law = await import('./src/items/itemLaw.js'); const { judgeSave } = await import('./server-account/src/judge.js');
    const unknownTemplates = Object.entries(from).filter(([i]) => !law.lawTemplate(Number(i))).map(([i, m]) => i + ' (' + m + ')');
    const judged = items.map(({ src, it }) => ({ src, t: it.templateIndex, findings: law.itemFindings(it) }));
    const save = { level: 30, gold: 0, items: items.map((x) => x.it) };
    let whole = null; try { const j = judgeSave(save, null, { level: 30 }); whole = { count: j.count, codes: [...new Set(j.findings.map((f) => f.code))] }; } catch (e) { whole = { error: String(e.message).slice(0, 120) }; }
    console.log(JSON.stringify({ registered: Object.keys(from).length, unknownTemplates, judged, whole }));`, JSON.stringify(client));
  row('XV-1.3', `custom templates registered by client modules: ${worker.registered}; unknown to the worker law`, worker.unknownTemplates, worker.unknownTemplates.length ? 'DEFECT (EQP-12)' : 'FIXED (S1.1)');
  for (const j of worker.judged) if (j.findings.length) row('XV-1.3', `worker itemFindings: ${j.src} (t ${j.t})`, j.findings);
  row('XV-1.3', 'pieces judged with no finding', worker.judged.filter((j) => !j.findings.length).map((j) => j.src));
  row('XV-1.3', 'judgeSave on a save holding them all', worker.whole, worker.whole?.count ? 'DEFECT: law > 0 -> verdict.js holdOf -> held = law' : 'FIXED (S1.1): no finding, no hold');
}

// ---------------------------------------------------------------------------------------------------------------
console.log('\n=== spec B 1.3 bugs 1-4: classic enchantment signs, HealthLeech(0), SoulBound, RepairsObjects ===');
{
  const ench = await import('../../src/magic/enchantments.js');
  const cat = await import('../../src/magic/enchantmentCatalogue.js');
  const { applyEnchantments, enchantDecision, itemEnchantmentPower } = await import('../../src/magic/enchanting.js');
  const { itemFindings } = await import('../../src/items/itemLaw.js');
  const { entityArmorMod } = await import('../../src/characters/entityMods.js');
  const { pcaaoArmorToHit } = await import('../../src/combat/pcaao.js');
  const { setItemFields, mintCondition } = await import('../../src/items/itemTemplates.js');
  const { ARMOR_MATERIAL } = await import('../../src/items/armorMaterials.js');
  const { createWeapon } = await import('../../src/combat/enemyEquipment.js');
  const T = (await import('../../src/formats/magicDef.js')).ENCHANTMENT_TYPES;
  const S = (k, p = -1, o) => cat.enchantmentSettings(k, p, o);
  const cuirass = () => mintCondition(setItemFields({ group: 'Armor', templateIndex: 102, material: ARMOR_MATERIAL.Daedric }));
  const humanoidNear = { nearbyFoes: () => [{ mobileType: 128 }] };
  const wearer = (rows, ctx = humanoidNear) => {
    const it = cuirass();
    if (rows.length) it.enchantments = rows.map((r) => ({ type: T[r[0]], param: r[1] ?? -1 }));
    it.equipSlot = 0;
    const e = { isPlayer: true, items: [it], armorValues: new Array(7).fill(60), stats: {}, skills: [], career: {}, activeEffects: [] };
    const m = ench.computeEnchantmentMods(e, ctx);
    return { e, m };
  };
  // DFU DaggerfallEntity.cs:400-418: Increased is a min-set, Decreased a MAX-set (`amount > DecreasedArmorValueModifier`).
  const dfuDecreased = (v) => Math.max(0, v);
  for (const [label, rows, dfu] of [['none', [], 0], ['StrengthensArmor', [['StrengthensArmor']], -5], ['WeakensArmor', [['WeakensArmor']], dfuDecreased(ench.WEAKENS_ARMOR_VALUE)],
    ['BadReactionsFrom(Humanoid), humanoid near', [['BadReactionsFrom', 0]], dfuDecreased(ench.BAD_REACTIONS_ARMOR)]]) {
    const { e, m } = wearer(rows);
    const stock = entityArmorMod(e, 2);   // formulas.js:186 adds armorValues + entityArmorMod to the ATTACKER's chance
    const pc = pcaaoArmorToHit(e, 2) - 100;   // pcaao.js:217: 100 - enchantArmorMod - points, added to the attacker's chance
    row('B1-3', `${label}: fold inc/dec/hitMod`, [m.increasedArmorMod, m.decreasedArmorMod, m.chanceToHitMod]);
    // S1.5 (lane S1) fixes the fold (stock = DFU); S3a.5 (lane S3a) fixes the PCAAO sign (pcaao.js pcaaoArmorToHit).
    row('B1-3', `${label}: attacker to-hit delta stock / PCAAO / DFU`, [stock, pc, dfu], `negative = harder to hit the wearer; stock ${stock === dfu ? 'FIXED (S1.5)' : 'DEFECT'}, PCAAO ${pc === dfu ? 'FIXED (S3a.5)' : 'DEFECT (EQP-14, S3a.5)'}`);
  }
  // How much the PCAAO +5 moves real hit chance: averaged over struck parts, raw and clamped 3..97 (characterScaling.toHitAgainst).
  const arena2 = process.env.ARENA2_PATH ?? '../bunnyfall-data/ARENA2';
  try {
    const { buildArchetype, toHitAgainst } = await import('./characterScaling.mjs');
    for (const [arch, armor] of [['warrior', undefined], ['mage', 'none']]) {
      for (const foe of [{ level: 5, isClass: false, stat: 45, material: 0 }, { level: 20, isClass: true, stat: 60, material: 5 }]) {
        const p = buildArchetype(arena2, arch, 20, { armor });
        const base = toHitAgainst(p, 20, foe);
        p._enchantMods = { ...(p._enchantMods ?? {}), increasedArmorMod: ench.STRENGTHENS_ARMOR_VALUE, decreasedArmorMod: 0 };
        const str = toHitAgainst(p, 20, foe);
        const r1 = (v) => Math.round(v * 10) / 10;
        row('B3', `PCAAO to-hit, L20 ${arch} vs L${foe.level} ${foe.isClass ? 'class' : 'monster'}: raw/clamped none -> Strengthens`, [r1(base.pcaao), r1(base.pcaaoClamped), r1(str.pcaao), r1(str.pcaaoClamped)]);
      }
    }
  } catch (err) { row('B3', 'characterScaling archetypes (need ARENA2)', 'skipped', String(err.message).slice(0, 80)); }

  // Bug 2b: HealthLeech(0) "Whenever used" on a piece that is never used or swung.
  {
    const it = cuirass();
    const power = itemEnchantmentPower(it);
    const powers = [22, 18, 16, 33, 28].map((p) => S('EnhancesSkill', p));
    const without = enchantDecision(it, powers, [], { gold: 1e9 });
    const withLeech = enchantDecision(it, powers, [S('HealthLeech', 0)], { gold: 1e9 });
    row('B2', `Daedric cuirass power ${power}: 5x EnhancesSkill without / with HealthLeech(0)`, [without.kind, without.cost, withLeech.kind, withLeech.cost]);
    const made = applyEnchantments(cuirass(), [...powers, S('HealthLeech', 0)]);
    row('B2', 'law on that cuirass (itemFindings)', itemFindings(made));
    const wornFor = (item) => {
      item.equipSlot = 0;
      let hurt = 0;
      const e = { isPlayer: true, items: [item], activeEffects: [] };
      for (let r = 1; r <= 8000; r++) ench.enchantmentMagicRound(e, r, { nowMinutes: 60 * 24 * 30 + r, ctx: { hurtSelf: (n) => { hurt += n; }, nearbyFoes: () => [] } });
      return { hurt, skills: e._enchantMods?.skillMods ?? null };
    };
    const a = wornFor(made);
    const b = wornFor(applyEnchantments(cuirass(), [powers[0], S('HealthLeech', 1)]));
    row('B2', 'HP lost over 8000 worn magic rounds: HealthLeech(0) / HealthLeech(1 daily)', [a.hurt, b.hurt], 'param 0 bites only on Used/Strikes (enchantments.js:374-383)');
    row('B2', 'skill mods from the HealthLeech(0) cuirass', a.skills);
    // S1.7 (D9a): offered and lawful only on a weapon or beside Cast When Used; a cuirass laid before law 17 keeps it
    const opts = (item, powers = []) => cat.primaryPick('HealthLeech', { item, powers, selectingPowers: false })?.options?.map((o) => o.param);
    const cwu = S('CastWhenUsed', 64);
    row('B2', 'HealthLeech params offered: cuirass / cuirass with Cast When Used / Daedric longsword', [opts(cuirass()), opts(cuirass(), [cwu]), opts(createWeapon(120, 9))], 'S1.7: 0 = whenever used');
    const withCwu = applyEnchantments(cuirass(), [...powers.slice(0, 3), cwu, S('HealthLeech', 0)]);
    const sword = applyEnchantments(createWeapon(120, 9), [S('EnhancesSkill', 22), S('HealthLeech', 0)]);
    const oldCuirass = { ...made, enchantments: made.enchantments.map(({ law, ...r }) => r) };
    row('B2', 'law: cuirass + Cast When Used / Daedric longsword / the cuirass laid before law 17', [itemFindings(withCwu), itemFindings(sword), itemFindings(oldCuirass)], 'expect all []');
  }
  // Bug 4a: SoulBound (Lich) forces EnhancesSkill(22) on top of a chosen EnhancesSkill(22).
  {
    const es22 = S('EnhancesSkill', 22);
    const pick = cat.pickEnchantment('SoulBound', 32, { powers: [es22] });
    row('B4', 'pickEnchantment(SoulBound Lich) with EnhancesSkill(22) already chosen', { kind: pick?.kind, forcedPowers: pick?.powers?.map((p) => p.key) });
    const forced = cat.forcedEnchantments('SoulBound', 32);
    const offered = cat.primaryPick('EnhancesSkill', { powers: [S('SoulBound', 32), ...forced.powers] });
    row('B4', 'reverse order: EnhancesSkill picker after SoulBound Lich offers 22?', offered?.options?.some((o) => o.param === 22) ?? null);
    const w = createWeapon(120, 9);
    const dec = enchantDecision(w, [es22, S('SoulBound', 32), ...forced.powers], forced.sideEffects, { gold: 1e9 });
    const made = applyEnchantments(w, [es22, S('SoulBound', 32), ...forced.powers, ...forced.sideEffects]);
    made.equipSlot = 0;
    const e = { isPlayer: true, items: [made], activeEffects: [] };
    row('B4', 'decision / law / skillMods[22] on that Daedric longsword', [dec.kind, itemFindings(made), ench.computeEnchantmentMods(e, { nearbyFoes: () => [] }).skillMods[22]], `ENHANCE_SKILL_MOD=${ench.ENHANCE_SKILL_MOD}; S1.6: law finding on a row laid now, folds once`);
    // the same piece made before item law 17 (rows unstamped): the law keeps its copies, the runtime folds one (D9)
    const old = { ...made, enchantments: made.enchantments.map(({ law, ...r }) => r) };
    const eo = { isPlayer: true, items: [old], activeEffects: [] };
    row('B4', 'same piece laid before law 17: law / skillMods[22]', [itemFindings(old), ench.computeEnchantmentMods(eo, { nearbyFoes: () => [] }).skillMods[22]], 'expect [] and 15 (was 30)');
  }
  // Bug 4b: RepairsObjects stacks (one setting, so primaryPick adds it before the secondary-duplicate filter).
  {
    const it = cuirass();
    const ro = S('RepairsObjects');
    const list = cat.primaryPickerList(true, { item: it, powers: [ro] });
    const again = cat.primaryPick('RepairsObjects', { powers: [ro] });
    row('B4', 'RepairsObjects offered again with one chosen / pick kind', [list.includes('RepairsObjects'), again?.kind, again?.options?.length ?? null], 'S1.6: not offered twice (DFU DaggerfallItemMakerWindow.cs:834 returns before :851)');
    const two = applyEnchantments(createWeapon(120, 9), [ro, ro]);
    const eight = applyEnchantments(createWeapon(120, 9), [...Array.from({ length: 8 }, () => ro), S('HealthLeech', 0)]);
    row('B4', 'Daedric longsword: power / 2x RO law / 8x RO + HealthLeech(0) cost and law', [itemEnchantmentPower(createWeapon(120, 9)), itemFindings(two), 8 * ro.enchantCost - 4000, itemFindings(eight)]);
    const mend = (n) => {
      const worn = applyEnchantments(cuirass(), Array.from({ length: n }, () => S('RepairsObjects')));
      worn.enchantments = worn.enchantments.map(({ law, ...r }) => r);   // as a piece laid before law 17 holds them
      worn.equipSlot = 0;
      const sword = { ...createWeapon(120, 9), currentCondition: 100 };
      const e = { isPlayer: true, items: [worn, sword], activeEffects: [] };
      const before = sword.currentCondition;
      for (let r = 1; r <= 4; r++) ench.enchantmentMagicRound(e, r, { nowMinutes: r, ctx: { nearbyFoes: () => [] } });
      return sword.currentCondition - before;
    };
    row('B4', 'sword condition mended in one 4-round tick with 1 / 8 RepairsObjects', [mend(1), mend(8)], 'S1.6: 8 old copies mend as one');
  }
}

console.log('\n=== 1.3c siegeRef parity for the crossbow (563) and Royal Ballista (564), reference only (RNG-02) ===');
{
  const { siegeBlowMax, SIEGE_WEAPON_MAX } = await import('../../src/net/siegeRef.js');
  for (const w of [130, 563, 564]) row('XV-1.3c', `siegeBlowMax(${w}, Daedric) / in SIEGE_WEAPON_MAX`, [siegeBlowMax(w, 9), w in SIEGE_WEAPON_MAX]);
}

console.log('\n=== S1.3 craft mods inside the recipe\'s lawful range: item law and judgeProducts (EQP-01) ===');
{
  const { RECIPES } = await import('../../src/net/recipeLaw.js');
  const { mintProductRecord, readProductRecord, MINT_VERSION } = await import('../../src/net/productRecord.js');
  const { mintPiece, temperItem } = await import('../../src/professions/smithItems.js');
  const { craftModBounds } = await import('../../src/net/craft/craftLaw.js');
  const { itemFindings, ITEM_LAW_VERSION } = await import('../../src/items/itemLaw.js');
  const { judgeProducts, JUDGE_VERSION } = await import('../../server-account/src/judge.js');
  const env = { subtle: null, nowS: 1_800_000_000 };
  row('S1.3', 'ITEM_LAW_VERSION / JUDGE_VERSION', [ITEM_LAW_VERSION, JUDGE_VERSION]);
  // A one-row products table, as D1 answers judgeProducts' SELECT.
  const dbOf = (row_) => ({ prepare: () => ({ bind: () => ({ all: async () => ({ results: [row_] }) }) }) });
  const judged = async (it, rec, r) => (await judgeProducts(dbOf({ provenance: it.provenance, recipe: r.id, template: it.templateIndex, material: it.material ?? null, quality: it.quality, owner: 'acct1234', credited: 1, record: rec }),
    [{ provenance: it.provenance, t: it.templateIndex, m: it.material, q: it.quality, w: 0, ...(it.craftMods ? { g: it.craftMods } : {}) }])).findings.map((f) => f.code);
  for (const id of ['longsword:daedric', 'cuirass:daedric', 'dagger:steel', 'cuirass:iron']) {
    const r = RECIPES.find((q) => q.id === id);
    const b = craftModBounds(id);
    const top = { h: b.h[1], t: b.t[1], l: b.l[0], a: b.a[0] };   // the honest extremes
    const prov = 'a1b2c3d4e5f60718', g = [top.h, top.t, top.l, top.a];
    const signed = await mintProductRecord({ p: prov, s: 'acct1234', h: 'char1234', r: id, q: 1, m: null, c: 4242, v: MINT_VERSION, g }, null, env);
    const piece = mintPiece({ recipe: id, quality: 1, seed: 4242, version: MINT_VERSION, mods: top }, prov);
    const over = { ...piece, craftMods: { ...top, h: top.h + 1 } };
    const forged = { ...piece, craftMods: { h: 1000, t: 0, l: 0, a: 1000 } };
    row('S1.3', `${id}: lawful range h/t/l/a`, b);
    row('S1.3', `${id}: law on the honest top / h one over / h 1000`, [itemFindings(piece), itemFindings(over), itemFindings(forged)], 'expect [], [crafted], [crafted, shape]');
    // tempered with the S1.2 record (g kept) and with a record a temper re-signed before S1.2 (g lost)
    const c = readProductRecord(signed);
    const kept = await mintProductRecord({ p: c.p, s: c.s, h: c.h, r: c.r, q: 2, m: c.m, c: c.c, v: c.v, g: c.g }, null, env);
    const lost = await mintProductRecord({ p: c.p, s: c.s, h: c.h, r: c.r, q: 2, m: c.m, c: c.c, v: c.v }, null, env);
    const t1 = mintPiece({ recipe: id, quality: 1, seed: 4242, version: MINT_VERSION, mods: top }, prov); temperItem(t1, { quality: 2, record: kept }, rolls);
    const t2 = mintPiece({ recipe: id, quality: 1, seed: 4242, version: MINT_VERSION, mods: top }, prov); temperItem(t2, { quality: 2, record: lost }, rolls);
    const sold = { ...t1 }; delete sold.craftMods;   // resold before S1.2: mods dropped
    row('S1.3', `${id}: judgeProducts crafted / tempered (g kept) / tempered (g lost) / resold without mods`,
      [await judged(piece, signed, r), await judged(t1, kept, r), await judged(t2, lost, r), await judged(sold, kept, r)], 'expect all []');
    row('S1.3', `${id}: judgeProducts h one over (g lost) / mods not as signed / h 1000`,
      [await judged(over, lost, r), await judged({ ...piece, craftMods: { ...top, t: top.t - 1 } }, signed, r), await judged(forged, lost, r)], 'expect all [provenance]');
  }
}

console.log('\n=== MAG-21 (S1.8): Extra Spell Points "near" and Bad Reactions From count only real foes, not the player\'s allies ===');
{
  const ench = await import('../../src/magic/enchantments.js');
  const cat = await import('../../src/magic/enchantmentCatalogue.js');
  const { applyEnchantments } = await import('../../src/magic/enchanting.js');
  const { setItemFields, mintCondition } = await import('../../src/items/itemTemplates.js');
  const { ARMOR_MATERIAL } = await import('../../src/items/armorMaterials.js');
  const UNDEAD = 15, HUMAN = 128;   // Skeletal Warrior (affinity Undead), a class foe (Human)
  const worn = (rows) => { const it = applyEnchantments(mintCondition(setItemFields({ group: 'Armor', templateIndex: 102, material: ARMOR_MATERIAL.Daedric })), rows); it.equipSlot = 0; return it; };
  const fold = (rows, near) => ench.computeEnchantmentMods({ isPlayer: true, items: [worn(rows)], activeEffects: [] }, { nearbyFoes: () => near });
  const esp = [cat.enchantmentSettings('ExtraSpellPts', 7)];   // near undead, within 18 m
  const bad = [cat.enchantmentSettings('BadReactionsFrom', 0)];   // humanoids, within 8 m
  for (const [label, near] of [['hostile', { team: 'PlayerEnemy', spared: false }], ['necromancy minion / summon (PlayerAlly)', { team: 'PlayerAlly', spared: false }], ['spared foe', { team: 'PlayerEnemy', spared: true }]]) {
    row('MAG-21', `${label} undead near: ExtraSpellPts magicka / humanoid near: BadReactions hitMod`,
      [fold(esp, [{ mobileType: UNDEAD, ...near }]).maxMagicka, fold(bad, [{ mobileType: HUMAN, ...near }]).chanceToHitMod], label === 'hostile' ? 'expect [75, -5]' : 'S1.8: expect [0, 0]');
  }
}
