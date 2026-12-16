// Venues (RP11-RP15): server-account/src/venues.js over every real migration, the venue law, venue tips through
// tavernTips.js, the token's `vh` claim and the relay's storyteller gate for venue hosts (decision D-13).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1Sqlite } from './lib/d1Sqlite.mjs';
import { setVenue, dropVenue, openVenue, setVenueStaff, listVenues, getVenue, venueHostClaims } from '../server-account/src/venues.js';
import { tipBard } from '../server-account/src/tavernTips.js';
import { postBoxOf } from '../server-account/src/post.js';
import { claimsValid, mintToken, verifyToken } from '../src/net/identityToken.js';
import { storyFrame } from '../server/src/social/storyteller.js';
import { storyIn } from '../src/net/storytellerLaw.js';
import {
  venueCapsOf, venueStaffRefusal, venueHostRight, venuePlaceOfRoom, venueText, VENUE_STAFF_MAX, VENUE_OPEN_HOURS_MAX,
} from '../src/net/venueLaw.js';
import { roomKeyFor } from '../src/net/online.js';

const NOW = 1_800_000_000;
const MAP = 1001, BK = 7, REGION = 17;
const LEASE = 'f'.repeat(32);
const CHAR = { owner: 'r' + 'a'.repeat(20), bart: 'r' + 'b'.repeat(20), guest2: 'r' + 'c'.repeat(20), heir: 'r' + 'd'.repeat(20) };

function fixture({ entry = 'public' } = {}) {
  const { db, sqlite } = d1Sqlite();
  const blobs = new Map();
  const bucket = {
    async get(key) { const text = blobs.get(key); return text == null ? null : { arrayBuffer: async () => new TextEncoder().encode(text).buffer, text: async () => text }; },
    async put(key, text) { blobs.set(key, text); },
    async delete(keys) { for (const k of Array.isArray(keys) ? keys : [keys]) blobs.delete(k); },
  };
  const players = { owner: 'Taverner', bart: 'Pourer', guest2: 'Patron', heir: 'Newowner' };
  for (const [id, handle] of Object.entries(players)) {
    sqlite.prepare("INSERT INTO players (id, handle, handle_lc, guest_name, created_at, last_seen) VALUES (?, ?, lower(?), 'guest', 1, 1)").run(id, handle, handle);
    sqlite.prepare('INSERT INTO realm_characters (id, player, name, seq, lease, obj, created_at, updated_at, judged_seq) VALUES (?, ?, ?, 1, ?, ?, 1, 1, 1)')
      .run(CHAR[id], id, `${handle} Char`, LEASE, `save-${CHAR[id]}`);
    blobs.set(`save-${CHAR[id]}`, JSON.stringify({ level: 1, goldPieces: 500, items: [] }));
  }
  sqlite.prepare("INSERT INTO players (id, guest_name, created_at, last_seen) VALUES ('guestacct', 'Guest', 1, 1)").run();
  sqlite.prepare('INSERT INTO homes (map_id, building_key, player, char_id, owner_name, region, entry, price, bought_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1000, 1)')
    .run(MAP, BK, 'owner', CHAR.owner, 'Taverner', REGION, entry);
  sqlite.prepare("INSERT INTO home_decor (map_id, building_key, id, model, place, placed_at) VALUES (?, ?, 'abcdefghijkl', 41000, ?, 1)")
    .run(MAP, BK, JSON.stringify({ station: 'vendor', x: 0, y: 0, z: 0 }));
  let n = 0;
  const ctx = { db, bucket, nowS: NOW, rand: (/** @type {Uint8Array} */ a) => { for (let i = 0; i < a.length; i++) a[i] = (n++ * 37 + 11) & 255; return a; } };
  const who = (id) => ({ id, handle: players[id] ?? null });
  const place = { mapId: MAP, buildingKey: BK };
  const seqOf = (id) => sqlite.prepare('SELECT seq FROM realm_characters WHERE id = ?').get(id).seq;
  const at = (id) => ({ id, lease: LEASE, seq: seqOf(id) });
  const make = () => setVenue(ctx, who('owner'), { ...place, character: CHAR.owner, kind: 'tavern', name: 'The Drowned Rat', desc: 'Ale and stories.' });
  return { ctx, sqlite, who, place, make, at };
}

