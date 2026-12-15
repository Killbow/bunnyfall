import { flashScale } from './screenFlashes.js';

export const FLASH_ALPHA = 0.4;
export const FLASH_FADE_SPEED = 0.7;
export const FLASH_RGB = [1, 0, 0];
export const BLEED_FLASH_ALPHA = 0.12;

export function createDamageFlash() {
  let alpha = 0;
  let fadingOut = false;
  let blow = false;
  return {
    flash() { alpha = FLASH_ALPHA; fadingOut = true; blow = true; },
    takeBlow() { const b = blow; blow = false; return b; },
    bleed() { alpha = Math.max(alpha, BLEED_FLASH_ALPHA); fadingOut = true; },
    tick(dt) {
      if (!fadingOut) return 0;
      alpha -= FLASH_FADE_SPEED * (dt > 0 ? dt : 0);
      if (alpha > 0) return alpha;
      alpha = 0; fadingOut = false;
      return 0;
    },
    draw(renderer, canvas, scale = flashScale()) {
      if (!fadingOut || !(alpha * scale > 0)) return false;
      renderer.drawScreenQuad(null, { x: 0, y: 0, w: canvas.width, h: canvas.height },
        undefined, [FLASH_RGB[0], FLASH_RGB[1], FLASH_RGB[2], alpha * scale]);
      return true;
    },
    get alpha() { return alpha; },
    get fading() { return fadingOut; },
  };
}

export const playerDamageFlash = createDamageFlash();

let _removeHealthListener = null;
export function setRemoveHealthListener(fn) { _removeHealthListener = fn; }
export function flashPlayerDamage(amount = 0) {
  playerDamageFlash.flash();
  _removeHealthListener?.(amount);
}
export function shakePlayerDamage(amount = 0) { _removeHealthListener?.(amount); }
export function flashPlayerBleed() { playerDamageFlash.bleed(); }
