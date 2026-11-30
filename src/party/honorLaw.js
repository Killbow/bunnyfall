export const HONOR_RADIUS = 30;
export const HONOR_AFK_MS = 120_000;
export const HONOR_BEAT_MS = 5_000;
export const HONOR_FRESH_MS = 8_000;
export const HONOR_POINT_MS = 600_000;

export const honorSkillMultiplier = (nearby) => 1 + nearby * 0.5;

export function honorNear(a, b) {
  return !!(a && b && a.scene === b.scene && a.ly === b.ly
    && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= HONOR_RADIUS);
}

export function honorActive(sample, now) {
  return !!(sample?.pose?.ho && now - sample.at <= HONOR_FRESH_MS && now - sample.activeAt < HONOR_AFK_MS);
}