test('law: the owner holds every capability, staff only their role, nothing for anyone else', () => {
  const v = { owner: 'o', staff: { b: 'bartender', h: 'host', s: 'steward', x: 'king' } };
  assert.deepEqual([...venueCapsOf(v, 'o')].sort(), ['host', 'open', 'serve']);
  assert.deepEqual([...venueCapsOf(v, 'b')], ['serve']);
  assert.deepEqual([...venueCapsOf(v, 'h')].sort(), ['host', 'serve']);
  assert.deepEqual([...venueCapsOf(v, 's')].sort(), ['host', 'open', 'serve']);
  assert.equal(venueCapsOf(v, 'x').size, 0, 'an unknown role grants nothing');
  assert.equal(venueCapsOf(v, 'nobody').size, 0);
  assert.equal(venueStaffRefusal(v, 's', 'n', 'bartender'), 'venue-not-owner', 'a steward cannot name staff');
  assert.equal(venueStaffRefusal(v, 'o', 'o', 'host'), 'venue-staff-self');
  assert.equal(venueStaffRefusal(v, 'o', 'n', 'king'), 'venue-role');
  assert.equal(venueStaffRefusal(v, 'o', 'n', null), 'venue-not-staff');
  const full = { owner: 'o', staff: Object.fromEntries(Array.from({ length: VENUE_STAFF_MAX }, (_, i) => [`p${i}`, 'bartender'])) };
  assert.equal(venueStaffRefusal(full, 'o', 'new', 'bartender'), 'venue-staff-full');
  assert.equal(venueStaffRefusal(full, 'o', 'p0', 'host'), null, 'a listed member changes role at the limit');
  assert.equal(venueText('  a\u0000b \n c ', 40), 'a b c');
});

test('relay: a venue host narrates inside that property only; a storyteller anywhere', async () => {
  const key = roomKeyFor({ host: 'world', mode: 'interior', mapId: MAP, buildingKey: BK });
  assert.deepEqual(venuePlaceOfRoom(key), { mapId: MAP, buildingKey: BK });
  const layoutKey = roomKeyFor({ host: 'world', mode: 'interior', mapId: MAP, buildingKey: BK, layout: 'beautiful-cities' });
  assert.notEqual(layoutKey, key);
  assert.deepEqual(venuePlaceOfRoom(layoutKey), { mapId: MAP, buildingKey: BK }, 'a town layout tag is not part of the place');
  assert.equal(venueHostRight({ key, vh: [[MAP, BK]] }), true);
  assert.equal(venueHostRight({ key, vh: [[MAP, BK + 1]] }), false);
  assert.equal(venueHostRight({ key: `interior:m${MAP + 1}.${BK}`, vh: [[MAP, BK]] }), false);
  assert.equal(venueHostRight({ key: 'world:38,24', vh: [[MAP, BK]] }), false);
  assert.equal(venueHostRight({ key, vh: [[MAP, BK], [1, 1], [2, 2], [3, 3]] }), false, 'more than the claim allows is no claim');
  const heard = [];
  const room = { _all: () => [[1, { id: 'a', name: 'Host' }], [2, { id: 'b', name: 'Guest' }]], _send: (ws, s) => heard.push([ws, JSON.parse(s)]),
    _meterOf: () => ({}), _junk: () => {}, _dead: new Set(), _gone: new Set(), state: { storage: { get: async () => null, put: async () => {}, delete: async () => {} } } };
  await storyFrame.call(room, 1, { glyphs: [], name: 'Host', key, vh: [[MAP, BK]] }, storyIn({ t: 'story', k: 'narrate', x: 'The fire crackles.' }));
  assert.deepEqual(heard.map(([ws, m]) => [ws, m.k, m.by]), [[1, 'narrate', 'Host'], [2, 'narrate', 'Host']]);
  heard.length = 0;
  await storyFrame.call(room, 1, { glyphs: [], name: 'Host', key: `interior:m${MAP}.${BK + 1}`, vh: [[MAP, BK]] }, storyIn({ t: 'story', k: 'narrate', x: 'Next door.' }));
  assert.deepEqual(heard, [[1, { t: 'story', k: 'no', w: 'not-storyteller' }]]);
});

test('token: the vh claim is checked like every other claim', () => {
  const base = { s: 'owner1', n: 'Taverner', k: 'linked', i: NOW, e: NOW + 60 };
  assert.equal(claimsValid(base), true);
  assert.equal(claimsValid({ ...base, vh: [[MAP, BK]] }), true);
  assert.equal(claimsValid({ ...base, vh: [] }), false);
  assert.equal(claimsValid({ ...base, vh: [[MAP, 0]] }), false);
  assert.equal(claimsValid({ ...base, vh: [[MAP, BK], [1, 2], [3, 4], [5, 6]] }), false);
});

