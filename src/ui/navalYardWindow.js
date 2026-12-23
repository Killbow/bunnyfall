// @ts-check
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction } from './input.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { injectNavalKit } from './navalHud.js';
import { injectNavalWindowStyle } from './navalPlunderWindow.js';
import { ETHER_SEA_NAME } from '../world/ethericSea.js';
import { t } from './textManager.js';
import { townBandWord } from '../net/townEconLaw.js';
import { CREW } from '../systems/naval/tradeGoods.js';
import { CREW_TRADE_TEXT } from '../systems/naval/crewTrade.js';

export const NAVAL_YARD_STYLE_ID = 'dagger-naval-yard-style';
export const NAVAL_YARD_CSS = `
.dfnaval-yardrow { display: grid; grid-template-columns: minmax(96px, 1fr) minmax(0, 1.4fr) auto; align-items: center; gap: 10px; white-space: normal; }
.dfnaval-yardrow b { font-weight: normal; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ui-text); }
.dfnaval-yardrow span { font-size: var(--ui-fs-xs, 12px); color: #b9ab93; }
.dfnaval-yardrow .dfnaval-btn { min-width: 0; font-size: 13px; padding: 4px 10px; }
@media (max-width: 560px) { .dfnaval-yardrow { grid-template-columns: 1fr; gap: 4px; } }
.dfnaval-tabs { display: flex; gap: 6px; justify-content: center; flex-wrap: wrap; }
.dfnaval-tabs .dfnaval-btn { min-width: 0; font-size: 13px; padding: 4px 12px; }
.dfnaval-tabs .dfnaval-btn.on { color: var(--ui-accent-hi); }
.dfnaval-officerow { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; white-space: normal; }
.dfnaval-officerow b { display: block; font-weight: normal; letter-spacing: 0.04em; color: var(--ui-text); }
.dfnaval-officerow span { display: block; font-size: var(--ui-fs-xs, 12px); color: #b9ab93; }
.dfnaval-officerow i { display: block; font-style: normal; font-size: var(--ui-fs-xs, 12px); color: var(--ui-accent-hi); }
.dfnaval-officerow .dfnaval-btn { min-width: 0; font-size: 13px; padding: 4px 10px; }
.dfnaval-officerow .dfnaval-presses { display: flex; gap: 4px; flex-wrap: wrap; justify-content: flex-end; }
@media (max-width: 560px) { .dfnaval-officerow { grid-template-columns: 1fr; gap: 4px; } }
`;

const WORDS = Object.freeze({
  hull: { label: 'Hull', verb: 'Mend', done: 'Hull repaired', unit: (n) => `${n} ${n === 1 ? 'point' : 'points'}` },
  sail: { label: 'Canvas', verb: 'Mend', done: 'Sails repaired', unit: (n) => `${n} ${n === 1 ? 'yard' : 'yards'}` },
  crew: { label: 'Hands', verb: 'Hire', done: 'Hands hired', unit: (n) => `${n} ${n === 1 ? 'man' : 'men'}` },
  barrels: { label: 'Fire barrels', verb: 'Buy', done: 'Fire barrels stowed', unit: (n) => `${n} ${n === 1 ? 'barrel' : 'barrels'}` },
  stores: { label: 'Carpenter\'s stores', verb: 'Buy', done: 'Stores loaded into the hold', unit: (n) => `${n} ${n === 1 ? 'store' : 'stores'}` },
  grog: { label: 'Grog', verb: 'Stand a round', done: 'A round for the crew', unit: () => t('naval.yard.grogLifted', 'the crew\'s spirits lifted') },
});
const spiritsWord = (m) => (m >= 85 ? 'roaring' : m >= 65 ? 'high' : m >= 45 ? 'steady' : m >= 25 ? 'low' : 'grim');
const gold = (n) => `${Math.round(n).toLocaleString('en-US')} gold`;

