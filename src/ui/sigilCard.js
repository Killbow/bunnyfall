// @ts-check
import { t } from './textManager.js';
import { sigilView, sigilProgressText } from '../items/sigil.js';
import { setIdOf, setsSleep } from '../items/sigilSets.js';
import { SIGIL_RUNE_SVG } from './sigilRune.js';

export { SIGIL_RUNE_SVG, SIGIL_RUNE_TILE_SVG, SIGIL_RUNE_TILE_URL } from './sigilRune.js';

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const pctText = (p) => (Number.isInteger(p) ? `${p}` : p.toFixed(1));

/**
 * @param {any} item
 * @param {{ full?: boolean }} [opts]
 */
export function sigilCard(item, { full = false } = {}) {
  const v0 = sigilView(item);
  if (!v0 || typeof document === 'undefined') return null;
  const setPiece = !!setIdOf(item);
  // In a duel the sigil of a set armor sleeps with its set; the card of a set weapon is left as it is.
  const duel = setPiece && !v0.blow && setsSleep() === 'duel';
  const v = duel ? { ...v0, dormant: true, held: false, name: 'Asleep', stages: v0.stages.map((st) => ({ ...st, awake: false })) } : v0;
  const box = el('section', full ? 'sigilbox' : 'sigilbox compact');
  box.dataset.stage = v.dormant ? 'dormant' : String(v.stage);
  box.setAttribute('aria-label', `Sigil, ${v.name}`);
  const head = el('div', 'sigil-head');
  const rune = el('span', 'sigil-rune');
  rune.innerHTML = SIGIL_RUNE_SVG;
  rune.setAttribute('aria-hidden', 'true');
  const title = el('span', 'sigil-title');
  title.append(el('span', 'sigil-word', t('sigil.card.sigil', 'Sigil')), el('span', 'sigil-stage', v.name));
  head.append(rune, title);
  box.append(head);
  if (!full) return compactSigil(box, head, v, setPiece);
  box.append(el('p', 'sigil-effect', !v.blow
    ? (!setPiece ? t('sigil.card.noSet', 'A sigil with no set')
      : duel ? t('sigil.card.setDuel', 'A set\'s sigil: inactive in a duel')
        : v.dormant ? t('sigil.card.setOnline', 'A set\'s sigil: works online only') : t('sigil.card.setGrows', 'A set\'s sigil: the set grows with its lowest piece'))
    : v.dormant
      ? `Works online only: +${v.full}% damage at Ascendant`
      : `+${pctText(v.pct)}% damage now · +${v.full}% at Ascendant`));
  const gems = el('div', 'sigil-stages');
  gems.setAttribute('role', 'list');
  for (const st of v.stages) {
    const g = el('span', `sigil-gem${st.grown ? ' grown' : ''}${st.awake ? ' awake' : ''}`);
    g.setAttribute('role', 'listitem');
    g.title = st.name + (st.awake ? '' : st.grown ? t('sigil.card.limited', ' (limited by your Renown)') : '');
    gems.append(g);
  }
  box.append(gems);
  const meter = el('div', 'sigil-meter');
  meter.setAttribute('role', 'progressbar');
  meter.setAttribute('aria-valuemin', '0');
  meter.setAttribute('aria-valuemax', '100');
  meter.setAttribute('aria-valuenow', String(Math.round(v.frac * 100)));
  meter.setAttribute('aria-label', t('sigil.card.growth', 'Sigil growth'));
  const fill = el('i', 'sigil-fill');
  fill.style.width = `${(v.frac * 100).toFixed(1)}%`;
  meter.append(fill);
  const prog = el('p', 'sigil-progress');
  prog.append(el('span', null, sigilProgressText(v)));
  if (v.party > 1) prog.append(el('span', 'sigil-party', `won in a fight of ${v.party}`));
  box.append(meter, prog);
  if (v.held) box.append(el('p', 'sigil-note', `Your Renown limits it to ${v.name}. ${v.stages[v.stage + 1].name} at Renown ${v.unlock}`));
  else if (!v.dormant && v.xp === 0) box.append(el('p', 'sigil-note', v.blow ? t('sigil.card.growsWeapon', 'It grows as you earn Renown with this weapon.') : t('sigil.card.growsWorn', 'It grows as you earn Renown wearing it.')));
  return box;
}

function compactSigil(box, head, v, setPiece) {
  const prog = el('span', 'sigil-progress', v.to == null ? t('sigil.card.fullyGrown', 'Fully grown') : `${v.xp.toLocaleString('en-US')}/${v.to.toLocaleString('en-US')}`);
  prog.title = sigilProgressText(v);
  head.append(prog);
  const bar = el('div', 'sigil-stages');
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  bar.setAttribute('aria-valuenow', String(Math.round(v.frac * 100)));
  bar.setAttribute('aria-label', t('sigil.card.growth', 'Sigil growth'));
  v.stages.forEach((st, i) => {
    const next = i === v.rank + 1;
    const g = el('span', `sigil-gem${st.grown ? ' grown' : ''}${st.awake ? ' awake' : ''}${next ? ' next' : ''}`);
    // The sheet reads the property; a headless host has no style door, so the fill rides data-fill too.
    if (next) { const fill = `${(v.frac * 100).toFixed(1)}%`; g.dataset.fill = fill; g.style?.setProperty?.('--fill', fill); }
    g.title = st.name + (st.awake ? '' : st.grown ? t('sigil.card.limited', ' (limited by your Renown)') : '');
    bar.append(g);
  });
  box.append(bar);
  if (v.blow) box.append(el('p', 'sigil-effect', v.dormant ? `Works online: up to +${v.full}% damage` : `+${pctText(v.pct)}% damage (up to +${v.full}%)`));
  else if (!setPiece) box.append(el('p', 'sigil-effect', t('sigil.card.noSet', 'A sigil with no set')));
  if (v.held) box.append(el('p', 'sigil-note', `Renown limit: ${v.stages[v.stage + 1].name} at Renown ${v.unlock}`));
  return box;
}
