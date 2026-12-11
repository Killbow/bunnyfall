// @ts-check
// BUNNYFALL: a Company's calling room (net/callingLaw.js), behind the calling door its hall's decorator placed. The room
// is built by code (callingRoomModel.js) and stood with the hall's own interior, far below the hall's floor, so the
// door is a step from one to the other within the same building: no load, the hall's people and the room's visitors
// in one place, and whoever else is in the room is seen there. The room's way out returns to the calling door.
import { callingOfTag, callingPieceOf, CALLING_PIECES } from '../net/callingLaw.js';
import { REGION_NAMES } from '../formats/mapsTables.js';
import { RAY_DISTANCE, DEFAULT_ACTIVATION_DISTANCE } from '../player/activate.js';
import { billboardSize } from '../world/rmbFlats.js';
import { transformPoint } from '../world/mat4.js';
import { MAP_WIDTH, MAP_HEIGHT } from '../formats/woodsFile.js';
import { t } from '../ui/textManager.js';
import { hosRoomModel, roomColliderOf, ROOM_SPOTS, ROOM_LIGHTS } from './callingRoomModel.js';
import { paintCallingRoom, paintLoomMap, loomMapArt, CALLING_KEEPER_ARCHIVE, KEEPER_REC } from './callingRoomArt.js';
import { renaLines, renaWhisper, loomLines, ledgerLines } from './callingRoomWords.js';

/** How far below the hall's first landing the room stands. Deeper than any classic interior's floors go. */
export const CALLING_ROOM_DROP = 60;
/** The keeper's height in metres. */
export const KEEPER_HEIGHT = 1.78;
const BUCKET = 'calling:room';
export const CALLING_ROOM_KEYS = Object.freeze({ out: 'calling:out', loom: 'calling:loom', keeper: 'calling:keeper', ledger: 'calling:ledger' });
const ROOMS = Object.freeze({ HOS: { model: hosRoomModel, keeper: KEEPER_REC.rena } });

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
export const callingRoomOf = (tag) => (callingOfTag(tag)?.built && tag && Object.hasOwn(ROOMS, tag) ? /** @type {any} */ (ROOMS)[tag] : null);

