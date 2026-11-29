import { loadImg, nativeMetrics, drawImg, drawRect, shadowText, NATIVE_W } from './nativePanel.js';
import { DFPalette } from '../formats/dfPalette.js';
import { localizedText as coreText, processGrammar } from './textManager.js';
import { isEnhanced } from './uiSkin.js';
import { drawEnhancedHudLabel, midTextTopPx } from './enhancedHudText.js';
import { noteFirstUse } from './tutorials.js';

export const COURT_IMG = 'CORT01I0.IMG';
export const PRISON_IMG = 'PRIS00I0.IMG';

export const PRISON_UPDATE_INTERVAL = 0.3;
export const PRISON_UPDATE_INTERVAL_FAST = 0.001;

export const DAYS_LABEL_POS = Object.freeze([156, 165]);
export const ENHANCED_PRISON_DAYS_ID = 'enhanced-prison-days';
export const DAYS_LABEL_COLOR = Object.freeze([232 / 255, 196 / 255, 76 / 255, 1]);
export const DAYS_LABEL_SHADOW = Object.freeze([48 / 255, 36 / 255, 20 / 255, 1]);

export const DAYS_UNTIL_FREEDOM = '%d days until freedom.';

export function daysUntilFreedomText(days, localizedText = null) {
  const t = localizedText?.('daysUntilFreedom') || coreText('daysUntilFreedom', DAYS_UNTIL_FREEDOM);
  return processGrammar(t.replace('%d', String(days)));
}

let _courtArt = null;
export async function preloadCourtScreenArt(deps) {
  // CORT01I0 is not palettized, so it takes the shared palette; a fresh DFPalette would draw it solid red.
  if (!_courtArt) _courtArt = { court: await loadImg(deps, COURT_IMG) };
  return _courtArt;
}
export const courtScreenArtLoaded = () => !!_courtArt;
export function _setCourtScreenArtForTests(art) { _courtArt = art; }

export class CourtScreenWindow {
  constructor() {
    noteFirstUse('crime');
    this.done = false;
    this.isChoiceWindow = true;
  }

  input() {}

  draw(renderer, canvas, font) {
    const m = nativeMetrics(canvas);
    if (_courtArt) {
      drawImg(renderer, _courtArt.court, m, Math.floor((NATIVE_W - _courtArt.court.w) / 2), 0);
    } else {
      drawRect(renderer, m, 0, 0, NATIVE_W, 200, [0.03, 0.03, 0.04, 1]);
    }
  }
}

let _art = null;
export async function preloadPrisonScreenArt(deps) {
  // PRIS00I0 writes into its palette, so it gets its own; the shared one would repaint every later texture.
  if (!_art) _art = { prison: await loadImg({ ...deps, palette: new DFPalette() }, PRISON_IMG) };
  return _art;
}
export const prisonScreenArtLoaded = () => !!_art;
export function _setPrisonScreenArtForTests(art) { _art = art; }

export class PrisonScreenWindow {
  constructor({ daysInPrison = 0, localizedText = null, onEndPrisonTime = null, speedUp = null } = {}) {
    this.daysInPrison = daysInPrison;
    this.daysInPrisonLeft = daysInPrison;
    this.label = daysUntilFreedomText(daysInPrison, localizedText);
    this.localizedText = localizedText;
    this.onEndPrisonTime = onEndPrisonTime;
    this.speedUp = speedUp;
    this.timer = 0;
    this.served = false;
    this.done = false;
    this.isChoiceWindow = true;
  }

  input() {}

  updatePrisonScreen() {
    // Decrement, then the label, then the zero test: a one-day sentence shows 1, then 0, and only 0 releases.
    this.daysInPrisonLeft--;
    this.label = daysUntilFreedomText(this.daysInPrisonLeft, this.localizedText);
    if (this.daysInPrisonLeft === 0) {
      this.served = true;
      this.onEndPrisonTime?.(this.daysInPrison);
      this.done = true;
    }
  }

  tick(dt) {
    if (this.done) return;
    const interval = this.speedUp?.() ? PRISON_UPDATE_INTERVAL_FAST : PRISON_UPDATE_INTERVAL;
    this.timer += dt;
    if (this.timer < interval) return;
    // Reset on each fire, so a long frame ticks one day, not many.
    this.timer = 0;
    this.updatePrisonScreen();
  }

  draw(renderer, canvas, font) {
    const m = nativeMetrics(canvas);
    if (_art) {
      drawImg(renderer, _art.prison, m, Math.floor((NATIVE_W - _art.prison.w) / 2), 0);
    } else {
      drawRect(renderer, m, 0, 0, NATIVE_W, 200, [0.03, 0.03, 0.04, 1]);
    }
    if (isEnhanced() && typeof document !== 'undefined') {
      const node = drawEnhancedHudLabel(ENHANCED_PRISON_DAYS_ID, { text: this.label, visible: true, top: midTextTopPx(canvas, DAYS_LABEL_POS[1]) });
      const dpr = canvas?.clientWidth > 0 ? canvas.width / canvas.clientWidth : 1;
      const px = `${Math.max(11, ((font?.fnt?.fixedHeight ?? 7) * m.s * 0.9) / dpr).toFixed(1)}px`;
      if (node && this._enhancedPx !== px) {
        this._enhancedPx = px;
        node.classList?.add('hudprison');
        node.style.setProperty('--prison-px', px);
      }
      return;
    }
    if (!font) return;
    shadowText(renderer, font, this.label, m, 0, DAYS_LABEL_POS[1], {
      color: DAYS_LABEL_COLOR, shadow: DAYS_LABEL_SHADOW, align: 'center', w: NATIVE_W,
    });
  }

  dispose() {
    // A DOM label stays painted until told, so dispose hides it.
    if (isEnhanced() && typeof document !== 'undefined') drawEnhancedHudLabel(ENHANCED_PRISON_DAYS_ID, { text: '', visible: false });
  }
}
