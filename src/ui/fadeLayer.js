export const DEFAULT_FADE_DURATION = 0.5;
export const FADE_STEP = 0.02;
export const FADE_BLACK = Object.freeze([0, 0, 0, 1]);
export const FADE_CLEAR = Object.freeze([0, 0, 0, 0]);

function lerpColor(a, b, t) {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
}

export class FadeBehaviour {
  constructor() {
    this.allowFade = true;
    this.fadeInProgress = false;
    this.hasTarget = true;
    this.backgroundColor = [...FADE_CLEAR];
    this.fadeTimer = 0;
    this.fadeTotalTime = 0;
    this.fadeDuration = 0;
    this.fadeStartColor = [...FADE_CLEAR];
    this.fadeEndColor = [...FADE_CLEAR];
  }

  _blocked() { return !this.hasTarget || !this.allowFade; }

  smashHUDToBlack() {
    if (this._blocked()) return;
    this.backgroundColor = [...FADE_BLACK];
  }

  fadeHUDToBlack(fadeDuration = DEFAULT_FADE_DURATION) {
    if (this._blocked()) return;
    this.fadeStartColor = [...FADE_CLEAR];
    this.fadeEndColor = [...FADE_BLACK];
    this.fadeDuration = fadeDuration;
    this.backgroundColor = [...FADE_CLEAR];
    this.fadeInProgress = true;
  }

  fadeHUDFromBlack(fadeDuration = DEFAULT_FADE_DURATION) {
    if (this._blocked()) return;
    this.fadeStartColor = [...FADE_BLACK];
    this.fadeEndColor = [...FADE_CLEAR];
    this.fadeDuration = fadeDuration;
    this.backgroundColor = [...FADE_BLACK];
    this.fadeInProgress = true;
  }

  clearFade() {
    if (this._blocked()) return;
    this.backgroundColor = [...FADE_CLEAR];
    this.fadeTimer = 0;
    this.fadeTotalTime = 0;
    this.fadeInProgress = false;
  }

  tickFade(dt) {
    if (!this.hasTarget || !this.fadeInProgress || !this.allowFade) return;
    this.fadeTimer += dt;
    if (this.fadeTimer > FADE_STEP) {
      this.fadeTotalTime += FADE_STEP;
      const progress = this.fadeTotalTime / this.fadeDuration;
      this.backgroundColor = lerpColor(this.fadeStartColor, this.fadeEndColor, progress);
      this.fadeTimer = 0;
    }
    if (this.fadeTotalTime > this.fadeDuration) {
      this.backgroundColor = [...this.fadeEndColor];
      this.fadeTimer = 0;
      this.fadeTotalTime = 0;
      this.fadeInProgress = false;
    }
  }

  draw(renderer, canvas) {
    const c = this.backgroundColor;
    if (!(c[3] > 0)) return false;
    renderer.drawScreenQuad(null, { x: 0, y: 0, w: canvas.width, h: canvas.height },
      undefined, [c[0], c[1], c[2], c[3]]);
    return true;
  }
}

export const hudFade = new FadeBehaviour();
