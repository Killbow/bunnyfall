import { abilityById } from './registry.js';
import { learnedAbility } from './progress.js';
import { racialKey } from './racialProfiles.js';

// R6.4: an online player may use abilities (ABL-01). Duels (PvP stays off, D14b), a peer (its abilities run on its own
// client and arrive as hits), a mentor and beast form stay refused.
const blockedActor = (ctx) => !ctx?.enabled || ctx.duel || ctx.entity?.peer || ctx.entity?._mentor || ctx.entity?.isInBeastForm;

export const CAPSTONE_RECOVERY_MS = 28000;
/** The saved-cooldown key of the recovery every capstone shares (not an ability id). */
export const CAPSTONE_KEY = '*capstone';
const isCapstone = ability => ability?.rank === 100 && (ability.category === 'weapon' || ability.category === 'combination');

function refusal(ability, delivery, ctx) {
  if (!ability) return 'unknown';
  if (blockedActor(ctx)) return 'unavailable';
  if (ability.race && ability.race !== racialKey(ctx.entity)) return 'race';
  if (!learnedAbility(ctx.entity, ability.id)) return 'locked';
  if (!delivery) return 'unavailable';
  if (ability.templates && !ability.templates.includes(ctx.weapon?.templateIndex ?? 'bare')) return 'weapon';
  if (delivery.equipment && (delivery.equipment === 'ranged') !== ctx.ranged) return 'weapon';
  if (ctx.weapon?.werecreatureClaws || !ctx.ready || ctx.interrupted) return 'busy';
  if (delivery.requiresLink && ctx.rig?.link?.id !== ability.id) return 'followup';
  if (delivery.stance && !ctx.canPlant) return 'stance';
  if (!Number.isFinite(ctx.fatigue) || ctx.fatigue < delivery.fatigue) return 'fatigue';
  if (delivery.ammo && !(ctx.ammo >= delivery.ammo)) return 'ammo';
  return null;
}

export const ABILITY_REFUSAL = Object.freeze({
  unknown: 'Unknown ability',
  unavailable: 'This ability is unavailable here',
  locked: 'You have not learned this ability',
  race: 'This ability belongs to a different race',
  weapon: 'Equip a compatible weapon',
  busy: 'Your hands are busy',
  stance: 'Stay planted and steady until release',
  anchor: 'Set a Wayfarer’s Anchor first',
  fatigue: 'You need more fatigue',
  ammo: 'You need more ammunition',
  cooldown: 'This ability is recovering',
  combat: 'Use Trailblazer away from enemies',
  followup: 'Land the ranged opener before using the follow-up',
});

