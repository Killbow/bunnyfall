// @ts-check
import { createCrewAshore } from '../../systems/naval/crewAshore.js';
import { thrallParty, setThrallPlayer, gearRecord, takeThrallLines, isThrallKey } from '../../systems/vampire/thralls.js';
import { applySwornGear } from '../../revenants/revenantGear.js';

/**
 * @param {{ place: () => any, leader: () => ({ feet: number[], yaw: number, grounded?: boolean } | null), now: () => number,
 *   say: (s: string) => void, playerEntity: any }} deps
 */
export function createThrallHost(deps) {
  setThrallPlayer(deps.playerEntity);
  const party = thrallParty();
  const ashore = createCrewAshore({
    party: () => /** @type {any} */ (party),
    place: deps.place,
    leader: deps.leader,
    now: deps.now,
    onStood: (c, rec) => {
      const sv = c.thrall, e = rec.entity;
      if (!sv || !e) return;
      const whole = Math.max(1, Math.round((Number(e.maxHealth) || 1) * (1 + (sv.quality ?? 0) / 200)));
      e.maxHealth = whole;
      e.health = sv.health != null ? Math.max(1, Math.min(whole, sv.health)) : whole;
      sv.maxHealth = whole;
      try { applySwornGear(e, /** @type {any} */ (gearRecord(sv))); } catch { }
    },
  });
  return {
    tick() {
      try { ashore.frame(); } catch (e) { console.warn('[thralls] the follower', e?.message ?? e); }
      for (const line of takeThrallLines()) deps.say(line);
    },
    clear: () => ashore.clear(),
    bodies: () => ashore.bodies(),
    capsules: () => ashore.capsules(),
    isThrall: (rec) => isThrallKey(rec?.companion),
  };
}
