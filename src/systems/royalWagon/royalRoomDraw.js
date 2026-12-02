// @ts-check
// ROYAL CARAVAN (2026-12-02): the royal room's per-frame pieces. The interior frame draws the room's opaque block, then
// the game's own sky over what nothing claimed (worldModes.js, under royalWagonHost.js skyIndoors), then this: the
// dome's brass ribs, the Star Reader's four rings each turned by elapsed time about the sphere's centre,
// its core, and last the dome's glass, blended. The reader's pedestal stands in the room's block (caravanRoomHost.js),
// where it collides and shows on the automap, so it is not drawn here. The brass lantern over zone B
// (royalDecorModels.js) is drawn after the ribs, opaque and casting no shadow, its light at its glass's heart. The
// meshes go up once per room entry and are released on leaving (world.js onInteriorLeave -> leaveRoom) or when another
// room or renderer takes their place. Two lights: a warm
// lantern over zone B (zone A has the block's hanging lantern) and the core's glow, its strength the core's pulse.
// STARGAZING (phase B): while the player gazes, the lantern burns at GAZE_DIM and the core at GAZE_GLOW over its pulse;
// lights only, the rings keep ringTurns(t).
import { starReaderParts, ringTurns, corePulse, RING_AXES, STAR_READER_CENTRE } from '../../world/starReaderModel.js';
import { royalRoomGlass, royalRoomRibs, ROYAL_READER_AT, ROYAL_ZONES, ROYAL_ROOM } from '../../world/royalRoomModel.js';
import { ROYAL_PALETTE } from '../../world/royalCaravanArt.js';
import { royalLanternModel, ROYAL_LANTERN_HANG } from '../../world/royalDecorModels.js';
import { paintRoyalDecor } from '../../world/royalDecorArt.js';
import { royalRoomMatrix } from '../../travel/caravanRoomHost.js';
import { multiply, transformPoint } from '../../world/mat4.js';

/** The dome's glass: a faint astral tint over the sky. */
export const ROYAL_GLASS_ALPHA = 0.25;
/** Stargazing: the room's lights scale by GAZE_DIM, the core's glow by GAZE_GLOW after its pulse. */
export const GAZE_DIM = 0.2, GAZE_GLOW = 1.8;
/** Stargazing shows the night sky in the dome at any hour (the owner: no stars by day): outside the deep night
 * (GAZE_NIGHT_FROM to GAZE_NIGHT_TO), the dome's sky is drawn as at midnight. The windows keep the real hour. */
export const GAZE_NIGHT_FROM = 22, GAZE_NIGHT_TO = 4;
/** The minute of the day the dome's sky is drawn at. @param {number} minuteOfDay @param {boolean} gazing */
export function gazeSkyMinute(minuteOfDay, gazing) {
  if (!gazing) return minuteOfDay;
  const hour = Math.floor((((minuteOfDay % 1440) + 1440) % 1440) / 60);
  return hour >= GAZE_NIGHT_FROM || hour < GAZE_NIGHT_TO ? minuteOfDay : 0;
}
const LANTERN_COLOR = Object.freeze([1, 0.72, 0.42]), LANTERN_RANGE = 7;
const CORE_COLOR = Object.freeze(ROYAL_PALETTE.astral.map((c) => c / 255)), CORE_RANGE = 4;
// The lantern hangs from the ceiling over zone B's middle; its light sits where the model's glass is.
const LANTERN_HOOK = Object.freeze([0, ROYAL_ROOM.eavesY, (ROYAL_ZONES.B.z0 + ROYAL_ZONES.B.z1) / 2]);
const LANTERN_AT = Object.freeze([0, 1, 2].map((k) => LANTERN_HOOK[k] + ROYAL_LANTERN_HANG[k]));
const CENTRE_AT = Object.freeze([0, 1, 2].map((k) => ROYAL_READER_AT[k] + STAR_READER_CENTRE[k]));

// A rotation of `a` radians about the unit axis `u`, about the point `c`: T(c) * R * T(-c), column-major, into `out`.
export function turnAbout(out, u, a, c) {
  const l = Math.hypot(u[0], u[1], u[2]) || 1, x = u[0] / l, y = u[1] / l, z = u[2] / l, co = Math.cos(a), si = Math.sin(a), t = 1 - co;
  const r = [t * x * x + co, t * x * y + si * z, t * x * z - si * y, t * x * y - si * z, t * y * y + co, t * y * z + si * x, t * x * z + si * y, t * y * z - si * x, t * z * z + co];
  out[0] = r[0]; out[1] = r[1]; out[2] = r[2]; out[3] = 0;
  out[4] = r[3]; out[5] = r[4]; out[6] = r[5]; out[7] = 0;
  out[8] = r[6]; out[9] = r[7]; out[10] = r[8]; out[11] = 0;
  for (let k = 0; k < 3; k++) out[12 + k] = c[k] - (r[k] * c[0] + r[3 + k] * c[1] + r[6 + k] * c[2]);
  out[15] = 1;
  return out;
}

