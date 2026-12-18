// Players on the map: the hub's public where notes, the book the maps read, and the portrait cut.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validPartyPose, wherePublic, validWhereFrame } from '../src/net/wire.js';
import { whereNoted, whereHello, whereLeft, WHERE_FAN_MIN_MS, WHERE_FAN_STILL_MS } from '../server/src/whereFan.js';
import { createWhereBook, mapPlayerRows, notePixel, noteLook } from '../src/net/whereBook.js';
import { travellerMarkOf } from '../src/travel/travellerMarks.js';
import { readTravellerMarks, travellerLabelText, travellerHoverText, readPartyMarks } from '../src/ui/partyMapMarks.js';
import { headBox } from '../src/ui/playerPortraits.js';
import { NOTE_STALE_MS } from '../src/net/staffFollow.js';

const PIXEL = 32768;
const pose = (o = {}) => validPartyPose({ px: 100, py: 200, in: 0, loc: 'Daggerfall', h: 10, hm: 10, f: 5, fm: 5, m: 3, mm: 3, race: 'Breton', gender: 'female', face: 3, lv: 7, sh: 1, ...o });

test('the pose keeps the map fields and drops bad ones', () => {
  const p = pose({ sk: 'sk-0123456789ab', dr: 'Orc' });
  assert.equal(p.sh, 1);
  assert.equal(p.sk, 'sk-0123456789ab');
  assert.equal(p.dr, 'Orc');
  const bad = pose({ sh: true, sk: 'nope', dr: 'Or c' });
  assert.equal(bad.sh, undefined);
  assert.equal(bad.sk, undefined);
  assert.equal(bad.dr, undefined);
});

test('the public part is only the place, the spot and the portrait', () => {
  const p = pose({ wx: 100 * PIXEL + 5000, wy: 3, wz: (499 - 200) * PIXEL + 9000, sk: 'sk-0123456789ab' });
  const pub = wherePublic(p);
  assert.deepEqual(Object.keys(pub).sort(), ['face', 'gender', 'in', 'loc', 'lv', 'px', 'py', 'race', 'sk', 'wx', 'wz'].sort());
  assert.equal(pub.loc, 'Daggerfall');
  assert.equal(wherePublic({ ...p, sh: undefined }), null, 'a player who hid is not shown');
  // Indoors the exact spot is never said, only the place.
  const inside = wherePublic(pose({ in: 2, bk: 77, wx: 1, wz: 1 }));
  assert.equal(inside.wx, undefined);
  assert.equal(inside.bk, undefined);
  assert.equal(inside.in, 2);
});

test('the client reads a where frame and its clear', () => {
  const f = validWhereFrame({ t: 'wh', id: 'peer_1234', sub: 'sub_1234', acct: 'acct_1234', name: 'Ysolde', p: { px: 1, py: 2, in: 1, loc: 'Privateer\'s Hold', race: 'Khajiit', gender: 'male', face: 2 } });
  assert.equal(f.name, 'Ysolde');
  assert.equal(f.p.in, 1);
  assert.equal(validWhereFrame({ t: 'wh', id: 'peer_1234', p: null }).p, null);
  assert.equal(validWhereFrame({ t: 'wh', p: null }), null, 'a frame naming nobody is dropped');
  assert.equal(validWhereFrame({ t: 'wh', id: 'peer_1234', p: { px: 'x' } }), null);
});

function fakeRoom() {
  const sent = [];
  const socks = new Map();
  const room = {
    _dead: new Set(), _gone: new Set(),
    _attach: (ws) => socks.get(ws),
    _all: () => socks.entries(),
    _send: (ws, s) => { sent.push([ws, JSON.parse(s)]); return true; },
    _fanAllBut: (skip, id, out) => { for (const [ws, b] of socks) if (ws !== skip && b.id && b.id !== id) sent.push([ws, JSON.parse(out)]); },
  };
  return { room, sent, socks };
}

