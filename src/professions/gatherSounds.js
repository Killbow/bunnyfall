// @ts-check
import { APP_ROOT } from '../platform/appRoot.js';
import { enhancedSoundsOn } from '../audio/enhancedSounds.js';
import { profCue } from './profSounds.js';
import { DEFAULT_ACTIVATION_DISTANCE } from '../player/activate.js';

export const GATHER_SFX = Object.freeze({
  swing: Object.freeze(['gather:swing-1', 'gather:swing-2']),
  chop: Object.freeze(['gather:chop-1', 'gather:chop-2', 'gather:chop-3']),
  chopClean: Object.freeze(['gather:chop-clean']),
  creak: Object.freeze(['gather:creak']),
  fall: Object.freeze(['gather:fall']),
  logs: Object.freeze(['gather:logs']),
  pick: Object.freeze(['gather:pick-1', 'gather:pick-2', 'gather:pick-3']),
  pickGlint: Object.freeze(['gather:pick-glint']),
  rubble: Object.freeze(['gather:rubble']),
  rustle: Object.freeze(['gather:rustle-1', 'gather:rustle-2']),
  pluck: Object.freeze(['gather:pluck']),
  bruise: Object.freeze(['gather:bruise']),
  find: Object.freeze(['gather:find']),
  sparkle: Object.freeze(['gather:sparkle']),
  slice: Object.freeze(['gather:slice-1', 'gather:slice-2', 'gather:slice-3']),
  tear: Object.freeze(['gather:tear']),
  peel: Object.freeze(['gather:peel']),
  throw: Object.freeze(['gather:throw']),
  netLand: Object.freeze(['gather:net-land']),
  plip: Object.freeze(['gather:plip-1', 'gather:plip-2']),
  tug: Object.freeze(['gather:tug']),
  thrash: Object.freeze(['gather:thrash-1', 'gather:thrash-2']),
  netOut: Object.freeze(['gather:net-out']),
  clean: Object.freeze(['gather:clean']),
  haul: Object.freeze(['gather:haul']),
  rank: Object.freeze(['gather:rank']),
});
export const GATHER_SFX_FILES = Object.freeze(Object.fromEntries(
  Object.values(GATHER_SFX).flat().map((key) => [key, `${key.replace(':', '-')}.wav`]),
));

export const GATHER_SOUND = Object.freeze({
  PITCH_JITTER: 0.05,
  PICK_SWING_PITCH: 0.85,
  MISS_PITCH: 0.85,
  SLICE_FROM: 0.92,
  SLICE_TO: 1.22,
  CREAK_AFTER_S: 0.12,
  PLIP_MIN_S: 2.2,
  PLIP_MAX_S: 5.5,
  THRASH_MIN_S: 0.5,
  THRASH_MAX_S: 1.1,
  THRASH_SLIP_S: 0.32,
  THRASH_SLIP_GAIN: 1.35,
  NET_REF_M: 8,
});

