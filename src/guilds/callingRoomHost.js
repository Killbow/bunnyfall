// @ts-check
// BUNNYFALL: a Company's calling room (net/callingLaw.js), behind the calling door its hall's decorator placed. The room
// is built by code (callingRooms/*.js) and stood with the hall's own interior, far below the hall's floor, so the door
// is a step from one to the other within the same building: no load, the hall's people and the room's visitors in one
// place. Each Company's room is one definition (callingRooms/index.js): its model and lights, its pressable pieces, its
// keeper (dressed by the game's own paperdoll, callingKeeperDoll.js), any other figures, and what its pieces do. This
// host stands it, keeps its state from the account service (callingWork.js) and passes presses to it.
import { callingOfTag, callingPieceOf, CALLING_PIECES } from '../net/callingLaw.js';
import { REGION_NAMES } from '../formats/mapsTables.js';
import { RAY_DISTANCE, DEFAULT_ACTIVATION_DISTANCE } from '../player/activate.js';
import { billboardSize } from '../world/rmbFlats.js';
import { transformPoint } from '../world/mat4.js';
import { t } from '../ui/textManager.js';
import { roomColliderOf, ROOM_SPOTS } from './callingRoomModel.js';
import { paintCallingRoom } from './callingRoomArt.js';
import { paintCallingRooms } from './callingRooms/roomArt.js';
import { KEEPERS, lookDollTexture } from './callingKeeperDoll.js';
import { CALLING_ROOMS } from './callingRooms/index.js';

/** How far below the hall's first landing the room stands. Deeper than any classic interior's floors go. */
export const CALLING_ROOM_DROP = 60;
/** The keeper's height in metres. */
export const KEEPER_HEIGHT = 1.78;
const BUCKET = 'calling:room';
export const CALLING_ROOM_KEYS = Object.freeze({ out: 'calling:out', keeper: 'calling:keeper' });

/** What the account service answers when the act is refused, in players' words. */
const REFUSED = Object.freeze({
  'no-guild': 'Only members of the Company can do that.',
  'guilds-need-account': 'Only members of the Company can do that.',
  'calling-taken': 'Someone has already seen to that.',
  'calling-unfinished': 'The work is not done yet.',
  'calling-stores': 'The Company Stores do not hold enough for that.',
  'calling-gold': 'The Company treasury cannot pay for that.',
  'calling-full': 'There is no room for more.',
  'calling-nothing': 'There is nothing to do here right now.',
  'calling-breached': 'Not while the bell is cracked.',
  'calling-busy': 'Someone else was busy here. Try again.',
});

/**
 * The shot probe's calling door: the Company's door piece stood `ahead` metres in front of a body at `feet` facing
 * `yaw`, turned to face it, as the decorator would save it (relative to the building's `origin`).
 * @param {string} tag @param {number[]} origin @param {number[]} feet @param {number} yaw
 */
export function probeDoorPiece(tag, origin, feet, yaw, ahead = 2.6) {
  const c = CALLING_PIECES.find((p) => p.tag === tag);
  if (!c) return null;
  const deg = ((((yaw * 180) / Math.PI) + 540) % 360) - 180;
  return { id: `door-${tag}`, model: c.model, pos: [feet[0] + Math.sin(yaw) * ahead - origin[0], feet[1] - origin[1], feet[2] + Math.cos(yaw) * ahead - origin[2]], rot: [Math.round(deg * 10) / 10, 0, 0], scale: 1, paid: 0 };
}

/** The room a hall's Company stands, or null: only a built calling with a room. @param {string | null | undefined} tag */
export const callingRoomOf = (tag) => (callingOfTag(tag)?.built && tag && Object.hasOwn(CALLING_ROOMS, tag) ? CALLING_ROOMS[tag] : null);

/**
 * @param {{
 *   ctx: () => any, renderer: any, getTexture: (archive: number) => Promise<any>, uploadRecord: (archive: number, record: number) => any,
 *   place: (at: number[], yaw: number) => void, say: (line: string) => void, show: (w: any) => void,
 *   choice: (lines: string[], options: { code: string, label: string, action: () => void }[]) => any,
 *   world: () => any, dollDeps?: () => any, entity?: () => any, nowMs?: () => number,
 * }} deps
 */
