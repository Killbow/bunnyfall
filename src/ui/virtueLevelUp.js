import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { STAT_KEYS_ORDER } from '../characters/chargen.js';
import { drawText, measureText } from './text.js';
import { t } from './textManager.js';
import { nativeMetrics, NATIVE_W } from './nativePanel.js';
import {
  levelingSettings, virtuePurse, canRaiseAttribute, canLowerAttribute,
  attributeOffset, commitVirtueLevelUp, virtueSpendPlan, LEVELUP_TOTAL, levelBarProgress,
} from '../characters/oblivionLeveling.js';

export const REMAINING_POINTS_ERROR = 'You must distribute all your points to continue.';
export const TAKE_ONE_BACK_HINT = 'Take a point back with - and place it elsewhere.';
export const chooseAttributesLabel = (count) => `Choose ${count} Attributes to increase`;
export const REMAINING_POINTS_LABEL = 'Virtues left';
export const remainingPointsLabel = () => t('levelup.pool.virtue', REMAINING_POINTS_LABEL);

const label = (k) => k.charAt(0).toUpperCase() + k.slice(1);

// One table read by both the draw and the hit test, so the two cannot disagree on any canvas shape.
export const ROW_TOP = 56;
export const ROW_PITCH = 12;
export const ROW_X = 40, STAT_ROW_W = 230;
export const PRESS_Y = ROW_TOP + 8 * ROW_PITCH + 4;
export const PRESS_H = 10;
export const MINUS_X = 40, PLUS_X = 80, OK_X = 120;
export const PRESS_W = 32, OK_PRESS_W = 44;

export function levelUpHitNative(vx, vy) {
  if (vy >= PRESS_Y && vy < PRESS_Y + PRESS_H) {
    if (vx >= MINUS_X && vx < MINUS_X + PRESS_W) return { press: 'minus' };
    if (vx >= PLUS_X && vx < PLUS_X + PRESS_W) return { press: 'plus' };
    if (vx >= OK_X && vx < OK_X + OK_PRESS_W) return { press: 'ok' };
    return null;
  }
  if (vy < ROW_TOP || vy >= ROW_TOP + 8 * ROW_PITCH) return null;
  if (vx < ROW_X || vx >= ROW_X + STAT_ROW_W) return null;
  return { row: Math.floor((vy - ROW_TOP) / ROW_PITCH) };
}

export class VirtueLevelUpScreen {
  constructor(entity, { settings = null, rolls = Math.random, fanfare = true } = {}) {
    // The notice plays this when the level is earned, so the host passes false when it already sounded.
    if (fanfare) audio.playOneShot(SOUND.LevelUp, 1);
    this.entity = entity;
    this.s = settings ?? levelingSettings();
    this._rolls = rolls;
    this.purse = virtuePurse(entity.stats, this.s);
    this.fullPurse = this.purse;
    this.deltas = Object.fromEntries(STAT_KEYS_ORDER.map((k) => [k, 0]));
    this.cursor = 0;
    this.done = false;
    this.refused = false;
    this.isVirtueLevelUp = true;
  }

  raise(key) {
    if (!canRaiseAttribute(key, this.entity.stats, this.deltas, this.purse, this.s)) return false;
    this.deltas[key] += 1;
    this.purse -= attributeOffset(key, this.s);
    this.refused = false;
    return true;
  }

  lower(key) {
    if (!canLowerAttribute(key, this.deltas)) return false;
    this.deltas[key] -= 1;
    this.purse += attributeOffset(key, this.s);
    this.refused = false;
    return true;
  }

  confirm() {
    if (this.purse !== 0) { this.refused = true; return false; }
    const ok = commitVirtueLevelUp(this.entity, this.deltas, this.purse, this.s, this._rolls);
    if (ok || !this.entity?.readyToLevelUp) this.done = true;
    return ok;
  }

  input(action) {
    const key = STAT_KEYS_ORDER[this.cursor];
    if (action === 'up') this.cursor = (this.cursor + 7) % 8;
    else if (action === 'down') this.cursor = (this.cursor + 1) % 8;
    else if (action === 'plus') { if (this.raise(key)) audio.playOneShot(SOUND.ButtonClick, 1); }
    else if (action === 'minus' || action === 'char:-') { if (this.lower(key)) audio.playOneShot(SOUND.ButtonClick, 1); }
    else if (action === 'confirm') this.confirm();
  }