export function yardText(model) {
  const o = model.offer();
  const sh = model.ship();
  const have = {
    hull: `${Math.floor(sh.hull)} of ${sh.maxHull}`, sail: `${Math.floor(sh.sail)} of ${sh.maxSail}`,
    crew: `${sh.crew} of ${sh.maxCrew}`, barrels: `${sh.barrels} aboard`,
  };
  const shown = (r) => (r.id === 'sail' ? sh.maxSail > 0 : r.id === 'crew' ? sh.maxCrew > 0 : r.id === 'barrels' ? model.hasBarrels !== false : true);
  const rows = o.rows.filter(shown).map((r) => {
    const w = WORDS[r.id];
    return {
      id: r.id, label: w.label,
      state: r.missing === 0 ? `${have[r.id]} - whole` : `${have[r.id]}: ${r.missing} needed at ${gold(r.price)} each`,
      press: r.missing === 0 ? t('naval.yard.whole', 'Whole') : r.afford === 0 ? `${w.verb} - ${gold(r.price)} each`
        : r.afford === r.missing ? `${w.verb} all - ${gold(r.cost)}` : `${w.verb} ${r.afford} - ${gold(r.cost)}`,
      can: r.missing > 0 && r.afford > 0,
    };
  });
  const bill = rows.reduce((sum, r) => sum + (o.rows.find((x) => x.id === r.id)?.whole ?? 0), 0);
  let purse = o.gold, paid = 0;
  for (const r of o.rows) { if (!shown(r)) continue; const n = Math.min(r.missing, Math.floor(purse / r.price)); const c = Math.ceil(n * r.price - 1e-9); paid += c; purse -= c; }
  const po = model.provisions?.() ?? null;
  const provisions = (po?.rows ?? []).map((r) => {
    const w = WORDS[r.id];
    const state = r.id === 'stores'
      ? (r.missing === 0 ? `${r.have} in the hold. Stores are full` : `${r.have} in the hold, ${r.missing} more at ${gold(r.price)} each`)
      : r.drunk ? t('naval.yard.grogDrunk', 'Crew spirits are {spirits, select, roaring {roaring} high {high} steady {steady} low {low} other {grim}}, and they\'ve had today\'s round', { spirits: spiritsWord(r.have) })
        : (r.missing === 0 ? t('naval.yard.grogMax', 'Crew spirits are as high as they go') : `Crew spirits are ${spiritsWord(r.have)}. A round costs ${gold(r.price)}`);
    return {
      id: r.id, label: w.label, state,
      press: r.missing === 0 ? (r.id === 'stores' ? t('naval.yard.full', 'Full') : r.drunk ? t('naval.yard.tomorrow', 'Tomorrow') : t('naval.yard.noNeed', 'No need')) : r.afford === 0 ? `${w.verb} - ${gold(r.price)}${r.id === 'stores' ? ' each' : ''}`
        : r.id === 'grog' ? `${w.verb} - ${gold(r.cost)}` : r.afford === r.missing ? `${w.verb} ${r.afford} - ${gold(r.cost)}` : `${w.verb} ${r.afford} - ${gold(r.cost)}`,
      can: r.missing > 0 && r.afford > 0,
    };
  });
  return {
    provisions,
    title: t('naval.yard.title', 'The shipwright'),
    sub: `${model.name} · your purse: ${gold(o.gold)}`,
    lede: bill === 0 ? t('naval.yard.ledeWhole', 'The ship is in full repair. There is nothing to fix.')
      : sh.wrecked ? `The ship came in wrecked. The shipwright can fully repair it for ${gold(bill)}.` : `The shipwright can fully repair it for ${gold(bill)}.`,
    rows,
    whole: bill === 0 ? null : paid >= bill ? `Repair all: ${gold(bill)}` : paid > 0 ? `Repair what you can afford: ${gold(paid)}` : `Repair all: ${gold(bill)}`,
    canWhole: paid > 0,
  };
}

/** @param {any} o */
export function officeText(o) {
  if (!o) return null;
  if (o.ether) return etherOfficeText(o);
  const lede = o.hunted ? `${o.port}, ${o.crown}'s harbormaster. Your notoriety in these waters is too high for any favors.`
    : `${o.port}, ${o.crown}'s harbormaster. You are ${o.rank === 'Unsworn' ? 'Unsworn' : `${/^[aeiou]/i.test(o.rank) ? 'an' : 'a'} ${o.rank}`} of ${o.crown} (standing ${o.standing}).`;
  const board = (o.board ?? []).map((b) => ({ id: b.id, title: b.title, words: b.words, terms: `${b.pay} - ${b.term} - ${b.standing}`, press: 'Take', can: !!b.can, why: b.why ?? '' }));
  const held = (o.held ?? []).map((h) => ({ id: h.id, title: h.title, words: h.progress, state: `${h.left} - ${h.pay}` }));
  const letters = [];
  const mq = o.marque;
  if (mq?.held) letters.push({ id: 'marque', title: t('naval.office.marqueTitle', 'Letter of marque'), words: `You sail under ${mq.held.crown}'s letter.`, press: 'Held', can: false });
  else if (mq) letters.push({ id: 'marque', title: t('naval.office.marqueTitle', 'Letter of marque'), words: mq.can ? `${o.crown}'s commission against its rivals' shipping for ${mq.days}.` : mq.why, press: `Buy: ${mq.price}`, can: !!mq.can });
  if (o.admiralty?.open || o.admiralty?.can) letters.push({ id: 'admiralty', title: t('naval.office.carrackTitle', 'The Admiralty\'s carrack'), words: o.admiralty.can ? t('naval.office.carrackWords', 'The only carrack for sale in the Bay. The title goes to your Fleet.') : o.admiralty.why, press: `Buy: ${o.admiralty.price}`, can: !!o.admiralty.can });
  else if (o.admiralty) letters.push({ id: 'admiralty', title: t('naval.office.carrackTitle', 'The Admiralty\'s carrack'), words: o.admiralty.why, press: t('naval.office.commodoresOnly', 'Commodores only'), can: false });
  return { lede, board, held, letters };
}

