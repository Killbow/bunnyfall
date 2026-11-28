import { skillsImprovable } from './levelNotice.js';
import { firmamentBook } from '../net/firmament/firmamentBook.js';
import { pointsLeft } from '../net/firmament/firmamentLaw.js';
import { hudRenown } from './hudRenown.js';
import { bindHudTips, hideHudTip, hudTipShowing } from './hudTip.js';
import { hudArranging } from './hudLayout.js';
import { t } from './textManager.js';

export const ASK_EVERY_MS = 15_000;

export const FIRM_PAGE = 'firmament';

let _pauseAt = null;
export function setHudPauseAt(fn) { _pauseAt = typeof fn === 'function' ? fn : null; }

export const ADV_WORDS = Object.freeze({
  skillTitle: 'Skills ready',
  skillLine: (n) => t('hud.adv.skillLine', '{n, plural, one {One skill has} other {{n} skills have}} earned a rise. Rest or travel to raise {n, plural, one {it} other {them}}.', { n }),
  starsTitle: 'Firmament stars',
  starsLine: (stars, craft) => {
    const parts = [];
    if (stars > 0) parts.push(`${stars} ${stars === 1 ? 'star' : 'stars'}`);
    if (craft > 0) parts.push(`${craft} craft ${craft === 1 ? 'point' : 'points'}`);
    return `You have ${parts.join(' and ')} not yet placed in your Firmament.`;
  },
  starsGo: 'Click to open your Firmament.',
  starsNoDoor: 'Open it from the Growth tab of the pause menu.',
});

export function unplacedStars(state) {
  if (!state || state.open !== true) return null;
  const keys = state.sending?.keys ?? state.tree?.keys ?? [];
  const left = pointsLeft(keys, Number(state.stars) || 0, Number(state.craft) || 0);
  return { stars: Math.max(0, left.stars | 0), craft: Math.max(0, left.craft | 0) };
}

let _askedAt = -Infinity;
let _askedLevel = null;
export function askBookWhenDue(book, level, now) {
  if (!book || typeof book.read !== 'function' || book.state?.sending) return false;
  if (now - _askedAt < ASK_EVERY_MS) return false;
  const unread = book.state?.open == null && _askedLevel == null;
  const rose = level != null && _askedLevel != null && level > _askedLevel;
  if (!unread && !rose) { if (_askedLevel == null && level != null) _askedLevel = level; return false; }
  _askedAt = now;
  _askedLevel = level ?? _askedLevel ?? 0;
  try { book.read()?.catch?.(() => {}); } catch { }
  return true;
}
export function _resetAdvanceForTests() { _askedAt = -Infinity; _askedLevel = null; }

export function bindAdvanceTiles(parts) {
  const { skill, firm } = parts;
  parts.stars = null; parts.skills = 0;
  for (const t of [skill, firm]) {
    t.cell.addEventListener?.('mousedown', (e) => { if (!hudArranging()) e.stopPropagation(); });
    t.cell.addEventListener?.('mouseup', (e) => { if (!hudArranging()) e.stopPropagation(); });
  }
  firm.cell.addEventListener?.('click', (e) => {
    if (hudArranging() || !_pauseAt) return;
    e.stopPropagation();
    hideHudTip();
    try { _pauseAt(FIRM_PAGE); } catch { }
  });
  const tipOf = (target) => {
    if (hudArranging()) return null;
    if (skill.cell.contains(target) && parts.skills > 0) {
      return { node: skill.cell, key: 'adv:skill', tip: { title: ADV_WORDS.skillTitle, meta: 'Skills', lines: [ADV_WORDS.skillLine(parts.skills)] } };
    }
    if (firm.cell.contains(target) && parts.stars) {
      return { node: firm.cell, key: 'adv:firm', tip: { title: ADV_WORDS.starsTitle, meta: 'Firmament',
        lines: [ADV_WORDS.starsLine(parts.stars.stars, parts.stars.craft)], foot: _pauseAt ? ADV_WORDS.starsGo : ADV_WORDS.starsNoDoor } };
    }
    return null;
  };
  bindHudTips(skill.cell, tipOf);
  bindHudTips(firm.cell, tipOf);
  return parts;
}

export const ADV_GAP = 10;
export function advanceReach(row, bar, scale = 1) {
  const k = scale > 0 ? scale : 1;
  if (!row || !bar || !(bar.width > 0)) return { left: ADV_GAP, right: ADV_GAP };
  return {
    left: Math.max(ADV_GAP, Math.ceil((row.left - bar.left) / k) + ADV_GAP),
    right: Math.max(ADV_GAP, Math.ceil((bar.right - row.right) / k) + ADV_GAP),
  };
}
const MEASURE_EVERY = 20;
let _tick = 0;
function placeTiles(parts, row) {
  if (!row || (_tick = (_tick + 1) % MEASURE_EVERY) !== 1) return;
  const r = row.getBoundingClientRect?.();
  if (!r || !(r.width > 0)) return;
  const hb = row.ownerDocument?.querySelector?.('.hud .hb');
  const b = hb?.getBoundingClientRect?.();
  const shown = b && b.width > 0 && b.height > 0 && globalThis.getComputedStyle?.(hb)?.visibility !== 'hidden';
  const reach = advanceReach(r, shown ? b : null, r.width / (row.offsetWidth || r.width));
  const l = `${reach.left}px`, rt = `${reach.right}px`;
  if (parts.reachL !== l) { parts.reachL = l; row.style.setProperty('--adv-left', l); }
  if (parts.reachR !== rt) { parts.reachR = rt; row.style.setProperty('--adv-right', rt); }
}

export function drawAdvanceTiles(parts, { hidden = false, now = Date.now(), row = null } = {}) {
  if (!parts) return { skills: 0, stars: 0 };
  if (!hidden) placeTiles(parts, row);
  let skills = 0;
  let stars = null;
  if (!hidden) {
    try { skills = skillsImprovable() | 0; } catch { skills = 0; }
    const book = firmamentBook();
    if (book) {
      askBookWhenDue(book, hudRenown()?.level ?? null, now);
      stars = unplacedStars(book.state);
    }
  }
  const starsN = stars ? stars.stars + stars.craft : 0;
  parts.skills = skills;
  parts.stars = starsN > 0 ? stars : null;
  const up = hudTipShowing();
  if ((up === 'adv:skill' && !(skills > 0)) || (up === 'adv:firm' && !(starsN > 0))) hideHudTip();
  return { skills, stars: starsN };
}