/**
 * @param {{
 *   ctx: () => any, renderer: any, getTexture: (archive: number) => Promise<any>, uploadRecord: (archive: number, record: number) => any,
 *   place: (at: number[], yaw: number) => void, say: (line: string) => void, show: (w: any) => void,
 *   choice: (lines: string[], options: { code: string, label: string, action: () => void }[]) => any,
 *   world: () => ({ io: () => any, hall: (io: any, tag: string) => Promise<any>, land: (u: number, v: number) => number, region?: (u: number, v: number) => number,
 *     townPixel: (mapId: number) => ({ px: number, py: number } | null), regionCentre: (region: number) => ({ u: number, v: number } | null),
 *     chronicle?: (io: any) => Promise<any> } | null),
 *   nowMs?: () => number,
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

  function gpuOf(tag) {
    let m = gpus.get(tag);
    if (!m) {
      const model = callingRoomOf(tag).model();
      m = { model, gpu: deps.renderer?.createMesh ? deps.renderer.createMesh(model) : null, collider: roomColliderOf(model) };
      gpus.set(tag, m);
    }
    return m;
  }

  /** Stand the keeper's figure, once the archive answers, unless the room has gone by then. */
  async function standKeeper(st, record) {
    try {
      const tex = await deps.getTexture(CALLING_KEEPER_ARCHIVE);
      if (here !== st || !tex || record >= tex.recordCount || !deps.renderer?.createBillboardBatch) return;
      deps.uploadRecord(CALLING_KEEPER_ARCHIVE, record);
      const base = billboardSize(tex, record), k = base.h > 0 ? KEEPER_HEIGHT / base.h : 1, size = { w: base.w * k, h: base.h * k };
      const at = local(ROOM_SPOTS.keeper);
      const batch = deps.renderer.createBillboardBatch(CALLING_KEEPER_ARCHIVE, record, size, [[at[0], at[1] + size.h / 2, at[2]]]);
      st.ctx.billboardBatches.push(batch);
    } catch (e) { console.warn('[calling] the keeper would not stand', e?.message ?? e); }
  }

  /** Paint the Loom: the Bay, the House's hall a knot (`hallPx`, a map pixel) and its regions' threads from it. */
  function paintWeb(st, web, hallPx) {
    const w = deps.world?.();
    st.web = web;
    const threads = (web ?? []).map((x) => { const c = w?.regionCentre(x.region); return c ? { ...c, weight: x.xp } : null; }).filter(Boolean);
    const hall = hallPx ? { u: (hallPx.px + 0.5) / MAP_WIDTH, v: (hallPx.py + 0.5) / MAP_HEIGHT } : null;
    paintLoomMap(deps.renderer, loomMapArt({ land: (u, v) => w?.land?.(u, v) ?? 0, region: w?.region ?? null, hall, threads: /** @type {any[]} */ (threads) }));
  }

  /** Ask the account service for the hall's threads and paint them; with no service, the Bay with no threads. */
  async function weaveLoom(st) {
    const w = deps.world?.();
    const io = w?.io?.();
    if (!w || !io) { paintWeb(st, null, null); return; }
    try {
      const res = await w.hall(io, st.tag);
      if (here !== st) return;
      const r = res?.ok ? res.data : null;
      paintWeb(st, r ? (Array.isArray(r.web) ? r.web : []) : null, Number.isFinite(r?.hallMap) ? w.townPixel(r.hallMap) : null);
    } catch (e) { console.warn('[calling] the Loom would not weave', e?.message ?? e); }
  }

  return {
    /** Stands the room of the hall's Company in the interior `ctx`, if its calling has one. Call once per interior,
     *  after the room is built. @param {any} ctx @param {string | null | undefined} tag */
    stand(ctx, tag) {
      here = null;
      const room = callingRoomOf(tag);
      if (!room || !ctx?.collider || !Array.isArray(ctx.landing)) return false;
      paintCallingRoom(deps.renderer);
      const m = gpuOf(tag);
      const origin = [ctx.landing[0], ctx.landing[1] - CALLING_ROOM_DROP, ctx.landing[2]];
      const matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, origin[0], origin[1], origin[2], 1];
      if (m.gpu) ctx.dynamicDraws.push({ gpu: m.gpu, object: { matrix } });
      ctx.collider.addMesh(BUCKET, m.collider.positions, m.collider.indices, matrix);
      // The fall failsafe (enterExit.js interiorVoidRescue) catches a body below the room, not below the hall.
      if (ctx.voidRescue) ctx.voidRescue = { ...ctx.voidRescue, belowY: Math.min(ctx.voidRescue.belowY, origin[1] - 10) };
      for (const l of ROOM_LIGHTS) {
        ctx.lights.push({ record: -1, x: origin[0] + l.at[0], y: origin[1] + l.at[1], z: origin[2] + l.at[2], foot: origin[1], w: 0, h: 0, range: l.range, intensity: l.intensity, color: l.color });
      }
      here = { ctx, tag: String(tag), origin, back: null, web: null, said: 0 };
      void standKeeper(here, room.keeper);
      void weaveLoom(here);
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
      const a = local(ROOM_SPOTS.arrive);
      deps.place(a, 0);
      void weaveLoom(here);
      return true;
    },
    /** The shot probe's threads, painted as the service's would be. @param {any[]} web @param {{ px: number, py: number }} hallPx */
    showWeb(web, hallPx) { if (live()) paintWeb(here, web, hallPx); return !!live(); },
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
      const k = ROOM_SPOTS.keeper, kb = { min: [k[0] - 0.35, k[1], k[2] - 0.35], max: [k[0] + 0.35, k[1] + KEEPER_HEIGHT, k[2] + 0.35] };
      return [
        { key: CALLING_ROOM_KEYS.out, aabb: boxOf(ROOM_SPOTS.door), ...R },
        { key: CALLING_ROOM_KEYS.loom, aabb: boxOf(ROOM_SPOTS.loom), ...R },
        { key: CALLING_ROOM_KEYS.keeper, aabb: boxOf(kb), ...R },
        { key: CALLING_ROOM_KEYS.ledger, aabb: boxOf(ROOM_SPOTS.ledger), ...R },
      ];
    },
    /** @param {any} key */
    hoverName(key) {
      if (!live() || typeof key !== 'string') return null;
      if (key === CALLING_ROOM_KEYS.out) return { title: t('calling.room.out', 'Back to the hall') };
      if (key === CALLING_ROOM_KEYS.loom) return { title: t('calling.room.loom', 'The Loom') };
      if (key === CALLING_ROOM_KEYS.keeper) return { title: 'Rena Telvayn' };
      if (key === CALLING_ROOM_KEYS.ledger) return { title: t('calling.room.ledger', 'The House Ledger') };
      return null;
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
      if (key === CALLING_ROOM_KEYS.loom) { deps.show(deps.choice(loomLines(st.web, REGION_NAMES), [])); return true; }
      if (key === CALLING_ROOM_KEYS.ledger) {
        const w = deps.world?.(), io = w?.io?.();
        if (!io || !w?.chronicle) { deps.show(deps.choice(ledgerLines(null), [])); return true; }
        w.chronicle(io).then((r) => { if (here === st) deps.show(deps.choice(ledgerLines(r?.ok ? r.data : null), [])); }, () => deps.show(deps.choice(ledgerLines(null), [])));
        return true;
      }
      if (key === CALLING_ROOM_KEYS.keeper) {
        const talk = (topic) => {
          const lines = topic === 'whisper' ? renaWhisper(st.web, REGION_NAMES, Math.floor(now() / 86_400_000) + st.said++) : renaLines(topic);
          deps.show(deps.choice(lines, options()));
        };
        const options = () => [
          { code: 'KeyW', label: t('calling.rena.who', 'W: who are you?'), action: () => talk('who') },
          { code: 'KeyL', label: t('calling.rena.loom', 'L: the Loom'), action: () => talk('loom') },
          { code: 'KeyH', label: t('calling.rena.house', 'H: the House'), action: () => talk('house') },
          { code: 'KeyR', label: t('calling.rena.whisper', 'R: any rumours?'), action: () => talk('whisper') },
          { code: 'Escape', label: t('calling.rena.bye', 'Esc: farewell'), action: () => {} },
        ];
        deps.show(deps.choice(renaLines('greet'), options()));
        return true;
      }
      return false;
    },
  };
}
