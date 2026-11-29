import { isPlayerTarget } from '../characters/enemyTargets.js';

export const TOWN_WATCH_ARRIVAL_MIN_SECONDS = 5;
export const TOWN_WATCH_ARRIVAL_SPAN = 6;
export const TOWN_WATCH_STAND_DOWN_SECONDS = 10;
export const TOWN_WATCH_MAX_WAVES = 3;

export function isTownThreat(f, { inTownRect } = {}) {
  if (!f || f.dead || f.puppet || !f.ai || !f.entity) return false;
  if (f.isQuestFoe) return false;
  if (!f.ai.isHostile) return false;
  if (f.entity.team === 'PlayerAlly') return false;
  const t = f.ai.target;
  if (!isPlayerTarget(t) && !(t?.defender === true && !t.dead) && !(t?.companion != null && !t.dead)
    && !(t?.civilian === true && (t.entity?.health ?? 0) > 0)) return false;
  return !!inTownRect?.(f);
}

export function createTownWatch({ rand = Math.random } = {}) {
  let countdown = 0;
  let countdownKey = null;
  let calm = 0;
  let quiet = 0;
  let waves = 0;
  return {
    get countdown() { return countdown; },
    get waves() { return waves; },
    tick(dt, { enabled = true, playerInTown = false, crime = false, threats = 0, defenders = 0, locationKey = null } = {}) {
      if (threats > 0) quiet = 0;
      else if ((quiet += dt) >= TOWN_WATCH_STAND_DOWN_SECONDS) waves = 0;
      if (crime) { countdown = 0; calm = 0; return null; }
      if (!enabled || !playerInTown) {
        countdown = 0; calm = 0;
        return defenders > 0 ? 'dismiss' : null;
      }
      if (threats > 0) {
        calm = 0;
        if (defenders > 0) return null;
        if (countdown > 0) {
          countdown -= dt;
          if (countdown > 0) return null;
          countdown = 0;
          if (locationKey !== countdownKey) return null;
          waves++;
          return 'summon';
        }
        if (waves >= TOWN_WATCH_MAX_WAVES) return null;
        countdown = TOWN_WATCH_ARRIVAL_MIN_SECONDS + Math.floor(rand() * TOWN_WATCH_ARRIVAL_SPAN);
        countdownKey = locationKey;
        return null;
      }
      countdown = 0;
      if (defenders <= 0) { calm = 0; return null; }
      calm += dt;
      if (calm < TOWN_WATCH_STAND_DOWN_SECONDS) return null;
      calm = 0;
      return 'dismiss';
    },
  };
}

export function runTownWatchFrame(watch, dt, { enabled, inTown, crime, locationKey, foes = [], inTownRect, guards, playerFeet, playerFwd, pool = () => [] }) {
  const threats = inTown ? foes.filter((f) => isTownThreat(f, { inTownRect })) : [];
  const act = watch.tick(dt, {
    enabled, playerInTown: inTown, crime,
    threats: threats.length, defenders: guards.defenderCount(), locationKey,
  });
  if (act === 'summon') guards.summonDefenders({ playerFeet, playerFwd, pool: pool(), threats }).catch((e) => console.error('[guards]', e));
  else if (act === 'dismiss') guards.dismissDefenders();
  return act;
}
