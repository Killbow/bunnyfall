// Commissions paid in gold (RP16, server-account/src/goldCommissions.js) over every real migration: the poster's gold
// is held from posting; a filled commission sends the crafter's piece to the poster and the pay (less tax) to the
// crafter by letter; a withdrawn, declined or expired one is refunded by letter, once; nothing is paid twice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1Sqlite } from './lib/d1Sqlite.mjs';
import { postGoldCommission, fillGoldCommission, withdrawGoldCommission, declineGoldCommission, myGoldCommissions, goldBoardOf } from '../server-account/src/goldCommissions.js';
import { postBoxOf, claimPost } from '../server-account/src/post.js';
import { saleTax } from '../src/net/marketLaw.js';
import { COMMISSIONS_MAX, WRIT_S } from '../src/net/writLaw.js';

const NOW = 1_800_000_000, LEASE = 'f'.repeat(32), REGION = 17, RECIPE = 'dagger:iron';
const PATRON = 'r' + 'a'.repeat(20), SMITH = 'r' + 'b'.repeat(20);
const PV = 'abcdef0123456789', PV2 = '0123456789abcdef';

function fixture({ gold = 1000 } = {}) {
  const { db, sqlite } = d1Sqlite();
  const blobs = new Map();
  const bucket = {
    async get(key) { const text = blobs.get(key); return text == null ? null : { arrayBuffer: async () => new TextEncoder().encode(text).buffer, text: async () => text }; },
    async put(key, text) { blobs.set(key, text); },
    async delete(keys) { for (const k of Array.isArray(keys) ? keys : [keys]) blobs.delete(k); },
  };
  for (const [id, handle] of [['patron', 'Patron'], ['smith', 'Smith']]) {
    sqlite.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES (?, ?, lower(?), 'guest', 1, 1)").run(id, handle, handle);
  }
  const dagger = (pv, cond = 100) => ({ templateIndex: 113, provenance: pv, maxCondition: 100, currentCondition: cond, value: 30 });
  const saves = { [PATRON]: { level: 1, goldPieces: gold, items: [] }, [SMITH]: { level: 1, goldPieces: 3, items: [dagger(PV), dagger(PV2, 40)] } };
  for (const [id, p] of [[PATRON, 'patron'], [SMITH, 'smith']]) {
    sqlite.prepare('INSERT INTO realm_characters (id, player, name, seq, lease, obj, created_at, updated_at, judged_seq) VALUES (?, ?, ?, 1, ?, ?, 1, 1, 1)').run(id, p, p, LEASE, `save-${id}`);
    blobs.set(`save-${id}`, JSON.stringify(saves[id]));
  }
  for (const pv of [PV, PV2]) {
    sqlite.prepare('INSERT INTO products (provenance, owner, char_id, maker, recipe, template, material, quality, seed, record, made_at) VALUES (?, ?, ?, ?, ?, 113, 1, 2, 1, ?, 1)')
      .run(pv, 'smith', SMITH, 'smith', RECIPE, '{}');
    sqlite.prepare('INSERT INTO prof_crafts (player, rid, char_id, recipe, quality, count, provenance, seed, xp, first, at, n) VALUES (?, ?, ?, ?, 2, 1, ?, 1, 1, 0, 1, ?)')
      .run('smith', `craft${pv}`, SMITH, RECIPE, pv, 'n');
  }
  let n = 0;
  const ctx = { db, bucket, nowS: NOW, rand: (/** @type {Uint8Array} */ a) => { for (let i = 0; i < a.length; i++) a[i] = (n++ * 37 + 11) & 255; return a; } };
  const seqOf = (id) => sqlite.prepare('SELECT seq FROM realm_characters WHERE id = ?').get(id).seq;
  const saveOf = (id) => JSON.parse(blobs.get(sqlite.prepare('SELECT obj FROM realm_characters WHERE id = ?').get(id).obj));
  const at = (id) => ({ id, lease: LEASE, seq: seqOf(id) });
  const patron = { id: 'patron', handle: 'Patron' }, smith = { id: 'smith', handle: 'Smith' };
  const post = (b = {}) => postGoldCommission(ctx, patron, { character: PATRON, realm: at(PATRON), region: REGION, crafter: 'Smith', recipe: RECIPE, quality: 1, pay: 200, rid: 'gcpost00001', ...b });
  const fill = (id, b = {}) => fillGoldCommission(ctx, smith, { character: SMITH, realm: at(SMITH), region: REGION, commission: id, provenance: PV, rid: 'gcfill00001', ...b });
  const letters = (who) => sqlite.prepare('SELECT subject, gold FROM server_post WHERE to_id = ? ORDER BY sent_at, id').all(who).map((r) => ({ ...r }));
  return { ctx, sqlite, post, fill, saveOf, at, patron, smith, letters };
}

