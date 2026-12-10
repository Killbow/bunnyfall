// @ts-check
// The look and sound of a spell between the cast and the landing: the flash and whoosh at the caster's hands, the
// light, trail and hum a missile carries in flight (as Daggerfall Unity's DaggerfallMissile carries a light), and the
// list of spell lights a host adds to its scene. Visual and audible only: nothing here changes what a spell does.

/** A missile's light range in metres, per element look range (FX_LOOK.range), and how many missiles are lit at once. */
export const MISSILE_LIGHT_SHARE = 0.85;
export const MISSILE_LIGHTS_MAX = 3;
export const LANDING_LIGHTS_MAX = 2;
export const FLIGHT_HUMS_MAX = 4;
/** The flash at the hands: how long it lasts and how far in front of the eye it sits. */
export const CAST_FLASH_S = 0.32;
export const CAST_FLASH_AHEAD_M = 0.8;
export const CAST_FLASH_DROP_M = 0.25;
/** A missile sheds no trail until it is this far from where it was fired, so the first frames do not fill the view. */
export const TRAIL_CLEAR_M = 1.4;

// Hums across every cast engine, so two hosts never stack more than the cap.
let humming = 0;

const unit = (d) => {
  const l = Array.isArray(d) ? Math.hypot(d[0], d[1], d[2]) : 0;
  return l > 1e-6 ? [d[0] / l, d[1] / l, d[2] / l] : null;
};

/**
 * @param {{ fx: any, sounds: any, look: (kind: string) => any, firstPerson?: () => boolean, rng?: () => number, heard?: (run: () => void) => void }} deps
 */
export function createSpellFlair({ fx, sounds, look, firstPerson = () => true, rng = Math.random, heard = (run) => run() }) {
  /** @type {{ at: number[], color: number[], range: number, age: number, life: number, own: boolean }[]} */
  const flashes = [];
  let clock = 0;

  function castAt(eye, dir) {
    const f = unit(dir);
    if (!Array.isArray(eye) || !f) return null;
    return [eye[0] + f[0] * CAST_FLASH_AHEAD_M, eye[1] + f[1] * CAST_FLASH_AHEAD_M - CAST_FLASH_DROP_M, eye[2] + f[2] * CAST_FLASH_AHEAD_M];
  }

  return {
    /** The release of a cast: a flash and light at the hands and the element's whoosh. */
    release(kind, eye, dir, { own = true, scale = 1 } = {}) {
      const at = castAt(eye, dir);
      if (!at) return false;
      try { fx.castFlash(kind, at, dir, { scale }); } catch { /* the flash is decoration */ }
      const L = look(kind);
      if (L) {
        flashes.push({ at, color: L.light, range: L.range * 0.9, age: 0, life: CAST_FLASH_S, own });
        if (flashes.length > 3) flashes.shift();
      }
      heard(() => sounds?.playCast?.(kind, at));
      return true;
    },

    /** One frame of a missile in flight: its trail and its hum. `m` is the host's missile record. */
    fly(m, kind, dt, { scale = 1, quiet = false } = {}) {
      if (m.dead || m.unseen) return;
      m.flairFrom ??= [m.pos[0], m.pos[1], m.pos[2]];
      const gone = Math.hypot(m.pos[0] - m.flairFrom[0], m.pos[1] - m.flairFrom[1], m.pos[2] - m.flairFrom[2]);
      if (gone > TRAIL_CLEAR_M && !quiet) { try { fx.trail(kind, m.pos, m.dir, dt, { scale }); } catch { /* decoration */ } }
      if (m.hum === undefined) {
        m.hum = null;
        if (!quiet && humming < FLIGHT_HUMS_MAX) heard(() => { m.hum = sounds?.flightLoop?.(kind, m.pos) ?? null; });
        if (m.hum) humming++;
      }
      m.hum?.move?.(m.pos);
    },

    /** The missile left the world (landed, expired or cleared): its hum fades. */
    land(m) {
      if (!m?.hum) return;
      try { m.hum.fadeStop?.(0.12) ?? m.hum.stop?.(); } catch { /* already stopped */ }
      m.hum = null;
      humming = Math.max(0, humming - 1);
    },

    update(dt) {
      clock += dt;
      for (let i = flashes.length - 1; i >= 0; i--) { flashes[i].age += dt; if (flashes[i].age >= flashes[i].life) flashes.splice(i, 1); }
    },

    shift(o) { for (const f of flashes) { f.at[0] += o[0]; f.at[1] += o[1]; f.at[2] += o[2]; } },
    clear() { flashes.length = 0; },

    /**
     * Every spell light for this frame: the hands' flash, the nearest flying missiles, then the brightest landings.
     * @param {any[]} missiles @param {(m: any) => string} kindOf @param {number} intensity @param {number[] | null} eye
     */
    lights(missiles, kindOf, intensity, eye) {
      const out = [];
      if (!(intensity > 0)) return out;
      for (const f of flashes) {
        const u = f.age / f.life, k = (u < 0.15 ? u / 0.15 : Math.pow(1 - (u - 0.15) / 0.85, 1.6)) * intensity;
        if (k <= 0.01) continue;
        // The caster's own flash sits at the eye, so in first person it lights the scene without veiling it in fog glow.
        out.push({ x: f.at[0], y: f.at[1], z: f.at[2], range: f.range * (0.6 + 0.4 * k), color: f.color.map((c) => c * k * 1.2), carried: true, noFogGlow: f.own && firstPerson() });
      }
      const flying = [];
      for (const m of missiles) {
        if (m.dead || m.unseen || !Array.isArray(m.pos)) continue;
        const L = look(kindOf(m));
        if (!L) continue;
        const d = eye ? Math.hypot(m.pos[0] - eye[0], m.pos[1] - eye[1], m.pos[2] - eye[2]) : 0;
        flying.push({ m, L, d });
      }
      flying.sort((a, b) => a.d - b.d);
      for (const { m, L } of flying.slice(0, MISSILE_LIGHTS_MAX)) {
        const ramp = Math.min(1, (m.age ?? 1) / 0.08);
        const pulse = 0.82 + 0.12 * Math.sin(clock * 23 + (m.pos[0] + m.pos[2]) * 0.7) + 0.06 * rng();
        const k = ramp * pulse * intensity * (m.quiet ? (m.quiet.alpha ?? 0.5) : 1);
        const s = Math.max(0.5, Math.min(3, m.scale ?? 1));
        out.push({ x: m.pos[0], y: m.pos[1], z: m.pos[2], range: L.range * MISSILE_LIGHT_SHARE * Math.sqrt(s), color: L.light.map((c) => c * k), carried: true });
      }
      try { out.push(...fx.topLights(intensity, LANDING_LIGHTS_MAX)); } catch { /* none */ }
      return out;
    },
  };
}
