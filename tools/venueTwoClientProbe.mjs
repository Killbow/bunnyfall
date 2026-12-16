// Venues (RP11-RP15) with two real players on the local relay and account service (selfhost/start.mjs): the owner buys
// a home, opens it to the public, names it a tavern and opens it; the patron finds it in the open list, reads its sign,
// tips the owner for their service there, and hears the owner narrate inside the venue (decision D-13). The patron's
// own narration there is refused, and so is the owner's next door. BUNNYFALL_DATA must name disposable test data.
// Run: BUNNYFALL_DATA=$(mktemp -d) node tools/venueTwoClientProbe.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { OnlineSession } from '../src/net/online.js';
import { accountTokenMinter, SESSION_KEY, SERVICE_KEY } from '../src/net/accountClient.js';
import { roomKeyFor } from '../src/net/online.js';
import { ACCEPTED } from '../src/net/legalLaw.js';
import { HOME_PRICE_MIN } from '../src/net/homeLaw.js';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

assert.ok(process.env.BUNNYFALL_DATA, 'Set BUNNYFALL_DATA to a disposable test directory.');
const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.VENUE_TEST_PORT || 19888);
const server = spawn(process.execPath, ['selfhost/start.mjs'], { cwd: root, env: { ...process.env,
  ACCOUNT_PORT: String(port), RELAY_PORT: String(port - 1), UPDATER_PORT: String(port + 1) }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = '';
server.stdout.on('data', (b) => { log += b; }); server.stderr.on('data', (b) => { log += b; });
const base = `http://127.0.0.1:${port}`;
const MAP = 1_000_017, BK = 4242, REGION = 17;
const PROBE_SERVICE = 'https://accounts.probe.invalid';
const localFetch = (/** @type {string} */ u, /** @type {any} */ i) => {
  assert.ok(String(u).startsWith(PROBE_SERVICE), `the probe asked another host: ${u}`);
  return fetch(base + String(u).slice(PROBE_SERVICE.length), i);
};

async function request(secret, path, body, { method = 'POST', headers = {} } = {}) {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(secret ? { authorization: `Bearer ${secret}` } : {}), ...headers },
    ...(method !== 'GET' ? { body: JSON.stringify(body) } : {}) });
  return { status: r.status, data: await r.json() };
}

async function player(handle, gold) {
  const guest = await request(null, '/v1/auth/guest', { ...ACCEPTED });
  assert.equal(guest.status, 200, JSON.stringify(guest.data));
  const secret = guest.data.secret;
  const reg = await request(secret, '/v1/auth/register', { handle, password: 'a long probe password', ...ACCEPTED });
  assert.equal(reg.status, 200, JSON.stringify(reg.data));
  const born = await request(secret, '/v1/realm/create', { name: `${handle} Char` });
  assert.ok(born.data.id, JSON.stringify(born.data));
  const me = { handle, secret, id: guest.data.id, char: born.data.id, lease: born.data.lease, seq: 1 };
  const put = await request(secret, `/v1/realm/${me.char}/data`, { v: 1, name: `${handle} Char`, level: 1, goldPieces: gold, items: [] },
    { method: 'PUT', headers: { 'x-realm-lease': me.lease, 'x-realm-seq': '1' } });
  assert.equal(put.status, 200, JSON.stringify(put.data));
  me.seq = put.data.seq ?? 1;
  me.realm = () => ({ id: me.char, lease: me.lease, seq: me.seq });
  // The client takes only an https service; a stand-in name is rewritten to the local port, so nothing leaves the box.
  me.store = null;
  const store = new Map([[SESSION_KEY, JSON.stringify({ secret, id: me.id, name: handle })], [SERVICE_KEY, PROBE_SERVICE]]);
  me.minter = accountTokenMinter({ fetch: localFetch, storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }, character: () => me.char });
  me.store = store;
  me.fresh = () => { me.minter = accountTokenMinter({ fetch: localFetch, storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }, character: () => me.char }); };
  me.heard = [];
  return me;
}