test('a gold commission holds the poster\'s gold, and a filled one pays the crafter by letter and sends the piece', async () => {
  const f = fixture();
  const r = await f.post();
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.commission.currency, 'gold');
  assert.equal(f.saveOf(PATRON).goldPieces, 800, 'the pay left the purse at posting');
  assert.deepEqual(await f.post({ realm: f.at(PATRON) }), { ok: true, repeat: true, commission: (await f.post({ realm: f.at(PATRON) })).commission });
  assert.equal(f.saveOf(PATRON).goldPieces, 800, 'asking again pays nothing more');
  const id = r.commission.id;
  const board = await goldBoardOf(f.ctx.db, 'smith', REGION, NOW);
  assert.deepEqual(board.asked.map((c) => [c.id, c.currency, c.forMe]), [[id, 'gold', true]], 'the work board shows it to the crafter');
  assert.deepEqual(board.asked[0].eligible.map((e) => e.provenance).sort(), [PV, PV2].sort(), 'with the pieces they made');
  assert.equal((await goldBoardOf(f.ctx.db, 'smith', REGION + 1, NOW)).asked.length, 0, 'not in another region');
  assert.deepEqual((await goldBoardOf(f.ctx.db, 'patron', REGION, NOW)).mine.map((c) => [c.id, c.mine]), [[id, true]]);
  assert.equal((await f.fill(id, { provenance: PV2 })).error, 'commission-worn', 'a worn piece fills nothing');
  const done = await f.fill(id);
  assert.equal(done.ok, true, JSON.stringify(done));
  assert.equal(done.paid, 200 - saleTax(200));
  assert.equal(f.saveOf(SMITH).items.some((it) => it.provenance === PV), false, 'the piece left the crafter');
  assert.equal(f.saveOf(SMITH).goldPieces, 3, 'the crafter\'s record is not paid directly');
  assert.deepEqual(f.letters('smith'), [{ subject: 'Payment for a commission', gold: 200 - saleTax(200) }]);
  const d = f.sqlite.prepare('SELECT player, char_id, why FROM market_deliveries WHERE provenance = ?').get(PV);
  assert.deepEqual({ ...d }, { player: 'patron', char_id: PATRON, why: 'bought' });
  assert.deepEqual({ ...f.sqlite.prepare('SELECT owner, bought_with FROM products WHERE provenance = ?').get(PV) }, { owner: 'patron', bought_with: 'gold' });
  assert.equal((await f.fill(id, { realm: f.at(SMITH) })).repeat, true);
  assert.equal(f.letters('smith').length, 1, 'a repeated fill pays nothing more');
  const box = await postBoxOf(f.ctx, f.smith);
  const claimed = await claimPost(f.ctx, f.smith, { id: box.post[0].id, character: SMITH, realm: f.at(SMITH) });
  assert.equal(claimed.ok, true, JSON.stringify(claimed));
  assert.equal(f.saveOf(SMITH).goldPieces, 3 + 200 - saleTax(200));
  assert.deepEqual(f.letters('patron'), [], 'a filled commission refunds nothing');
});