export function createCallingRoom(deps) {
  const now = deps.nowMs ?? Date.now;
  /** @type {Map<any, any>} */
  const gpus = new Map();
  /** @type {any} */
  let here = null;

  // The room stands only while the interior it was stood in is the one shown; a stale room answers nothing.
  const live = () => (here && here.ctx === deps.ctx() ? here : null);
  const local = (p) => [here.origin[0] + p[0], here.origin[1] + p[1], here.origin[2] + p[2]];
  const boxOf = (b) => ({ min: local(b.min), max: local(b.max) });
  const matrixAt = (o) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, o[0], o[1], o[2], 1];

  function gpuOf(tag) {
    let m = gpus.get(tag);
    if (!m) {
      const model = callingRoomOf(tag).model();
      m = { model, gpu: deps.renderer?.createMesh ? deps.renderer.createMesh(model) : null, collider: roomColliderOf(model) };
      gpus.set(tag, m);
    }
    return m;
  }

  /** Stand a figure composed by the paperdoll in `look`, unless the room has gone by then. Billboards are drawn from
   *  their foot (render/bounds.js), so `at` is where the feet stand. */
  async function standFigure(st, look, rec, at, height) {
    try {
      const tex = await lookDollTexture(deps.dollDeps?.(), deps.renderer, look, rec, height);
      if (here !== st || !tex || !deps.renderer?.createBillboardBatch) return null;
      const p = local(at);
      const batch = deps.renderer.createBillboardBatch(tex.archive, tex.rec, { w: tex.w, h: tex.h }, [[p[0], p[1], p[2]]]);
      st.ctx.billboardBatches.push(batch);
      st.batches.push(batch);
      return batch;
    } catch (e) { console.warn('[calling] a figure would not stand', e?.message ?? e); return null; }
  }

  /** Stand a classic sprite (a creature's first frame) `height` metres tall. */
  async function standSprite(st, archive, record, at, height) {
    try {
      const tex = await deps.getTexture(archive);
      if (here !== st || !tex || record >= tex.recordCount || !deps.renderer?.createBillboardBatch) return;
      deps.uploadRecord(archive, record);
      const base = billboardSize(tex, record), k = base.h > 0 ? height / base.h : 1, size = { w: base.w * k, h: base.h * k };
      const p = local(at);
      const batch = deps.renderer.createBillboardBatch(archive, record, size, [[p[0], p[1], p[2]]]);
      st.ctx.billboardBatches.push(batch);
      st.batches.push(batch);
    } catch (e) { console.warn('[calling] a sprite would not stand', e?.message ?? e); }
  }

  /** The room's state pieces (what grows with the work): swapped whole whenever the state changes. */
  function standState(st) {
    const def = st.def;
    if (st.stateDraw) { const i = st.ctx.dynamicDraws.indexOf(st.stateDraw); if (i >= 0) st.ctx.dynamicDraws.splice(i, 1); st.stateDraw = null; }
    st.stateGpu?.destroy?.();
    st.stateGpu = null;
    const model = def.stateModel?.(st.data, deps.world?.() ?? null);
    if (!model || !deps.renderer?.createMesh) return;
    st.stateGpu = deps.renderer.createMesh(model);
    st.stateDraw = { gpu: st.stateGpu, object: { matrix: matrixAt(st.origin) } };
    st.ctx.dynamicDraws.push(st.stateDraw);
  }

  /** Figures the state brings (House Dioran's residents): stood once each, by their key. */
  function standFigures(st) {
    for (const f of st.def.figures?.(st.data) ?? []) {
      if (st.figures.has(f.key)) continue;
      st.figures.set(f.key, f);
      void standFigure(st, f.look, `calling_${st.tag}_${f.key}`, f.at, f.height ?? KEEPER_HEIGHT);
    }
  }

  /** The room's state changed: its pictures, its pieces and its figures follow. */
  function show(st, data) {
    st.data = data;
    try { st.def.paint?.(api(st), data); } catch (e) { console.warn('[calling] the room would not paint', e?.message ?? e); }
    standState(st);
    standFigures(st);
  }

  /** Ask the account service for the hall's calling and show it; with no service, the room as it stands empty. */
  async function refresh(st) {
    const w = deps.world?.(), io = w?.io?.();
    if (!w || !io) { show(st, null); return; }
    try {
      const res = await w.hall(io, st.tag);
      if (here !== st) return;
      show(st, res?.ok ? res.data : null);
    } catch (e) { console.warn('[calling] the room would not read', e?.message ?? e); }
  }

  /** What a room definition may use. */
  function api(st) {
    return {
      tag: st.tag, renderer: deps.renderer, world: () => deps.world?.() ?? null, entity: () => deps.entity?.() ?? null,
      regionName: (/** @type {number} */ r) => REGION_NAMES[r] ?? t('calling.region.unknown', 'the Bay'),
      now, say: deps.say, data: () => st.data, seed: () => Math.floor(now() / 86_400_000) + st.said++,
      /** Shows lines with options (each `{ code, label, action }`); Esc always closes. */
      dialog: (lines, options = []) => deps.show(deps.choice(lines, [...options, { code: 'Escape', label: t('calling.bye', 'Esc: leave'), action: () => {} }])),
      /** A member's act on the Company's work; resolves to the room's new state, or null after saying why not. */
      async act(body) {
        const w = deps.world?.(), io = w?.io?.();
        if (!io || !w?.act) { deps.say(t('calling.offline', 'The Company\'s books are kept online.')); return null; }
        const r = await w.act(io, body).catch(() => null);
        if (here !== st) return null;
        if (!r?.ok) { const code = r?.error ?? r?.data?.error; deps.say(t(`calling.refused.${code}`, REFUSED[code] ?? 'That could not be done.')); return null; }
        const data = { ...(st.data ?? {}), work: r.data.work };
        show(st, data);
        return data;
      },
      /** Mirrors a demo state (the shot probe). */
      showState: (data) => show(st, data),
    };
  }

  /** Takes a stood room back out of its interior (another Company's room stood in the same one: the shot probe). */
  function unstand(st) {
    const drop = (list, x) => { const i = list?.indexOf(x) ?? -1; if (i >= 0) list.splice(i, 1); };
    if (st.draw) drop(st.ctx.dynamicDraws, st.draw);
    if (st.stateDraw) drop(st.ctx.dynamicDraws, st.stateDraw);
    st.stateGpu?.destroy?.();
    for (const l of st.lights) drop(st.ctx.lights, l);
    for (const b of st.batches) { drop(st.ctx.billboardBatches, b); deps.renderer?.destroyBillboardBatch?.(b); }
    try { st.ctx.collider.removeBucket?.(BUCKET); } catch { /* the bucket was never added */ }
  }

  return {
    /** Stands the room of the hall's Company in the interior `ctx`, if its calling has one. Call once per interior,
     *  after the room is built. @param {any} ctx @param {string | null | undefined} tag */
    stand(ctx, tag) {
      if (here && here.ctx === ctx) unstand(here);
      here = null;
      const def = callingRoomOf(tag);
      if (!def || !ctx?.collider || !Array.isArray(ctx.landing)) return false;
      paintCallingRoom(deps.renderer);
      paintCallingRooms(deps.renderer);
      const m = gpuOf(tag);
      const origin = [ctx.landing[0], ctx.landing[1] - CALLING_ROOM_DROP, ctx.landing[2]];
      const matrix = matrixAt(origin);
      const draw = m.gpu ? { gpu: m.gpu, object: { matrix } } : null;
      if (draw) ctx.dynamicDraws.push(draw);
      ctx.collider.addMesh(BUCKET, m.collider.positions, m.collider.indices, matrix);
      // The fall failsafe (enterExit.js interiorVoidRescue) catches a body below the room, not below the hall.
      if (ctx.voidRescue) ctx.voidRescue = { ...ctx.voidRescue, belowY: Math.min(ctx.voidRescue.belowY, origin[1] - 10) };
      const lights = def.lights.map((l) => ({ record: -1, x: origin[0] + l.at[0], y: origin[1] + l.at[1], z: origin[2] + l.at[2], foot: origin[1], w: 0, h: 0, range: l.range, intensity: l.intensity, color: l.color }));
      ctx.lights.push(...lights);
      here = { ctx, tag: String(tag), def, origin, back: null, data: null, said: 0, figures: new Map(), stateGpu: null, stateDraw: null, draw, lights, batches: [] };
      const k = KEEPERS[here.tag];
      if (k) void standFigure(here, k.look, `calling_keeper_${here.tag}`, def.keeperAt, KEEPER_HEIGHT);
      for (const s of def.sprites ?? []) void standSprite(here, s.archive, s.record, s.at, s.height);
      show(here, null);
      void refresh(here);
      return true;
    },
    /** The interior the room stood in went away. */
    leave() { here = null; },
    /** Whether the room stands in `ctx`. @param {any} ctx */
    standing: (ctx) => !!live() && here.ctx === ctx,
    /** Where a body arrives in the room and the way it faces, or null. */
    arrival: () => (live() ? { at: local(ROOM_SPOTS.arrive), yaw: 0 } : null),
    /**
     * A placed piece pressed in the hall: the calling door takes its presser into the room. `matrix` is the piece's
     * placed frame, so the way back out lands in front of it.
     * @param {any} piece @param {number[] | null} matrix
     */
    pressDoor(piece, matrix) {
      const c = callingPieceOf(piece);
      if (!c) return false;
      if (!live() || c.tag !== here.tag) { deps.say(t('calling.door.shut', 'The door does not open.')); return true; }
      if (matrix) {
        const front = transformPoint(matrix, 0, 0, -0.9), mid = transformPoint(matrix, 0, 0, 0);
        here.back = { at: [front[0], mid[1] + 0.05, front[2]], yaw: Math.atan2(front[0] - mid[0], front[2] - mid[2]) };
      }
      deps.place(local(ROOM_SPOTS.arrive), 0);
      void refresh(here);
      return true;
    },
    /** The shot probe's state, shown as the service's would be. @param {any} data */
    showState(data) { if (live()) show(here, data); return !!live(); },
    /** Into the room by no door (the shot probe), the way out landing at the hall's first door. */
    visit() {
      if (!live()) return false;
      deps.place(local(ROOM_SPOTS.arrive), 0);
      return true;
    },
    /** The room's pressable pieces, for the interior's activation ray. */
    targets() {
      if (!live()) return [];
      const R = { distance: RAY_DISTANCE, reach: DEFAULT_ACTIVATION_DISTANCE };
      const box = (k, h = KEEPER_HEIGHT) => ({ min: [k[0] - 0.35, k[1], k[2] - 0.35], max: [k[0] + 0.35, k[1] + h, k[2] + 0.35] });
      return [
        { key: CALLING_ROOM_KEYS.out, aabb: boxOf(ROOM_SPOTS.door), ...R },
        { key: CALLING_ROOM_KEYS.keeper, aabb: boxOf(box(here.def.keeperAt)), ...R },
        ...here.def.pieces.map((p) => ({ key: p.key, aabb: boxOf(p.box), ...R })),
        ...[...here.figures.values()].map((f) => ({ key: `calling:fig:${f.key}`, aabb: boxOf(box(f.at, f.height ?? KEEPER_HEIGHT)), ...R })),
      ];
    },
    /** @param {any} key */
    hoverName(key) {
      if (!live() || typeof key !== 'string') return null;
      if (key === CALLING_ROOM_KEYS.out) return { title: t('calling.room.out', 'Back to the hall') };
      if (key === CALLING_ROOM_KEYS.keeper) return { title: KEEPERS[here.tag]?.name ?? '' };
      if (key.startsWith('calling:fig:')) { const f = here.figures.get(key.slice(12)); return f ? { title: f.title } : null; }
      const p = here.def.pieces.find((x) => x.key === key);
      return p ? { title: p.title } : null;
    },
    /** A press on one of the room's pieces. @param {any} key @returns {boolean} */
    press(key) {
      if (!live() || typeof key !== 'string' || !key.startsWith('calling:')) return false;
      const st = here;
      if (key === CALLING_ROOM_KEYS.out) {
        const back = st.back ?? (Array.isArray(st.ctx.landing) ? { at: [...st.ctx.landing], yaw: 0 } : null);
        if (back) deps.place(back.at, back.yaw);
        return true;
      }
      if (key === CALLING_ROOM_KEYS.keeper) { st.def.talk(api(st)); return true; }
      if (key.startsWith('calling:fig:')) { const f = st.figures.get(key.slice(12)); if (f) st.def.pressFigure?.(api(st), f); return true; }
      return st.def.press(api(st), key) !== false;
    },
  };
}
