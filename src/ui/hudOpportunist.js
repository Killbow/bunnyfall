// @ts-check
// The short blade counters under the crosshair: seals held (shortBlades/seals.js) as diamonds out of SEALS.max, and
// afterimages held (abilities/afterimages.js) as one pip each. Shown only while either is above zero. enhancedHud.js
// builds it into the reticle and updates it every frame; the look is .hud-opp in enhancedStyle.js.
import { SEALS, sealsHeld } from '../combat/shortBlades/seals.js';
import { afterimagesLeft, STRIKE_IMAGES } from '../combat/abilities/afterimages.js';
import { t } from './textManager.js';

/** What the counters show for this player, or null when there is nothing to show. @param {object | null | undefined} entity */
export function opportunistView(entity) {
  if (!entity) return null;
  const seals = sealsHeld(entity), images = afterimagesLeft(entity);
  return seals > 0 || images > 0 ? { seals, sealMax: SEALS.max, images: Math.min(images, STRIKE_IMAGES.cap) } : null;
}

/** @param {Document} doc */
export function createOpportunistReadout(doc) {
  const make = (/** @type {string} */ tag, /** @type {string} */ cls, text = '') => {
    const n = doc.createElement(tag);
    n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  const root = make('div', 'hud-opp');
  const sealRow = make('div', 'hud-opp-row hud-opp-seals');
  const sealPips = make('span', 'hud-opp-pips');
  sealRow.append(make('span', 'hud-opp-word', t('hud.opportunist.seals', 'Seals')), sealPips);
  const imageRow = make('div', 'hud-opp-row hud-opp-images');
  const imagePips = make('span', 'hud-opp-pips');
  imageRow.append(make('span', 'hud-opp-word', t('hud.opportunist.afterimages', 'Afterimages')), imagePips);
  root.append(sealRow, imageRow);
  root.style.display = 'none';
  let shown = '';
  const pips = (/** @type {HTMLElement} */ box, /** @type {string} */ cls, /** @type {number} */ on, /** @type {number} */ of) => {
    box.replaceChildren(...Array.from({ length: of }, (_, i) => make('i', cls + (i < on ? ' on' : ''))));
  };
  return {
    el: root,
    /** @param {{ seals: number, sealMax: number, images: number } | null} view @param {boolean} [hidden] */
    update(view, hidden = false) {
      const key = hidden || !view ? '' : `${view.seals}/${view.sealMax}|${view.images}`;
      if (key === shown) return;
      shown = key;
      root.style.display = key ? '' : 'none';
      if (!key || !view) return;
      sealRow.style.display = view.seals > 0 ? '' : 'none';
      imageRow.style.display = view.images > 0 ? '' : 'none';
      pips(sealPips, 'hud-opp-seal', view.seals, view.sealMax);
      pips(imagePips, 'hud-opp-image', view.images, view.images);
      root.classList.toggle('full', view.seals >= view.sealMax);
    },
  };
}