test('only the named crafter fills; a withdrawn commission is refunded once; refusals take nothing', async () => {
  const f = fixture({ gold: 150 });
  assert.equal((await f.post()).error, 'realm-gold');
  assert.equal(f.saveOf(PATRON).goldPieces, 150);
  assert.equal((await f.post({ crafter: 'Patron', pay: 100 })).error, 'commission-self');
  assert.equal((await f.post({ crafter: 'Nobody', pay: 100 })).error, 'commission-crafter');
  assert.equal((await f.post({ pay: 0 })).error, 'bad-pay');
  const r = await f.post({ pay: 100 });
  assert.equal(r.ok, true, JSON.stringify(r));
  const id = r.commission.id;
  assert.equal((await fillGoldCommission(f.ctx, f.patron, { character: PATRON, realm: f.at(PATRON), region: REGION, commission: id, provenance: PV, rid: 'gcfill00009' })).error, 'commission-not-yours');
  assert.equal((await f.fill(id, { region: REGION + 1 })).error, 'commission-elsewhere');
  f.sqlite.prepare("DELETE FROM prof_crafts WHERE provenance = ?").run(PV);
  assert.equal((await f.fill(id)).error, 'commission-not-made', 'a piece the crafter did not make fills nothing');
  assert.equal(f.saveOf(SMITH).items.some((it) => it.provenance === PV), true, 'and stays with them');
  assert.equal((await declineGoldCommission(f.ctx, f.patron, { commission: id })).error, 'no-writ', 'the poster cannot decline for the crafter');
  const w = await withdrawGoldCommission(f.ctx, f.patron, { commission: id });
  assert.equal(w.ok, true, JSON.stringify(w));
  assert.equal((await withdrawGoldCommission(f.ctx, f.patron, { commission: id })).ok, true, 'asking again is the same withdrawal');
  assert.deepEqual(f.letters('patron'), [{ subject: 'Your commission\'s gold', gold: 100 }], 'refunded once');
  assert.equal((await f.fill(id)).error, 'writ-gone');
  assert.equal(f.letters('smith').length, 0);
});

test('a declined or expired commission is refunded; at most COMMISSIONS_MAX stand at once', async () => {
  const f = fixture({ gold: 100_000 });
  const a = await f.post({ rid: 'gcpostdecline' });
  assert.equal((await declineGoldCommission(f.ctx, f.smith, { commission: a.commission.id })).ok, true);
  assert.deepEqual(f.letters('patron').map((l) => l.gold), [200]);
  const b = await f.post({ rid: 'gcpostexpire', realm: f.at(PATRON) });
  assert.equal(b.ok, true);
  const later = { ...f.ctx, nowS: NOW + WRIT_S + 1 };
  const mine = await myGoldCommissions(later, f.patron);
  assert.equal(mine.commissions.find((c) => c.id === b.commission.id).state, 'expired');
  assert.deepEqual(f.letters('patron').map((l) => l.gold), [200, 200]);
  await myGoldCommissions(later, f.patron);
  assert.equal(f.letters('patron').length, 2, 'reading again refunds nothing more');
  for (let i = 0; i < COMMISSIONS_MAX; i++) assert.equal((await f.post({ rid: `gcmany${String(i).padStart(6, '0')}`, realm: f.at(PATRON) })).ok, true);
  const over = await f.post({ rid: 'gcmanyover00', realm: f.at(PATRON) });
  assert.equal(over.error, 'commissions-max');
  assert.equal(f.saveOf(PATRON).goldPieces, 100_000 - 200 * (2 + COMMISSIONS_MAX), 'the refused one took nothing');
});

test('client: the writ book reserves the purse for a gold commission and sends the request to the gold route', async () => {
  const { createWritBook } = await import('../src/net/writBook.js');
  const sent = [], reserved = [];
  const door = { account: () => 'patron', goldPost: async (req) => { sent.push(req); return { ok: true, data: {} }; },
    goldWithdraw: async (id) => { sent.push({ withdraw: id }); return { ok: true, data: {} }; } };
  const book = createWritBook({ door, character: () => PATRON, sleep: async () => {},
    realm: { act: async (o) => { o.reserve(); return o.call({ id: PATRON, lease: LEASE, seq: 4 }); } },
    wallet: (region) => ({ pay: (n) => { reserved.push([region, n]); return () => {}; } }) });
  const r = await book.goldCommission({ region: REGION, crafter: 'Smith', recipe: RECIPE, quality: 1, pay: 200 });
  assert.equal(r.ok, true);
  assert.deepEqual(reserved, [[REGION, 200]]);
  assert.equal(sent[0].character, PATRON);
  assert.deepEqual(sent[0].realm, { id: PATRON, lease: LEASE, seq: 4 });
  assert.match(sent[0].rid, /^w[0-9a-z]{15}$/);
  assert.equal((await book.goldCancel('c1234')).ok, true);
  assert.deepEqual(sent[1], { withdraw: 'c1234' });
  const noWallet = createWritBook({ door, character: () => PATRON, realm: { act: async () => ({ ok: true }) } });
  assert.equal((await noWallet.goldCommission({ region: REGION, pay: 5 })).error, 'realm-needed', 'no purse to reserve from: nothing is sent');
});