/** @type {Readonly<Record<string, Readonly<{ sfx: string, volume: number, where: 'node'|'net'|'ear', pitch?: number, jitter?: number, gap?: number, after?: number, classic: string|null }>>>} */
export const GATHER_SAY = Object.freeze({
  swing: Object.freeze({ sfx: 'swing', volume: 0.2, where: 'ear', classic: null }),
  chop: Object.freeze({ sfx: 'chop', volume: 0.52, where: 'node', classic: 'strike' }),
  chopClean: Object.freeze({ sfx: 'chopClean', volume: 0.53, where: 'node', classic: 'glint' }),
  creak: Object.freeze({ sfx: 'creak', volume: 0.9, where: 'node', classic: null }),
  fall: Object.freeze({ sfx: 'fall', volume: 0.65, where: 'node', classic: null }),
  logs: Object.freeze({ sfx: 'logs', volume: 0.35, where: 'ear', classic: null }),
  pick: Object.freeze({ sfx: 'pick', volume: 0.69, where: 'node', classic: 'strike' }),
  pickGlint: Object.freeze({ sfx: 'pickGlint', volume: 0.64, where: 'node', classic: 'glint' }),
  rubble: Object.freeze({ sfx: 'rubble', volume: 0.46, where: 'node', classic: null }),
  kneel: Object.freeze({ sfx: 'rustle', volume: 0.47, where: 'node', classic: null }),
  pluck: Object.freeze({ sfx: 'pluck', volume: 0.74, where: 'node', classic: null }),
  bruise: Object.freeze({ sfx: 'bruise', volume: 0.47, where: 'node', classic: 'slip' }),
  sparkle: Object.freeze({ sfx: 'sparkle', volume: 0.2, where: 'ear', jitter: 0, classic: null }),
  find: Object.freeze({ sfx: 'find', volume: 0.6, where: 'node', classic: 'tick' }),
  miss: Object.freeze({ sfx: 'rustle', volume: 0.3, where: 'node', pitch: GATHER_SOUND.MISS_PITCH, classic: 'slip' }),
  knife: Object.freeze({ sfx: 'slice', volume: 0.44, where: 'node', pitch: GATHER_SOUND.SLICE_FROM, classic: null }),
  slice: Object.freeze({ sfx: 'slice', volume: 0.44, where: 'node', classic: 'tick' }),
  tear: Object.freeze({ sfx: 'tear', volume: 0.75, where: 'node', classic: 'slip' }),
  peel: Object.freeze({ sfx: 'peel', volume: 0.73, where: 'node', classic: null }),
  throw: Object.freeze({ sfx: 'throw', volume: 0.43, where: 'ear', classic: 'swing' }),
  netLand: Object.freeze({ sfx: 'netLand', volume: 0.58, where: 'net', classic: 'splash' }),
  plip: Object.freeze({ sfx: 'plip', volume: 0.15, where: 'net', classic: null }),
  tug: Object.freeze({ sfx: 'tug', volume: 0.59, where: 'net', classic: 'tug' }),
  hauling: Object.freeze({ sfx: 'thrash', volume: 0.56, where: 'net', classic: 'tick' }),
  thrash: Object.freeze({ sfx: 'thrash', volume: 0.4, where: 'net', classic: null }),
  netOut: Object.freeze({ sfx: 'netOut', volume: 0.57, where: 'ear', classic: null }),
  clean: Object.freeze({ sfx: 'clean', volume: 0.42, where: 'ear', jitter: 0, classic: 'clean' }),
  haul: Object.freeze({ sfx: 'haul', volume: 0.37, where: 'ear', gap: 0.3, classic: null }),
  rank: Object.freeze({ sfx: 'rank', volume: 0.53, where: 'ear', jitter: 0, gap: 1, after: 0.35, classic: null }),
});

