// The Company calling room behind a hall's calling door (src/guilds/callingRoomHost.js), its model, its Loom and its words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCallingRoom, callingRoomOf, probeDoorPiece, CALLING_ROOM_DROP, CALLING_ROOM_KEYS } from '../src/guilds/callingRoomHost.js';
import { roomColliderOf, callingDoorModel, callingDoorRecord } from '../src/guilds/callingRoomModel.js';
import { CALLING_ROOMS } from '../src/guilds/callingRooms/index.js';
import { RT, RT_LIGHT } from '../src/guilds/callingRooms/roomArt.js';
import { loomMapArt, ROOM_TEX, LOOM_W, LOOM_H } from '../src/guilds/callingRoomArt.js';
import { renaWhisper, loomLines, ledgerLines, renaLines } from '../src/guilds/callingRoomWords.js';
import { CALLING_PIECES } from '../src/net/callingLaw.js';
import { decorPieceOf } from '../src/net/decorLaw.js';
import { trs } from '../src/world/mat4.js';

const sane = (m) => {
  const nv = m.positions.length / 3;
  assert.ok(m.indices.length > 0 && m.indices.every((i) => i < nv));
  for (const s of m.subMeshes) assert.ok(s.startIndex + s.primitiveCount * 3 <= m.indices.length);
  assert.ok(m.positions.every(Number.isFinite) && m.uvs.every(Number.isFinite));
};

test('every built calling with a room stands one, and nothing else does', () => {
  for (const piece of CALLING_PIECES) assert.equal(callingRoomOf(piece.tag), CALLING_ROOMS[piece.tag] ?? null, piece.tag);
  for (const tag of ['HOS', 'TACC', 'TWC', 'FRAT', 'STAR', 'ORC']) assert.ok(callingRoomOf(tag), tag);
  for (const tag of ['ZZZ', null, undefined]) assert.equal(callingRoomOf(tag), null);
});

test('every room and every calling door build into sound meshes', () => {
  const soft = new Set([ROOM_TEX.wax, ROOM_TEX.silk, ...RT_LIGHT]);
  for (const [tag, def] of Object.entries(CALLING_ROOMS)) {
    const model = def.model();
    sane(model);
    const col = roomColliderOf(model);
    const kept = model.subMeshes.filter((s) => !soft.has(s.textureRecord)).reduce((n, s) => n + s.primitiveCount * 3, 0);
    assert.equal(col.indices.length, kept, tag);
    assert.ok(kept > 0, tag);
  }
  const hos = new Set(CALLING_ROOMS.HOS.model().subMeshes.map((s) => s.textureRecord));
  for (const r of [ROOM_TEX.stone, ROOM_TEX.floor, ROOM_TEX.loom, ROOM_TEX.banner, ROOM_TEX.webStone, ROOM_TEX.door]) assert.ok(hos.has(r), `record ${r}`);
  for (const piece of CALLING_PIECES) sane(callingDoorModel(callingDoorRecord(piece.tag)));
  assert.equal(callingDoorRecord('HOS'), ROOM_TEX.doorHos);
  assert.equal(callingDoorRecord('TACC'), RT.doorTacc);
  assert.equal(callingDoorRecord('ZZZ'), ROOM_TEX.doorPlain);
});

test('the probe door is a piece the decorator would accept', () => {
  const p = decorPieceOf(probeDoorPiece('HOS', [10, 0, 10], [12, 0, 12], Math.PI));
  assert.ok(p);
  assert.equal(p.model, CALLING_PIECES.find((c) => c.tag === 'HOS').model);
  assert.equal(probeDoorPiece('ZZZ', [0, 0, 0], [0, 0, 0], 0), null);
});

function fakeCtx() {
  const added = [];
  return {
    landing: [5, 2, -3], lights: [], dynamicDraws: [], billboardBatches: [], voidRescue: { at: [5, 2, -3], belowY: -8 },
    collider: { addMesh: (...a) => added.push(a) }, added,
  };
}
function room(ctx, extra = {}) {
  const said = [], placed = [], shown = [];
  let live = ctx;
  const r = createCallingRoom({
    ctx: () => live, renderer: null, getTexture: async () => null, uploadRecord: () => {},
    place: (at, yaw) => placed.push({ at, yaw }), say: (l) => said.push(l), show: (w) => shown.push(w), choice: (lines, options) => ({ lines, options }),
    world: () => null, ...extra,
  });
  return { r, said, placed, shown, leave: () => { live = null; } };
}

