// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 3, the crewed ballistas on a fort's gate towers (FortBallistas.cs, the crew part):
// Dungeon Systems' ballista (dsPlayer.js addBallista) on each tower fortPeopleLaw.ballistaTowers picks, crewed through its
// setCrew by the tower's crew (fortGarrison.js). Dungeon Systems is a dungeon host; out here each open fort with towers
// gets its own small Dungeon Systems host (no demo), stepped from the garrison's exteriorSim and drawn in exteriorDraw.
// With Dungeon Systems switched off the crews still stand their towers, with no ballista.
// A crew of a calm town garrison does not shoot until the garrison is roused (env.foeHostile). The bolt is 'fortBolt'
// (dsChecks.js: 6-12 + 0.3 a level), see fortPeopleLaw.js for why.
// The world's origin moves under a long walk: the host is rebuilt when the fort's translation moves.
import { createDungeonSystemsHost } from '../../dungeonSystems/dsHost.js';
import { hurtPlayer } from '../../../characters/playerEntity.js';
import { flashPlayerDamage } from '../../../ui/damageFlash.js';

export const BALLISTA_ARC = 120, CREW_BEHIND = 1.4;

/**
 * @param {{ renderer: any, audio?: any, collider: () => any, entity: any, level: () => number, say: (text: string) => void,
 *   foes: () => any[], damageFoe: (f: any, n: number, at: number[]) => void, player: () => any }} h
 */
export function createFortBallistas(h) {
  /**
   * The ballistas of one fort.
   * @param {string} id the fort's session id @param {Array<{ at: number[], yaw: number }>} guns tower tops (fort frame)
   * @param {() => number[]} origin the fort's origin in the world, now
   */
  function open(id, guns, origin) {
    if (!guns.length) return null;
    /** @type {any} */
    let host = null, made = null, draws = /** @type {any[]} */ ([]), crews = new Map();
    const build = () => {
      draws = [];
      host = createDungeonSystemsHost({
        renderer: h.renderer, audio: h.audio, collider: h.collider, dynamicDraws: draws, entity: h.entity, level: h.level,
        hurt: (n) => { hurtPlayer(h.entity, n); flashPlayerDamage(n); },
        heal: (n) => { h.entity.health = Math.min(h.entity.maxHealth, h.entity.health + n); },
        say: (l) => h.say(l), message: (text) => h.say(String(text)), foes: h.foes,
        // A fort's bolt passes its own garrison: Dungeon Systems spares only the shooter, and a crew firing across the
        // courtyard would otherwise kill its own archers.
        damageFoe: (f, n, at) => { if (!f?.fortRole) h.damageFoe(f, n, at); }, place: () => {}, made: true,
        keyPrefix: `ds:fb${id}:`,   // each fort's host its own keys in the one exterior collider
      });
      if (!host) return;
      Object.assign(host.env, { foeHostile: (/** @type {any} */ f) => !!f?.ai?.isHostile && !f.dead });
      const o = origin(); made = o;
      const session = host.systems.open(`fort:${id}`);
      const root = session.node('Fort ballistas').at(o[0], o[1], o[2]);
      host.guns = guns.map((g, i) => {
        const rad = (g.yaw * Math.PI) / 180, at = [g.at[0] + Math.sin(rad) * CREW_BEHIND, g.at[1], g.at[2] + Math.cos(rad) * CREW_BEHIND];
        return session.addBallista(`gun-${i}`, root, at, g.yaw, { manned: true, arc: BALLISTA_ARC, bolt: 'fortBolt' });
      });
      for (const [i, f] of crews) if (!f.dead) host.guns[i]?.setCrew(f);
      host.step = host.wrapUpdate(() => {});
    };
    build();
    return {
      /** The tower's crew takes its ballista. */
      crew(/** @type {number} */ i, /** @type {any} */ f) { crews.set(i, f); host?.guns?.[i]?.setCrew(f); },
      tick(/** @type {number} */ dt) {
        if (!host) return;
        const o = origin();
        if (made && Math.hypot(o[0] - made[0], o[1] - made[1], o[2] - made[2]) > 0.01) { host.dispose(); build(); if (!host) return; }
        host.step(dt, h.player());
      },
      draw(/** @type {any} */ renderer) { for (const d of draws) if (!d.hidden) renderer.drawMesh(d.gpu, d.object.matrix); },
      /** The probe: each ballista's world point, crew and state. */
      state: () => ({ draws: draws.length, guns: (host?.guns ?? []).map((/** @type {any} */ b) => ({ at: b.root.point([0, 0, 0]), crewed: b.crewAlive, yaw: b.state.yaw, loaded: b.loaded })) }),
      targets: () => host?.targets() ?? [],
      use: (/** @type {any} */ key) => !!host?.use(key, 'grab'),
      hoverName: (/** @type {any} */ key) => host?.hoverName(key) ?? null,
      dispose() { host?.dispose(); host = null; draws = []; crews.clear(); },
    };
  }
  return { open };
}