export const gatherSfxUrl = (file) => new URL(`sfx/${file}`, APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;

let _install = null;
// A clip that will not load is silence, never a stopped act.
export function installGatherSounds(audio, { fetchBytes = null } = {}) {
  if (!audio?.registerSound) return Promise.resolve(0);
  return (_install ??= (async () => {
    const load = fetchBytes ?? (async (file) => {
      const r = await fetch(gatherSfxUrl(file));
      if (!r.ok) throw new Error(`${file}: ${r.status}`);
      return new Uint8Array(await r.arrayBuffer());
    });
    let n = 0;
    for (const [key, file] of Object.entries(GATHER_SFX_FILES)) {
      try { if (await audio.registerSound(key, await load(file))) n++; } catch { }
    }
    return n;
  })());
}
export function _resetGatherSounds() { _install = null; }

export function gatherClip(sfx, prev, rand) {
  const keys = GATHER_SFX[/** @type {keyof typeof GATHER_SFX} */ (sfx)];
  if (!keys?.length) return null;
  let key = keys[Math.floor(rand() * keys.length) % keys.length];
  if (keys.length > 1 && key === prev) key = keys[(keys.indexOf(key) + 1) % keys.length];
  return key;
}

const beat = (name, delay = 0, pitch = 1, gain = 1, after = null) => ({ name, delay, pitch, gain, after });
const BEGUN = Object.freeze({ chops: 0, creaked: false, strikes: 0, bruised: false, done: false, spot: -1, hits: 0, tracing: false, reached: 0, slips: 0, phase: 'wind' });

/**
 * @param {any} prev
 * @param {any} st
 * @param {number} [landsIn]
 * @returns {Array<{ name: string, delay: number, pitch: number, gain: number }>}
 */
export function actBeats(prev, st, landsIn = 0) {
  const out = [];
  if (!st) return out;
  const lands = Number(landsIn) > 0 ? Number(landsIn) : 0;
  const rides = (after) => (lands > 0 ? after : null);
  if (prev.kind == null) {
    Object.assign(prev, BEGUN);
    if (st.kind === 'hand' || st.kind === 'steady' || st.kind === 'basket') out.push(beat('kneel'));
  }
  if (st.kind === 'chop' && st.chops > (prev.chops ?? 0)) {
    out.push(beat('swing'));
    out.push(beat(st.last === 'clean' ? 'chopClean' : 'chop', lands, 1, 1, rides(0)));
    if (st.creaked && !prev.creaked && !st.done) out.push(beat('creak', lands + GATHER_SOUND.CREAK_AFTER_S, 1, 1, rides(GATHER_SOUND.CREAK_AFTER_S)));
  }
  if (st.kind === 'mine' && st.strikes > (prev.strikes ?? 0)) {
    out.push(beat('swing', 0, GATHER_SOUND.PICK_SWING_PITCH));
    out.push(beat(st.last === 'glint' ? 'pickGlint' : 'pick', lands, 1, 1, rides(0)));
  }
  if (st.kind === 'steady' && st.bruised && !prev.bruised) out.push(beat('bruise'));
  if ((st.kind === 'hand' || st.kind === 'steady') && st.done && !prev.done) out.push(beat('pluck'));
  if (st.kind === 'basket') {
    if (st.spot >= 0 && !(prev.spot >= 0)) out.push(beat('sparkle'));
    if (st.hits.length > (prev.hits ?? 0)) out.push(beat(st.hits[st.hits.length - 1] ? 'find' : 'miss'));
  }
  if (st.kind === 'trace') {
    if (!st.gentle) {
      if (st.tracing && !prev.tracing) out.push(beat('knife'));
      if (st.tracing && st.reached > (prev.reached ?? 0)) {
        const share = st.reached / Math.max(1, (st.points?.length ?? 2) - 1);
        out.push(beat('slice', 0, GATHER_SOUND.SLICE_FROM + (GATHER_SOUND.SLICE_TO - GATHER_SOUND.SLICE_FROM) * share));
      }
      if (st.slips > (prev.slips ?? 0)) out.push(beat('tear'));
    }
    if (st.done && !prev.done) out.push(beat('peel'));
  }
  if (st.kind === 'fish') {
    if (st.phase !== prev.phase) {
      const name = { fly: 'throw', wait: 'netLand', tug: 'tug', haul: 'hauling' }[/** @type {string} */ (st.phase)];
      if (name) out.push(beat(name));
    }
    if (st.done && !prev.done && !st.cancelled) out.push(beat('netOut'));
  }
  prev.kind = st.kind; prev.chops = st.chops; prev.creaked = st.creaked; prev.strikes = st.strikes; prev.bruised = st.bruised;
  prev.done = st.done; prev.spot = st.spot; prev.hits = st.hits?.length; prev.tracing = st.tracing;
  prev.reached = st.tracing ? st.reached : 0; prev.slips = st.slips; prev.phase = st.phase;
  return out;
}

export function netLanding(eye, at, metres) {
  if (!isVec3(eye) || !isVec3(at) || !(Number(metres) > 0)) return null;
  const dx = at[0] - eye[0], dz = at[2] - eye[2];
  const l = Math.hypot(dx, dz);
  if (!(l > 1e-6)) return null;
  return [eye[0] + (dx / l) * metres, at[1], eye[2] + (dz / l) * metres];
}

const isVec3 = (v) => v != null && typeof v === 'object' && v.length >= 3 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);