test('token: a minted token carries vh to the relay\'s verify', async () => {
  const { subtle } = globalThis.crypto;
  const pair = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const token = await mintToken({ s: 'owner1', n: 'Taverner', k: 'linked', vh: [[MAP, BK]] }, pair.privateKey, { subtle, nowS: NOW });
  const v = await verifyToken(token, pair.publicKey, { subtle, nowS: NOW });
  assert.equal(v.ok, true);
  assert.deepEqual(v.claims.vh, [[MAP, BK]]);
});

test('a home owner names a venue; nobody else can, and a guest account is refused', async () => {
  const f = fixture();
  const r = await f.make();
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual({ name: r.venue.name, kind: r.venue.kind, open: r.venue.open, owner: r.venue.owner }, { name: 'The Drowned Rat', kind: 'tavern', open: false, owner: 'Taverner' });
  assert.equal((await setVenue(f.ctx, f.who('guest2'), { ...f.place, character: CHAR.guest2, kind: 'tavern', name: 'Mine now' })).error, 'no-home');
  assert.equal((await setVenue(f.ctx, f.who('owner'), { ...f.place, character: CHAR.guest2, kind: 'tavern', name: 'x' })).error, 'no-home', 'another account\'s character');
  assert.equal((await setVenue(f.ctx, { id: 'guestacct' }, { ...f.place, character: CHAR.owner, kind: 'tavern', name: 'x' })).error, 'homes-need-account');
  assert.equal((await setVenue(f.ctx, f.who('owner'), { ...f.place, character: CHAR.owner, kind: 'brothel', name: 'x' })).error, 'bad-venue');
  assert.equal((await setVenue(f.ctx, f.who('owner'), { ...f.place, character: CHAR.owner, kind: 'inn', name: '   ' })).error, 'bad-venue');
  assert.equal((await setVenue(f.ctx, { ...f.who('owner'), muted_until: NOW + 60 }, { ...f.place, character: CHAR.owner, kind: 'inn', name: 'x' })).error, 'muted');
  assert.equal(f.sqlite.prepare("SELECT name FROM venues").get().name, 'The Drowned Rat');
  assert.equal(f.sqlite.prepare("SELECT COUNT(*) AS n FROM venue_audit WHERE act = 'set'").get().n, 1);
});

test('opening: only to the public, for a bounded time; the directory lists open venues and forgets closed ones', async () => {
  const shut = fixture({ entry: 'private' });
  await shut.make();
  assert.equal((await openVenue(shut.ctx, shut.who('owner'), { ...shut.place, hours: 2 })).error, 'venue-private');
  const f = fixture();
  await f.make();
  assert.deepEqual((await listVenues(f.ctx, f.who('guest2'), {})).venues, []);
  assert.equal((await openVenue(f.ctx, f.who('owner'), { ...f.place, hours: VENUE_OPEN_HOURS_MAX + 1 })).error, 'bad-venue');
  assert.equal((await openVenue(f.ctx, f.who('guest2'), { ...f.place, hours: 2 })).error, 'venue-not-allowed');
  const o = await openVenue(f.ctx, f.who('owner'), { ...f.place, hours: 2 });
  assert.equal(o.ok, true, JSON.stringify(o));
  assert.equal(o.venue.openUntil, NOW + 7200);
  const listed = await listVenues(f.ctx, f.who('guest2'), { region: REGION });
  assert.deepEqual(listed.venues.map((v) => [v.name, v.open, v.mapId, v.buildingKey]), [['The Drowned Rat', true, MAP, BK]]);
  assert.deepEqual((await listVenues(f.ctx, f.who('guest2'), { region: REGION + 1 })).venues, []);
  assert.deepEqual((await listVenues({ ...f.ctx, nowS: NOW + 7200 }, f.who('guest2'), {})).venues, [], 'an opening runs out by itself');
  f.sqlite.prepare("UPDATE homes SET entry = 'private'").run();
  assert.deepEqual((await listVenues(f.ctx, f.who('guest2'), {})).venues, [], 'a home shut to the public is not listed');
  f.sqlite.prepare("UPDATE homes SET entry = 'public'").run();
  assert.equal((await openVenue(f.ctx, f.who('owner'), { ...f.place, hours: 0 })).ok, true);
  assert.deepEqual((await listVenues(f.ctx, f.who('guest2'), {})).venues, []);
  assert.deepEqual(f.sqlite.prepare('SELECT act FROM venue_audit ORDER BY id').all().map((r) => r.act), ['set', 'open', 'close']);
});

