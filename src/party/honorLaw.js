export const HONOR_RADIUS = 30;
export const HONOR_AFK_MS = 120_000;
export const HONOR_BEAT_MS = 5_000;
export const HONOR_FRESH_MS = 8_000;
export const HONOR_POINT_MS = 600_000;
// WP-31 (STA-06, NET-07): the skill XP bonus counts at most two teammates, so it tops out at x2.0 (was 1 + 0.5 n,
// x4.5 with seven teammates). The hub computes it from its own view and sends it; the client takes the smaller of
// the hub's figure and its own.
export const HONOR_MATES_COUNTED = 2;
export const HONOR_SKILL_MULT_MAX = 1 + HONOR_MATES_COUNTED * 0.5;
// WP-31 (NET-07): the hub credits at most this many Honor points per account per UTC day (eight hours of party
// time). Whole points past it are not credited; the partial minutes carry over as before.
export const HONOR_POINTS_DAY_MAX = 48;
export const HONOR_DAY_MS = 86_400_000;

export const honorSkillMultiplier = (nearby) => 1 + Math.min(Math.max(0, nearby | 0), HONOR_MATES_COUNTED) * 0.5;

export function honorNear(a, b) {
  return !!(a && b && a.scene === b.scene && a.ly === b.ly
    && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= HONOR_RADIUS);
}

export function honorActive(sample, now) {
  return !!(sample?.pose?.ho && now - sample.at <= HONOR_FRESH_MS && now - sample.activeAt < HONOR_AFK_MS);
}
