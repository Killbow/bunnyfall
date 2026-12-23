import { drawText, measureText } from './text.js';
import { PlayerDeathSequence, DEATH_TIME_BEFORE_RESET } from '../player/playerDeath.js';
import { playerEntity } from '../characters/playerEntity.js';
import { audio } from '../audio/audio.js';
import { cromwarkPeace } from '../world/wild/cromwark.js';
import { drawEnhancedDeath, removeEnhancedDeath } from './enhancedDeath.js';
import { EYE_HEIGHT } from '../player/motor.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { stateDeathLoss, deathGoldLoss, deathPenaltyLine } from '../player/deathPenalty.js';
import { goldPiecesOf } from '../items/inventory.js';
import { wildDeath, wildDeathLines, WILD_DEATH_HOLD_S } from '../world/wildZone.js';
import { noteFirstUse } from './tutorials.js';
import { takeDeathBlows } from './deathBlows.js';
import { t } from './textManager.js';

const HINT_TEXT = Object.freeze({
  'ENTER end   F11 load': () => t('death.hint.endLoad', 'ENTER end   F11 load'),
  'ENTER end': () => t('death.hint.end', 'ENTER end'),
  'ENTER rise   F11 load': () => t('death.hint.riseLoad', 'ENTER rise   F11 load'),
  'ENTER rise': () => t('death.hint.rise', 'ENTER rise'),
});
const hintText = (hint) => HINT_TEXT[hint]?.() ?? hint;

export const ONLINE_RESPAWN_SECONDS = 60;

const DIM = [0.5, 0.5, 0.45, 1];

export const FALL_REST_EYE = 0.25;
export const FALL_TIME = 0.75;
export const FALL_LOOK_UP = 1.3;
export const FALL_LOOK_TIME = 1.25;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
export function fallCurve(elapsed) {
  const e = Math.max(0, Number(elapsed) || 0);
  const p = clamp01(e / FALL_TIME);
  let drop = p * p;
  const after = e - FALL_TIME;
  if (after > 0 && after < 0.28) drop -= 0.07 * Math.sin((after / 0.28) * Math.PI);
  const q = clamp01(e / FALL_LOOK_TIME);
  let look = 1 - (1 - q) ** 3;
  if (after > 0 && after < 0.35) look += 0.06 * Math.sin((after / 0.35) * Math.PI);
  return { drop, look };
}
export const riseHint = (hint) => String(hint ?? '').replace(/ENTER end/, 'ENTER rise');

