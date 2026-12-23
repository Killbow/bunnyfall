// Soulbinder (Enchanting 100): a bound soul counts 10% more points when the account service has signed the bind.
import assert from 'node:assert/strict';
import test from 'node:test';
import { d1Sqlite } from './lib/d1Sqlite.mjs';
import { createWeapon } from '../src/combat/enemyEquipment.js';
import { applyEnchantments, keptEnchantments, itemEnchantmentPower, MAKER_ROW_LAW } from '../src/magic/enchanting.js';
import { enchantmentSettings } from '../src/magic/enchantmentCatalogue.js';
import { itemFindings, ITEM_LAW_VERSION } from '../src/items/itemLaw.js';
import { ENCHANTMENT_TYPES as T } from '../src/formats/magicDef.js';
import { SOUL_TRAP_TEMPLATE } from '../src/magic/mysticism.js';
import { ItemMakerWindow } from '../src/ui/itemMakerWindow.js';
import { mintSoulStamp, verifySoulStamp, soulStampClaims, soulbinderCost, SOULBINDER_PCT, MAKER_ERA_SOULBIND } from '../src/net/soulStamp.js';
import { soulbindStamp } from '../server-account/src/soulWork.js';
import { judgeSave, judgeSoulStamps } from '../server-account/src/judge.js';

const T0 = 1_800_000_000;
const UID = '00112233445566ff';
const SOUL = 28; // -700 points plain, -770 for a Soulbinder; it forces no other row
const subtle = crypto.subtle;
// An iron dagger holds 375 points. Strong vs (1000) and Feather Weight (100) need 1100: 400 over with a plain soul,
// 330 with a Soulbinder's.
const dagger = () => Object.assign(createWeapon(118, 0), { isIdentified: true, uid: UID });
const powers = () => [enchantmentSettings('PotentVs', 2), enchantmentSettings('FeatherWeight')];
const keys = () => subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const stampFor = (key, u = UID, p = SOUL) => mintSoulStamp({ u, p, h: 'charA' }, key, { subtle, nowS: T0 });

test('the numbers: 10% more points from a soul, law 19', () => {
  assert.equal(SOULBINDER_PCT, 10);
  assert.equal(soulbinderCost(-700), -770);
  assert.equal(soulbinderCost(-8000), -8800);
  assert.equal(soulbinderCost(-5), -5);
  assert.equal(soulbinderCost(0), 0);
  assert.equal(ITEM_LAW_VERSION, MAKER_ERA_SOULBIND);
  assert.equal(MAKER_ROW_LAW, MAKER_ERA_SOULBIND);
  assert.equal(enchantmentSettings('SoulBound', SOUL).enchantCost, -700);
  assert.equal(itemEnchantmentPower(dagger()), 375);
});

test('a stamp reads back, verifies with its key, and fails once changed', async () => {
  const pair = await keys(), other = await keys();
  const s = await stampFor(pair.privateKey);
  assert.deepEqual(soulStampClaims(s), { u: UID, p: SOUL, h: 'charA', i: T0 });
  assert.equal(await verifySoulStamp(s, pair.publicKey, { subtle }), true);
  assert.equal(await verifySoulStamp(s, other.publicKey, { subtle }), false);
  const [v, body, sig] = s.split('.');
  const forged = `${v}.${Buffer.from(JSON.stringify({ u: 'ffffffffffffffff', p: SOUL, h: 'charA', i: T0 })).toString('base64url')}.${sig}`;
  assert.ok(soulStampClaims(forged));
  assert.equal(await verifySoulStamp(forged, pair.publicKey, { subtle }), false);
  assert.equal(soulStampClaims(`p1.${body}.${sig}`), null);
  assert.equal(await verifySoulStamp(await stampFor(null), pair.publicKey, { subtle }), false, 'unsigned');
});

test('the item law counts a stamped soul higher only on its own piece and soul', async () => {
  const pair = await keys();
  const plain = applyEnchantments(dagger(), [enchantmentSettings('SoulBound', SOUL), ...powers()]);
  assert.ok(itemFindings(plain).includes('enchantments'), 'a plain soul leaves the dagger over its limit');
  const bound = { ...enchantmentSettings('SoulBound', SOUL), enchantCost: soulbinderCost(-700), bind: await stampFor(pair.privateKey) };
  const it = applyEnchantments(dagger(), [bound, ...powers()]);
  assert.equal(it.enchantments[0].law, MAKER_ERA_SOULBIND);
  assert.deepEqual(itemFindings(it), []);
  assert.equal(keptEnchantments(it)[0].enchantCost, -770, 'the item maker counts what the law counts');
  assert.ok(itemFindings({ ...it, uid: 'ffffffffffffffff' }).includes('enchantments'), 'a stamp naming another piece');
  const s14 = await stampFor(pair.privateKey, UID, 14);
  const otherSoul = { ...it, enchantments: it.enchantments.map((e, i) => (i === 0 ? { ...e, bind: s14 } : e)) };
  assert.ok(itemFindings(otherSoul).includes('enchantments'), 'a stamp naming another soul');
  const old = { ...it, enchantments: it.enchantments.map((e, i) => (i === 0 ? { ...e, law: 18 } : e)) };
  assert.ok(itemFindings(old).includes('enchantments'), 'no stamp before law 19');
  const elsewhere = { ...it, enchantments: it.enchantments.map((e, i) => (i === 1 ? { ...e, bind: it.enchantments[0].bind } : e)) };
  assert.ok(itemFindings(elsewhere).includes('enchantments'), 'a stamp on a row that is not a soul');
});

