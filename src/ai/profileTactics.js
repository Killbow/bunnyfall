// @ts-check
// E6: the fight profiles' door into ai/tactics.js, as bestiary/kitTactics.js is the kit's. A creature's archetype
// (bestiary/profiles.js) steers knobs the brain already has: its stance while it waits, its wind-up and cooldown,
// feints, what it does after its blow, and when it breaks. A kit file, Sifrit, a staff boss, a revenant and an arena
// bout keep their own rules. Card: tools/codex/cards/enemy-fight-profiles.md.
import { kitFileOf } from '../bestiary/registry.js';
import { profileOf } from '../bestiary/profiles.js';
import { stanceStep } from '../bestiary/stances.js';

/** How long a fallen or unseen member still counts in its pack's roster (seconds). */
export const ROSTER_KEEP_S = 30;

let on = true;
/** Tools only (tools/tellDuel.mjs --profiles): fight without profiles, for a classic baseline. @param {boolean} v */
export const setProfilesOn = (v) => { on = v !== false; };

/** The archetype an enemy fights as, or null. @param {any} ent */
export function profileFor(ent) {
  if (!on || !ent || ent.sifrit || ent.staffBoss || ent.revenant || ent.bout || kitFileOf(ent)) return null;
  return profileOf(ent.mobileType);
}

export const profileWindup = (ent) => profileFor(ent)?.windup ?? 1;
export const profileCadence = (ent) => profileFor(ent)?.cadence ?? 1;
export const profileTokens = (ent) => profileFor(ent)?.tokens ?? 0;
/** Whether it may flee when alone and nearly dead: its archetype's word, else the caller's classic rule. */
export const profileCoward = (ent, classic) => profileFor(ent)?.coward ?? classic;
export const backsOffHurt = (ent) => profileFor(ent)?.backoff !== 'never';
/** The ranged kite's band, inner and outer. @param {any} ent @param {number} lo @param {number} hi */
export const kiteBand = (ent, lo, hi) => profileFor(ent)?.kite ?? [lo, hi];
/** A duelist feints at any level, still no sooner than `gap` wind-ups after its last. */
export const feintsAlways = (ent, since, gap) => profileFor(ent)?.feints === 'always' && since >= gap;

/**
 * After its blow: a brute stands still (the punish window), a stalker backs out of reach. False leaves the caller's
 * classic step. @param {any} s the brain's state @param {any} ent @param {number} now
 * @param {{ RECOVER_HOP: number, BACKOFF: number }} T @param {() => number} [roll]
 */
export function afterBlow(s, ent, now, T, roll = Math.random) {
  const p = profileFor(ent);
  s.stalkFrom = null;
  if (p?.recover) {
    s.state = 'recover'; s.until = now + p.recover[0] + (p.recover[1] - p.recover[0]) * roll(); s.backUntil = now + (p.hop ?? T.RECOVER_HOP);
    return true;
  }
  if (p?.backoff === 'strike') { s.state = 'backoff'; s.until = now + T.BACKOFF; s.backUntil = s.until; return true; }
  return false;
}

/** Degrees between a target's facing and the way to the enemy; null without a facing. @param {number[]} feet
 *  @param {number[]} target @param {number[]|null} fwd */
export function offFacing(feet, target, fwd) {
  const vx = feet[0] - target[0], vz = feet[2] - target[2], l = Math.hypot(vx, vz), f = fwd ? Math.hypot(fwd[0], fwd[2]) : 0;
  if (!(l > 1e-6) || !(f > 1e-6)) return null;
  return (Math.acos(Math.max(-1, Math.min(1, (vx * fwd[0] + vz * fwd[2]) / (l * f)))) * 180) / Math.PI;
}

/** A stalker holds its blow until it stands behind its target, a pack hunter (with its pack about) until it stands
 *  off the target's front, each for its patience. @param {any} s @param {any} ent @param {number} now
 *  @param {number|null} off degrees off the target's facing @param {boolean} supported */
export function holdsBlow(s, ent, now, off, supported) {
  const p = profileFor(ent);
  if (!p?.strikeFrom || off == null || off >= p.strikeFrom || (p.packed && !supported)) return false;
  s.stalkFrom ??= now;
  return now - s.stalkFrom < (p.patience ?? 0);
}

const FILES = Object.freeze({ flanks: { fight: { stance: 'flanks' } }, stalks: { fight: { stance: 'stalks' } } });
/** Walks a waiting enemy to its archetype's stance point; false keeps the caller's ring.
 *  @param {any} ai @param {any} ent @param {number[]|null} target @param {number[]|null} targetFwd @param {number} now */
export function profileHold(ai, ent, target, targetFwd, now) {
  const file = /** @type {any} */ (FILES)[profileFor(ent)?.stance ?? ''];
  return !!file && !!target && stanceStep(file, ai, { target, targetFwd, now });
}

/**
 * Whether a pack hunter's pack (or a swarm) on this target has broken: half the pack down, or the last of a swarm of
 * `solo` or more left standing. Members are kept on the target's board for ROSTER_KEEP_S after they were last seen.
 * @param {any} ai @param {any} board @param {any} ent @param {number} now
 */
export function profileBreaks(ai, board, ent, now) {
  const p = profileFor(ent);
  if (!p || !(p.breakShare || p.solo)) return false;
  const r = board.roster ?? (board.roster = new Map());
  r.set(ai, { arch: p.name, ent, seen: now });
  let total = 0, down = 0;
  for (const [o, e] of r) {
    if (now - e.seen > ROSTER_KEEP_S) { r.delete(o); continue; }
    if (e.arch !== p.name) continue;
    total++;
    if (!(e.ent.health > 0)) down++;
  }
  if (p.breakShare) return total >= 2 && down / total >= p.breakShare;
  return total >= (p.solo ?? Infinity) && total - down === 1;
}
