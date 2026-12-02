// @ts-check
// SIFRIT'S ARENA, the host's half: the rift that opens in the hall once its defenders are down, and the flat level on its
// other side (world/sifritArena/). Walk into the rift and the world host takes you through; the arena has one way out,
// the same rift, which also carries everyone home a while after she falls. Her fight is the elite dungeon's
// (systems/eliteDungeons/edFight.js); this module only stages it.
import { sifritCrackOpen, sifritCrackClose, sifritCrackOpenness } from './sifritFx.js';
import { isSifritArena } from '../../world/sifritArena/sifritArenaLocation.js';
import { buildSifritArenaModel, sifritArenaPictures, SIFRIT_ARENA_ART, SIFRIT_ARENA_FLOOR_RECORD, SIFRIT_ARENA_WALL_RECORD } from '../../world/sifritArena/sifritArenaModel.js';
import { identity } from '../../world/mat4.js';
import { sifritRiftSpot } from './sifritRiftSpot.js';
import { t } from '../../ui/textManager.js';
import {
  ARENA_EXIT_AT, ARENA_EXIT, ARENA_SIFRIT_AT, PORTAL_REACH_M, PORTAL_ARM_MS, PORTAL_OPEN_MS, PORTAL_LOOP_MS, ARENA_WIN_HOLD_MS, SIFRIT_ARENA_TEXT,
} from './sifritArenaLaw.js';

const BUCKET = 'sifrit:arena';
// The template form `sifrit.arena.${...}` is there so tools/l10nExtract.mjs can read the key's prefix.
const word = (/** @type {readonly string[]} */ [en, key]) => t(`sifrit.arena.${key.slice('sifrit.arena.'.length)}`, en);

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
 * @param {{ renderer: any, say: (text: string) => void, enter: (r: { entry: any, site?: any }) => void, leave: () => void, loc?: () => any, feet?: () => number[] | null, collider?: () => any, now?: () => number }} deps
 */
export function createSifritArenaHost({ renderer, say, enter, leave, loc = () => null, feet = () => null, collider = () => null, now = () => performance.now() }) {
  /** @type {{ at: number[], entry: any, site: any, loc: any, t0: number, crack: any, going: boolean } | null} */
  let portal = null;
  /** @type {{ ctx: any, mesh: any, crack: any, wonAt: number } | null} */
  let arena = null;
  /** @type {any} */
  let timer = null;
  const closePortal = () => { if (portal?.crack) sifritCrackClose(portal.crack); portal = null; };

  /** @type {any} */
  const api = {
    /** Open the rift a few strides ahead of `feet`, facing `yaw`, in the hall `loc` (once; a second ask while it stands does nothing). */
    open(/** @type {any} */ where, /** @type {any} */ entry, /** @type {number[]} */ at0, /** @type {number} */ yaw, /** @type {any} */ site = null) {
      if (portal && portal.loc === where) return false;
      // In a hall, a spot in the open the collider vouches for (a small dungeon's corridors would swallow one 5 m ahead).
      const spot = sifritRiftSpot(where ? collider() : null, at0, yaw);
      const at = spot.at;
      portal = { at, entry: { ...entry }, site, loc: where, t0: now(), crack: sifritCrackOpen(at, spot.yaw, { w: spot.w, h: spot.h }), going: false };
      say(word(SIFRIT_ARENA_TEXT.opens));
      timer ??= setInterval(() => api.frame(loc(), feet()), 100);   // a crack in the open world has no dungeon frame to ride
      return true;
    },
    /** Every frame: keep the rift drawn, take whoever steps into it through, close it when it has stood long enough or its hall is gone. */
    frame(/** @type {any} */ where, /** @type {number[] | null} */ at) {
      const t0 = now();
      if (portal) {
        if (portal.loc !== where) closePortal();
        else if (t0 - portal.t0 > PORTAL_OPEN_MS) { closePortal(); say(word(SIFRIT_ARENA_TEXT.closed)); }
        else if (!portal.going && at && sifritCrackOpenness(portal.crack) >= 0.9 && Math.hypot(at[0] - portal.at[0], at[2] - portal.at[2]) <= PORTAL_REACH_M) {
          portal.going = true;
          enter({ entry: portal.entry, site: portal.site });
        }
      }
      if (!portal && timer) { clearInterval(timer); timer = null; }
      if (arena && isSifritArena(where) && arena.wonAt && t0 >= arena.wonAt) { arena.wonAt = 0; leave(); }
    },
    /** Stand the arena into a built context, before the start marker is read. */
    stand(/** @type {any} */ ctx, /** @type {any} */ loc) {
      if (!ctx || !isSifritArena(loc)) return;
      closePortal();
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
      arena = { ctx, mesh, crack: sifritCrackOpen([...ARENA_EXIT_AT], Math.PI, { h: 4.2, view: false }), wonAt: 0 };   // the rift home: a crack at the south rim, facing the floor
      ctx.addTeardown?.(() => {
        if (arena?.ctx !== ctx) return;
        sifritCrackClose(arena.crack);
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
  return api;
}
