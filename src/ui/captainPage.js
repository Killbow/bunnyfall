// @ts-check
import { holdingsProvider, ensureHoldingsStyle, holdingMeter } from './holdingsPages.js';
import { CROWN_RANKS, nextRankOf, PERKS_REFUSED_AT } from '../systems/naval/captainLedger.js';
import { xpForLevel } from '../systems/naval/captainTree.js';
import { t } from './textManager.js';

export const CAPTAIN_PAGE_SECTIONS = Object.freeze([Object.freeze(['captain', 'Captain'])]);
export const captainPageShown = () => typeof holdingsProvider()?.captain?.model === 'function';

const pc = (x) => `${Math.round(x * 100)}%`;
export function perkWords(p) {
  if (!p) return '';
  const out = [];
  if (p.yard) out.push(`the shipwright's repairs and powder ${pc(p.yard)} off`);
  if (p.pay || p.offers) out.push(`the harbor board pays ${pc(p.pay)} more${p.offers ? `, ${p.offers} more ${p.offers === 1 ? 'offer' : 'offers'} a day` : ''}`);
  if (p.marque) out.push(t('captain.page.perkMarque', 'a letter of marque'));
  if (p.admiralty) out.push(t('captain.page.perkAdmiralty', 'the Admiralty\'s Carrack'));
  if (p.seasoned) out.push(t('captain.page.perkSeasoned', 'seasoned hands hired'));
  if (p.relief) out.push(t('captain.page.perkRelief', 'its navy always answers you'));
  return out.join(' - ');
}
export function standingMeter(standing, rank) {
  const floor = Number.isFinite(rank.at) ? rank.at : Math.min(0, standing);
  const next = CROWN_RANKS[rank.rank + 1];
  return next ? { now: Math.max(0, standing - floor), max: next.at - floor, label: `${nextRankOf(standing)?.wanting ?? 0} to ${next.title}` } : { now: 1, max: 1, label: t('captain.page.highest', 'The highest rank') };
}

export function levelMeter(stars) {
  if (!stars) return null;
  const floor = xpForLevel(stars.level);
  if (stars.next == null) return { now: 1, max: 1, label: t('captain.page.top', 'Maximum level') };
  return { now: Math.max(0, stars.xp - floor), max: Math.max(1, stars.next - floor), label: t('captain.page.toNext', '{n} XP to level {level}', { n: Math.max(0, stars.next - stars.xp).toLocaleString('en-US'), level: stars.level + 1 }) };
}

export function drawCaptainPage(detail, rerender, { el, divider, meter = null, door = null, growth = null } = /** @type {any} */ ({})) {
  ensureHoldingsStyle();
  const m = holdingsProvider()?.captain?.model?.() ?? null;
  detail.append(divider(t('captain.page.captain', 'Captain')));
  if (!m) { detail.append(el('p', 'px-note', t('captain.page.notInGame', 'Your standing at sea is shown once you are in the game.'))); return; }
  if (m.stars) {
    const s = m.stars;
    const card = el('div', 'hld-refit');
    const head = el('div', 'hld-head');
    head.append(el('span', 'hld-name', t('captain.page.stars', 'The Captain\'s Stars')), el('span', 'hld-state', t('captain.page.level', 'Level {level}', { level: s.level })));
    card.append(head);
    const mtr = levelMeter(s);
    card.append(holdingMeter(el, meter, t('captain.page.xp', 'XP'), mtr.now, mtr.max, null), el('span', 'hld-sub', mtr.label));
    const left = Math.max(0, s.points - s.set);
    card.append(el('span', 'hld-sub', left ? t('captain.page.left', '{set} of {points} stars set, {left} to spend.', { set: s.set, points: s.points, left }) : t('captain.page.spent', '{set} of {points} stars set.', { set: s.set, points: s.points })));
    card.append(el('span', 'hld-sub', t('captain.page.what', 'Master stars improve your ships\' speed, steering, cargo, hull and trade prices. Commander stars improve guns, shot and boarding. Your captain\'s level also opens metal refits, from Steel at level 3 up to Daedric.')));
    const open = holdingsProvider()?.captain?.openStars;
    if (typeof growth === 'function' || typeof open === 'function') {
      const acts = el('div', 'hld-acts');
      const b = el('button', 'act primary', t('captain.page.open', 'Open the stars'));
      b.onclick = () => (typeof growth === 'function' ? growth() : door ? door(() => open()) : open());
      acts.append(b);
      card.append(acts);
    }
    detail.append(card);
  }
  detail.append(el('p', 'px-note', t('captain.page.crowns', 'The Bay\'s three crowns rank you by your deeds at sea. Defeating pirates in their waters and finishing their harbor contracts raises your rank. Piracy against their ships lowers it. Each rank brings favors in that crown\'s harbors.')));
  const list = el('div', 'hld-list');
  for (const c of m.crowns ?? []) {
    const row = el('div', 'hld-refit');
    const head = el('div', 'hld-head');
    const refused = (c.notoriety ?? 0) >= (m.refusedAt ?? PERKS_REFUSED_AT);
    head.append(el('span', 'hld-name', c.crown), el('span', `hld-state${refused ? ' is-lost' : c.rank.rank ? '' : ' is-away'}`, c.rank.title));
    row.append(head);
    row.append(el('span', 'hld-sub', `${c.ruler}'s waters - standing ${c.standing}`));
    const mtr = standingMeter(c.standing, c.rank);
    row.append(holdingMeter(el, meter, t('captain.page.rank', 'Rank'), mtr.now, mtr.max, 'verdigris'));
    row.append(el('span', 'hld-sub', mtr.label));
    const words = perkWords(c.perks);
    if (refused) row.append(el('span', 'hld-why', t('captain.page.refused', 'Your notoriety in these waters is too high for any favors in its harbors.')));
    else if (words) row.append(el('span', 'hld-sub', `In its harbors: ${words}.`));
    list.append(row);
  }
  detail.append(list);
  if (m.marque) detail.append(el('p', 'hld-said', `Sailing under ${m.marque.crown}'s letter of marque (${m.marque.days} ${m.marque.days === 1 ? 'day' : 'days'} left). ${m.marque.crown} counts its rivals' ships as lawful prizes, though their own crowns still call it piracy. ${m.marque.crown}'s own ships are not prizes.`));
  if (m.contracts?.length) {
    detail.append(divider(`Contracts (${m.contracts.length})`));
    const cl = el('div', 'hld-list');
    for (const k of m.contracts) {
      const row = el('div', 'hld-refit');
      const head = el('div', 'hld-head');
      head.append(el('span', 'hld-name', k.title), el('span', `hld-state${k.done ? '' : ' is-away'}`, k.state));
      row.append(head);
      if (k.line) row.append(el('span', 'hld-sub', k.line));
      cl.append(row);
    }
    detail.append(cl);
  }
  if (m.charts?.length) {
    detail.append(divider(`Treasure charts (${m.charts.length})`));
    const ch = el('div', 'hld-list');
    for (const k of m.charts) {
      const row = el('div', 'hld-refit');
      row.append(el('span', 'hld-name', k.title));
      if (k.line) row.append(el('span', 'hld-sub', k.line));
      ch.append(row);
    }
    detail.append(ch);
  }
  detail.append(divider(t('captain.page.log', 'The log')));
  const log = el('div', 'hld-list');
  for (const [label, value] of m.log ?? []) {
    const r = el('div', 'hld-log');
    r.append(el('span', 'hld-mk', label), el('span', 'hld-sub', value));
    log.append(r);
  }
  detail.append(log);
}