  spendRemainingHeadless() {
    // Plans from scratch, not from the screen, because a player can spend into a corner no legal move leaves.
    const { cost, plan } = virtueSpendPlan(this.entity.stats, this.s, this.fullPurse);
    this.deltas = plan;
    this.purse = this.fullPurse - cost;
    return this.confirm();
  }

  rowMarkers(key) {
    return {
      minus: canLowerAttribute(key, this.deltas),
      plus: canRaiseAttribute(key, this.entity.stats, this.deltas, this.purse, this.s),
    };
  }

  cornered() {
    return this.purse > 0 && !STAT_KEYS_ORDER.some((k) => this.rowMarkers(k).plus);
  }

  rowText(key, selected = false) {
    const d = this.deltas[key] ?? 0;
    const { minus, plus } = this.rowMarkers(key);
    const cost = attributeOffset(key, this.s);
    // Thirteen wide, because Intelligence fills twelve and would run into a three-digit value.
    return `${selected ? '>' : ' '} ${label(key).padEnd(13)}${String(this.entity.stats[key] + d).padStart(3)}`
      + `   ${minus ? '-' : ' '} ${d > 0 ? `+${d}` : ' 0'} ${plus ? '+' : ' '}${cost > 1 ? `   (${cost} per point)` : ''}`;
  }

  // Only a click selects a row; a hover would drag the cursor to Luck on the way down to the presses.
  click(vx, vy) {
    if (this.done) return false;
    const hit = levelUpHitNative(vx, vy);
    if (!hit) return false;
    if (hit.row != null) { this.cursor = hit.row; return true; }
    const key = STAT_KEYS_ORDER[this.cursor];
    if (hit.press === 'ok') this.confirm();
    else if (hit.press === 'plus' && this.raise(key)) audio.playOneShot(SOUND.ButtonClick, 1);
    else if (hit.press === 'minus' && this.lower(key)) audio.playOneShot(SOUND.ButtonClick, 1);
    return true;
  }

  draw(renderer, canvas, font) {
    const m = nativeMetrics(canvas);
    const s = m.s;
    renderer.drawScreenQuad(null, { x: 0, y: 0, w: canvas.width, h: canvas.height },
      undefined, [0.04, 0.03, 0.02, 0.92]);
    const gold = [0.85, 0.72, 0.35, 1], white = [0.9, 0.9, 0.85, 1];
    const hot = [1, 0.95, 0.6, 1], dim = [0.5, 0.5, 0.45, 1], red = [0.85, 0.35, 0.25, 1];
    const at = (text, x, y, colour) =>
      drawText(renderer, font, text, m.ox + x * s, m.oy + y * s, s, colour);
    const centre = (text, y, colour) =>
      at(text, (NATIVE_W - measureText(font.fnt, text)) / 2, y, colour);

    centre(`LEVEL ${this.entity.pendingLevel ?? this.entity.level}!`, 16, gold);
    centre(chooseAttributesLabel(this.s.maxUpdatableAttribute), 28, white);
    centre(`${remainingPointsLabel()}: ${this.purse}`, 40, gold);

    STAT_KEYS_ORDER.forEach((k, i) => {
      at(this.rowText(k, i === this.cursor), ROW_X, ROW_TOP + i * ROW_PITCH,
        i === this.cursor ? hot : white);
    });

    const key = STAT_KEYS_ORDER[this.cursor];
    const mk = this.rowMarkers(key);
    at('[ - ]', MINUS_X, PRESS_Y, mk.minus ? white : dim);
    at('[ + ]', PLUS_X, PRESS_Y, mk.plus ? white : dim);
    at('[ OK ]', OK_X, PRESS_Y, this.purse === 0 ? hot : dim);
    at(`bar ${levelBarProgress(this.entity)}/${LEVELUP_TOTAL}`
      + `${(this.entity.levelRollUp ?? 0) > 0 ? `  (+${this.entity.levelRollUp} carried)` : ''}`,
    ROW_X, PRESS_Y + 12, dim);
    if (this.refused) {
      centre(REMAINING_POINTS_ERROR, PRESS_Y + 24, red);
      if (this.cornered()) centre(TAKE_ONE_BACK_HINT, PRESS_Y + 34, white);
    }
  }
}