test('the hub fans a shown note to everyone else, at its own pace, and a hide or leave takes it away', () => {
  const { room, sent, socks } = fakeRoom();
  const a = { id: 'peer_aaaa', sub: 'sub_aaaa', acct: 'acct_aaaa', name: 'Ann' };
  socks.set('wsA', a); socks.set('wsB', { id: 'peer_bbbb', sub: 'sub_bbbb', name: 'Bo' });
  assert.equal(whereNoted(room, a, pose(), 1000), true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], 'wsB');
  assert.equal(sent[0][1].t, 'wh');
  assert.equal(sent[0][1].p.loc, 'Daggerfall');
  assert.equal(sent[0][1].p.h, undefined, 'vitals stay with the party');
  // A changed note waits WHERE_FAN_MIN_MS; the same one waits WHERE_FAN_STILL_MS.
  assert.equal(whereNoted(room, a, pose({ px: 101 }), 1000 + WHERE_FAN_MIN_MS - 1), false);
  assert.equal(whereNoted(room, a, pose({ px: 101 }), 1000 + WHERE_FAN_MIN_MS), true);
  assert.equal(whereNoted(room, a, pose({ px: 101 }), 1000 + WHERE_FAN_MIN_MS + 5000), false);
  assert.equal(whereNoted(room, a, pose({ px: 101 }), 1000 + WHERE_FAN_MIN_MS + WHERE_FAN_STILL_MS), true);
  sent.length = 0;
  assert.equal(whereNoted(room, a, pose({ sh: 0 }), 100000), true);
  assert.equal(sent[0][1].p, null, 'hiding sends a clear');
  assert.equal(whereNoted(room, a, pose({ sh: 0 }), 200000), false, 'and only once');
  whereNoted(room, a, pose(), 300000);
  sent.length = 0;
  assert.equal(whereLeft(room, 'wsA', a), true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][1].p, null);
  assert.equal(whereLeft(room, 'wsA', a), false);
});

test('a hidden staff member is never fanned', () => {
  const { room, sent, socks } = fakeRoom();
  const a = { id: 'peer_aaaa', sub: 'sub_aaaa', name: 'Staff', hid: true };
  socks.set('wsA', a); socks.set('wsB', { id: 'peer_bbbb' });
  assert.equal(whereNoted(room, a, pose(), 1000), false);
  assert.equal(sent.length, 0);
});

test('a newcomer hears every fresh shown note, with its age', () => {
  const { room, sent, socks } = fakeRoom();
  const now = 1_000_000;
  socks.set('wsA', { id: 'peer_aaaa', name: 'Ann', pm: { ...pose(), at: now - 4000 } });
  socks.set('wsB', { id: 'peer_bbbb', name: 'Bo', pm: { ...pose({ sh: 0 }), at: now } });
  socks.set('wsC', { id: 'peer_cccc', name: 'Cy', pm: { ...pose(), at: now - NOTE_STALE_MS - 1 } });
  socks.set('wsD', { id: 'peer_dddd', name: 'Di', hid: true, pm: { ...pose(), at: now } });
  socks.set('wsNew', { id: 'peer_eeee', name: 'Eve' });
  assert.equal(whereHello(room, 'wsNew', now), 1);
  assert.equal(sent[0][1].name, 'Ann');
  assert.equal(sent[0][1].ag, 4);
});

