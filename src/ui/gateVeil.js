// @ts-check
import { audio as defaultAudio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { GateVeilRenderer, GATE_VEIL_PROGRAMS, veilAt, VEIL_CLOSE_S, VEIL_OPEN_S, VEIL_HOLD_MAX_S, VEIL_FRONT_IN, VEIL_FRONT_OUT } from '../render/gateVeil.js';
import { FIRE_CAST_ID } from '../world/gateBoss.js';
import { loseGlContext, onPageGone } from '../render/glRelease.js';
import { startPrograms } from '../render/glProgram.js';
import { warmPrograms } from '../render/warmPrograms.js';
import { SdVeilRenderer, SD_VEIL_MODE, sdVeilQuarters } from '../render/sdVeil.js';
import { midiNote } from '../worldEvents/gateScore.js';
import { HOUR_CHIME, HOUR_CHIME_MENDED } from '../worldEvents/sdScore.js';
import { EgStairRenderer, EG_STAIR_MODE } from '../render/eliteGates/egStairPass.js';
import { EG_STAIR_VEIL } from '../world/eliteGates/egLights.js';
import { egUndersideParts, egFallCamera } from '../world/eliteGates/egUnderside.js';

export const VEIL_CSS = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:4;pointer-events:none;';
export const VEIL_SCALE = 0.5;
export const VEIL_OPEN_WAIT_TICKS = 2;
export const VEIL_CUES = Object.freeze({
  close: Object.freeze([Object.freeze({ id: FIRE_CAST_ID, volume: 1.1, pitch: 0.5 }), Object.freeze({ clip: SOUND.AmbientWindMoanDeep, volume: 0.9, pitch: 0.55 })]),
  open: Object.freeze([Object.freeze({ clip: 350, volume: 0.8, pitch: 0.72 }), Object.freeze({ clip: SOUND.Burning, volume: 0.7, pitch: 0.45 })]),
});
export const VEIL_THEMES = Object.freeze({ fire: 0, brass: 1, hourIn: 2, hourBack: 3, hourHome: 4, hourCast: 5, egFall: 6, egVeil: 7, egCut: 8 });
export const VEIL_BRASS_CUES = Object.freeze({
  close: Object.freeze([Object.freeze({ clip: 107, volume: 1.0, pitch: 0.5 }), Object.freeze({ clip: SOUND.AmbientWindMoanDeep, volume: 0.9, pitch: 0.45 })]),
  open: Object.freeze([Object.freeze({ clip: 433, volume: 1.0, pitch: 0.55 }), Object.freeze({ clip: 364, volume: 0.6, pitch: 0.7 })]),
});
const themeOf = (name) => VEIL_THEMES[name] ?? VEIL_THEMES.fire;
export const VEIL_HOUR_MODE = Object.freeze({ [VEIL_THEMES.hourIn]: SD_VEIL_MODE.in, [VEIL_THEMES.hourBack]: SD_VEIL_MODE.back, [VEIL_THEMES.hourHome]: SD_VEIL_MODE.home, [VEIL_THEMES.hourCast]: SD_VEIL_MODE.cast });
export const VEIL_HOUR_SCALE = 1 / 3;
export const VEIL_HOUR_HOLD_S = Object.freeze({ [SD_VEIL_MODE.in]: 0, [SD_VEIL_MODE.back]: 0, [SD_VEIL_MODE.home]: 1.6, [SD_VEIL_MODE.cast]: 0.4 });
export const VEIL_HOUR_MEND_S = 1.2;
const chimePitch = (note) => 0.7 * 2 ** ((midiNote(note) - midiNote('C5')) / 12);
export const VEIL_HOUR_CUES = Object.freeze({
  ratchet: Object.freeze({ clip: 433, volume: 0.9, pitches: Object.freeze([0.6, 0.7, 0.8]) }),
  shut: Object.freeze([Object.freeze({ clip: 107, volume: 1.0, pitch: 0.5 })]),
  open: Object.freeze([Object.freeze({ clip: 364, volume: 0.7, pitch: 0.7 })]),
  cast: Object.freeze([Object.freeze({ clip: 107, volume: 1.0, pitch: 0.42 }), Object.freeze({ clip: 433, volume: 1.0, pitch: 0.35 })]),
  quarters: Object.freeze(HOUR_CHIME.map((c) => chimePitch(c[3]))),
  mended: Object.freeze(HOUR_CHIME_MENDED.map((c) => chimePitch(c[3]))),
  chime: 364,
});
export const VEIL_EG_MODE = Object.freeze({ [VEIL_THEMES.egFall]: EG_STAIR_MODE.fall, [VEIL_THEMES.egVeil]: EG_STAIR_MODE.veil, [VEIL_THEMES.egCut]: EG_STAIR_MODE.cut });
export const VEIL_EG_SCALE = 1 / 3;
export const VEIL_EG_HOLD_S = Object.freeze({ [EG_STAIR_MODE.fall]: EG_STAIR_VEIL.fallHold, [EG_STAIR_MODE.veil]: 0, [EG_STAIR_MODE.cut]: 0 });
export const VEIL_EG_CUES = Object.freeze({ chime: Object.freeze({ clip: 364, volume: 0.75 }), fall: Object.freeze({ clip: SOUND.AmbientWindMoanDeep, volume: 0.8, pitch: 0.42 }) });
export const VEIL_EG_LABEL_CSS = 'position:fixed;left:0;top:50%;width:100%;margin-top:-0.6em;text-align:center;z-index:4;pointer-events:none;'
  + "font:600 30px 'Cormorant', Georgia, serif;letter-spacing:0.14em;color:#e8c473;text-shadow:0 2px 0 rgba(0,0,0,0.85);display:none;";
const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';
export const VEIL_CENTRE_MAX = 0.6;
export const VEIL_AIM_MS = 300;

export function createGateVeil({ doc = globalThis.document, raf = (f) => globalThis.requestAnimationFrame(f), now = () => performance.now(), engine = defaultAudio, win = globalThis } = {}) {
  let canvas = null, pass = null, broken = false;
  let veilGl = null, unseat = null;
  let veilReady = /** @type {(() => boolean)|null} */ (null);
  let phase = 'idle', at = 0, began = 0, from = VEIL_FRONT_IN, wait = 0, ticking = false;
  /** @type {number} */ let theme = VEIL_THEMES.fire;
  let hourPass = null, hourBroken = false, centre = [0, 0], shutFor = 0, ratchets = 0, quarters = 0, reduce = false;
  let aimX = 0, aimY = 0, aimAt = -Infinity;
  const hourMode = () => VEIL_HOUR_MODE[theme];
  let egPass = null, egBroken = false, egBand = 0, egLabel = '', egChime = 1, labelEl = null;
  const egMode = () => VEIL_EG_MODE[theme];
  /** @type {null | { band: number, parts: ReturnType<typeof egUndersideParts>, under: any, failed: boolean }} */
  let fall = null;
  const fallCam = { eye: new Float32Array(3), view: new Float32Array(16), proj: new Float32Array(16) };
  function fallFree() {
    const f = fall;
    fall = null;
    try { f?.under?.destroy(); } catch { }
  }
  function fallTake() {
    if (egMode() !== EG_STAIR_MODE.fall) { fallFree(); return; }
    if (fall?.band === egBand) return;
    fallFree();
    fall = { band: egBand, parts: egUndersideParts(egBand), under: null, failed: false };
  }
  function fallSlice() {
    if (!fall || fall.under || fall.failed || !egPass) return;
    if (!fall.parts.done) { fall.parts.step(); return; }
    fall.under = egPass.upload(fall.parts);
    if (!fall.under) fall.failed = true;
  }
  const pace = () => (egMode() === undefined ? 1 : phase === 'closing' ? VEIL_CLOSE_S / EG_STAIR_VEIL.close : phase === 'opening' ? VEIL_OPEN_S / EG_STAIR_VEIL.open : 1);
  let drawnN = 0, hostCounts = false, drawnAt = 0;
  let waiters = [];
  const settle = (ok) => { const w = waiters; waiters = []; for (const f of w) f(ok); };
  const play = (clip, volume, pitch) => { try { engine.playOneShot(clip, volume, pitch); } catch { } };
  const cue = (name) => {
    if (egMode() !== undefined) { egCue(name); return; }
    const m = hourMode();
    if (m !== undefined) {
      const H = VEIL_HOUR_CUES;
      if (name === 'close') { ratchets = 1; play(H.ratchet.clip, H.ratchet.volume, H.ratchet.pitches[0]); }
      for (const c of (name === 'open' ? H.open : name === 'shut' ? H.shut : name === 'cast' ? (m === SD_VEIL_MODE.cast ? H.cast : H.shut) : [])) play(c.clip, c.volume, c.pitch);
      return;
    }
    if (name !== 'close' && name !== 'open') return;
    for (const c of (theme === VEIL_THEMES.brass ? VEIL_BRASS_CUES : VEIL_CUES)[name]) {
      try { const index = c.id != null ? engine.soundIndexForId(c.id) : c.clip; if (index >= 0) engine.playOneShot(index, c.volume, c.pitch); } catch { }
    }
  };
  const hourCues = (t) => {
    const m = hourMode(), H = VEIL_HOUR_CUES;
    if (phase === 'closing') {
      for (const want = Math.min(3, 1 + Math.floor((seconds(t) / VEIL_CLOSE_S) * 3)); ratchets < want; ratchets++) play(H.ratchet.clip, H.ratchet.volume, H.ratchet.pitches[ratchets]);
    } else if (phase === 'shut' && m !== SD_VEIL_MODE.cast && !reduce) {
      const notes = m === SD_VEIL_MODE.home ? H.mended : H.quarters;
      for (const want = sdVeilQuarters(seconds(t), m); quarters < want; quarters++) play(H.chime, 0.55, notes[quarters % notes.length]);
    }
  };
  const seconds = (t) => ((t - at) / 1000) * pace();
  function egCue(name) {
    if (name !== 'close' && name !== 'cast') return;
    play(VEIL_EG_CUES.chime.clip, VEIL_EG_CUES.chime.volume, egChime);
    if (egMode() === EG_STAIR_MODE.fall) play(VEIL_EG_CUES.fall.clip, VEIL_EG_CUES.fall.volume, VEIL_EG_CUES.fall.pitch);
  }
  function labelShow(k) {
    if (!(k > 0) || !egLabel) { if (labelEl && labelEl.style.display !== 'none') labelEl.style.display = 'none'; return; }
    if (!labelEl) {
      if (!doc?.createElement || !doc.body) return;
      labelEl = doc.createElement('div');
      labelEl.style.cssText = VEIL_EG_LABEL_CSS;
      labelEl.setAttribute?.('aria-hidden', 'true');
      doc.body.appendChild(labelEl);
    }
    if (labelEl.textContent !== egLabel) labelEl.textContent = egLabel;
    const op = Math.min(1, k).toFixed(2);
    if (labelEl.style.opacity !== op) labelEl.style.opacity = op;
    if (labelEl.style.display !== 'block') labelEl.style.display = 'block';
  }
  function egDraw(t) {
    if (!egPass && !egBroken) {
      try { egPass = new EgStairRenderer(veilGl); } catch (e) { console.warn('[eg] the stair would not build', e?.message ?? e); egBroken = true; }
    }
    if (!egPass) return false;
    const dpr = win.devicePixelRatio || 1;
    const w = Math.max(1, Math.round((win.innerWidth || 1280) * dpr * VEIL_EG_SCALE)), h = Math.max(1, Math.round((win.innerHeight || 720) * dpr * VEIL_EG_SCALE));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    if (canvas.style.imageRendering !== 'pixelated') canvas.style.imageRendering = 'pixelated';
    const v = current(t), s = (t - began) / 1000, m = egMode();
    const cam = m === EG_STAIR_MODE.fall ? egFallCamera(s, w / h, fallCam) : null;
    try { egPass.draw(w, h, s, v, { mode: m, band: egBand, cam, under: fall?.under ?? null }); } catch { }
    labelShow(v.cover);
    return true;
  }
  const current = (t) => veilAt(phase, seconds(t), from);
  function fail(e) {
    console.warn('[gate] the veil would not build', e?.message ?? e);
    broken = true;
    canvas?.remove?.();
    canvas = null; pass = null;
  }
  function begin() {
    if (broken || !doc?.createElement || !doc.body) return false;
    if (veilGl) return true;
    try {
      canvas = doc.createElement('canvas');
      canvas.style.cssText = `${VEIL_CSS}display:none;`;
      canvas.setAttribute?.('aria-hidden', 'true');
      doc.body.appendChild(canvas);
      const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: true, stencil: false });
      if (!gl) throw new Error('no WebGL2');
      veilGl = gl;
      unseat = onPageGone(() => loseGlContext(gl));
      veilReady = startPrograms(gl, GATE_VEIL_PROGRAMS);
      return true;
    } catch (e) { fail(e); return false; }
  }
  function build() {
    if (pass) return true;
    if (!begin()) return false;
    try { pass = new GateVeilRenderer(veilGl); return true; } catch (e) { fail(e); return false; }
  }
  function hourPassOf() {
    if (!hourPass && !hourBroken) {
      try { hourPass = new SdVeilRenderer(veilGl); } catch (e) { console.warn('[sd] the Hour\'s veil would not build', e?.message ?? e); hourBroken = true; }
    }
    return hourPass;
  }
  function hourLook(t, m) {
    const s = seconds(t), shut = phase === 'shut' ? s : phase === 'opening' ? shutFor : 0;
    const opening = phase === 'opening' ? Math.min(1, s / VEIL_OPEN_S) : 0;
    return {
      mode: m, centre, reduce, opening,
      shut: reduce ? 0 : shut,
      mend: m === SD_VEIL_MODE.home ? Math.min(1, shut / VEIL_HOUR_MEND_S) : 0,
      shatter: m === SD_VEIL_MODE.cast ? opening : 0,
    };
  }
  function draw(t) {
    if (egMode() !== undefined && egDraw(t)) return;
    labelShow(0);
    const dpr = win.devicePixelRatio || 1;
    const m = hourMode(), hp = m !== undefined ? hourPassOf() : null;
    const k = hp ? VEIL_HOUR_SCALE : VEIL_SCALE;
    const w = Math.max(1, Math.round((win.innerWidth || 1280) * dpr * k)), h = Math.max(1, Math.round((win.innerHeight || 720) * dpr * k));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const px = hp ? 'pixelated' : '';
    if (canvas.style.imageRendering !== px) canvas.style.imageRendering = px;
    try {
      if (hp) hp.draw(w, h, (t - began) / 1000, current(t), hourLook(t, m));
      else pass.draw(w, h, (t - began) / 1000, current(t), m !== undefined ? VEIL_THEMES.brass : theme);
    } catch { }
  }
  function kick() { if (!ticking) { ticking = true; raf(tick); } }
  function open(t, front) { shutFor = phase === 'shut' ? seconds(t) : 0; phase = 'opening'; at = t; from = front; wait = 0; cue('open'); }
  function tick() {
    ticking = false;
    const t = now();
    if (hourMode() !== undefined) hourCues(t);
    const shuts = phase === 'closing' && seconds(t) >= VEIL_CLOSE_S;
    if (!shuts) fallSlice();
    if (phase === 'closing' && seconds(t) >= VEIL_CLOSE_S) { phase = 'shut'; at = t; quarters = 0; cue('shut'); settle(true); }
    if (phase === 'shut') {
      const held = seconds(t) >= (VEIL_HOUR_HOLD_S[hourMode()] ?? VEIL_EG_HOLD_S[egMode()] ?? 0);
      if (wait > 0) {
        if (!hostCounts) drawnN++;
        if (drawnN - drawnAt >= wait && held) { wait = 0; open(t, VEIL_FRONT_IN); }
        else if (seconds(t) >= VEIL_HOLD_MAX_S) { wait = 0; open(t, VEIL_FRONT_IN); }
      } else if (seconds(t) >= VEIL_HOLD_MAX_S) open(t, VEIL_FRONT_IN);
    }
    if (phase === 'opening' && seconds(t) >= VEIL_OPEN_S) phase = 'idle';
    if (phase === 'idle') labelShow(0);
    if (phase === 'idle') fallFree();
    if (phase === 'idle' || !canvas) { if (canvas) canvas.style.display = 'none'; return; }
    draw(t);
    kick();
  }
  function show(t) { began = t; canvas.style.display = 'block'; }
  function takeLook(look, opts) {
    theme = themeOf(look);
    egBand = Math.max(0, Math.min(3, (opts?.band ?? 0) | 0)); egLabel = typeof opts?.label === 'string' ? opts.label : ''; egChime = Number(opts?.chime) > 0 ? Number(opts.chime) : 1;
    fallTake();
    const fresh = now() - aimAt < VEIL_AIM_MS && theme !== VEIL_THEMES.hourCast;
    const c = opts?.centre ?? (fresh ? [aimX, aimY] : null), x = Number.isFinite(c?.[0]) ? c[0] : 0, y = Number.isFinite(c?.[1]) ? c[1] : 0, l = Math.hypot(x, y);
    centre = l > VEIL_CENTRE_MAX ? [(x / l) * VEIL_CENTRE_MAX, (y / l) * VEIL_CENTRE_MAX] : [x, y];
    try { reduce = !!win.matchMedia?.(REDUCE_QUERY)?.matches; } catch { reduce = false; }
    ratchets = 0; quarters = 0; shutFor = 0;
  }
  return {
    get phase() { return phase; },
    get busy() { return phase !== 'idle'; },
    cover(look = 'fire', opts = undefined) {
      if (!build()) return Promise.resolve(false);
      const t = now();
      if (phase === 'idle' || phase === 'opening') takeLook(look, opts);
      if (phase === 'shut') { wait = 0; return Promise.resolve(true); }
      if (phase === 'idle' || phase === 'opening') {
        const f = phase === 'opening' ? current(t).front : VEIL_FRONT_OUT;
        const u = Math.max(0, Math.min(1, (VEIL_FRONT_OUT - f) / (VEIL_FRONT_OUT - VEIL_FRONT_IN))) ** (1 / 1.6);
        if (phase === 'idle') show(t);
        phase = 'closing'; at = t - (u * VEIL_CLOSE_S * 1000) / pace();
        cue('close');
        kick();
      }
      return new Promise((resolve) => waiters.push(resolve));
    },
    reveal() {
      const t = now();
      if (phase === 'shut') { wait = VEIL_OPEN_WAIT_TICKS; drawnAt = drawnN; kick(); }
      else if (phase === 'closing') { open(t, current(t).front); settle(false); kick(); }
    },
    flash(look = 'fire', opts = undefined) {
      if (!build()) return;
      const t = now();
      takeLook(look, opts);
      if (phase === 'idle') show(t);
      phase = 'shut'; at = t; wait = VEIL_OPEN_WAIT_TICKS; drawnAt = drawnN;
      cue('cast');
      settle(true);
      draw(t);
      kick();
    },
    aim(x, y) { if (Number.isFinite(x) && Number.isFinite(y)) { aimX = x; aimY = y; aimAt = now(); } },
    frameDrawn() { hostCounts = true; drawnN++; },
    warm() {
      if (!begin()) return false;
      void warmPrograms([{ start: () => veilReady ?? (() => true), run: () => { build(); }, need: () => !pass && !broken && !!veilGl }], { alive: () => !broken && !!veilGl });
      return true;
    },
    destroy() {
      settle(false);
      phase = 'idle';
      try { pass?.destroy(); } catch { }
      try { hourPass?.destroy(); } catch { }
      hourPass = null;
      fallFree();
      try { egPass?.destroy(); } catch { }
      egPass = null; labelEl?.remove?.(); labelEl = null;
      loseGlContext(veilGl); unseat?.();
      canvas?.remove?.();
      canvas = null; pass = null; veilGl = null; unseat = null; veilReady = null;
    },
  };
}