// A blow sounds when its machine counts it landed, so sound, view kick, chunks, and node removal share one frame.
/** @param {{ audio?: any, on?: () => boolean, rand?: () => number, cue?: (name: string) => any, install?: boolean }} [o] */
export function createGatherEar({ audio = null, on = enhancedSoundsOn, rand = Math.random, cue = profCue, install = true } = {}) {
  let heard = null, node = null, net = null;
  let prev = {};
  let pending = [];
  let clock = 0;
  let plipIn = 0, thrashIn = 0;
  const last = new Map(), saidAt = new Map();
  const voices = new Map();

  const placeOf = (where) => (where === 'node' ? node : where === 'net' ? (net ?? node) : null);
  function fire(b, place = null, voice = null) {
    const say = GATHER_SAY[b.name];
    if (!say) return false;
    if (say.gap && clock - (saidAt.get(b.name) ?? -Infinity) < say.gap) return false;
    saidAt.set(b.name, clock);
    if (!on()) {
      if (say.classic) { try { cue(say.classic); } catch { } }
      return !!say.classic;
    }
    if (!audio) return false;
    const key = gatherClip(say.sfx, last.get(say.sfx) ?? null, rand);
    if (!key) return false;
    last.set(say.sfx, key);
    const jitter = say.jitter ?? GATHER_SOUND.PITCH_JITTER;
    const pitch = (say.pitch ?? 1) * (b.pitch ?? 1) * (1 + jitter * (2 * rand() - 1));
    const volume = say.volume * (b.gain ?? 1);
    const at = place ?? placeOf(say.where);
    try {
      if (say.where !== 'ear' && isVec3(at) && audio.play3d) {
        const o = { refDistance: say.where === 'net' ? GATHER_SOUND.NET_REF_M : DEFAULT_ACTIVATION_DISTANCE, pitch };
        if (voice != null && audio.play3dVoice) {
          const h = audio.play3dVoice(key, at, volume, { ...o, onEnd: () => { if (voices.get(voice) === h) voices.delete(voice); } });
          if (h) voices.set(voice, h);
        } else audio.play3d(key, at, volume, o);
      } else audio.playOneShot?.(key, volume, pitch);
    } catch { return false; }
    return true;
  }
  function queue(b, place = null, of = null, voice = null) {
    const rides = !!of && b.after != null;
    const aloft = rides && Number(of.landsIn) > 0;
    const wait = aloft ? Infinity : rides ? b.after : b.delay;
    if (!(wait > 0)) { fire(b, place, voice); return; }
    const at = place ?? placeOf(GATHER_SAY[b.name]?.where);
    pending.push({ due: clock + wait, b, place: at ? [at[0], at[1], at[2]] : null, of, blow: aloft ? (of.state?.landed | 0) + 1 : 0, voice });
  }

  return {
    /**
     * @param {number} dt
     * @param {any} act
     * @param {number[]|null} [at]
     * @param {number[]|null} [eye]
     */
    frame(dt, act = null, at = null, eye = null) {
      const step = Math.max(0, Number(dt) || 0);
      clock += step;
      if (install && audio?.registerSound && on()) installGatherSounds(audio);
      if (act !== heard) { heard = act; prev = {}; net = null; plipIn = 0; thrashIn = 0; }
      if (act) {
        if (isVec3(at)) node = [at[0], at[1], at[2]];
        const st = act.state;
        const wasPhase = prev.phase;
        for (const b of actBeats(prev, st, act.landsIn ?? 0)) {
          if (b.name === 'throw') net = netLanding(eye, at, st.throwM) ?? (isVec3(at) ? [at[0], at[1], at[2]] : null);
          queue(b, null, act);
        }
        if (st?.kind === 'fish' && !st.done && !st.cancelled) {
          if (st.phase === 'wait') {
            if (wasPhase !== 'wait') plipIn = GATHER_SOUND.PLIP_MIN_S + rand() * (GATHER_SOUND.PLIP_MAX_S - GATHER_SOUND.PLIP_MIN_S);
            else if ((plipIn -= step) <= 0) { queue(beat('plip')); plipIn = GATHER_SOUND.PLIP_MIN_S + rand() * (GATHER_SOUND.PLIP_MAX_S - GATHER_SOUND.PLIP_MIN_S); }
          }
          if (st.phase === 'haul') {
            const slipping = !(st.weight >= st.bandAt && st.weight <= st.bandAt + st.bandW);
            const span = () => (slipping ? GATHER_SOUND.THRASH_SLIP_S : GATHER_SOUND.THRASH_MIN_S + rand() * (GATHER_SOUND.THRASH_MAX_S - GATHER_SOUND.THRASH_MIN_S));
            if (wasPhase !== 'haul') thrashIn = span();
            else if ((thrashIn -= step) <= 0) { queue(beat('thrash', 0, 1, slipping ? GATHER_SOUND.THRASH_SLIP_GAIN : 1)); thrashIn = span(); }
          }
        }
      }
      if (pending.length) {
        for (const p of pending) if (p.due === Infinity && (p.of?.state?.landed | 0) >= p.blow) p.due = clock + (p.b.after ?? 0);
        if (pending.some((p) => p.due <= clock)) {
          const due = pending.filter((p) => p.due <= clock);
          pending = pending.filter((p) => p.due > clock);
          for (const p of due) fire(p.b, p.place, p.voice);
        }
      }
    },
    say(name, at = null, { delay = 0, of = null, voice = null } = {}) {
      const say = GATHER_SAY[name];
      if (!say) return;
      const wait = Math.max(0, Number(delay) || 0) + (say.after ?? 0);
      queue(beat(name, wait, 1, 1, of ? wait : null), isVec3(at) ? [at[0], at[1], at[2]] : null, of, voice);
    },
    hush(voice) {
      if (voice == null) return;
      const h = voices.get(voice);
      voices.delete(voice);
      try { h?.stop(); } catch { }
    },
    // An act let go early drops its blows still in the air; other acts' blows and lone beats still land.
    stop(act = heard) {
      if (act) pending = pending.filter((p) => p.of !== act);
      if (act === heard) { heard = null; prev = {}; }
    },
    // The floating origin moves the places the ear holds, so held beats land where they were on the land.
    rebase(offset) {
      if (!isVec3(offset)) return;
      for (const p of [node, net, ...pending.map((q) => q.place)]) if (p) { p[0] += offset[0]; p[1] += offset[1]; p[2] += offset[2]; }
    },
    get pending() { return pending.map((p) => p.b.name); },
  };
}
