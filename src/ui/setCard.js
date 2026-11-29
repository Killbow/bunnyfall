// @ts-check
import { setCardView, setSleepText, wornSets, wornSetPieces, setIdOf, setById, SET_PLACES, catchUpText } from '../items/sigilSets.js';
import { SIGIL_STAGES } from '../items/sigil.js';
import { sigilRuneTileUrl } from './sigilRune.js';
import { noteFirstUse } from './tutorials.js';
import { t } from './textManager.js';

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (hex, to, t) => `#${rgbOf(hex).map((c, i) => Math.round(c + (to[i] - c) * t).toString(16).padStart(2, '0')).join('')}`;
export function setShades(colour) {
  const c = /^#[0-9a-f]{6}$/i.test(String(colour)) ? String(colour).toLowerCase() : '#b9ab93';
  return { '--set': c, '--set-hi': mix(c, [255, 255, 255], 0.45), '--set-lo': mix(c, [0, 0, 0], 0.55), '--set-rgb': rgbOf(c).join(',') };
}
/** @param {any} node @param {string} colour */
const dress = (node, colour) => { for (const [k, v] of Object.entries(setShades(colour))) node.style?.setProperty?.(k, v); return node; };
export function markSetFrame(node, item) {
  const set = setById(setIdOf(item));
  if (set) { node.dataset.set = set.id; node.style?.setProperty?.('--set-rune', sigilRuneTileUrl(set.colour)); }
  else { delete node.dataset.set; node.style?.removeProperty?.('--set-rune'); }
  return node;
}
export const SET_PLACE_WORDS = Object.freeze(['Head', 'Right arm', 'Left arm', 'Chest', 'Hands', 'Legs', 'Feet', 'Shield', 'Weapon']);

export function setStageText(v, nameOf = (it) => String(it?.name ?? 'piece'), { compact = false } = {}) {
  if (!v) return '';
  if (v.stage >= 0) {
    const next = SIGIL_STAGES[v.stage + 1]?.name;
    const at = compact ? '' : `${v.stageName} · `;
    if (!next) return compact ? '' : v.stageName;
    const piece = v.heldPiece ? `grow your ${nameOf(v.heldPiece)}${v.catchUp ? ` (${catchUpText(v.catchUp, next)})` : ''}` : null;
    if (piece && v.renownNext) return `${at}${next}: ${piece}, reach Renown ${v.renownNext}`;
    if (piece) return `${at}${next}: ${piece}`;
    if (v.renownNext) return `${at}${next} at Renown ${v.renownNext}`;
    return compact ? '' : v.stageName;
  }
  const sleep = setSleepText(v.sleep);
  if (sleep) return `Inactive · ${sleep}`;
  return v.count ? '' : t('set.card.wearTwo', 'Wear 2 pieces to activate it');
}

/**
 * @param {any} item
 * @param {any} wearer
 * @param {(it: any) => string} [nameOf]
 * @param {{ full?: boolean }} [opts]
 */
export function setCard(item, wearer, nameOf = undefined, { full = false } = {}) {
  const v = setCardView(item, wearer);
  if (!v || typeof document === 'undefined') return null;
  noteFirstUse('sigil-sets');
  const box = el('section', full ? 'setbox' : 'setbox compact');
  box.dataset.set = v.id;
  box.dataset.stage = v.stage < 0 ? 'asleep' : String(v.stage);
  dress(box, v.colour);
  box.setAttribute('aria-label', `${v.name}, ${v.count} of ${v.of} worn`);
  const head = el('div', 'set-head');
  head.append(el('span', 'set-name', v.name), el('span', 'set-count', full || v.stage < 0 ? `${v.count}/${v.of}` : `${v.count}/${v.of} · ${v.stageName}`));
  box.append(head);
  if (full) box.append(el('p', 'set-role', `${v.prince} · ${v.role}${v.aetheric ? ' · Aetheric' : ''}`));
  const places = el('div', 'set-places');
  places.setAttribute('role', 'list');
  v.places.forEach((on, i) => {
    const p = el('span', `set-place${on ? ' on' : ''}`);
    p.setAttribute('role', 'listitem');
    p.title = `${SET_PLACE_WORDS[i] ?? SET_PLACES[i]}${on ? ' - worn' : ''}`;
    places.append(p);
  });
  box.append(places);
  const stage = setStageText(v, nameOf, { compact: !full });
  if (stage) box.append(el('p', 'set-stage', stage));
  for (const t of v.tiers) {
    const row = el('div', `set-tier${t.awake ? ' awake' : ''}`);
    row.append(el('span', 'set-at', String(t.at)));
    const body = el('div', 'set-tier-body');
    body.append(el('span', 'set-tier-name', t.name));
    if (!full && t.recover != null) { const tag = el('span', 'set-tier-every', `${t.recover}s`); tag.title = `Recovers in ${t.recover} s`; body.append(tag); }
    body.append(el('span', 'set-tier-text', full ? t.text : t.brief));
    row.append(body);
    const whole = full ? '' : t.text;
    const top = t.full !== t.text ? `At Ascendant: ${t.full}` : '';
    if (whole || top) row.title = [whole, top].filter(Boolean).join('\n');
    box.append(row);
  }
  return box;
}

/**
 * @param {any} wearer
 * @param {{ onPick?: ((item: any) => void) | null }} [opts]
 */
export function setStrip(wearer, { onPick = null } = {}) {
  if (typeof document === 'undefined') return null;
  const sets = wornSets(wearer);
  if (!sets.length) return null;
  const pieces = wornSetPieces(wearer);
  const strip = el('div', 'setstrip');
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', t('set.card.worn', 'Sets worn'));
  for (const st of sets) {
    const b = el('button', 'setline');
    b.setAttribute('type', 'button');
    b.dataset.set = st.id;
    dress(b, st.set.colour);
    b.append(el('span', 'setline-name', st.set.name), el('span', 'setline-count', `${st.count}/${SET_PLACES.length}`));
    const pips = el('span', 'setline-pips');
    for (const t of st.tiers) pips.append(el('i', t.awake ? 'on' : null));
    b.append(pips, el('span', 'setline-stage', st.stage < 0 ? t('set.card.asleep', 'Asleep') : st.stageName));
    b.title = st.tiers.map((t) => `${t.at}: ${t.name}${t.awake ? '' : ' (inactive)'}`).join('\n');
    const first = pieces.get(st.id)?.[0] ?? null;
    if (onPick && first) b.onclick = (e) => { e.stopPropagation(); onPick(first); };
    strip.append(b);
  }
  return strip;
}
