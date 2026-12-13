// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 3, the world host's side: builds the forts' people (fortGarrison.js) and the town
// soldiers (townSoldiers.js) from what the world hands over, so world.js keeps one call. The garrison's cage levers are
// picked with the brokers' ray (scenes/frame/motorFrame.js, ui/worldHoverTargets.js, ui/hoverPickersWorld.js).
import { createFortPeople } from './fortGarrison.js';
import { createTownSoldiers } from './townSoldiers.js';
import { createFortBallistas } from './fortBallistas.js';
import { fortPeopleOn, townSoldiersOn } from './fortInstall.js';
import { createFortQuestWorld } from '../quests/fortQuestWorld.js';
import { createFortTraps } from '../traps/fortTraps.js';

export { fortPeopleOn, townSoldiersOn };
const DOWN = [0, -1, 0];

/**
 * @param {{
 *   fortPeopleOn: () => boolean, townSoldiersOn: () => boolean, records: () => any[], foes: any, sprung: Set<string>,
 *   wodPeerHeldAgo: (site: string) => number, wodForgetPeer: (site: string) => void, wodSprang: (site: string) => void, wodUnsprang: (site: string) => void,
 *   ready: () => boolean, feet: () => number[], translation: (px: number, py: number) => number[], ground: (x: number, z: number) => number,
 *   collider: () => any, heldInSolid: (collider: any, p: number[]) => boolean, encounter: () => number, day: () => number,
 *   say: (text: string) => void, saved: () => void, town: () => any,
 *   renderer: any, audio?: any, entity: any, level: () => number, damageFoe: (f: any, n: number, at: number[]) => void, player: () => any,
 *   region?: () => { name: string, index: number }, pixel?: () => { x: number, y: number }, night?: () => boolean,
 *   regionName?: (i: number) => string, warCost?: (regionIndex: number, court: number, legal: number) => void, questBridge?: () => any,
 *   seed?: (items: any[], at: number[], key: string) => void,
 * }} w
 */
export function createFortPeopleHosts(w) {
  const ray = (/** @type {number[]} */ o, /** @type {number[]} */ d, /** @type {number} */ max) => {
    const h = w.collider()?.surfaceHit?.(o, d, max);
    return h && Number.isFinite(h.dist) ? { dist: h.dist } : null;
  };
  const exterior = () => w.ready();
  const garrison = createFortPeople({
    on: w.fortPeopleOn, ready: exterior, feet: w.feet, records: w.records, translation: w.translation, ray, ground: w.ground,
    foes: w.foes, encounter: w.encounter, day: w.day, say: w.say, saved: w.saved,
    peerSites: () => w.sprung, peerHeldAgo: w.wodPeerHeldAgo, forgetPeer: w.wodForgetPeer, sprang: w.wodSprang, unsprang: w.wodUnsprang,
    ballistas: createFortBallistas({ renderer: w.renderer, audio: w.audio, collider: w.collider, entity: w.entity, level: w.level, say: w.say,
      foes: () => w.foes.list(), damageFoe: w.damageFoe, player: w.player }),
  });
  const guns = () => garrison.sessions().map((s) => s.guns).filter(Boolean);
  /** An open street point near `near`: on the ground (not a roof or a wall top), clear of solids, near the player's height. */
  const street = (/** @type {number[]} */ near, /** @type {number} */ r) => {
    const feet = w.feet();
    for (let k = 0; k < 6; k++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * r, x = near[0] + Math.sin(a) * d, z = near[2] + Math.cos(a) * d;
      const y = w.ground(x, z);
      if (!Number.isFinite(y) || Math.abs(y - feet[1]) > 3) continue;
      const hit = ray([x, y + 0.3, z], DOWN, 1);
      const p = [x, hit ? y + 0.3 - hit.dist : y, z];
      if (!w.heldInSolid(w.collider(), [p[0], p[1] + 0.9, p[2]])) return p;
    }
    return null;
  };
  const town = createTownSoldiers({ on: w.townSoldiersOn, ready: exterior, feet: w.feet, town: w.town, street, day: w.day, foes: w.foes });
  // Phase 4: the fort quests' world host (mods/forts/quests/fortQuestWorld.js), over the same garrison.
  const quests = createFortQuestWorld({ ...w, street, ray }, garrison);
  // Phase 5: the forts' traps and gimmicks (mods/forts/traps/fortTraps.js), on their own settings.
  const traps = createFortTraps({ renderer: w.renderer, audio: w.audio, collider: w.collider, entity: w.entity, level: w.level, say: w.say,
    foes: () => w.foes.list(), damageFoe: w.damageFoe, player: w.player, records: w.records, translation: w.translation, feet: w.feet,
    ready: exterior, day: w.day, saved: w.saved, seed: w.seed });
  // The probe (the dev server's preview): each open fort, its roster and who stands.
  // @ts-ignore -- Vite fills import.meta.env (a cast hides it from Vite, and the probes never appeared)
  if (import.meta.env?.DEV && typeof window !== 'undefined') {
    /** @type {any} */ (window).__fortPeople = () => garrison.sessions().map((s) => ({
      fort: s.rec.site.name, site: s.site, roster: s.roster.map((/** @type {any} */ e) => `${e.slot}:${e.role}:${e.type}`),
      live: w.foes.list().filter((/** @type {any} */ f) => f.site === s.site).map((/** @type {any} */ f) => ({ slot: f.reachSlot, role: f.fortRole, type: f.mobileType, dead: !!f.dead, hostile: !!f.ai?.isHostile, feet: f.ai?.feet?.map((/** @type {number} */ v) => +v.toFixed(1)) })),
      guns: s.guns?.state() ?? null,
    }));
    /** @type {any} */ (window).__fortFoe = (/** @type {string} */ role) => w.foes.list().find((/** @type {any} */ f) => f.fortRole === role);
    /** @type {any} */ (window).__fortHurt = (/** @type {any} */ f, /** @type {number} */ n) => w.damageFoe(f, n, f.ai.feet);
    /** @type {any} */ (window).__fortReady = () => ({ on: w.fortPeopleOn(), ready: w.ready(), feet: w.feet(), records: w.records().length });
    /** @type {any} */ (window).__fortTraps = traps;
    /** @type {any} */ (window).__townSoldiers = () => town.soldiers().map((f) => ({ type: f.mobileType, feet: f.ai?.feet }));
  }
  return {
    garrison, town, quests, traps, addons: [garrison, town, quests.addon, traps],
    targets: () => [...(w.fortPeopleOn() ? [...garrison.targets(), ...guns().flatMap((g) => g.targets()), ...quests.targets()] : []), ...traps.targets()],
    activate: (/** @type {any} */ key, mode = 'grab') => quests.activate(key) || garrison.activate(key) || guns().some((g) => g.use(key)) || traps.activate(key, mode),
    hoverName: (/** @type {any} */ key) => quests.hoverName(key) ?? garrison.hoverName(key) ?? guns().map((g) => g.hoverName(key)).find((n) => n) ?? traps.hoverName(key) ?? null,
  };
}