test('staff: the owner names a bartender and a steward; only a steward may open; staff cannot name staff', async () => {
  const f = fixture();
  await f.make();
  assert.equal((await setVenueStaff(f.ctx, f.who('bart'), { ...f.place, to: 'Patron', role: 'bartender' })).error, 'venue-not-owner');
  assert.equal((await setVenueStaff(f.ctx, f.who('owner'), { ...f.place, to: 'Nobody Here', role: 'bartender' })).error, 'venue-no-player');
  assert.equal((await setVenueStaff(f.ctx, f.who('owner'), { ...f.place, to: 'Pourer', role: 'bartender' })).ok, true);
  assert.equal((await setVenueStaff(f.ctx, f.who('owner'), { ...f.place, to: 'Patron Char', role: 'steward' })).ok, true, 'a character name finds its account');
  const got = await getVenue(f.ctx, f.who('bart'), f.place);
  assert.deepEqual(got.staff.map((s) => [s.id, s.role]), [['bart', 'bartender'], ['guest2', 'steward']]);
  assert.deepEqual(got.mine, ['serve']);
  assert.deepEqual(got.traders, [{ map: MAP, id: 'abcdefghijkl' }], 'the menu is the home trader');
  assert.equal((await openVenue(f.ctx, f.who('bart'), { ...f.place, hours: 1 })).error, 'venue-not-allowed');
  assert.equal((await openVenue(f.ctx, f.who('guest2'), { ...f.place, hours: 1 })).ok, true);
  assert.equal((await setVenueStaff(f.ctx, f.who('owner'), { ...f.place, to: 'Pourer', role: null })).ok, true);
  assert.deepEqual((await getVenue(f.ctx, f.who('bart'), f.place)).mine, []);
  assert.deepEqual(f.sqlite.prepare("SELECT act, actor FROM venue_audit WHERE act LIKE '%staff' ORDER BY id").all().map((r) => [r.act, r.actor]),
    [['staff', 'owner'], ['staff', 'owner'], ['unstaff', 'owner']]);
});

test('host claims: owners and hosts, not bartenders; a sold home takes its venue and staff with it', async () => {
  const f = fixture();
  await f.make();
  await setVenueStaff(f.ctx, f.who('owner'), { ...f.place, to: 'Pourer', role: 'bartender' });
  await setVenueStaff(f.ctx, f.who('owner'), { ...f.place, to: 'Patron', role: 'host' });
  assert.deepEqual(await venueHostClaims(f.ctx.db, 'owner'), [[MAP, BK]]);
  assert.deepEqual(await venueHostClaims(f.ctx.db, 'guest2'), [[MAP, BK]]);
  assert.deepEqual(await venueHostClaims(f.ctx.db, 'bart'), []);
  await openVenue(f.ctx, f.who('owner'), { ...f.place, hours: 3 });
  f.sqlite.prepare("UPDATE homes SET player = 'heir', char_id = ?, owner_name = 'Newowner'").run(CHAR.heir);
  assert.equal((await getVenue(f.ctx, f.who('heir'), f.place)).error, 'no-venue', 'the old sign does not stand on a sold home');
  assert.deepEqual((await listVenues(f.ctx, f.who('heir'), {})).venues, []);
  assert.deepEqual(await venueHostClaims(f.ctx.db, 'guest2'), [], 'the old host lost the property');
  assert.equal((await dropVenue(f.ctx, f.who('owner'), f.place)).error, 'no-venue');
  const r = await setVenue(f.ctx, f.who('heir'), { ...f.place, character: CHAR.heir, kind: 'inn', name: 'Fresh Start' });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.venue.open, false, 'the former owner\'s opening is not inherited');
  assert.deepEqual((await getVenue(f.ctx, f.who('heir'), f.place)).staff, [], 'nor their staff');
  assert.equal((await dropVenue(f.ctx, f.who('heir'), f.place)).ok, true);
  assert.equal((await getVenue(f.ctx, f.who('heir'), f.place)).error, 'no-venue');
});

test('tips at a venue go only to its owner or staff, and the letter names the venue', async () => {
  const f = fixture();
  await f.make();
  await setVenueStaff(f.ctx, f.who('owner'), { ...f.place, to: 'Pourer', role: 'bartender' });
  const tip = (to, rid) => tipBard(f.ctx, f.who('guest2'), { character: CHAR.guest2, realm: f.at(CHAR.guest2), to, gold: 20, rid, venue: f.place });
  assert.equal((await tip('heir', 'tipvenue0000001')).error, 'tip-to', 'a stranger to the venue takes no venue tip');
  const r = await tip('bart', 'tipvenue0000002');
  assert.equal(r.ok, true, JSON.stringify(r));
  const box = await postBoxOf(f.ctx, f.who('bart'));
  assert.equal(box.post[0].gold, 20);
  assert.equal(box.post[0].subject, 'A tip for your service');
  const body = f.sqlite.prepare('SELECT body FROM server_post').get().body;
  assert.match(body, /service at The Drowned Rat/);
  assert.equal((await tip('owner', 'tipvenue0000003')).ok, true, 'the owner serves at their own venue');
});

