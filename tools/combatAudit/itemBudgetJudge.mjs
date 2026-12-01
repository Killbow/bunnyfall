#!/usr/bin/env node
// Combat audit, fix plan Review focus 1 (R5.3, item law 18): mint a save holding every shop, reward, drop, crafted,
// tempered, imprinted, enchanted, socketed, heirloom, Aetheric, Gilded and artifact item kind with the honest production
// paths of one tree, then judge it with the account service's judgeSave in one or more trees. A law change must not
// raise the findings on items an honest client of the older tree minted.
// Run: node tools/combatAudit/itemBudgetJudge.mjs [--mint <repo root>] [--judge <repo root>[,<repo root>...]]
// Both default to this checkout. ARENA2_PATH (MAGIC.DEF) adds the classic artifacts. Deterministic (seeded); reads only.

import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const mintRoot = path.resolve(arg('--mint') ?? HERE);
const judgeRoots = (arg('--judge') ?? HERE).split(',').map((r) => path.resolve(r));
const run = (root, code, input = '') => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', code], { cwd: root, input, encoding: 'utf8', maxBuffer: 256 << 20 }).trim().split('\n').pop());

// The honest client of the mint tree, in its own process. Every piece goes through the production code that makes it.
const MINT = String.raw`
const { readFileSync, existsSync } = await import('node:fs');
let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const rng = Math.random;
const { setPref } = await import('./src/ui/uiPrefs.js');
const lr = await import('./src/items/lootRarity.js');
try { setPref(lr.LOOT_RARITY_KEY, true); } catch {}
await import('./src/items/lawShopRows.js');
const { templateGroups } = await import('./src/items/itemLaw.js');
const { createWeapon, armorOfMaterial } = await import('./src/combat/enemyEquipment.js');
const items = [];
const add = (src, it) => { if (it && typeof it === 'object') items.push({ src, it: JSON.parse(JSON.stringify(it)) }); };
const tryAdd = async (src, fn) => { try { add(src, await fn()); } catch (e) { items.push({ src, error: String(e.message).slice(0, 100) }); } };
const PLATE_DAEDRIC = 0x209;
const baseOf = (t, group = templateGroups(t)[0]) => group === 'Weapons' ? { group, ...createWeapon(t, 9) }
  : group === 'Armor' ? { group, ...armorOfMaterial(t, PLATE_DAEDRIC) } : { group, templateIndex: t };
const rolled = (t, tier, group) => { const it = lr.applyRarity(baseOf(t, group), tier, rng); it.isIdentified = true; return it; };

// Shops and rewards (as xvItemsNet.mjs 1.3 mints them)
const nyx = await import('./src/world/wild/nyxShop.js');
await tryAdd('nyx coins', () => nyx.nyxCoins(5));
for (const g of nyx.NYX_GEAR) await tryAdd('nyx gear ' + g.id, () => nyx.mintNyxGear(g));
for (const g of nyx.NYX_GARMENTS) await tryAdd('nyx garment ' + g.id, () => nyx.mintNyxGarment(g, 'male'));
const nec = await import('./src/systems/necromancy/necromancy.js'); await tryAdd('necromancy corpse', () => nec.mintCorpses(2));
const thr = await import('./src/systems/vampire/thralls.js'); await tryAdd('vial of vitae', () => thr.mintVial(0, 50));
const sen = await import('./src/items/sentinelShop.js'); const { SENTINEL_OFFERS } = await import('./src/net/sentinelLaw.js');
for (const o of SENTINEL_OFFERS) await tryAdd('sentinel ' + o.id, () => sen.sentinelPiece(o.id));
const spoils = await import('./src/worldEvents/gateSpoils.js'); await tryAdd('welkynd shards', () => spoils.welkyndShards(3));
// Hoper's Hold imprints on a Rare weapon, as ui/hopersHold.js lays them in this tree (stamped where it stamps)
const { REWARDS } = await import('./src/net/hopersHold.js');
for (const r of REWARDS.filter((x) => x.kind === 'imprint')) await tryAdd('hopers imprint ' + r.id, () => {
  const it = rolled(120, 'rare'); it.imprint = r.id; if (lr.IMPRINT_LAW) it.imprintLaw = lr.IMPRINT_LAW; return it; });

// Drops: every non-shop Legendary record on up to two of its pieces; Magic and Rare pieces of every kind
const records = lr.allLegendaries().filter((r) => !r.shopOnly);
for (const rec of records) for (const t of (rec.templates ?? []).slice(0, 2)) await tryAdd('legendary ' + rec.id + ' on ' + t, () => {
  const it = lr.applyRarity(baseOf(t), 'legendary', rng, [rec]); it.isIdentified = true; return it; });
const KINDS = [123, 120, 113, 129, 115, 102, 107, 108, 109, 133, 135, 138];
for (const t of KINDS) for (const tier of ['magic', 'rare']) for (let k = 0; k < 2; k++) await tryAdd(tier + ' drop on ' + t + ' #' + k, () => rolled(t, tier));

// The Reforge: codex imprints through imprintPiece, one on a piece of the record's list and one off it where offered
const codex = await import('./src/items/lootCodex.js');
const purse = () => ({ items: [spoils.welkyndShards(100000)], goldPieces: 1e12 });
const CANDIDATES = { Weapons: [123, 120, 113, 116, 129, 124, 127, 115, 118], Armor: [102, 103, 104, 105, 107, 108, 109, 111], Jewellery: [133, 134, 135, 137, 138, 139] };
for (const rec of records) {
  codex.noteFind({ rarity: 'legendary', legendary: rec.id }, { quiet: true });
  const pool = CANDIDATES[rec.group] ?? (rec.templates ?? []).slice(0, 2);
  const want = { on: null, off: null };
  for (const t of pool) {
    const side = (rec.templates ?? []).includes(t) || !rec.templates ? 'on' : 'off';
    if (want[side]) continue;
    const it = rolled(t, 'rare', rec.group === 'Weapons' || rec.group === 'Armor' || rec.group === 'Jewellery' ? rec.group : undefined);
    const p = purse(); p.items.push(it);
    if (codex.imprintRefusal(it, rec.id, p) == null && codex.imprintPiece(it, rec.id, p).ok) { want[side] = it; add('imprint ' + rec.id + ' on ' + t + ' (' + side + ' its list)', it); }
  }
}

// The Item Maker on a Rare, and the pairs with an imprint in either order where this tree's client allows them
const ench = await import('./src/magic/enchanting.js');
const { enchantmentSettings } = await import('./src/magic/enchantmentCatalogue.js');
const { ENCHANTMENT_TYPES } = await import('./src/formats/magicDef.js');
// The picker hides a (type, param) the piece already carries (enchantmentCatalogue.js), so the next param stands in.
const unlaid = (it, key, params) => params.map((p) => enchantmentSettings(key, p)).find((r) => r && !(it.enchantments ?? []).some((e) => e?.type === ENCHANTMENT_TYPES[key] && e.param === r.param)) ?? null;
const makerOn = (it, rows) => { rows = rows.map((r) => (r ? unlaid(it, r.type ?? r.key?.split(':')[0], [r.param, 0, 1, 2, 3, 4, 5, 6]) : null)).filter(Boolean);
  const d = ench.enchantDecision(it, rows, [], { gold: 1e12 }); return rows.length && d.kind === 'enchant' ? ench.applyEnchantments(it, rows) : null; };
await tryAdd('rare + item maker PotentVs', () => makerOn(rolled(123, 'rare'), [enchantmentSettings('PotentVs', 2)]));
await tryAdd('rare + item maker CastWhenStrikes', () => makerOn(rolled(123, 'rare'), [enchantmentSettings('CastWhenStrikes', 1) ?? enchantmentSettings('PotentVs', 3)]));
await tryAdd('jewel rare + item maker EnhancesSkill', () => makerOn(rolled(133, 'rare'), [enchantmentSettings('EnhancesSkill', 22)]));
{
  const it = rolled(123, 'rare'); const p = purse(); p.items.push(it);
  if (codex.imprintPiece(it, 'warp-edge', p).ok) await tryAdd('imprint then item maker', () => makerOn(it, [enchantmentSettings('PotentVs', 2)]));
  const m = makerOn(rolled(123, 'rare'), [enchantmentSettings('PotentVs', 2)]);
  if (m) { const q = purse(); q.items.push(m); if (codex.imprintPiece(m, 'warp-edge', q).ok) add('item maker then imprint', m); }
}

// Sockets and gems, heirlooms (gen 5), reforged to the count's top
const GEM = [...lr.ALL_GEM_IDS].filter((g) => g.startsWith('diamond')).pop();
for (const t of [123, 120, 102, 133]) await tryAdd('legendary socketed ' + t, () => {
  const rec = lr.legendariesFor(baseOf(t))[0]; const it = lr.applyRarity(baseOf(t), 'legendary', rng, rec ? [rec] : null); it.isIdentified = true;
  it.sockets = Array.from({ length: t === 123 ? 3 : t === 120 ? 2 : 1 }, () => 'empty'); while (lr.setGem(it, GEM)) { /* fill */ } return it; });
const heir = await import('./src/systems/legacy/heirloom.js');
for (const t of [123, 120, 102]) await tryAdd('heirloom gen 5 on ' + t, () => {
  let it = lr.applyRarity(baseOf(t), 'legendary', rng); it.isIdentified = true;
  if (t !== 102) { it.sockets = Array.from({ length: t === 123 ? 3 : 2 }, () => 'empty'); while (lr.setGem(it, GEM)) { /* fill */ } }
  it = heir.markHeirloom(it, { line: 'L1', house: 'Vos', of: 2, from: 'Ana' }); for (let g = 0; g < 5; g++) heir.attuneHeirloom(it); return it; });
await tryAdd('magic reforged to the top', () => { const it = rolled(120, 'magic'); for (let n = 0; n < 40; n++) { const c = lr.reforgeChoices(it, 0)[n % 2]; if (!c || !lr.reforgeAffix(it, 0, c)) break; } return it; });

// Crafted (one recipe of each kind, every quality a plain craft makes) and tempered
const { RECIPES } = await import('./src/net/recipeLaw.js');
const smith = await import('./src/professions/smithItems.js');
const { MINT_VERSION } = await import('./src/net/productRecord.js');
const seen = new Set(); let n = 0;
for (const r of RECIPES) {
  if (seen.has(r.kind) || r.kind === 'siege') continue; seen.add(r.kind);
  for (const q of [1, 2, 3]) await tryAdd('crafted ' + r.id + ' q' + q, () => smith.mintPiece({ recipe: r.id, quality: q, seed: 4242 + n++, version: MINT_VERSION }, (0x1000000000000000n + BigInt(n)).toString(16)));
  await tryAdd('tempered ' + r.id, () => { const it = smith.mintPiece({ recipe: r.id, quality: 1, seed: 999 + n++, version: MINT_VERSION }, (0x2000000000000000n + BigInt(n)).toString(16)); return it && smith.temperItem(it, { quality: 2 }, rng) ? it : null; });
}

// Aetheric, Gilded, classic artifacts
const aeth = await import('./src/items/aetheric.js');
for (const r of aeth.AETHERIC_RECORDS.slice(0, 12)) await tryAdd('aetheric ' + r.id, () => aeth.mintAetheric(r));
const gild = await import('./src/items/gilded.js');
for (const r of gild.GILDED_RECORDS) await tryAdd('gilded ' + r.id, () => gild.mintGilded(r));
const A = process.env.ARENA2_PATH;
if (A && existsSync(A + '/MAGIC.DEF')) {
  const { readMagicDef } = await import('./src/formats/magicDef.js'); const loot = await import('./src/items/loot.js');
  const templates = readMagicDef(new Uint8Array(readFileSync(A + '/MAGIC.DEF')));
  for (let i = 0; i < 23; i++) await tryAdd('artifact ' + i, () => loot.createArtifact(templates, i));
}
console.log(JSON.stringify(items));`;