/** @param {any} o */
export function etherOfficeText(o) {
  const g = (n) => `${Math.round(n).toLocaleString('en-US')} gold`;
  const lede = `${o.port} · a freeport of ${ETHER_SEA_NAME}, in ${o.waters}. No crown's writ runs past the Veil, and no crown's favors. Your charts hold ${o.charted} ${o.charted === 1 ? 'isle' : 'isles'}.`;
  const board = (o.rumours ?? []).map((r, i) => ({ id: `rumour:${i}`, title: t('naval.office.quayTalk', 'Talk on the quay'), words: r, terms: '', press: '', can: false, why: '' }));
  const c = o.chart;
  const letters = c ? [{ id: 'chart', title: t('naval.office.chartTitle', 'A chart of these waters'), words: c.fresh > 0 ? `${c.fresh} ${c.fresh === 1 ? 'isle' : 'isles'} your charts do not hold, marked on them.${c.can ? '' : ` ${c.why}`}` : c.why, press: `Buy: ${g(c.price)}`, can: !!c.can }] : [];
  return { lede, board, held: [], letters, ether: true, heads: { board: [t('naval.office.headQuayTalk', 'The quay\'s talk'), t('naval.office.headLegends', 'the legends of these waters')], letters: [t('naval.office.headCharts', 'Charts'), t('naval.office.headHarbormaster', 'the harbormaster\'s')] }, wanted: o.wanted ? wantedText(o.wanted) : null, season: o.season ? seasonText(o.season) : null };
}

/** @param {any} s */
export function seasonText(s) {
  const g = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
  const leagues = (n) => t('sea.season.leagues', '{n, plural, one {{figure} league} other {{figure} leagues}}', { n, figure: g(n) });
  const legends = (n) => t('sea.season.legends', '{n, plural, one {{figure} legend} other {{figure} legends}}', { n, figure: g(n) });
  const rows = (list, words) => list.map((r, i) => ({ title: `${i + 1}. ${r.name}`, words: words(r.n) }));
  const mine = [
    s.mine?.deep ? t('sea.season.mineDeep', 'You are {rank, selectordinal, one {#st} two {#nd} few {#rd} other {#th}} for the deepest voyage ({figure}).', { rank: s.mine.deep.rank, figure: leagues(s.mine.deep.n) }) : '',
    s.mine?.legends ? t('sea.season.mineLegends', 'You are {rank, selectordinal, one {#st} two {#nd} few {#rd} other {#th}} for legends ended ({figure}).', { rank: s.mine.legends.rank, figure: legends(s.mine.legends.n) }) : '',
  ].filter(Boolean).join(' ');
  const firstOf = (list, words) => (list?.[0] ? `${list[0].name} (${words(list[0].n)})` : '');
  const lastDeep = firstOf(s.last?.deep, leagues), lastLegends = firstOf(s.last?.legends, legends);
  const last = [
    lastDeep ? t('sea.season.lastDeep', 'Last season\'s deepest voyage: {who}.', { who: lastDeep }) : '',
    lastLegends ? t('sea.season.lastLegends', 'Most legends ended last season: {who}.', { who: lastLegends }) : '',
  ].filter(Boolean).join(' ');
  return {
    head: [t('sea.season.head', 'The season\'s captains'), s.asking || !s.season ? '' : t('sea.season.headSub', 'Season {n} · {days, plural, one {# day} other {# days}} left', { n: s.season, days: s.daysLeft })],
    lede: s.asking ? t('sea.season.asking', 'The harbormaster is reading the season\'s boards...') : [t('sea.season.lede', 'See how far past the Veil captains have sailed this season and how many of the six legends they have sunk or taken.'), mine, last].filter(Boolean).join(' '),
    lists: s.asking ? [] : [
      { title: t('sea.season.deepTitle', 'Deepest voyages'), rows: rows(s.deep ?? [], leagues), none: t('sea.season.deepNone', 'No captain has sailed past the Veil this season.') },
      { title: t('sea.season.legendsTitle', 'Legends ended'), rows: rows(s.legends ?? [], legends), none: t('sea.season.legendsNone', 'No legend has been sunk or taken this season.') },
    ],
    line: s.line ?? null,
  };
}

