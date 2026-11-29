// @ts-check
import { t } from './textManager.js';
import { techniqueCardView } from '../items/lootRarity.js';
import { sigilDueling } from '../items/sigil.js';
import { TECHNIQUE_GLYPH_SVG } from './techniqueGlyph.js';

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const pct = (x) => `${Math.round(x * 100)}%`;
export const TECH_HOW = Object.freeze({ aims: 'hold to aim', press: 'press' });
export const TECH_UNBOUND = 'no key bound';
export const TECH_DUEL_NOTE = "Doesn't work in a duel or against players.";

/**
 * @param {any} item
 * @param {{ full?: boolean, keyWord?: string }} [opts]
 */
export function techniqueCard(item, { full = false, keyWord = '' } = {}) {
  const v = techniqueCardView(item);
  if (!v || typeof document === 'undefined') return null;
  const asleep = sigilDueling();
  const box = el('section', full ? 'techbox' : 'techbox compact');
  box.dataset.state = asleep ? 'asleep' : 'ready';
  box.dataset.technique = v.id;
  box.setAttribute('aria-label', `Technique, ${v.name}`);
  const head = el('div', 'tech-head');
  const glyph = el('span', 'tech-glyph');
  glyph.innerHTML = TECHNIQUE_GLYPH_SVG;
  glyph.setAttribute('aria-hidden', 'true');
  const roll = el('span', 'tech-roll', `+${v.value}%`);
  if (v.band) { roll.append(el('span', 'tech-band', ` [${v.band[0]}-${v.band[1]}]`)); roll.title = `Rolled in ${v.band[0]}-${v.band[1]}`; }
  if (full) head.append(glyph, el('span', 'tech-word', t('tech.card.word', 'Technique')), roll, el('span', 'tech-name', v.name));
  else head.append(glyph, el('span', 'tech-name', v.name), roll);
  box.append(head);
  box.append(el('p', 'tech-effect', v.what));
  const foot = el('div', 'tech-foot');
  const key = el('span', keyWord ? 'tech-key' : 'tech-key unbound', keyWord || TECH_UNBOUND);
  const how = el('span', 'tech-how', v.aims ? TECH_HOW.aims : TECH_HOW.press);
  const cost = el('span', 'tech-cost', `${v.fatigue} fatigue`);
  const every = el('span', 'tech-every', `${v.cooldown}s`);
  every.title = `Ready again ${v.cooldown} seconds after a use`;
  const price = el('span', 'tech-price');
  price.append(cost, every);
  foot.append(key, how, price);
  box.append(foot);
  if (full) {
    box.append(el('p', 'tech-power', `+${v.value}% rolled${v.band ? ` (${v.band[0]}-${v.band[1]})` : ''} on its ${pct(v.base)} base hit: ${pct(v.mult)} of a normal hit.`));
    box.append(el('p', 'tech-press', !keyWord
      ? t('tech.card.bindHint', 'Bind Weapon technique in Controls to use it.')
      : v.aims ? `Hold ${keyWord} to aim and release to strike. Tap it to strike where you're looking.` : `Press ${keyWord} to strike.`));
  }
  if (asleep) box.append(el('p', 'tech-note', TECH_DUEL_NOTE));
  return box;
}