test('RP17: a crafted piece names the open commissions it fills, in both currencies, and the game says so', async () => {
  const { commissionsFilledBy } = await import('../server-account/src/commissionFills.js');
  const { craftAnswer } = await import('../server-account/src/profCraft.js');
  const { fillLines, noticeFills, setFillSay } = await import('../src/trade/commissionFillNotice.js');
  const f = fixture({ gold: 5000 });
  const g = await f.post({ quality: 3 });
  assert.equal(g.ok, true, JSON.stringify(g));
  f.sqlite.prepare(`INSERT INTO commissions (id, poster, poster_char, crafter, region, recipe, quality, pay, at, expires_at, rid, n)
    VALUES ('marks1', 'patron', ?, 'smith', ?, ?, 1, 40, ?, ?, 'mrid0001', 'n')`).run(PATRON, REGION, RECIPE, NOW, NOW + 3600);
  f.sqlite.prepare(`INSERT INTO commissions (id, poster, poster_char, crafter, region, recipe, quality, pay, at, expires_at, rid, n)
    VALUES ('other1', 'patron', ?, 'smith', ?, 'sword:iron', 0, 40, ?, ?, 'mrid0002', 'n')`).run(PATRON, REGION, NOW, NOW + 3600);
  const at2 = await commissionsFilledBy(f.ctx.db, 'smith', RECIPE, 2, NOW);
  assert.deepEqual(at2.map((c) => [c.id, c.currency]), [['marks1', 'argents']], 'a quality-2 piece misses the quality-3 gold one');
  const at3 = await commissionsFilledBy(f.ctx.db, 'smith', RECIPE, 3, NOW);
  assert.deepEqual(at3.map((c) => c.currency).sort(), ['argents', 'gold']);
  assert.deepEqual(await commissionsFilledBy(f.ctx.db, 'patron', RECIPE, 4, NOW), [], 'only commissions named for the maker');
  assert.deepEqual(await commissionsFilledBy(f.ctx.db, 'smith', RECIPE, 4, NOW + 8 * 86400), [], 'nor expired ones');
  const row = { recipe: RECIPE, quality: 3, count: 1, seed: 1, xp: 1, first: 0, provenance: PV, provenance2: null, char_id: SMITH, heartwood: 0, dye: null };
  const answer = await craftAnswer(f.ctx.db, f.smith, row, NOW);
  assert.deepEqual(answer.fills.map((c) => c.currency).sort(), ['argents', 'gold'], 'the craft\'s answer carries them');
  const lines = fillLines(answer.fills, () => 'Daggerfall');
  assert.equal(lines.length, 2);
  assert.match(lines.find((l) => l.includes('gold')), /Patron's commission \(200 gold\).*Daggerfall/);
  const said = [];
  assert.equal(noticeFills(answer.fills), 0, 'no speaker: nothing said');
  setFillSay((l) => said.push(l));
  assert.equal(noticeFills(answer.fills, () => 'Daggerfall'), 2);
  assert.equal(said.length, 2);
  setFillSay(null);
});

test('RP17: the craft book says the fills as soon as the craft lands', async () => {
  const { createProfBook } = await import('../src/net/profBook.js');
  const { setFillSay } = await import('../src/trade/commissionFillNotice.js');
  const said = [];
  setFillSay((l) => said.push(l));
  const fills = [{ id: 'x', region: REGION, pay: 5, poster: 'Patron', currency: 'gold' }];
  const door = { account: () => 'smith', craft: async () => ({ ok: true, data: { recipe: RECIPE, quality: 2, fills, stores: [], track: null } }) };
  const book = createProfBook({ door, character: () => SMITH });
  assert.equal((await book.craft(RECIPE, { chain: false }, () => {})).ok, true);
  assert.equal(said.length, 1);
  assert.match(said[0], /Patron's commission \(5 gold\)/);
  setFillSay(null);
});