/** `gazing` says whether the player is stargazing (royalWagonHost.js). @param {{ room: () => any, fromNative: (p: number[]) => number[], gazing?: () => boolean }} deps */
export function createRoyalRoomDraw(deps) {
  /** @type {null | { renderer: any, room: any, gpu: Record<string, any>, rings: any[], roomM: Float32Array<ArrayBuffer>, lanternM: Float32Array<ArrayBuffer>, readerM: Float32Array<ArrayBuffer>, ringM: Float32Array<ArrayBuffer>[], turn: Float32Array<ArrayBuffer>, lantern: any, core: any, pulse: number }} */
  let held = null;

  function leaveRoom() {
    if (!held) return;
    const { renderer, gpu, rings } = held;
    held = null;
    for (const m of [...Object.values(gpu), ...rings]) if (m) renderer.destroyMesh?.(m);
  }

  /** The set for this room on this renderer, built once; another room or renderer releases the old set first. */
  function setFor(renderer, room) {
    if (held && held.renderer === renderer && held.room === room) return held;
    leaveRoom();
    const roomM = royalRoomMatrix(room, deps.fromNative);
    if (!roomM || !renderer?.createMesh) return null;
    const parts = starReaderParts(), up = (/** @type {any} */ cpu) => renderer.createMesh(cpu), lanternCpu = royalLanternModel();
    paintRoyalDecor(renderer, new Set(lanternCpu.subMeshes.map((sm) => sm.textureRecord)));
    const gpu = { ribs: up(royalRoomRibs()), lantern: up(lanternCpu), core: up(parts.core), glass: up(royalRoomGlass()) };
    const readerM = multiply(roomM, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...ROYAL_READER_AT, 1]));
    const lp = transformPoint(roomM, ...LANTERN_AT), cp = transformPoint(roomM, ...CENTRE_AT);
    held = {
      renderer, room, gpu, lanternM: multiply(roomM, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...LANTERN_HOOK, 1])), rings: parts.rings.map(up), roomM, readerM, ringM: parts.rings.map(() => new Float32Array(16)), turn: new Float32Array(16),
      lantern: { x: lp[0], y: lp[1], z: lp[2], range: LANTERN_RANGE, color: [...LANTERN_COLOR] },
      core: { x: cp[0], y: cp[1], z: cp[2], range: CORE_RANGE, color: [...CORE_COLOR] }, pulse: 1,
    };
    return held;
  }

  return {
    leaveRoom,
    /** @param {{ renderer: any, nowMs: number }} f */
    drawRoom({ renderer, nowMs }) {
      const room = deps.room();
      if (!room) { leaveRoom(); return; }
      const s = setFor(renderer, room);
      if (!s) return;
      const t = (Number.isFinite(nowMs) ? nowMs : 0) / 1000, turns = ringTurns(t);
      s.pulse = corePulse(t);
      if (s.gpu.ribs) renderer.drawMesh(s.gpu.ribs, s.roomM, null);
      // The lantern holds its own light, so it keeps out of the shadow record.
      if (s.gpu.lantern) renderer.drawMesh(s.gpu.lantern, s.lanternM, null, { noShadow: true });
      // The rings and the core move every frame, so they keep out of the shadow record (no cube rebuilt per frame).
      s.rings.forEach((m, i) => { if (m) renderer.drawMesh(m, multiply(s.readerM, turnAbout(s.turn, RING_AXES[i].axis, turns[i], STAR_READER_CENTRE), s.ringM[i]), null, { noShadow: true }); });
      if (s.gpu.core) renderer.drawMesh(s.gpu.core, s.readerM, null, { noShadow: true });
      if (s.gpu.glass) renderer.drawMesh(s.gpu.glass, s.roomM, null, { translucent: ROYAL_GLASS_ALPHA });
    },
    /** The lantern and the core's glow, scene coordinates, while the room is drawn; none otherwise. */
    roomLights() {
      if (!held || deps.room() !== held.room) return [];
      const gaze = !!deps.gazing?.(), dim = gaze ? GAZE_DIM : 1, glow = held.pulse * (gaze ? GAZE_GLOW : 1);
      for (let k = 0; k < 3; k++) { held.lantern.color[k] = LANTERN_COLOR[k] * dim; held.core.color[k] = CORE_COLOR[k] * glow; }
      return [held.lantern, held.core];
    },
  };
}