// The account service's whole graph, in a clean process of the judging tree, then its own law and judge.
const JUDGE = String.raw`
let buf = ''; for await (const c of process.stdin) buf += c; const items = JSON.parse(buf).filter((x) => x.it);
await import('./server-account/src/index.js');
const law = await import('./src/items/itemLaw.js'); const { judgeSave } = await import('./server-account/src/judge.js');
const flagged = items.map(({ src, it }) => ({ src, findings: law.itemFindings(it) })).filter((x) => x.findings.length);
const j = judgeSave({ level: 30, goldPieces: 0, items: items.map((x) => x.it) }, null, { level: 30 });
console.log(JSON.stringify({ law: law.ITEM_LAW_VERSION, judged: items.length, count: j.count, codes: [...new Set(j.findings.map((f) => f.code))].sort(), flagged }));`;

const minted = run(mintRoot, MINT);
const failed = minted.filter((x) => x.error);
console.log(`minted in ${path.relative(HERE, mintRoot) || '.'}: ${minted.length - failed.length} pieces`);
for (const f of failed) console.log(`  not minted: ${f.src}: ${f.error}`);
const kinds = new Map();
for (const x of minted.filter((m) => m.it)) { const k = x.src.split(' ').slice(0, x.src.startsWith('imprint ') ? 1 : 2).join(' '); kinds.set(k, (kinds.get(k) ?? 0) + 1); }
console.log(`  kinds: ${[...kinds].map(([k, v]) => `${k} ${v}`).join(', ')}`);
for (const root of judgeRoots) {
  const r = run(root, JUDGE, JSON.stringify(minted));
  console.log(`judged in ${path.relative(HERE, root) || '.'} (law ${r.law}): ${r.judged} pieces, judgeSave findings ${r.count} ${JSON.stringify(r.codes)}`);
  for (const f of r.flagged) console.log(`  ${f.src}: ${JSON.stringify(f.findings)}`);
}
