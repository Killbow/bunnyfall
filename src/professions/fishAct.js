// @ts-check
import { FISH_ACT, fishBand, tugWindow, waitMult, throwM } from '../net/professionLaw.js';
import { firmActMult } from '../characters/firmamentLive.js';

export const FLY_S = 0.6;
export const WIND_HOLD_S = 4;

/** @param {{ rank?: number, band?: number, angler?: boolean, hour?: number, storm?: boolean, gentle?: boolean, rng?: () => number, schoolAt?: ((m: number) => (0|1|null)) | null, onTug?: (() => void) | null }} o */
export function createFishAct({ rank = 0, band = 1, angler = false, hour = 12, storm = false, gentle = false, rng = Math.random, schoolAt = null, onTug = null }) {
  const width = Math.min(0.9, fishBand(rank) * band);
  const st = {
    kind: /** @type {'fish'} */ ('fish'),
    phase: /** @type {'wind'|'fly'|'wait'|'tug'|'haul'} */ ('wind'),
    t: 0, done: false, cancelled: false,
    wind: 0, windS: 0, throwM: 0,
    waitS: 0, waitLeft: 0, tugS: tugWindow(angler) * firmActMult('fishing') * band, tugLeft: 0, tugged: false,
    weight: 0.5, speed: 0, bandAt: 0.2, bandW: width, fill: 0, slip: 0, haulS: 0, slipped: false,
    school: /** @type {0|1|null} */ (null),
    wasHeld: true,
  };
  const land = (clean, why = null) => { st.done = true; st.clean = clean; st.why = why; };
  st.clean = false;
  st.why = /** @type {string|null} */ (null);

  function throwNet() {
    st.throwM = throwM(st.windS);
    st.school = schoolAt ? schoolAt(st.throwM) : null;
    st.phase = 'fly';
    st.t = 0;
  }

  return {
    state: st,
    get progress() {
      if (st.phase === 'wind') return st.wind;
      if (st.phase === 'wait') return st.waitS ? 1 - st.waitLeft / st.waitS : 0;
      if (st.phase === 'tug') return st.tugS ? 1 - st.tugLeft / st.tugS : 0;
      if (st.phase === 'haul') return st.fill;
      return 0;
    },
    /**
     * @param {number} dt
     * @param {{ held?: boolean, attack?: boolean }} input
     */
    tick(dt, { held = false, attack = false } = {}) {
      if (st.done || st.cancelled) return st;
      const step = Math.max(0, Math.min(0.25, Number(dt) || 0));
      const pressed = attack || (held && !st.wasHeld);
      st.wasHeld = held;
      if (st.phase === 'wind') {
        if (held && st.windS < WIND_HOLD_S) {
          st.windS += step;
          st.wind = Math.max(0, Math.min(1, (st.windS - FISH_ACT.windMinS) / (FISH_ACT.windMaxS - FISH_ACT.windMinS)));
        } else throwNet();
        return st;
      }
      if (st.phase === 'fly') {
        st.t += step;
        if (st.t >= FLY_S) {
          st.phase = 'wait';
          st.waitS = (FISH_ACT.waitMinS + rng() * (FISH_ACT.waitMaxS - FISH_ACT.waitMinS)) * waitMult(hour, storm);
          st.waitLeft = st.waitS;
        }
        return st;
      }
      if (st.phase === 'wait') {
        st.waitLeft -= step;
        if (st.waitLeft <= 0) {
          if (gentle) { land(false); return st; }
          st.phase = 'tug';
          st.tugLeft = st.tugS;
          try { onTug?.(); } catch { }
        }
        return st;
      }
      if (st.phase === 'tug') {
        if (pressed) {
          st.tugged = true;
          st.phase = 'haul';
          st.bandAt = Math.max(0, st.weight - width / 2);
          return st;
        }
        st.tugLeft -= step;
        if (st.tugLeft <= 0) land(false, 'missed');
        return st;
      }
      st.haulS += step;
      st.speed += (rng() * 2 - 1) * FISH_ACT.drift * 4 * step;
      st.speed = Math.max(-FISH_ACT.drift, Math.min(FISH_ACT.drift, st.speed));
      st.weight += st.speed * step;
      if (st.weight < 0) { st.weight = 0; st.speed = Math.abs(st.speed); }
      if (st.weight > 1) { st.weight = 1; st.speed = -Math.abs(st.speed); }
      st.bandAt += (held ? FISH_ACT.rise : -FISH_ACT.fall) * step;
      st.bandAt = Math.max(0, Math.min(1 - width, st.bandAt));
      const inside = st.weight >= st.bandAt && st.weight <= st.bandAt + width;
      if (inside) st.fill = Math.min(1, st.fill + step / FISH_ACT.fillS);
      else st.slip = Math.min(1, st.slip + step / FISH_ACT.slipS);
      if (st.fill >= 1) land(true);
      else if (st.slip >= 1) { st.slipped = true; land(false, 'slipped'); }
      else if (st.haulS >= FISH_ACT.haulS) land(false, 'slow');
      return st;
    },
    cancel() { if (!st.done) st.cancelled = true; return st; },
    report() {
      if (!st.done || st.cancelled) return null;
      return {
        clean: !gentle && st.clean === true, tugged: st.tugged, slipped: st.slipped, why: st.why,
        ...(st.school === 0 || st.school === 1 ? { school: st.school } : {}), throwM: Math.round(st.throwM * 10) / 10,
      };
    },
  };
}