/** @param {any} w */
export function wantedText(w) {
  const g = (n) => Math.round(Number(n) || 0).toLocaleString('en-US');
  const rows = (w.rows ?? []).map((r) => ({
    id: r.char, title: r.name,
    words: t('sea.bounty.row', '{kills, plural, =0 {No recent kills at sea} one {# kill at sea} other {# kills at sea}}, {gold} gold on their head', { kills: r.kills, gold: g(r.bounty) }),
    presses: (w.posts ?? []).map((n) => ({ label: t('sea.bounty.post', 'Post {gold}', { gold: g(n) }), can: !w.busy && !(w.purse < n), n })),
  }));
  return {
    head: [t('sea.bounty.head', 'Wanted'), t('sea.bounty.headSub', 'outlaw captains at sea')],
    lede: w.asking ? t('sea.bounty.asking', 'The harbormaster is checking the bounty board.') : rows.length ? t('sea.bounty.lede', 'Bounties go to whoever kills a wanted captain or wrecks their ship at sea. Posting a bounty comes out of your own gold.') : t('sea.bounty.none', 'No captains are currently wanted at sea.'),
    rows,
    owed: w.owed > 0 ? { title: t('sea.bounty.owedTitle', 'Bounties owed to you'), words: t('sea.bounty.owed', '{gold} gold for wanted captains you killed, or whose ships you wrecked, at sea.', { gold: g(w.owed) }), press: t('sea.bounty.collect', 'Collect'), can: !w.busy } : null,
    refund: w.refund > 0 ? { title: t('sea.bounty.refundTitle', 'Bounties returned'), words: t('sea.bounty.refund', '{gold} gold returned from bounties you posted on captains who are gone.', { gold: g(w.refund) }), press: t('sea.bounty.collect', 'Collect'), can: !w.busy } : null,
    mine: w.mine > 0 ? t('sea.bounty.mine', 'There is a {gold} gold bounty on your head.', { gold: g(w.mine) }) : null,
    prizes: w.prizes > 0 ? { title: t('sea.pvp.prizesTitle', 'Prizes taken at sea'), words: t('sea.pvp.prizes', '{n, plural, one {# piece} other {# pieces}} from wrecks you boarded, held for you.', { n: w.prizes }), can: !w.busy, press: t('sea.bounty.collect', 'Collect') } : null,
    back: w.back > 0 ? { title: t('sea.pvp.backTitle', 'Goods from your hold'), words: t('sea.pvp.back', '{n, plural, one {# piece} other {# pieces}} from your hold, never collected by the captain who boarded you.', { n: w.back }), press: t('sea.pvp.reclaim', 'Reclaim'), can: !w.busy } : null,
    line: w.line ?? null,
  };
}

/** @param {any} x */
export function exchangeText(x) {
  if (!x) return null;
  const g = (n) => `${Math.round(n).toLocaleString('en-US')} gold`;
  const room = x.room == null ? '' : x.room > 0 ? t('sea.exchange.room', ' (room for {room} kg more)', { room: x.room }) : t('sea.exchange.noRoom', ' (the ship can\'t carry any more)');
  const band = x.band ? ` ${t('sea.exchange.band', 'Port economy: {band}. Exchange prices follow it.', { band: townBandWord(x.band) })}` : '';
  const lede = (x.weight == null ? `${x.port}'s exchange. Trade from the helm, into the hold.`
    : `${x.port}'s exchange. The hold carries ${Math.round(x.weight)} kg of goods${room}. You have ${g(x.gold)}.`) + band;
  const STAND = { makes: t('sea.exchange.standMakes', 'Made here: cheap'), wants: t('sea.exchange.standWants', 'Wanted here: expensive'), neither: '' };
  const CREW_STAND = { makes: t('sea.crew.standMakes', 'Sailors are plentiful here (cheap)'), wants: t('sea.crew.standWants', 'Sailors are scarce here (expensive)'), neither: t('sea.crew.standNeither', 'Sailors are at standard prices here') };
  const crewWords = (r) => [CREW_STAND[r.stand], r.sells > 0 ? CREW_TRADE_TEXT.buyAt(r.sell, r.sells) : CREW_TRADE_TEXT.noneToBuy, r.buys > 0 ? CREW_TRADE_TEXT.sellAt(r.buy, r.buys) : CREW_TRADE_TEXT.noneTaken].filter(Boolean).join(' - ');
  const rows = (x.rows ?? []).map((r) => {
    const crew = r.id === CREW.id;
    const aboard = crew ? t('sea.crew.aboard', 'Aboard: {have} of {whole} crew', { have: r.have, whole: r.whole }) : '';
    return {
      id: r.id, title: r.name, canBuy: crew ? r.sells > 0 && r.room > 0 && (Number(x.gold) || 0) >= r.sell : r.sells > 0 && x.weight != null, canSell: crew ? r.spare > 0 && r.buys > 0 : r.have > 0 && r.buys > 0,
      words: crew ? crewWords(r) : [STAND[r.stand], r.sells > 0 ? `buy at ${g(r.sell)} a ${r.unit} (${r.sells} left today)` : r.exotic ? t('sea.exchange.notSold', 'not sold here') : t('sea.exchange.noneToBuy', 'none to buy today'), r.buys > 0 ? `sell at ${g(r.buy)} (${r.buys} wanted)` : t('sea.exchange.noneWanted', 'none wanted today')].filter(Boolean).join(' - '),
      extra: crew ? [aboard, r.spare <= 0 && r.buys > 0 ? r.why : ''].filter(Boolean).join(' - ') : r.have > 0 ? `In the hold: ${r.have} ${r.have === 1 ? r.unit : r.units}` : '',
    };
  });
  return { lede, rows };
}

