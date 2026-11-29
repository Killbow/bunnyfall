// @ts-check
import { STAR_CIRCLE_AT } from '../../net/starfall/starfallLaw.js';
import { STAR_CARD_TEXT } from '../../systems/starfall/starWords.js';
import { STAR_VIOLET_CSS } from './starMapMark.js';

export const STAR_BAR_FELL_HOLD_MS = 2500;
export const STAR_BAR_FELL_FADE_MS = 800;

export function starBarModel(b, now) {
  if (!b) return null;
  const fell = Number.isFinite(b.fellAt);
  const frac = fell ? 0 : b.max > 0 ? Math.max(0, Math.min(1, b.hp / b.max)) : 1;
  const since = fell ? Math.max(0, now - b.fellAt) : 0;
  const alpha = fell ? Math.max(0, Math.min(1, 1 - (since - STAR_BAR_FELL_HOLD_MS) / STAR_BAR_FELL_FADE_MS)) : 1;
  const circle = fell ? 0 : Math.max(0, b.circle | 0);
  return {
    theme: 'star', ringCss: STAR_VIOLET_CSS,
    name: b.name, title: STAR_CARD_TEXT.master(!!b.heart), epithet: '', epithetColor: null, marksView: null, trials: '',
    frac, marks: [...STAR_CIRCLE_AT], spent: STAR_CIRCLE_AT.map((at) => frac < at),
    warded: circle > 0, fallen: fell, callout: null,
    wardedText: STAR_CARD_TEXT.warded(), fallenText: STAR_CARD_TEXT.felled(),
    wrath: null, wrathNear: false,
    fighters: b.defenders | 0, fightersLine: STAR_CARD_TEXT.defenders(b.defenders | 0),
    host: circle > 0 ? STAR_CARD_TEXT.circle(circle, !!b.her) : null,
    reckonIn: null,
    alpha: Math.round(alpha * 20) / 20, now, low: !fell && frac > 0 && frac < 0.2,
  };
}