export function createAbilityEngine({ deliveryFor, reserve, release, canRepeat = () => false, event = () => {} }) {
  let time = 0;
  let cast = null;
  let nextId = 0;
  const cooldowns = new Map();
  let capstoneReady = 0;
  const cooldown = id => Math.max(0, (cooldowns.get(id) ?? 0) - time,
    isCapstone(abilityById(id)) ? capstoneReady - time : 0);
  const shortenCooldown = (id, remaining) => {
    if (cooldowns.has(id)) cooldowns.set(id, Math.min(cooldowns.get(id), time + remaining));
  };
  // Takes `ms` off a running cooldown (the axe's Bloodrush, kits/axe.js); a capstone's shared wait shrinks with it.
  const reduceCooldown = (id, ms) => {
    if (!(ms > 0) || !cooldowns.has(id)) return;
    cooldowns.set(id, cooldowns.get(id) - ms);
    if (isCapstone(abilityById(id)) && capstoneReady > time) capstoneReady = Math.max(time, capstoneReady - ms);
  };

  function cancel() {
    if (!cast) return;
    const interrupted = cast;
    cast = null;
    event('cancel', interrupted);
  }

  function check(id, ctx, ability = abilityById(id), delivery = ability && deliveryFor(id, ctx)) {
    return refusal(ability, delivery, ctx) ?? (cooldown(id) > 0 && !canRepeat(id, ctx) ? 'cooldown' : cast?.ability.id === id ? 'busy' : null);
  }

  const committed = () => cast?.phase === 'active';

  function request(id, ctx, replaceFlight = false) {
    const ability = abilityById(id);
    const delivery = ability && deliveryFor(id, ctx);
    const why = check(id, ctx, ability, delivery) ?? (committed() && !replaceFlight ? 'busy' : null);
    if (why) return { ok: false, why };
    const previous = cast;
    if (cast && cast.phase !== 'recovery' && !replaceFlight) cancel();
    cast = {
      id: ++nextId, ability, delivery, acceptedAt: time, releaseAt: time + delivery.windUpMs,
      weapon: ctx.weapon, owner: ctx.owner, phase: 'wind-up', impact: 0,
    };
    event('wind-up', cast);
    const castId = cast.id;
    if (delivery.windUpMs === 0) {
      step(0, ctx);
      if (!cast) {
        cast = replaceFlight || previous?.phase === 'recovery' ? previous : null;
        return { ok: false, why: 'unavailable' };
      }
    }
    return { ok: true, castId };
  }

  function step(dt, ctx) {
    time += Number.isFinite(dt) && dt > 0 ? Math.min(dt, 250) : 0;
    if (!cast) return;
    if (blockedActor(ctx) || ctx.interrupted || ctx.owner !== cast.owner || ctx.weapon !== cast.weapon) {
      cancel();
      return;
    }
    const { ability, delivery } = cast;
    if (cast.phase === 'wind-up' && time >= cast.releaseAt) {
      if (refusal(ability, delivery, ctx)) { cancel(); return; }
      const refund = reserve(delivery, ctx);
      if (!refund) { cancel(); return; }
      let started = false;
      try { started = release(cast, ctx) === true; }
      catch (error) { console.warn('[ability] release failed', ability.id, error); }
      finally {
        if (!started) {
          refund();
          cancel();
        }
      }
      if (!started) return;
      cast.phase = 'active';
      cast.releasedAt = time;
      cooldowns.set(ability.id, cast.acceptedAt + delivery.cooldownMs);
      if (isCapstone(ability) && !delivery.requiresLink) capstoneReady = cast.acceptedAt + CAPSTONE_RECOVERY_MS;
      event('release', cast);
    }
    if (cast.phase === 'wind-up') return;
    const elapsed = time - cast.releasedAt;
    while (cast.impact < delivery.impactsMs.length && elapsed >= delivery.impactsMs[cast.impact]) {
      const beat = cast.impact++;
      event('impact-cue', cast, beat);
    }
    if (cast.phase === 'active' && !ctx.delivering && elapsed >= delivery.activeMs) {
      cast.phase = 'recovery';
      cast.recoveredAt = time + delivery.recoveryMs;
      event('recovery', cast);
    }
    if (cast.phase === 'recovery' && time >= cast.recoveredAt) {
      const completed = cast;
      cast = null;
      event('done', completed);
    }
  }

  // R6.5: the waits a save keeps (ms left per ability id, CAPSTONE_KEY for the shared capstone recovery) and a restore
  // that only lengthens a live one, so a reload never readies an ability.
  const waits = () => {
    /** @type {Record<string, number>} */
    const left = {};
    for (const [id, until] of cooldowns) if (until > time) left[id] = until - time;
    if (capstoneReady > time) left[CAPSTONE_KEY] = capstoneReady - time;
    return left;
  };
  const holdWait = (id, ms) => {
    if (!(ms > 0)) return;
    if (id === CAPSTONE_KEY) capstoneReady = Math.max(capstoneReady, time + Math.min(ms, CAPSTONE_RECOVERY_MS));
    else if (abilityById(id)) cooldowns.set(id, Math.max(cooldowns.get(id) ?? 0, time + ms));
  };

  return { request, check, step, cancel, cooldown, shortenCooldown, reduceCooldown, busy: () => !!cast, committed, windingUp: () => cast?.phase === 'wind-up', waits, holdWait };
}
