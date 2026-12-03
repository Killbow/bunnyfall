import { Atmosphere } from '../render/atmosphere.js';
import { dateFromClassicMinutes, seasonValue, SEASONS } from '../world/gameDate.js';
import { dayFraction, sunTiltNow } from '../world/worldClock.js';
import { getPref } from '../ui/uiPrefs.js';

const SEASON_NAME = { [SEASONS.Spring]: 'spring', [SEASONS.Summer]: 'summer', [SEASONS.Fall]: 'autumn', [SEASONS.Winter]: 'winter' };
const RAINY = /rain|thunder|storm|fog|snow/i;

// The shafts lean along the clock's sun, with its seasonal tilt south (LIGHT1, worldClock.setSunTilt).
const sunUnclamped = (minute) => {
  const a = Math.PI * Math.max(-0.6, Math.min(1.6, dayFraction(minute))), tilt = sunTiltNow(), y = Math.sin(a);
  return [Math.cos(a), y * Math.cos(tilt), y * Math.sin(tilt)];
};
// AIR1: the layer is on for the Enhanced skin unless the 'air-life' feature or ?atmo=off turns it off.
export const AIR_LIFE_PREF = 'airLife';

const params = () => (typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams());

export function createAtmosphereHost({ gl = null, enhanced = false, heightAt = null, random = Math.random } = {}) {
  const q = params();
  const on = enhanced && !!gl && q.get('atmo') !== 'off';
  const pin = q.get('atmoSeason');
  const sim = on ? new Atmosphere(gl, { random }) : null;
  const right = new Float32Array(3), up = new Float32Array(3);
  const fx = { shafts: true, fireflies: true, butterflies: true, petals: true, birds: true };
  let eyeY = 0, broken = false;
  const groundY = (x, z) => { const h = heightAt ? heightAt(x, z) : NaN; return Number.isFinite(h) ? h : eyeY - 1.7; };

  const api = {
    sim, fx,
    frame(f) {
      if (!sim || broken) return;
      try {
        if (!f.outside || f.desolate || getPref(AIR_LIFE_PREF) === false) { sim.live.petals = sim.live.fireflies = sim.live.butterflies = sim.live.shafts = sim.live.birds = 0; sim.f = null; return; }
        eyeY = f.feet[1];
        const season = pin ?? SEASON_NAME[seasonValue(dateFromClassicMinutes(Math.floor(f.minutes ?? 0)))] ?? 'summer';
        sim.step({
          eye: f.feet, groundY, sun: sunUnclamped(f.dayMinute ?? f.minutes ?? 0), windV: f.windV ?? [0, 0], gust: f.gust ?? 0, season,
          rainy: RAINY.test(String(f.weather ?? '')), density: f.density ?? 1, fx,
        }, f.dt);
      } catch (e) {
        broken = true;
        console.warn('[atmo] a frame threw - the air goes still here:', e?.stack ?? e);
      }
    },
    draw(proj, view, light) {
      if (!sim || broken || !sim.f) return false;
      right[0] = view[0]; right[1] = view[4]; right[2] = view[8];
      up[0] = view[1]; up[1] = view[5]; up[2] = view[9];
      try { return sim.draw(proj, view, right, up, light); } catch (e) { broken = true; console.warn('[atmo] a draw threw - the air goes still here:', e?.stack ?? e); return false; }
    },
    offsetOrigin(o) { sim?.offsetOrigin(o); },
    get live() { return sim?.live ?? null; },
    dispose() { sim?.dispose(); },
  };
  if (typeof window !== 'undefined' && q.has('atmoDebug')) window.__atmo = api;
  return api;
}
