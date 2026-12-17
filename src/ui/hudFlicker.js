import { screenFlashes } from './screenFlashes.js';

// One low-health line (READ-03): the health bar turns, the hurt edge beats and the slow flicker starts at the same
// share of health (Daggerfall Unity starts the flicker at 0.4). The fast flicker stays for near death.
export const LOW_HEALTH_SHARE = 0.3;
export const INJURED_THRESHOLD = LOW_HEALTH_SHARE;
export const WOUNDED_THRESHOLD = 0.2;

const ALPHA_DIRECTION = Object.freeze({ None: 0, Decreasing: 1, Increasing: 2 });

const MIN_CHANCE = -0.01;
const CHANCE_STEP = 0.008;

export class HudFlicker {
  constructor(kind) {
    this.kind = kind;
    this.chanceReverseState = 0;
    this.init();
  }

  init() {
    this.isTimedOut = false;
    if (this.kind === 'fast') {
      this.alphaSpeed = 7.0;
      this.alphaLower = 0.0;
      this.alphaUpper = 0.4;
      this.redValue = 0.3984;
      this.alphaValue = this.alphaLower;
      this.reversalCount = 0;
      this.reversalCountThreshold = 7;
    } else {
      this.alphaSpeed = 0.2;
      this.alphaLower = 0.1;
      this.alphaUpper = 0.4;
      this.alphaValue = this.alphaLower;
      this.redValue = 0.0;
      this.reversalCount = 0;
      this.reversalCountThreshold = -1;
    }
    this.alphaDirection = ALPHA_DIRECTION.Increasing;
  }

  _reverse() {
    if (this.alphaDirection === ALPHA_DIRECTION.Increasing) this.alphaDirection = ALPHA_DIRECTION.Decreasing;
    else if (this.alphaDirection === ALPHA_DIRECTION.Decreasing) this.alphaDirection = ALPHA_DIRECTION.Increasing;
    if (this.reversalCount !== -1) this.reversalCount++;
  }

  _randomlyReverse(dt, rolls) {
    if (this.alphaDirection === ALPHA_DIRECTION.None) return;
    this.chanceReverseState += CHANCE_STEP * dt;
    if (rolls() < this.chanceReverseState) {
      this.chanceReverseState = MIN_CHANCE;
      this._reverse();
    }
  }

  _checkReverse(dt, rolls) {
    if ((this.alphaDirection === ALPHA_DIRECTION.Increasing && this.alphaValue >= this.alphaUpper)
      || (this.alphaDirection === ALPHA_DIRECTION.Decreasing && this.alphaValue <= this.alphaLower)) {
      this._reverse();
    } else if (this.alphaValue >= this.alphaLower && this.alphaValue <= this.alphaUpper) {
      this._randomlyReverse(dt, rolls);
    }
  }

  _setAlpha(dt, overrideValue = -1) {
    if (overrideValue !== -1) { this.alphaValue = overrideValue; return; }
    const timedOut = this.reversalCount >= this.reversalCountThreshold && this.reversalCountThreshold !== -1;
    if (timedOut || this.alphaDirection === ALPHA_DIRECTION.None) this.alphaValue = 0;
    else if (this.alphaDirection === ALPHA_DIRECTION.Decreasing) this.alphaValue -= this.alphaSpeed * dt;
    else if (this.alphaDirection === ALPHA_DIRECTION.Increasing) this.alphaValue += this.alphaSpeed * dt;
    this.alphaValue = Math.min(Math.max(this.alphaValue, 0), this.alphaUpper);
  }

  cycle(dt, rolls = Math.random) {
    if (!this.isTimedOut) {
      if (this.reversalCount >= this.reversalCountThreshold && this.reversalCountThreshold !== -1) this.isTimedOut = true;
      this._checkReverse(dt, rolls);
      this._setAlpha(dt);
    } else {
      this._setAlpha(dt, 0);
    }
  }
}

export function playerCondition(health, maxHealth) {
  if (health <= 0) return 'Dead';
  const pct = maxHealth > 0 ? health / maxHealth : 0;
  if (pct < WOUNDED_THRESHOLD) return 'Wounded';
  if (pct < INJURED_THRESHOLD) return 'Injured';
  return 'Normal';
}

export class HudFlickerController {
  constructor() {
    this.fast = new HudFlicker('fast');
    this.slow = new HudFlicker('slow');
    this.backColor = [0, 0, 0, 0];
  }

  /**
   * @param {{health:number, maxHealth:number, healthLost:number, dt:number, enabled?:boolean, fadeInProgress?:boolean, parentAlpha?:number, rolls?:Function}} f
   * @returns {number[]|null}
   */
  nextCycle({ health, maxHealth, healthLost = 0, dt, enabled = true, fadeInProgress = false, parentAlpha = 0, rolls = Math.random, flashes = screenFlashes() }) {
    if (!enabled || flashes === 'off' || fadeInProgress || parentAlpha > 0.9) return null;
    // Reduced (READ-03): the fast flicker (about 8.8 Hz) never runs; low health shows the slow one alone.
    if (flashes === 'reduced') {
      const c = playerCondition(health, maxHealth);
      if (c === 'Dead') return null;
      if (c === 'Normal') { this.backColor = [0, 0, 0, 0]; return this.backColor; }
      this.slow.isTimedOut = false;
      this.slow.cycle(dt, rolls);
      this.backColor = [this.slow.redValue, 0, 0, this.slow.alphaValue];
      return this.backColor;
    }
    const condition = playerCondition(health, maxHealth);
    if (healthLost > 0 && this.fast.isTimedOut) this.fast.init();
    if (-healthLost > 0 && condition !== 'Wounded') this.slow.isTimedOut = true;
    let backColor;
    switch (condition) {
      case 'Injured':
        this.fast.cycle(dt, rolls);
        backColor = [this.fast.redValue, 0, 0, this.fast.alphaValue];
        break;
      case 'Wounded':
        this.fast.cycle(dt, rolls);
        this.slow.isTimedOut = !this.fast.isTimedOut;
        this.slow.cycle(dt, rolls);
        backColor = this.fast.isTimedOut
          ? [this.slow.redValue, 0, 0, this.slow.alphaValue]
          : [this.fast.redValue, 0, 0, this.fast.alphaValue];
        break;
      default:
        backColor = [0, 0, 0, 0];
        break;
    }
    if (condition !== 'Dead' && !sameColor(backColor, this.backColor)) this.backColor = backColor;
    return condition === 'Dead' ? null : this.backColor;
  }
}

const sameColor = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