export class DeathScreen {
  constructor({ eyeHeight, capsuleHeight, onReset = null, entity = playerEntity, hint = 'ENTER end   F11 load', online = undefined, rises = null, penalty = true, wall = () => Date.now() } = {}) {
    noteFirstUse('death');
    this.done = false;
    this.holdsTop = true;
    this.loadsUnder = true;
    this.hint = hint;
    this.fall = true;
    this.online = online ?? isOnlinePage();
    this.rises = !this.online && !!rises?.();
    const respawns = this.online || this.rises;
    this.goldLoss = respawns && penalty !== false ? deathGoldLoss(goldPiecesOf(entity)) : 0;
    if (respawns) stateDeathLoss(this.goldLoss);
    this.goldLossLine = deathPenaltyLine(this.goldLoss);
    /** The blows that led to this death, as the Combat tab words them (deathBlows.js). */
    this.blows = takeDeathBlows();
    this.clock = 0;
    this._wall = wall;
    this._fellAt = wall();
    this.eyeHeight = Number.isFinite(eyeHeight) ? eyeHeight : EYE_HEIGHT;
    this._view = null;
    this.sequence = new PlayerDeathSequence({
      eyeHeight, capsuleHeight,
      onReset: () => {
        if (this._view) { this._view.cam.pitch = this._view.pitch; this._view = null; }
        onReset?.();
      },
      race: entity?.raceId ?? null, gender: entity?.gender ?? null,
      playSound: (clip) => audio.playOneShot(clip, 1),
    });
  }
  get drop() {
    if (!this.fall) return this.sequence.drop;
    return fallCurve(this.sequence.elapsed).drop * Math.max(0, this.eyeHeight - FALL_REST_EYE);
  }
  tiltView(cam) {
    if (!this.fall || !cam || this.sequence.reset) return;
    if (!this._view) this._view = { cam, pitch: Number(cam.pitch) || 0 };
    const { look } = fallCurve(this.sequence.elapsed);
    const from = this._view.pitch;
    cam.pitch = from + (FALL_LOOK_UP - from) * look;
  }
  tick(dt) {
    if (!this.fall && !this.online) { this.sequence.tick(dt); return; }
    this.clock += Math.max(0, Number(dt) || 0);
    if (this.online) this.clock = Math.max(this.clock, (Number(this._wall()) - this._fellAt) / 1000 || 0);
    if (this.online && this.clock >= this.holdSeconds) { this.sequence.tick(DEATH_TIME_BEFORE_RESET + 1); return; }
    const room = DEATH_TIME_BEFORE_RESET - 1e-3 - this.sequence.elapsed;
    this.sequence.tick(Math.max(0, Math.min(Number(dt) || 0, room)));
  }
  restoreView() {
    if (this._view) { this._view.cam.pitch = this._view.pitch; this._view = null; }
    removeEnhancedDeath();
  }
  get wild() { return this.online ? wildDeath() : null; }
  get holdSeconds() { return this.held ? WILD_DEATH_HOLD_S - (this.wild.served ?? 0) : ONLINE_RESPAWN_SECONDS; }
  get held() { return !!this.wild && !cromwarkPeace(this.wild.kind); }
  get respawnIn() {
    if (!this.online) return null;
    return Math.max(0, Math.ceil(this.holdSeconds - this.clock));
  }
  input(action) {
    if (action === 'confirm' && !this.held) this.sequence.tick(DEATH_TIME_BEFORE_RESET + 1);
  }
  draw(renderer, canvas, font, s) {
    const fade = this.sequence.fade;
    renderer.drawScreenQuad(null, { x: 0, y: 0, w: canvas.width, h: canvas.height }, undefined, [0.05, 0.01, 0.01, 0.35 + 0.6 * fade]);
    if (typeof document !== 'undefined') { drawEnhancedDeath(this, fade); return; }
    const died = t('death.title', 'YOU HAVE DIED');
    drawText(renderer, font, died, (canvas.width - measureText(font.fnt, died) * s) / 2, canvas.height / 2 - 10 * s, s, [0.9, 0.2, 0.15, 1]);
    const hint = this.online ? (this.held ? t('death.risingInWild', 'RISING IN {n}', { n: this.respawnIn }) : t('death.risingIn', 'RISING IN {n}   ENTER now', { n: this.respawnIn })) : hintText(this.rises ? riseHint(this.hint) : this.hint);
    drawText(renderer, font, hint, (canvas.width - measureText(font.fnt, hint) * s) / 2, canvas.height / 2 + 6 * s, s, DIM);
    let wy = canvas.height / 2 + (this.goldLoss > 0 ? 38 : 22) * s;
    const wildLines = wildDeathLines(this.wild);
    for (const l of wildLines.length ? wildLines : this.blows) {
      const up = l.toUpperCase();
      drawText(renderer, font, up, (canvas.width - measureText(font.fnt, up) * s) / 2, wy, s, [0.85, 0.35, 0.25, 1]);
      wy += 12 * s;
    }
    if (this.goldLoss > 0) {
      const loss = t('death.goldLoss', 'YOU LOSE {gold} GOLD', { gold: this.goldLoss });
      drawText(renderer, font, loss, (canvas.width - measureText(font.fnt, loss) * s) / 2, canvas.height / 2 + 22 * s, s, [0.9, 0.2, 0.15, 1]);
    }
  }
}