test('the book and the rows: notes first, region marks for the rest, the party left out', () => {
  const where = createWhereBook();
  const now = 50_000;
  const wx = 100 * PIXEL + 8192, wz = (499 - 200) * PIXEL + 16384;
  where.put(validWhereFrame({ t: 'wh', id: 'peer_aaaa', sub: 'sub_aaaa', acct: 'acct_aaaa', name: 'Ann', p: wherePublic(pose({ wx, wy: 0, wz })) }), now);
  where.put(validWhereFrame({ t: 'wh', id: 'peer_bbbb', sub: 'sub_bbbb', acct: 'acct_bbbb', name: 'Bo', p: wherePublic(pose({ in: 1, loc: 'Castle Daggerfall' })) }), now);
  where.put(validWhereFrame({ t: 'wh', id: 'peer_pppp', sub: 'sub_pppp', acct: 'acct_pppp', name: 'Pal', p: wherePublic(pose()) }), now);
  const region = { live: () => [
    { id: 'peer_aaaa', sub: 'sub_aaaa', name: 'Ann', p: { px: 1, py: 1, fx: 0, fy: 0, h: 0, m: 0, tv: 0 } },
    { id: 'peer_cccc', sub: 'sub_cccc', name: 'Cy', p: { px: 5, py: 6, fx: 10, fy: 20, h: 0, m: 0, tv: 1 } },
  ] };
  const rows = mapPlayerRows({ where, region, now, inParty: (a) => a === 'acct_pppp' });
  assert.deepEqual(rows.map((r) => r.name), ['Ann', 'Bo', 'Cy']);
  const ann = rows[0];
  const exact = travellerMarkOf({ x: wx, z: wz });
  assert.deepEqual([ann.px, ann.py, ann.fx, ann.fy], [exact.px, exact.py, exact.fx, exact.fy], 'outdoors the exact spot');
  assert.equal(rows[1].fx, 128, 'inside, the middle of the pixel');
  assert.equal(rows[1].in, 1);
  assert.equal(rows[0].look.faceIndex, 3);
  const marks = readTravellerMarks(() => rows);
  assert.equal(marks.length, 3);
  assert.equal(travellerLabelText(marks[1]), 'Bo (dungeon, Castle Daggerfall)');
  assert.equal(travellerLabelText(marks[2]), 'Cy \u2192');
  assert.equal(travellerHoverText(marks[1]), 'Bo - Castle Daggerfall (dungeon)');
  // Stale notes go.
  assert.equal(where.live(now + NOTE_STALE_MS + 1).length, 0);
});

test('a near player\'s full look wins over the note\'s own', () => {
  const full = { race: 'Nord', gender: 'male', faceIndex: 1, items: [{ templateIndex: 1, group: 'Armor', equipSlot: 0 }] };
  assert.equal(noteLook({ race: 'Breton' }, full), full);
  assert.deepEqual(noteLook({ race: 'Breton', gender: 'female', face: 2, sk: 'sk-0123456789ab' }), { race: 'Breton', gender: 'female', faceIndex: 2, sk: 'sk-0123456789ab', items: [] });
  assert.deepEqual(notePixel({ px: 3, py: 4, in: 2, wx: 1, wz: 1 }), { px: 3, py: 4, fx: 128, fy: 128 });
});

test('party marks keep the exact spot and the look', () => {
  const [m] = readPartyMarks(() => [{ acct: 'acct_pppp', name: 'Pal', px: 3, py: 4, fx: 10, fy: 300, in: 0, look: { race: 'Breton' } }]);
  assert.equal(m.fx, 10);
  assert.equal(m.fy, null, 'an out-of-range 256th is dropped');
  assert.deepEqual(m.look, { race: 'Breton' });
});

test('the portrait is cut from the top of the doll', () => {
  const w = 40, h = 100, rgba = new Uint8Array(w * h * 4);
  // A body from row 10 to 99, its head (rows 10 to 27) on the right half.
  for (let y = 10; y < h; y++) for (let x = 0; x < w; x++) {
    const head = y < 28;
    if (head ? x >= 24 && x < 36 : x >= 10 && x < 30) rgba[(y * w + x) * 4 + 3] = 255;
  }
  const box = headBox({ width: w, height: h, rgba });
  assert.equal(box.s, 18);
  assert.ok(box.y <= 10 && box.y >= 8);
  assert.ok(box.x + box.s / 2 > 26 && box.x + box.s / 2 < 34, `centred on the head, not the body (${box.x})`);
  assert.equal(headBox({ width: 4, height: 4, rgba: new Uint8Array(64) }), null);
});