test('client: door rows for an owner and for a visitor while the venue is open; /venues opens the list', async () => {
  const { venueRowsOf, venueCommandOf, createVenueHost, VENUE_VERB } = await import('../src/homes/venueHost.js');
  assert.deepEqual(venueRowsOf({ own: true }, false).map((r) => r.id), [VENUE_VERB.manage]);
  assert.deepEqual(venueRowsOf({ own: false }, false), []);
  assert.deepEqual(venueRowsOf({ own: false }, true).map((r) => r.id), [VENUE_VERB.visit]);
  assert.deepEqual(venueRowsOf({ own: true, hall: { name: 'H' } }, true), [], 'a Company hall is not a venue');
  assert.equal(venueCommandOf('/venues'), true);
  assert.equal(venueCommandOf('/venue'), true);
  assert.equal(venueCommandOf('/venues now'), false);
  const asked = [], opened = [];
  let t = 0;
  const api = {
    venueList: async () => { asked.push('list'); return { ok: true, data: { venues: [{ mapId: MAP, buildingKey: BK }] } }; },
    venueGet: async () => { asked.push('get'); return { ok: false, error: 'no-venue' }; },
    venueSet: async (b) => { asked.push(['set', b.kind, b.character]); return { ok: true }; },
  };
  const host = createVenueHost({ api, character: () => CHAR.owner, myAccount: () => 'owner', menuRead: async () => null, nameOf: () => '', gold: String,
    buy: async () => null, tip: () => null, townOf: () => 'Town', waypoint: () => true, refusal: (e) => e, now: () => t,
    window: { open: (o) => opened.push(['open', o.place]), directory: () => opened.push(['directory']) } });
  assert.equal(host.rows({ own: false }, MAP, BK).length, 0, 'before the list arrives');
  const v0 = host.sig();
  await host.refresh();
  assert.notEqual(host.sig(), v0, 'a door drawn before the list is drawn again');
  assert.equal(host.rows({ own: false }, MAP, BK).length, 1);
  assert.equal(host.rows({ own: false }, MAP, BK + 1).length, 0);
  await host.press(VENUE_VERB.manage, { mapId: MAP, buildingKey: BK }, () => {});
  assert.deepEqual(asked.slice(-2), ['get', ['set', 'tavern', CHAR.owner]], 'the owner\'s first press names a tavern');
  assert.deepEqual(opened.at(-1), ['open', { mapId: MAP, buildingKey: BK }]);
  const { venueCommand } = await import('../src/homes/venueHost.js');
  assert.equal(venueCommand('/venues'), true);
  assert.deepEqual(opened.at(-1), ['directory']);
  t += 1000;
  await host.refresh();
  assert.equal(asked.filter((a) => a === 'list').length, 1, 'the list is asked at most once a minute');
});

test('client: a venue tip carries the venue to the service, with the tip\'s request id', async () => {
  const { createTipPay } = await import('../src/trade/tipPay.js');
  const { setTipPayer, payVenueTip } = await import('../src/trade/tavernSocial.js');
  const sent = [];
  const pay = createTipPay({ door: { tip: async (req) => { sent.push(req); return { ok: true }; } },
    realm: { act: (o) => { o.reserve(); return o.call({ id: CHAR.guest2, lease: LEASE, seq: 1 }); } },
    wallet: () => ({ pay: () => () => {} }), character: () => CHAR.guest2, region: () => REGION });
  setTipPayer(null);
  assert.equal(payVenueTip({ to: 'bart', gold: 5, venue: { mapId: MAP, buildingKey: BK } }), null, 'no payer: nothing is paid');
  setTipPayer(pay);
  assert.deepEqual(await payVenueTip({ to: 'bart', gold: 5, venue: { mapId: MAP, buildingKey: BK } }), { ok: true });
  assert.deepEqual(sent[0].venue, { mapId: MAP, buildingKey: BK });
  assert.equal(sent[0].to, 'bart');
  assert.match(sent[0].rid, /^[a-z0-9]{24}$/);
  setTipPayer(null);
});