function connect(me, room) {
  const s = new OnlineSession({ url: `ws://127.0.0.1:${port - 1}`, name: me.handle, look: { race: 'Nord', gender: 'male', faceIndex: 0, items: [] },
    id: `p${me.id.slice(0, 20)}`, secret: `s${me.secret.slice(0, 30)}`, mintToken: me.minter });
  s.onStory = (w) => me.heard.push(w);
  s.join(room, { x: 10, y: 0, z: 10, yaw: 0, pitch: 0 });
  me.s = s;
  return s;
}
const until = async (what, test, ms = 20000) => {
  const end = Date.now() + ms;
  while (!test()) { if (Date.now() > end) throw new Error(`timed out waiting for ${what}`); await wait(100); }
};

try {
  const end = Date.now() + 120000;
  while (!log.includes('[bunnyfall] relay on')) {
    if (server.exitCode != null || Date.now() > end) throw new Error('Local service did not start: ' + log.slice(-1500));
    await wait(200);
  }
  const owner = await player('VenueOwner', HOME_PRICE_MIN * 2);
  const patron = await player('VenuePatron', 500);
  const place = { mapId: MAP, buildingKey: BK };

  const claim = await request(owner.secret, '/v1/homes/claim', { ...place, region: REGION, character: owner.char, price: HOME_PRICE_MIN, realm: owner.realm(), layout: null });
  assert.equal(claim.status, 200, JSON.stringify(claim.data));
  owner.seq = claim.data.realm?.seq ?? owner.seq;
  assert.equal((await request(owner.secret, '/v1/homes/entry', { ...place, entry: 'public' })).status, 200);

  const sign = await request(owner.secret, '/v1/venue/set', { ...place, character: owner.char, kind: 'tavern', name: 'The Probe and Pint', desc: 'Two clients, one ale.' });
  assert.equal(sign.status, 200, JSON.stringify(sign.data));
  const theft = await request(patron.secret, '/v1/venue/set', { ...place, character: patron.char, kind: 'tavern', name: 'Mine' });
  assert.equal(theft.status, 404, 'a patron cannot put up a sign on another\'s home');
  assert.equal((await request(patron.secret, '/v1/venue/open', { ...place, hours: 2 })).status, 403);
  assert.deepEqual((await request(patron.secret, '/v1/venue/list', {})).data.venues, [], 'closed venues are not listed');
  assert.equal((await request(owner.secret, '/v1/venue/open', { ...place, hours: 2 })).status, 200);

  const listed = (await request(patron.secret, '/v1/venue/list', { region: REGION })).data.venues;
  assert.deepEqual(listed.map((v) => [v.name, v.open, v.owner]), [['The Probe and Pint', true, 'VenueOwner']]);
  const got = (await request(patron.secret, '/v1/venue/get', place)).data;
  assert.deepEqual(got.mine, [], 'the patron holds nothing at the venue');
  assert.equal(got.venue.desc, 'Two clients, one ale.');

  const tip = await request(patron.secret, '/v1/tavern/tip', { character: patron.char, realm: patron.realm(), to: owner.id, gold: 20, rid: 'probevenuetip0001', region: REGION, venue: place });
  assert.equal(tip.status, 200, JSON.stringify(tip.data));
  patron.seq = tip.data.realm?.seq ?? patron.seq;
  const left = await request(patron.secret, `/v1/realm/${patron.char}/data`, null, { method: 'GET' });
  assert.equal(left.data.goldPieces, 480, 'the tip left the patron\'s purse');
  const box = (await request(owner.secret, '/v1/post/box', null, { method: 'GET' })).data;
  assert.equal(box.post?.[0]?.gold, 20, JSON.stringify(box));
  assert.equal(box.post[0].subject, 'A tip for your service');

  // RP8 clue documents: the patron knows the id and still reads nothing until the owner hands the clue over.
  const clue = await request(owner.secret, '/v1/clue/write', { title: 'A note under the bar', body: 'The cellar key is in the third cask.' });
  assert.equal(clue.status, 200, JSON.stringify(clue.data));
  assert.equal((await request(patron.secret, '/v1/clue/read', { id: clue.data.id })).status, 404, 'a clue is not read by its id alone');
  assert.equal((await request(owner.secret, '/v1/clue/give', { id: clue.data.id, to: 'VenuePatron' })).status, 200);
  const read = await request(patron.secret, '/v1/clue/read', { id: clue.data.id });
  assert.equal(read.status, 200, JSON.stringify(read.data));
  assert.equal(read.data.clue.as, 'holder');

  // RP16 a commission paid in gold: the gold leaves at posting and comes back by letter when withdrawn.
  const gc = await request(patron.secret, '/v1/commission/gold/post', { character: patron.char, realm: patron.realm(), region: REGION, crafter: 'VenueOwner',
    recipe: 'dagger:iron', quality: 0, pay: 100, rid: 'probegoldcomm01' });
  assert.equal(gc.status, 200, JSON.stringify(gc.data));
  assert.equal((await request(patron.secret, `/v1/realm/${patron.char}/data`, null, { method: 'GET' })).data.goldPieces, 380);
  assert.equal((await request(patron.secret, '/v1/commission/gold/withdraw', { commission: gc.data.commission.id })).status, 200);
  const back = (await request(patron.secret, '/v1/post/box', null, { method: 'GET' })).data.post ?? [];
  assert.deepEqual(back.map((l) => l.gold), [100], 'the withdrawn commission\'s gold came back by letter');

  // Two live clients in the venue's interior room on the relay.
  if (process.env.VENUE_PROBE_DEBUG) {
    const tok = await request(owner.secret, '/v1/auth/token', { character: owner.char });
    console.error('token body', Buffer.from(String(tok.data.token).split('.')[1], 'base64url').toString());
  }
  const room = roomKeyFor({ host: 'world', mode: 'interior', mapId: MAP, buildingKey: BK });
  connect(owner, room); connect(patron, room);
  await until('both clients in the room', () => owner.s.status === 'open' && patron.s.status === 'open' && owner.s.room === room && patron.s.room === room);
  await wait(1500);
  owner.s.sendStory({ k: 'narrate', x: 'The fire in the hearth crackles.' });
  await until('the patron hears the host', () => patron.heard.some((w) => w.k === 'narrate')).catch((e) => { console.error('owner heard', JSON.stringify(owner.heard), 'patron heard', JSON.stringify(patron.heard)); throw e; });
  const said = patron.heard.find((w) => w.k === 'narrate');
  assert.equal(said.x, 'The fire in the hearth crackles.');
  assert.equal(said.by, 'VenueOwner', 'a host\'s narration carries their name');
  patron.s.sendStory({ k: 'narrate', x: 'I narrate too.' });
  await until('the patron is refused', () => patron.heard.some((w) => w.k === 'no'));
  assert.equal(patron.heard.find((w) => w.k === 'no').w, 'not-storyteller');
  assert.equal(owner.heard.filter((w) => w.k === 'narrate').length, 1, 'the owner heard only their own line');

  const next = roomKeyFor({ host: 'world', mode: 'interior', mapId: MAP, buildingKey: BK + 1 });
  owner.s.join(next, { x: 10, y: 0, z: 10, yaw: 0, pitch: 0 });
  await until('the owner next door', () => owner.s.status === 'open' && owner.s.room === next);
  await wait(1500);
  owner.s.sendStory({ k: 'narrate', x: 'Next door.' });
  await until('the owner is refused next door', () => owner.heard.some((w) => w.k === 'no'));
  // Owner answer 2026-12-16, Company halls as venues. Founding a Company needs Renown a new character lacks, so the
  // Company and its hall are written straight into this run's own database; every venue act below goes through routes.
  const d1 = join(process.env.BUNNYFALL_DATA, 'v3/d1/miniflare-D1DatabaseObject');
  const file = readdirSync(d1).filter((f) => f.endsWith('.sqlite') && f !== 'metadata.sqlite').map((f) => join(d1, f)).sort((a, b) => statSync(b).size - statSync(a).size)[0];
  const sql = new DatabaseSync(file);
  sql.exec('PRAGMA busy_timeout = 5000');
  sql.prepare("INSERT INTO guilds (id, name, name_key, tag, ranks, founded_at) VALUES ('gprobe00001', 'Probe Company', 'probe company', 'PRB', '[]', 1)").run();
  const join2 = sql.prepare("INSERT INTO guild_members (player, char_id, guild_id, rank, name, joined_at) VALUES (?, ?, 'gprobe00001', ?, ?, 1)");
  join2.run(owner.id, owner.char, 0, 'VenueOwner Char');
  join2.run(patron.id, patron.char, 1, 'VenuePatron Char');
  sql.prepare(`INSERT INTO homes (map_id, building_key, player, char_id, owner_name, region, entry, price, bought_at, guild_id)
    VALUES (?, ?, ?, 'guild:gprobe00001', 'Probe Company', ?, 'public', ?, 1, 'gprobe00001')`).run(MAP, BK + 1, owner.id, REGION, HOME_PRICE_MIN);
  sql.close();
  const hall = { mapId: MAP, buildingKey: BK + 1 };
  assert.equal((await request(patron.secret, '/v1/venue/set', { ...hall, character: patron.char, kind: 'tavern', name: 'Officer sign' })).status, 404, 'an Officer cannot sign the hall');
  const hallSign = await request(owner.secret, '/v1/venue/set', { ...hall, character: owner.char, kind: 'hall', name: 'The Probe Hall' });
  assert.equal(hallSign.status, 200, JSON.stringify(hallSign.data));
  assert.equal((await request(patron.secret, '/v1/venue/open', { ...hall, hours: 2 })).status, 200, 'the Officer opens it');
  assert.equal((await request(patron.secret, '/v1/venue/staff', { ...hall, to: 'VenueOwner', role: 'host' })).status, 403, 'the Officer names no staff');
  assert.ok((await request(owner.secret, '/v1/venue/list', {})).data.venues.some((v) => v.name === 'The Probe Hall'));
  owner.s.leave(); patron.s.leave();
  owner.fresh(); patron.fresh();
  owner.heard.length = 0; patron.heard.length = 0;
  const hallRoom = roomKeyFor({ host: 'world', mode: 'interior', mapId: MAP, buildingKey: BK + 1 });
  connect(owner, hallRoom); connect(patron, hallRoom);
  await until('both clients in the hall', () => owner.s.status === 'open' && patron.s.status === 'open' && owner.s.room === hallRoom && patron.s.room === hallRoom);
  await wait(1500);
  patron.s.sendStory({ k: 'narrate', x: 'The Officer raises a cup.' });
  await until('the Captain hears the Officer host', () => owner.heard.some((w) => w.k === 'narrate')).catch((e) => { console.error('hall: owner heard', JSON.stringify(owner.heard), 'patron heard', JSON.stringify(patron.heard)); throw e; });
  assert.equal(owner.heard.find((w) => w.k === 'narrate').by, 'VenuePatron');

  console.log('PASS: sign, opening, open list, read, venue tip settled, host narration heard by a second client, refusals; clue read rule and a gold commission over HTTP; a Company hall run as a venue by its Captain and Officer.');
} catch (e) {
  console.error('FAIL:', e?.stack ?? e);
  console.error(log.slice(-1500));
  process.exitCode = 1;
} finally {
  server.kill('SIGTERM');
  await new Promise((r) => { if (server.exitCode != null) return r(); server.once('exit', r); setTimeout(() => { server.kill('SIGKILL'); r(); }, 5000).unref(); });
  process.exit(process.exitCode ?? 0);
}