export function yardNote(result) {
  if (!result) return null;
  if (Array.isArray(result.bought)) {
    if (!result.ok) return { text: t('naval.yard.cantAfford', 'You can\'t afford anything here.'), warn: true };
    return result.whole ? { text: `Fully repaired for ${gold(result.cost)}.`, warn: false } : { text: `The yard repaired what you could afford: ${gold(result.cost)}.`, warn: false };
  }
  const w = WORDS[result.id];
  if (!w) return null;
  if (!result.ok) return result.short ? { text: `Not enough gold. It costs ${gold(result.short)} each.`, warn: true } : null;
  return { text: `${w.done}: ${w.unit(result.n)} for ${gold(result.cost)}.`, warn: false };
}

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
/** @param {string} text @param {string} cls @param {() => void} onPress */
const button = (text, cls, onPress) => {
  const b = /** @type {HTMLButtonElement} */ (el('button', cls, text));
  b.setAttribute('type', 'button');
  b.onclick = (e) => { e.stopPropagation(); if (!b.disabled) onPress(); };
  return b;
};
function injectYardStyle(doc = document) {
  if (doc.getElementById?.(NAVAL_YARD_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = NAVAL_YARD_STYLE_ID;
  st.textContent = NAVAL_YARD_CSS;
  (doc.head ?? doc.body).append(st);
}
const able = (b, on) => { if (on) b.removeAttribute('disabled'); else b.setAttribute('disabled', ''); };

/**
 * @param {HTMLElement} host
 * @param {{ model: any, onExit?: ((reason?: string) => void) | null }} deps
 * @returns {{ repaint: () => void, unmount: () => void }}
 */
export function mountNavalYardWindow(host, deps) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  injectNavalWindowStyle();
  injectYardStyle();
  injectNavalKit(document);
  const m = deps.model;
  const exit = (reason = 'close') => deps.onExit?.(reason);
  let note = null;
  const shell = el('div', 'dfnaval-shell');
  shell.setAttribute('role', 'dialog');
  shell.setAttribute('aria-label', t('naval.yard.title', 'The shipwright'));
  const win = el('div', 'dfnaval-win');
  shell.append(win);
  const head = el('header', 'dfnaval-winhead');
  const title = el('div', 'dfnaval-wintitle');
  const h2 = el('h2');
  const sub = el('p', 'dfnaval-winsub');
  const noteLine = el('p', 'dfnaval-note');
  noteLine.setAttribute('aria-live', 'polite');
  title.append(h2, sub, noteLine);
  const close = button(t('naval.yard.leave', 'Leave'), 'dfnaval-btn dfnaval-close', () => exit('close'));
  close.style.minWidth = '0';
  head.append(title, close);
  const body = el('div', 'dfnaval-winbody');
  const lede = el('p', 'dfnaval-lede');
  const sec = el('section', 'dfnaval-sec');
  const secHead = el('h3', 'dfnaval-sechead');
  secHead.append(el('span', null, t('naval.yard.repairsHead', 'Repairs and supplies')), el('span', 'dfnaval-count', t('naval.yard.repairsSub', 'as much as you can afford')));
  const list = el('ul', 'dfnaval-holdlist');
  const acts = el('div', 'dfnaval-acts');
  const whole = button('', 'dfnaval-btn dfnaval-take dfnaval-whole', () => { note = yardNote(m.buyAll?.()); render(); });
  acts.append(whole);
  sec.append(secHead, list, acts);
  const pSec = el('section', 'dfnaval-sec');
  const pHead = el('h3', 'dfnaval-sechead');
  pHead.append(el('span', null, t('naval.yard.provisionsHead', 'Provisions')), el('span', 'dfnaval-count', t('naval.yard.provisionsSub', 'for the voyage')));
  const pList = el('ul', 'dfnaval-holdlist');
  pSec.append(pHead, pList);
  const office = () => (typeof m.office === 'function' ? m.office() : null);
  let tab = 'yard';
  const tabs = el('div', 'dfnaval-tabs');
  const yardTab = button(t('naval.yard.tabYard', 'Shipwright'), 'dfnaval-btn', () => { tab = 'yard'; note = null; render(); });
  const officeTab = button(t('naval.office.tabOffice', 'Harbormaster'), 'dfnaval-btn', () => { tab = 'office'; note = null; render(); });
  const tradeTab = button(t('naval.exchange.tab', 'Exchange'), 'dfnaval-btn', () => { tab = 'trade'; note = null; render(); });
  tabs.append(yardTab, officeTab, tradeTab);
  yardTab.setAttribute('data-dficon', 'saw'); officeTab.setAttribute('data-dficon', 'anchor'); tradeTab.setAttribute('data-dficon', 'treasure');
  const exchange = () => (typeof m.exchange === 'function' ? m.exchange() : null);
  const tLede = el('p', 'dfnaval-lede');
  const tradeSec = el('section', 'dfnaval-sec'), tradeHead = el('h3', 'dfnaval-sechead'), tradeList = el('ul', 'dfnaval-holdlist');
  tradeHead.append(el('span', null, t('naval.exchange.head', 'The exchange')), el('span', 'dfnaval-count', t('naval.exchange.headSub', 'today\'s prices')));
  tradeSec.append(tradeHead, tradeList);
  const oLede = el('p', 'dfnaval-lede');
  const boardSec = el('section', 'dfnaval-sec'), boardHead = el('h3', 'dfnaval-sechead'), boardList = el('ul', 'dfnaval-holdlist');
  boardHead.append(el('span', null, t('naval.office.boardHead', 'The board')), el('span', 'dfnaval-count', t('naval.office.boardSub', 'today\'s contracts')));
  boardSec.append(boardHead, boardList);
  const heldSec = el('section', 'dfnaval-sec'), heldHead = el('h3', 'dfnaval-sechead'), heldList = el('ul', 'dfnaval-holdlist');
  heldHead.append(el('span', null, t('naval.office.heldHead', 'Your contracts')), el('span', 'dfnaval-count', t('naval.office.heldSub', 'under way')));
  const wantedSec = el('section', 'dfnaval-sec'), wantedHead = el('h3', 'dfnaval-sechead'), wantedLede = el('p', 'dfnaval-lede'), wantedList = el('ul', 'dfnaval-holdlist'), wantedLine = el('p', 'dfnaval-note');
  wantedHead.append(el('span'), el('span', 'dfnaval-count'));
  wantedSec.append(wantedHead, wantedLede, wantedList, wantedLine);
  const seasonSec = el('section', 'dfnaval-sec'), seasonHead = el('h3', 'dfnaval-sechead'), seasonLede = el('p', 'dfnaval-lede'), seasonList = el('ul', 'dfnaval-holdlist'), seasonLine = el('p', 'dfnaval-note');
  seasonHead.append(el('span'), el('span', 'dfnaval-count'));
  seasonSec.append(seasonHead, seasonLede, seasonList, seasonLine);
  heldSec.append(heldHead, heldList);
  const lettersSec = el('section', 'dfnaval-sec'), lettersHead = el('h3', 'dfnaval-sechead'), lettersList = el('ul', 'dfnaval-holdlist');
  lettersHead.append(el('span', null, t('naval.office.lettersHead', 'Letters')), el('span', 'dfnaval-count', t('naval.office.lettersSub', 'a rank\'s favours')));
  lettersSec.append(lettersHead, lettersList);
  const officeRow = (title, words, extra, press, can, onPress) => {
    const li = el('li', 'dfnaval-item dfnaval-officerow');
    const text = el('div');
    text.append(el('b', null, title), el('span', null, words));
    if (extra) text.append(el('i', null, extra));
    li.append(text);
    if (press) {
      const b = button(press, 'dfnaval-btn dfnaval-officebuy', onPress);
      able(b, can);
      li.append(b);
    }
    return li;
  };
  const headWords = (headEl, words) => { const [a, b] = headEl.children; if (a && b && words) { a.textContent = words[0]; b.textContent = words[1]; } };
  body.append(tabs, lede, sec, pSec, oLede, boardSec, wantedSec, seasonSec, heldSec, lettersSec, tLede, tradeSec);
  win.append(head, body);

  let alive = true;
  const renderOffice = (o) => {
    o.hear?.();
    const ot = officeText(o);
    h2.textContent = t('naval.office.title', 'The harbormaster');
    oLede.textContent = ot.lede;
    headWords(boardHead, ot.heads?.board ?? [t('naval.office.boardHead', 'The board'), t('naval.office.boardSub', 'today\'s contracts')]);
    headWords(lettersHead, ot.heads?.letters ?? [t('naval.office.lettersHead', 'Letters'), t('naval.office.lettersSub', 'a rank\'s favours')]);
    for (const c of [...boardList.children]) c.remove();
    for (const b of ot.board) {
      boardList.append(officeRow(b.title, b.words, b.can ? b.terms : [b.terms, b.why].filter(Boolean).join(' - '), b.press, b.can, () => { const r = o.take(b.id); note = r?.text ? { text: r.text, warn: !r.ok } : null; render(); }));
    }
    if (!ot.board.length) boardList.append(el('li', 'dfnaval-item more', ot.ether ? t('naval.office.noTale', 'Nobody on the quay has a tale today.') : t('naval.office.noMore', 'Nothing more on the board today.')));
    for (const c of [...heldList.children]) c.remove();
    for (const h of ot.held) heldList.append(officeRow(h.title, h.words, h.state, t('naval.office.giveUp', 'Give up'), true, () => { const r = o.abandon(h.id); note = r?.text ? { text: r.text, warn: true } : null; render(); }));
    heldSec.style.display = ot.held.length ? '' : 'none';
    for (const c of [...lettersList.children]) c.remove();
    for (const x of ot.letters) lettersList.append(officeRow(x.title, x.words, null, x.press, x.can, () => { const r = x.id === 'marque' ? o.buyMarque() : x.id === 'chart' ? o.buyChart() : o.buyCarrack(); note = r?.text ? { text: r.text, warn: !r.ok } : null; render(); }));
    lettersSec.style.display = ot.letters.length ? '' : 'none';
    renderWanted(ot.wanted, o.wanted);
    renderSeason(ot.season);
  };
  const renderSeason = (st) => {
    seasonSec.style.display = st ? '' : 'none';
    if (!st) return;
    headWords(seasonHead, st.head);
    seasonLede.textContent = st.lede;
    for (const c of [...seasonList.children]) c.remove();
    for (const list of st.lists) {
      seasonList.append(el('li', 'dfnaval-item more', list.title));
      if (!list.rows.length) seasonList.append(officeRow(list.none, ''));
      for (const r of list.rows) seasonList.append(officeRow(r.title, r.words));
    }
    seasonLine.textContent = st.line?.text ?? '';
    seasonLine.className = `dfnaval-note${st.line?.warn ? ' warn' : ''}`;
    if (st.line) seasonLine.removeAttribute('hidden'); else seasonLine.setAttribute('hidden', '');
  };
  const renderWanted = (wt, w) => {
    wantedSec.style.display = wt ? '' : 'none';
    if (!wt) return;
    headWords(wantedHead, wt.head);
    wantedLede.textContent = [wt.lede, wt.mine].filter(Boolean).join(' ');
    for (const c of [...wantedList.children]) c.remove();
    if (wt.owed) wantedList.append(officeRow(wt.owed.title, wt.owed.words, null, wt.owed.press, wt.owed.can, () => w.collect()));
    if (wt.refund) wantedList.append(officeRow(wt.refund.title, wt.refund.words, null, wt.refund.press, wt.refund.can, () => w.collect()));
    if (wt.prizes) wantedList.append(officeRow(wt.prizes.title, wt.prizes.words, null, wt.prizes.press, wt.prizes.can, () => w.collectPrizes()));
    if (wt.back) wantedList.append(officeRow(wt.back.title, wt.back.words, null, wt.back.press, wt.back.can, () => w.reclaim()));
    for (const r of wt.rows) {
      const li = el('li', 'dfnaval-item dfnaval-officerow');
      li.setAttribute('data-row', r.id);
      const text = el('div');
      text.append(el('b', null, r.title), el('span', null, r.words));
      const presses = el('div', 'dfnaval-presses');
      for (const p of r.presses) { const b = button(p.label, 'dfnaval-btn dfnaval-tradebuy', () => w.post({ char: r.id, name: r.title }, p.n)); able(b, p.can); presses.append(b); }
      li.append(text, presses);
      wantedList.append(li);
    }
    wantedLine.textContent = wt.line?.text ?? '';
    wantedLine.className = `dfnaval-note${wt.line?.warn ? ' warn' : ''}`;
    if (wt.line) wantedLine.removeAttribute('hidden'); else wantedLine.setAttribute('hidden', '');
  };
  const renderTrade = (x) => {
    const xt = exchangeText(x);
    h2.textContent = t('naval.exchange.head', 'The exchange');
    tLede.textContent = xt.lede;
    for (const c of [...tradeList.children]) c.remove();
    const press = (r, fn) => { note = r?.text ? { text: r.text, warn: !r.ok } : null; render(); return fn; };
    for (const r of xt.rows) {
      const li = el('li', 'dfnaval-item dfnaval-officerow');
      li.setAttribute('data-row', r.id);
      const text = el('div');
      text.append(el('b', null, r.title), el('span', null, r.words));
      if (r.extra) text.append(el('i', null, r.extra));
      const presses = el('div', 'dfnaval-presses');
      const mk = (label, can, fn) => { const b = button(label, 'dfnaval-btn dfnaval-tradebuy', fn); able(b, can); presses.append(b); };
      mk(t('naval.exchange.buy1', 'Buy 1'), r.canBuy, () => press(x.buy(r.id, 1)));
      mk(t('naval.exchange.buy10', 'Buy 10'), r.canBuy, () => press(x.buy(r.id, 10)));
      mk(t('naval.exchange.sell1', 'Sell 1'), r.canSell, () => press(x.sell(r.id, 1)));
      if (r.id === CREW.id) mk(t('naval.exchange.sell10', 'Sell 10'), r.canSell, () => press(x.sell(r.id, 10)));
      else mk(t('naval.exchange.sellAll', 'Sell all'), r.canSell, () => press(x.sell(r.id, Infinity)));
      li.append(text, presses);
      tradeList.append(li);
    }
  };
  const render = () => {
    if (!alive) return;
    const o = office(), x = exchange();
    tabs.style.display = o || x ? '' : 'none';
    officeTab.style.display = o ? '' : 'none';
    tradeTab.style.display = x ? '' : 'none';
    if ((tab === 'office' && !o) || (tab === 'trade' && !x)) tab = 'yard';
    yardTab.className = `dfnaval-btn${tab === 'yard' ? ' on' : ''}`;
    officeTab.className = `dfnaval-btn${tab === 'office' ? ' on' : ''}`;
    tradeTab.className = `dfnaval-btn${tab === 'trade' ? ' on' : ''}`;
    const onYard = tab === 'yard';
    for (const n of [lede, sec, pSec]) n.style.display = onYard ? '' : 'none';
    for (const n of [oLede, boardSec, heldSec, lettersSec, wantedSec, seasonSec]) n.style.display = tab === 'office' ? '' : 'none';
    for (const n of [tLede, tradeSec]) n.style.display = tab === 'trade' ? '' : 'none';
    const t = yardText(m);
    h2.textContent = t.title;
    sub.textContent = t.sub;
    lede.textContent = t.lede;
    noteLine.textContent = note ? note.text : '';
    noteLine.className = `dfnaval-note${note?.warn ? ' warn' : ''}`;
    if (note) noteLine.removeAttribute('hidden'); else noteLine.setAttribute('hidden', '');
    for (const c of [...list.children]) c.remove();
    for (const r of t.rows) {
      const li = el('li', 'dfnaval-item dfnaval-yardrow');
      li.setAttribute('data-row', r.id);
      const press = button(r.press, 'dfnaval-btn dfnaval-yardbuy', () => { note = yardNote(m.buy?.(r.id)); render(); });
      able(press, r.can);
      li.append(el('b', null, r.label), el('span', null, r.state), press);
      list.append(li);
    }
    for (const c of [...pList.children]) c.remove();
    for (const r of t.provisions) {
      const li = el('li', 'dfnaval-item dfnaval-yardrow');
      li.setAttribute('data-row', r.id);
      const press = button(r.press, 'dfnaval-btn dfnaval-yardbuy', () => { note = yardNote(m.buyProvision?.(r.id)); render(); });
      able(press, r.can);
      li.append(el('b', null, r.label), el('span', null, r.state), press);
      pList.append(li);
    }
    pSec.style.display = onYard && t.provisions.length ? '' : 'none';
    whole.style.display = t.whole ? '' : 'none';
    whole.textContent = t.whole ?? '';
    able(whole, t.canWhole);
    if (tab === 'office') renderOffice(o);
    if (tab === 'trade') renderTrade(x);
  };
  render();
  host.append(shell);
  (whole.style.display !== 'none' && !whole.disabled ? whole : close).focus?.({ preventScroll: true });
  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); exit('close'); }
  };
  globalThis.addEventListener('keydown', onKey, { capture: true });
  const offOutside = closeOnOutsideTap(shell, '.dfnaval-win', () => exit('close'));
  return {
    repaint: () => render(),
    unmount() {
      if (!alive) return;
      alive = false;
      globalThis.removeEventListener('keydown', onKey, { capture: true });
      offOutside();
      shell.remove();
    },
  };
}
