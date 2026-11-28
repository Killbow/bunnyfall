// @ts-check
import { SERPENT_PHASE_AT } from '../net/serpentBrain.js';
import { serpentClock } from '../net/serpentLaw.js';
import { t } from './textManager.js';

export const SERPENT_CALL_CSS = Object.freeze({
  lash: '#ff8a4c', ram: '#ff6a3c', breach: '#ff9c5a', spit: '#9cf06a', coil: '#c69cff', roar: '#ffb46a', cry: '#8fe3cf', mael: '#7fd4ff',
});
export const SERPENT_RING_CSS = '#8fe3cf';
export const STUN_CSS = '#fff2a6';
export const SERPENT_BAR_TEXT = Object.freeze({
  ships: (n) => (n === 1 ? t('serpent.bar.shipsOne', '1 ship fighting it') : t('serpent.bar.shipsMany', '{n} ships fighting it', { n })),
  sounds: (left) => `It dives in ${left}`,
  stunned: (s) => `Stunned. Strike its head! ${s}s`,
  coil: (h, m, mine) => (mine ? `Its coils hold YOUR ship: ${h} / ${m}` : `Break the coil: ${h} / ${m}`),
  phase: (n, name) => `${['I', 'II', 'III'][n - 1] ?? n} - ${name}`,
});
export const SOUND_WARN_MS = 5 * 60 * 1000;
export const SOUND_NEAR_MS = 60 * 1000;
export const SERPENT_FELL_HOLD_MS = 1500;
export const SERPENT_FELL_FADE_MS = 600;

/**
 * @param {any} b
 * @param {number} now
 */
export function serpentBarModel(b, now = b?.now ?? 0) {
  if (!b) return null;
  const frac = b.fell ? 0 : b.max > 0 ? Math.max(0, Math.min(1, b.hp / b.max)) : 1;
  let callout = null;
  if (!b.fell && !b.gone && b.stunned) callout = { text: SERPENT_BAR_TEXT.stunned(Math.ceil(b.stunLeft / 1000)), color: STUN_CSS, t: null, dagon: false, move: false };
  else if (!b.fell && !b.gone && b.atk) callout = { text: b.atk.name, color: SERPENT_CALL_CSS[b.atk.key] ?? SERPENT_RING_CSS, t: b.atk.t, dagon: b.atk.key === 'cry' || b.atk.key === 'mael', move: !!b.atk.aimed };
  const since = b.fell ? Math.max(0, now - b.fell.at) : 0;
  const alpha = b.gone ? 0 : b.fell ? Math.max(0, Math.min(1, 1 - (since - SERPENT_FELL_HOLD_MS) / SERPENT_FELL_FADE_MS)) : 1;
  const soundIn = Number.isFinite(b.soundIn) ? b.soundIn : Infinity;
  return {
    theme: 'sea', ringCss: SERPENT_RING_CSS,
    name: b.name, title: b.title, epithet: '', epithetColor: null, marksView: null, trials: '',
    frac, marks: [...SERPENT_PHASE_AT], phase: b.phase, spent: SERPENT_PHASE_AT.map((_, i) => b.phase > i + 1),
    warded: !b.fell && !!b.warded, fallen: !!b.fell, callout,
    wrath: !b.fell && soundIn <= SOUND_WARN_MS ? SERPENT_BAR_TEXT.sounds(serpentClock(soundIn)) : null,
    wrathNear: !b.fell && soundIn <= SOUND_NEAR_MS,
    fighters: b.fighters | 0, fightersLine: SERPENT_BAR_TEXT.ships(b.fighters | 0),
    host: b.fell ? null : SERPENT_BAR_TEXT.phase(b.phase, b.phaseName),
    reckonIn: b.coil ? SERPENT_BAR_TEXT.coil(b.coil.h, b.coil.m, b.coil.mine) : null,
    alpha: Math.round(alpha * 20) / 20, now, low: !b.fell && frac > 0 && frac < 0.2,
  };
}
