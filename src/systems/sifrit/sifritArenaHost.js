// @ts-check
// SIFRIT'S ARENA, the host's half: the rift that opens in the hall once its defenders are down, and the flat level on its
// other side (world/sifritArena/). Walk into the rift and the world host takes you through; the arena has one way out,
// the same rift, which also carries everyone home a while after she falls. Her fight is the elite dungeon's
// (systems/eliteDungeons/edFight.js); this module only stages it.
import { sifritFxSpawn } from './sifritFx.js';
import { isSifritArena } from '../../world/sifritArena/sifritArenaLocation.js';
import { buildSifritArenaModel, sifritArenaPictures, SIFRIT_ARENA_ART, SIFRIT_ARENA_FLOOR_RECORD, SIFRIT_ARENA_WALL_RECORD } from '../../world/sifritArena/sifritArenaModel.js';
import { identity } from '../../world/mat4.js';
import { t } from '../../ui/textManager.js';
import {
  ARENA_EXIT_AT, ARENA_EXIT, ARENA_SIFRIT_AT, PORTAL_AHEAD_M, PORTAL_REACH_M, PORTAL_ARM_MS, PORTAL_OPEN_MS, PORTAL_LOOP_MS, ARENA_WIN_HOLD_MS, SIFRIT_ARENA_TEXT,
} from './sifritArenaLaw.js';

const BUCKET = 'sifrit:arena';
const word = (/** @type {readonly string[]} */ [en, key]) => t(key, en);

/** The arena's way out, as a dungeon exit door: a rift standing at the south rim. */
export function sifritArenaExitDoor() {
  const [x, y, z] = ARENA_EXIT_AT;
  return {
    matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    centre: { x: 0, y: ARENA_EXIT.h / 2, z: 0 }, size: { x: ARENA_EXIT.w, y: ARENA_EXIT.h, z: ARENA_EXIT.w },
    normal: { x: 0, y: 0, z: -1 },
    sifritArena: true,
  };
}

/**
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: { entry: any }) => void, leave: () => void, now?: () => number }} deps
 */
export function createSifritArenaHost({ renderer, say, enter, leave, now = () => performance.now() }) {
  /** @type {{ at: number[], entry: any, loc: any, t0: number, nextFx: number, going: boolean } | null} */
  let portal = null;
  /** @type {{ ctx: any, mesh: any, nextFx: number, wonAt: number } | null} */
  let arena = null;

  return {
    /** Open the rift a few strides ahead of `feet`, facing `yaw`, in the hall `loc` (once; a second ask while it stands does nothing). */
    open(/** @type {any} */ loc, /** @type {any} */ entry, /** @type {number[]} */ feet, /** @type {number} */ yaw) {
      if (portal && portal.loc === loc) return false;
      const at = [feet[0] + Math.sin(yaw) * PORTAL_AHEAD_M, feet[1], feet[2] + Math.cos(yaw) * PORTAL_AHEAD_M];
      portal = { at, entry: { ...entry }, loc, t0: now(), nextFx: 0, going: false };
      say(word(SIFRIT_ARENA_TEXT.opens));
      return true;
    },
    /** Every frame: keep the rift drawn, take whoever steps into it through, close it when it has stood long enough or its hall is gone. */
    frame(/** @type {any} */ loc, /** @type {number[] | null} */ feet) {
      const t0 = now();
      if (portal) {
        if (portal.loc !== loc) portal = null;
        else if (t0 - portal.t0 > PORTAL_OPEN_MS) { portal = null; say(word(SIFRIT_ARENA_TEXT.closed)); }
        else {
          if (t0 >= portal.nextFx) { portal.nextFx = t0 + PORTAL_LOOP_MS; sifritFxSpawn('portal', portal.at, { scale: 0.75 }); }
          if (!portal.going && feet && t0 - portal.t0 > PORTAL_ARM_MS && Math.hypot(feet[0] - portal.at[0], feet[2] - portal.at[2]) <= PORTAL_REACH_M) {
            portal.going = true;
            enter({ entry: portal.entry });
          }
        }
      }
      if (arena && isSifritArena(loc)) {
        if (t0 >= arena.nextFx) { arena.nextFx = t0 + PORTAL_LOOP_MS; sifritFxSpawn('portal', [...ARENA_EXIT_AT], { scale: 0.75 }); }
        if (arena.wonAt && t0 >= arena.wonAt) { arena.wonAt = 0; leave(); }
      }
    },
    /** Stand the arena into a built context, before the start marker is read. */
    stand(/** @type {any} */ ctx, /** @type {any} */ loc) {
      if (!ctx || !isSifritArena(loc)) return;
      portal = null;
      const model = buildSifritArenaModel(), pics = sifritArenaPictures();
      let mesh = null;
      try {
        renderer?.uploadTexture?.(SIFRIT_ARENA_ART, SIFRIT_ARENA_FLOOR_RECORD, pics.floor);
        renderer?.uploadTexture?.(SIFRIT_ARENA_ART, SIFRIT_ARENA_WALL_RECORD, pics.wall);
        mesh = renderer?.createMesh?.(model) ?? null;
      } catch (e) { console.warn('[sifrit arena] the floor would not build', /** @type {any} */ (e)?.message ?? e); }
      if (mesh) ctx.dynamicDraws?.push({ gpu: mesh, object: { matrix: identity() }, hidden: false, noShadow: false, texRemap: null });
      const seq = new Uint32Array(model.tris.length / 3);
      for (let k = 0; k < seq.length; k++) seq[k] = k;
      try { ctx.collider?.addMesh?.(BUCKET, model.tris, seq, identity()); } catch (e) { console.warn('[sifrit arena] its collider', /** @type {any} */ (e)?.message ?? e); }
      ctx.exitDoors?.push(sifritArenaExitDoor());
      ctx.addActivationNamer?.((/** @type {any} */ key) => (typeof key === 'string' && key.startsWith('exit:') ? { title: word(SIFRIT_ARENA_TEXT.wayOut) } : null));
      arena = { ctx, mesh, nextFx: 0, wonAt: 0 };
      ctx.addTeardown?.(() => {
        if (arena?.ctx !== ctx) return;
        try { if (arena.mesh) renderer?.destroyMesh?.(arena.mesh); } catch { }
        arena = null;
      });
    },
    /** Her fall: the rift home carries everyone out after a while. */
    won() {
      if (!arena) return false;
      arena.wonAt = now() + ARENA_WIN_HOLD_MS;
      say(word(SIFRIT_ARENA_TEXT.won));
      return true;
    },
    here: () => !!arena,
    /** Where she stands on arriving: the north of the floor, the rift behind the players. */
    centre: () => [...ARENA_SIFRIT_AT],
    portal: () => (portal ? { at: [...portal.at] } : null),
  };
}