test('each room stands far below the hall, collides, lights itself and lowers the fall failsafe', () => {
  for (const [tag, def] of Object.entries(CALLING_ROOMS)) {
    const ctx = fakeCtx();
    const { r } = room(ctx);
    assert.equal(r.stand(ctx, 'ZZZ'), false);
    assert.equal(r.stand(ctx, tag), true, tag);
    assert.equal(ctx.added.length, 1);
    const m = ctx.added[0][3];
    assert.deepEqual([m[12], m[13], m[14]], [5, 2 - CALLING_ROOM_DROP, -3]);
    assert.equal(ctx.lights.length, def.lights.length, tag);
    assert.ok(ctx.voidRescue.belowY < 2 - CALLING_ROOM_DROP);
    const keys = r.targets().map((x) => x.key).sort();
    assert.deepEqual(keys, [...Object.values(CALLING_ROOM_KEYS), ...def.pieces.map((p) => p.key)].sort(), tag);
    for (const p of def.pieces) assert.ok(r.hoverName(p.key)?.title, `${tag} ${p.key}`);
  }
});

test('the calling door takes its presser in, and the way out lands in front of the door', () => {
  const ctx = fakeCtx();
  const { r, placed, said } = room(ctx);
  r.stand(ctx, 'HOS');
  const hos = CALLING_PIECES.find((c) => c.tag === 'HOS'), other = CALLING_PIECES.find((c) => c.tag === 'TACC');
  assert.equal(r.pressDoor({ id: 'x', model: 1 }, null), false);   // not a calling piece: the decorator's own handling goes on
  assert.equal(r.pressDoor({ id: 'y', model: other.model }, null), true);
  assert.equal(placed.length, 0);
  assert.equal(said.length, 1);
  const doorAt = trs(20, 0, 30, 0, 90, 0);
  assert.equal(r.pressDoor({ id: 'z', model: hos.model }, doorAt), true);
  assert.equal(placed.length, 1);
  assert.ok(placed[0].at[1] < 2 - CALLING_ROOM_DROP + 1);
  assert.equal(r.press(CALLING_ROOM_KEYS.out), true);
  const back = placed[1].at;
  assert.ok(Math.hypot(back[0] - 20, back[2] - 30) > 0.8 && Math.hypot(back[0] - 20, back[2] - 30) < 1);
});

test('a room whose interior has gone answers nothing', () => {
  const ctx = fakeCtx();
  const { r, leave } = room(ctx);
  r.stand(ctx, 'HOS');
  leave();
  assert.deepEqual(r.targets(), []);
  assert.equal(r.press('calling:loom'), false);
  assert.equal(r.hoverName('calling:loom'), null);
});

test('Rena talks and the Loom and ledger read with no service', () => {
  const ctx = fakeCtx();
  const { r, shown } = room(ctx);
  r.stand(ctx, 'HOS');
  assert.equal(r.press(CALLING_ROOM_KEYS.keeper), true);
  const w = shown.at(-1);
  assert.ok(w.lines.length && w.options.some((o) => o.code === 'KeyR'));
  w.options.find((o) => o.code === 'KeyR').action();
  assert.match(shown.at(-1).lines[0], /No threads/);
  assert.equal(r.press('calling:loom'), true);
  assert.equal(r.press('calling:ledger'), true);
  assert.match(shown.at(-1).lines[0], /cipher/);
  for (const topic of ['who', 'loom', 'house', 'greet']) assert.ok(renaLines(topic).every((l) => typeof l === 'string' && l.length > 0));
});

test('the Loom reads the threads, strongest first, and paints one per region', () => {
  const names = ['Alik\'r Desert', 'Dragontail Mountains', 'Sentinel'];
  assert.match(loomLines([], names)[0], /bare/);
  assert.match(loomLines(null, names)[0], /slack/);
  assert.match(loomLines([{ region: 2, xp: 10 }, { region: 0, xp: 3 }], names)[1], /^Sentinel, Alik'r Desert\.$/);
  assert.match(renaWhisper([{ region: 2, xp: 5 }], names, 3)[0], /Sentinel/);
  const plain = loomMapArt({ land: (u) => (u > 0.5 ? 50 : 0), hall: { u: 0.25, v: 0.5 }, threads: [] });
  const woven = loomMapArt({ land: (u) => (u > 0.5 ? 50 : 0), hall: { u: 0.25, v: 0.5 }, threads: [{ u: 0.75, v: 0.5, weight: 10 }] });
  assert.equal(plain.width, LOOM_W);
  assert.equal(plain.height, LOOM_H);
  assert.notDeepEqual(plain.data, woven.data);
  assert.deepEqual(ledgerLines({ chronicle: { chapter: 0, log: [], chapters: [{ n: 1, title: 'Blessings of the Three' }] } }).at(-1), 'Next: Blessings of the Three.');
});

