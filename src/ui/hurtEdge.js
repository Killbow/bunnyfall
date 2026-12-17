// @ts-check
// HURT EDGE (FEEL1): two screen layers for combat/combatFeel.js. A blow taken lights the screen's
// edge on the side it came from, so the player knows where to turn. Below LOW_SHARE of full health the edges pulse with
// a heartbeat that quickens as health drops, and a soft heartbeat plays. Both are DOM layers that ignore the pointer;
// drawHud (ui/hud.js) steps them once a frame and hides them under any window.
import { audio } from '../audio/audio.js';
import { enhancedSoundsOn } from '../audio/enhancedSounds.js';
import { flashScale, motionHeld } from './screenFlashes.js';
import { LOW_HEALTH_SHARE } from './hudFlicker.js';

export const HURT_EDGE = Object.freeze({
  FLASH_S: 0.75, FLASH_ALPHA: 0.85,
  LOW_SHARE: LOW_HEALTH_SHARE, LOW_ALPHA: 0.9,
  /** Beats a minute at LOW_SHARE and near death. */
  BPM_LOW: 64, BPM_DEATH: 118,
  BEAT_LEVEL: 0.34,
});

/** @type {{ root: HTMLElement, edge: HTMLElement, low: HTMLElement } | null} */
let _el = null;
let _flashAt = -Infinity, _flashBearing = /** @type {number|null} */ (null), _flashK = 0;
let _beatClock = 0, _lowK = 0, _gate = () => true;

const nowS = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;

/** The switch the layers obey (combatFeelOn), handed in so this file imports no combat code. @param {() => boolean} fn */
export function setHurtEdgeGate(fn) { _gate = typeof fn === 'function' ? fn : () => true; }

function layers() {
  if (_el || typeof document === 'undefined' || !document.body) return _el;
  document.getElementById('hurt-edge')?.remove();   // a dev reload of this file leaves the old layers behind
  const root = document.createElement('div');
  root.id = 'hurt-edge';
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;display:none';
  const layer = () => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;opacity:0'; root.appendChild(d); return d; };
  const low = layer();
  low.style.background = 'radial-gradient(ellipse at center, rgba(110,0,0,0) 45%, rgba(110,0,0,0.6) 78%, rgba(50,0,0,0.95) 100%)';
  const edge = layer();
  document.body.appendChild(root);
  _el = { root, edge, low };
  return _el;
}

/** Light the edge a blow came from. @param {number|null} bearing radians, 0 ahead, +PI/2 right; null lights every edge. @param {number} k 0..1 */
export function hurtEdgeFlash(bearing, k = 1) {
  _flashAt = nowS(); _flashBearing = bearing; _flashK = Math.max(0, Math.min(1, k));
  const el = layers();
  if (!el) return;
  if (bearing == null) {
    el.edge.style.background = 'radial-gradient(ellipse at center, rgba(160,0,0,0) 55%, rgba(170,10,0,0.8) 100%)';
    return;
  }
  // A point beyond the screen on the blow's side; ahead is the top edge, behind the bottom.
  const x = 50 + 66 * Math.sin(bearing), y = 50 - 66 * Math.cos(bearing);
  el.edge.style.background = `radial-gradient(circle 62vmin at ${x.toFixed(1)}% ${y.toFixed(1)}%, rgba(200,16,0,0.95) 0%, rgba(170,10,0,0.6) 40%, rgba(140,0,0,0) 100%)`;
}

/** The heartbeat's strength now: 0 at LOW_SHARE and above, 1 near death. @param {number} health @param {number} maxHealth */
export function lowHealthK(health, maxHealth) {
  if (!(maxHealth > 0) || !(health > 0)) return 0;
  const share = health / maxHealth;
  return share >= HURT_EDGE.LOW_SHARE ? 0 : 1 - share / HURT_EDGE.LOW_SHARE;
}

/** A beat's pulse at phase p in 0..1: two quick swells (lub-dub) and a rest. @param {number} p */
export function beatPulse(p) {
  const swell = (c, w) => Math.exp(-(((p - c) / w) ** 2));
  return Math.min(1, swell(0.06, 0.05) + 0.7 * swell(0.24, 0.05));
}

function thump(at, level) {
  const c = audio.ctx;
  const bus = audio._out?.();
  if (!c || !bus) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(62, at); o.frequency.exponentialRampToValueAtTime(38, at + 0.14);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(level, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
  o.connect(g); g.connect(bus);
  o.start(at); o.stop(at + 0.18);
  o.onended = () => { try { o.disconnect(); g.disconnect(); } catch { } };
}

function beatSound(k) {
  const c = audio.ctx;
  if (!c || c.state !== 'running' || !audio.enabled || !enhancedSoundsOn()) return;
  const level = HURT_EDGE.BEAT_LEVEL * (0.45 + 0.55 * k), t = c.currentTime + 0.01;
  thump(t, level); thump(t + 0.19, level * 0.7);
}

/**
 * Step the layers once a frame. A zero dt (a window open, a paused game) holds the beat.
 * @param {{ health: number, maxHealth: number }} cur @param {number} dt @param {boolean} shown
 */
export function hurtEdgeFrame(cur, dt, shown) {
  const on = _gate();
  const el = on ? layers() : _el;
  if (!el) return;
  if (!on || !shown) { el.root.style.display = 'none'; _beatClock = 0; return; }
  el.root.style.display = '';
  const flash = edgeFlashOpacity(nowS() - _flashAt, _flashK, flashScale());
  el.edge.style.opacity = flash > 0.005 ? flash.toFixed(3) : '0';
  _lowK = lowHealthK(cur?.health, cur?.maxHealth);
  if (!(_lowK > 0)) { el.low.style.opacity = '0'; _beatClock = 0; return; }
  const bpm = HURT_EDGE.BPM_LOW + (HURT_EDGE.BPM_DEATH - HURT_EDGE.BPM_LOW) * _lowK;
  const before = _beatClock;
  _beatClock += (dt > 0 ? dt : 0) * bpm / 60;
  if (dt > 0 && Math.floor(_beatClock) !== Math.floor(before)) beatSound(_lowK);
  el.low.style.opacity = lowLayerOpacity(_lowK, beatPulse(_beatClock - Math.floor(_beatClock)), motionHeld()).toFixed(3);
}

/** The blow's edge `age` seconds after it, at strength k, times the Screen flashes scale. */
export function edgeFlashOpacity(age, k, scale = 1) {
  if (!(age >= 0 && age < HURT_EDGE.FLASH_S)) return 0;
  return (1 - age / HURT_EDGE.FLASH_S) ** 1.6 * HURT_EDGE.FLASH_ALPHA * (0.45 + 0.55 * k) * scale;
}

/** The low-health layer; with motion held (Reduced motion) it stays at the beat's mean instead of pulsing. */
export function lowLayerOpacity(lowK, pulse, held = false) {
  return HURT_EDGE.LOW_ALPHA * (0.35 + 0.65 * lowK) * (held ? 0.7 : 0.55 + 0.45 * pulse);
}

export const hurtEdgeState = () => ({ flashBearing: _flashBearing, lowK: _lowK, beat: _beatClock });