test('the realm checkpoint flags a stamp the service did not sign', async () => {
  const pair = await keys(), other = await keys();
  const good = applyEnchantments(dagger(), [{ ...enchantmentSettings('SoulBound', SOUL), enchantCost: -770, bind: await stampFor(pair.privateKey) }, ...powers()]);
  const bad = applyEnchantments(Object.assign(dagger(), { uid: 'aaaaaaaaaaaaaaaa' }), [{ ...enchantmentSettings('SoulBound', SOUL), enchantCost: -770, bind: await stampFor(other.privateKey, 'aaaaaaaaaaaaaaaa') }, ...powers()]);
  const judged = judgeSave({ level: 10, items: [good, bad] });
  assert.equal(judged.count, 0, 'both stamps read lawful without their signatures');
  assert.equal(judged.souls.length, 2);
  const found = await judgeSoulStamps(judged.souls, pair.publicKey, { subtle });
  assert.deepEqual(found.map((f) => [f.code, f.at]), [['soulbind', 1]]);
  assert.deepEqual(await judgeSoulStamps(judged.souls, null, { subtle }), [], 'a service with no key checks none');
});

test('the service signs a bind for a Soulbinder only', async () => {
  const { db, sqlite } = d1Sqlite();
  const ana = { id: 'acct-ana', handle: 'Ana', user: 'u1' };
  sqlite.prepare('INSERT INTO players (id, handle, guest_name, created_at, last_seen) VALUES (?1, ?2, ?2, 1, 1)').run(ana.id, ana.handle);
  const pair = await keys();
  const env = { PROFESSIONS_OPEN: 'on', IDENTITY_PRIVATE_KEY: Buffer.from(await subtle.exportKey('pkcs8', pair.privateKey)).toString('base64') };
  const ctx = { db, nowS: T0, subtle };
  const ask = (body) => soulbindStamp(ctx, ana, env, { character: 'charA', uid: UID, soul: SOUL, ...body });
  assert.equal((await ask({})).error, 'prof-soulbinder', 'no enchanting track');
  sqlite.prepare("INSERT INTO prof_tracks (player, char_id, profession, xp, spec100, updated_at) VALUES (?1, 'charA', 'enchanting', 0, 'runecaster', 1)").run(ana.id);
  assert.equal((await ask({})).error, 'prof-soulbinder', 'a Runecaster');
  sqlite.prepare("UPDATE prof_tracks SET spec100 = 'soulbinder'").run();
  assert.equal((await ask({ uid: 'nope' })).error, 'bad-piece');
  assert.equal((await ask({ soul: 0 })).error, 'prof-soul', 'a soul worth no points');
  const r = await ask({});
  assert.equal(r.ok, true);
  assert.deepEqual({ ...soulStampClaims(r.stamp), i: 0 }, { u: UID, p: SOUL, h: 'charA', i: 0 });
  assert.equal(await verifySoulStamp(r.stamp, pair.publicKey, { subtle }), true);
});

test('the item maker counts the Soulbinder soul, asks for the stamp, and lays it', async () => {
  const pack = (it) => ({ items: [it, { group: 'MiscItems', templateIndex: SOUL_TRAP_TEMPLATE, trappedSoulType: SOUL, value: 1 }], goldPieces: 100_000 });
  const pair = await keys();
  const asked = [];
  let answer = null;
  const open = (p) => new ItemMakerWindow({ packItems: () => p.items, player: p, entity: p, icons: {}, soulbinder: () => true,
    soulStamp: async (uid, soul) => { asked.push([uid, soul]); return answer ?? { ok: true, stamp: await stampFor(pair.privateKey, uid, soul) }; } });
  const fresh = Object.assign(createWeapon(118, 0), { isIdentified: true });
  const p = pack(fresh);
  const win = open(p);
  win._selectItem(fresh);
  win._add(enchantmentSettings('SoulBound', SOUL));
  for (const s of powers()) win._add(s);
  assert.equal(win.labels().enchantmentCost, '330/375');
  answer = { ok: false, text: 'Only a Soulbinder binds souls for more points.' };
  win._enchant();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(fresh.enchantments?.length ?? 0, 0, 'a refused stamp enchants nothing');
  assert.equal(win.box.rows[0].text, answer.text);
  assert.equal(p.goldPieces, 100_000);
  answer = null;
  win.box = null;
  win._enchant();
  await new Promise((r) => setTimeout(r, 0));
  assert.match(fresh.uid, /^[0-9a-f]{16}$/, 'the piece was given its id to sign');
  assert.deepEqual(asked.at(-1), [fresh.uid, SOUL]);
  assert.equal(fresh.enchantments.length, 3);
  assert.equal(fresh.enchantments[0].type, T.SoulBound);
  assert.equal(fresh.enchantments[0].soulbinder, undefined);
  assert.deepEqual(itemFindings(fresh), []);
  assert.ok(p.goldPieces < 100_000);
  // Not a Soulbinder: the soul counts as ever and nothing is asked.
  const plainPiece = Object.assign(createWeapon(118, 0), { isIdentified: true });
  const q = pack(plainPiece);
  const plainWin = new ItemMakerWindow({ packItems: () => q.items, player: q, entity: q, icons: {}, soulbinder: () => false, soulStamp: async () => assert.fail('asked') });
  plainWin._selectItem(plainPiece);
  plainWin._add(enchantmentSettings('SoulBound', SOUL));
  for (const s of powers()) plainWin._add(s);
  assert.equal(plainWin.labels().enchantmentCost, '400/375');
});
