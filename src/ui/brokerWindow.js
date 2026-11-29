// @ts-check
import { t } from './textManager.js';
import { rarityLines, rarityAttr, RARITIES } from '../items/lootRarity.js';
import { brokerOfferState, BROKER_REFUSALS, offerSetName, brokerTurnsIn, stonesText } from '../worldEvents/sigilBroker.js';
import { inventoryItemImage } from '../items/itemTemplates.js';
import { sigilCard } from './sigilCard.js';
import { setCard, markSetFrame } from './setCard.js';
import { requestFittedIcon, fittedImg } from './textureCanvas.js';
import { SLOT_BOX, screenDpr } from './iconFit.js';
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction } from './input.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { rarityVarsCss, SIGIL_VARS_CSS, SIGIL_KEYFRAMES_CSS, SIGIL_BLOCK_CSS, SET_BLOCK_CSS, BROKER_CSS } from './enhancedPlusStyle.js';
import { frameCss, scopeRules } from './enhancedFrame.js';
import { isEnhancedPlus } from './uiSkin.js';
import { isBound, BOUND_LINE } from '../items/itemBound.js';
import { paintTitle, titleBadge } from './playerBadge.js';
import { EG_SINK_EMBERS, EG_PANOPLY_IDS } from '../net/eliteGates/egPay.js';

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
export function brokerTurnText(ms) {
  const m = Math.max(0, Math.ceil(ms / 60_000));
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
}
export { stonesText };
export const purseText = (have, locked = 0) => (locked > 0 ? `${stonesText(have)} · ${locked} locked` : stonesText(have));
export const BROKER_SOLD = (name, price) => `Bought: ${name}, for ${stonesText(price)}.`;
export const BROKER_REPAINT_MS = 30_000;
export const INSIGNIA_HEAD = 'Insignia';
export const INSIGNIA_SUB = 'Account-wide. Bought once.';
export const INSIGNIA_LINE = Object.freeze({
  title: 'A title worn over your name',
  aura: 'A ring of Dagon\'s fire at your feet',
});
export const INSIGNIA_CARD = Object.freeze({
  title: ['Gatebreaker', 'Worn over your name in the breach\'s fire.', 'Paid from your account\'s embers. Wear it here or on your account card.'],
  aura: ['Dagon\'s Fire', 'A ring of Dagon\'s fire at your feet, seen by every player near you.', 'Paid from your account\'s embers. Wear it here or on your account card.'],
});
export function insigniaLabel(row, { have, busy, pending }) {
  if (pending) return row.owned ? t('broker.label.moment', 'A moment...') : t('broker.label.buying', 'Buying...');
  if (row.owned) return row.worn ? t('broker.label.takeOff', 'Take off') : t('broker.label.wear', 'Wear');
  if (busy) return t('broker.label.buy', 'Buy');
  return have >= row.price ? t('broker.label.buy', 'Buy') : `Need ${row.price - have} more`;
}
export const PANOPLY_HEAD = 'The Battlemage\'s Panoply';
export const PANOPLY_SUB = 'One a week.';
export const PANOPLY_NAMES = Object.freeze({
  'panoply-warhelm': 'The Battlemage\'s Warhelm', 'panoply-right-pauldron': 'The Battlemage\'s Right Pauldron',
  'panoply-left-pauldron': 'The Battlemage\'s Left Pauldron', 'panoply-cuirass': 'The Battlemage\'s Cuirass',
  'panoply-gauntlets': 'The Battlemage\'s Gauntlets', 'panoply-greaves': 'The Battlemage\'s Greaves', 'panoply-boots': 'The Battlemage\'s Boots',
  'panoply-shield': 'The Spire-Shield', 'panoply-saber': 'The Spire-Saber',
});
export const PANOPLY_KINDS = Object.freeze({
  'panoply-warhelm': 'Helm', 'panoply-right-pauldron': 'Pauldron', 'panoply-left-pauldron': 'Pauldron', 'panoply-cuirass': 'Cuirass',
  'panoply-gauntlets': 'Gauntlets', 'panoply-greaves': 'Greaves', 'panoply-boots': 'Boots', 'panoply-shield': 'Kite Shield', 'panoply-saber': 'Saber',
});
export const PANOPLY_CARD = Object.freeze([
  'The war-gear the Imperial Battlemages wore in the Spire, taken by the Kyn. A Sigil Set of Mithril.',
  'Paid from your account\'s embers. One piece a week, of your choosing.',
]);
/** @param {{ piece?: string|null }|null} sink */
export function panoplyRows(sink) {
  const piece = typeof sink?.piece === 'string' ? sink.piece : null;
  return EG_PANOPLY_IDS.map((id) => ({ id, name: PANOPLY_NAMES[id], kind: PANOPLY_KINDS[id], bought: piece === id, spent: piece !== null }));
}
export function panoplyLabel(row, { have, pending }) {
  if (pending) return t('broker.label.buying', 'Buying...');
  if (row.bought) return t('broker.label.bought', 'Bought');
  if (row.spent) return t('broker.label.nextWeek', 'Next week');
  return have >= EG_SINK_EMBERS ? t('broker.label.buy', 'Buy') : `Need ${EG_SINK_EMBERS - have} more`;
}
export function panoplyWhy(row, have) {
  if (row.bought) return t('broker.why.bought', 'Bought this week');
  if (row.spent) return 'One a week. This week\'s is bought';
  return have >= EG_SINK_EMBERS ? '' : BROKER_REFUSALS.stones;
}

export function buyLabel(s) {
  if (s.ok) return t('broker.label.buy', 'Buy');
  if (s.reason === 'stones') return `Need ${s.price - s.have} more`;
  if (s.reason === 'bought') return t('broker.label.bought', 'Bought');
  return t('broker.label.gone', 'Gone');
}

/**
 * @param {any} btn
 * @param {string} reason
 * @param {(reason: string) => void} tell
 */
export function refusePress(btn, reason, tell) {
  btn.setAttribute('aria-disabled', 'true');
  btn.setAttribute('title', reason);
  const word = String(btn.textContent ?? '').trim();
  const said = btn.getAttribute('aria-label') || reason;
  if (word && !said.startsWith(word)) btn.setAttribute('aria-label', `${word} - ${said}`);
  btn.onclick = (e) => {
    e?.stopPropagation?.();
    const doc = btn.ownerDocument, held = !!doc && doc.activeElement === btn, name = btn.getAttribute('aria-label'), win = btn.closest?.('.broker-win');
    tell(reason);
    if (held && btn.isConnected === false && win && name) [...(win.querySelectorAll?.('[aria-disabled="true"]') ?? [])].find((b) => b.getAttribute('aria-label') === name)?.focus?.();
  };
}

export { scopeRules };

export const BROKER_SKIN_STYLE_ID = 'broker-skin-style';
export function brokerSkinCss() {
  return [
    rarityVarsCss('.broker-shell '), SIGIL_VARS_CSS, SIGIL_KEYFRAMES_CSS, SIGIL_BLOCK_CSS, SET_BLOCK_CSS, BROKER_CSS,
    '.broker-card[data-rarity] > ul.rarity > li:first-child { color: var(--rar); letter-spacing: 0.18em; }',
    scopeRules(frameCss(), (sel) => sel.includes('broker')),
  ].join('\n');
}
export function injectBrokerSkinStyle(doc = document) {
  if (isEnhancedPlus() || doc.getElementById?.(BROKER_SKIN_STYLE_ID) || [...(doc.head?.children ?? [])].some((c) => c.id === BROKER_SKIN_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = BROKER_SKIN_STYLE_ID;
  st.textContent = brokerSkinCss();
  (doc.head ?? doc.body).append(st);
}

function classicPicture(item, wearer, onReady) {
  const img = item ? inventoryItemImage(item, wearer ?? undefined) : null;
  return img?.archive ? requestFittedIcon(img.archive, img.record, { box: SLOT_BOX.broker, dpr: screenDpr(), dye: img.dye, dyeTarget: img.dyeTarget, onReady }) : null;
}

function insigniaSign(g, hero = false) {
  const sign = el('span', `insignia-sign insig-${g.kind}${hero ? ' hero' : ''}`);
  if (g.kind === 'title') {
    const word = el('span', hero ? 'insignia-word' : 'insignia-word mono', hero ? g.name : [...g.name][0] ?? '');
    paintTitle(word, titleBadge({ title: g.key }));
    sign.append(word);
  } else sign.append(el('span', `aura-ring aura-${g.key}`));
  return sign;
}

/**
 * @param {HTMLElement} host
 * @param {{ stock: () => any[], day: () => number, now: () => number, items: () => any[], bought: () => string[], buy: (offer: any) => { ok: boolean, reason?: string|null, text?: string|null }, locked?: (() => number) | null, picture?: ((item: any) => { src: string, w: number, h: number, smooth?: boolean }|string|null) | null, wearer?: any, nameOf?: (item: any) => string, onExit?: (() => void) | null, insignia?: (() => Array<{ id: string, kind: string, key: string, price: number, name: string, owned: boolean, worn: boolean }>) | null, insigniaLoad?: (() => Promise<void>) | null, buyInsignia?: ((row: any) => Promise<{ ok: boolean, text?: string|null }>) | null, wearInsignia?: ((row: any) => Promise<{ ok: boolean, text?: string|null }>) | null, insigniaBusy?: (() => boolean) | null, panoply?: { rows: () => Array<{ id: string, name: string, kind?: string, bought: boolean, spent: boolean }>, buy: (id: string) => Promise<{ ok: boolean, text?: string|null }>, load?: (() => Promise<void>) | null, busy?: (() => boolean) | null } | null, }} deps
 * @returns {{ repaint: () => void, unmount: () => void }}
 */
export function mountBrokerWindow(host, deps) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  injectBrokerSkinStyle();
  const nameOf = deps.nameOf ?? ((it) => String(it?.name ?? ''));
  const exit = () => deps.onExit?.();
  let pickedSlot = 0;
  let pickedInsig = null, pendingInsig = null;
  let pickedPan = null, pendingPan = null;
  const outer = deps;
  deps = { ...outer, insigniaBusy: () => !!outer.insigniaBusy?.() || pendingPan !== null || !!outer.panoply?.busy?.() };
  let note = null;
  const refused = (reason) => {
    note = { ok: false, text: reason };
    noteLine.textContent = reason;
    noteLine.className = 'broker-note';
    noteLine.removeAttribute?.('hidden');
  };
  const shell = el('div', 'broker-shell');
  shell.id = 'sigil-broker';
  shell.setAttribute('role', 'dialog');
  shell.setAttribute('aria-label', t('broker.title', 'The Sigil Broker'));
  const win = el('div', 'broker-win');
  shell.append(win);
  const head = el('header', 'broker-head');
  const title = el('div', 'broker-title');
  const sub = el('p', 'broker-sub');
  const noteLine = el('p', 'broker-note');
  noteLine.setAttribute('aria-live', 'polite');
  title.append(el('h2', null, t('broker.title', 'The Sigil Broker')), sub, noteLine);
  const purse = el('span', 'broker-purse');
  const close = el('button', 'act broker-close', t('broker.close', 'Close'));
  close.setAttribute('type', 'button');
  close.onclick = (e) => { e.stopPropagation(); exit(); };
  head.append(title, purse, close);
  const body = el('div', 'broker-body');
  const list = el('ul', 'broker-offers');
  list.setAttribute('role', 'list');
  body.append(list);
  win.append(head, body);
  let card = null;
  let alive = true;
  const pressable = (row, pick) => {
    row.setAttribute('role', 'button');
    row.setAttribute('tabindex', '0');
    row.onclick = pick;
    row.onkeydown = (e) => { if (e.target === row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault?.(); pick(); } };
  };
  /** @param {{ reveal?: boolean }} [opts] */
  const render = ({ reveal = false } = {}) => {
    if (!alive) return;
    const offers = deps.stock();
    const state = { items: deps.items(), bought: deps.bought(), day: deps.day() };
    const picture = deps.picture !== undefined ? deps.picture : (it) => classicPicture(it, deps.wearer, () => render());
    sub.textContent = `New stock in ${brokerTurnText(brokerTurnsIn(deps.now()))}`;
    noteLine.textContent = note ? note.text : '';
    noteLine.className = `broker-note${note?.ok ? ' ok' : ''}`;
    if (!note) noteLine.setAttribute('hidden', ''); else noteLine.removeAttribute?.('hidden');
    purse.textContent = purseText(brokerOfferState(null, state).have, deps.locked?.() ?? 0);
    for (const c of [...list.children]) c.remove();
    for (const o of offers) {
      const s = brokerOfferState(o, state);
      const row = el('li', `broker-offer${o.slot === pickedSlot && !pickedInsig ? ' on' : ''}${s.ok ? '' : ` no-${s.reason}`}`);
      row.dataset.slot = String(o.slot);
      row.setAttribute('aria-pressed', o.slot === pickedSlot ? 'true' : 'false');
      row.setAttribute('aria-label', `${nameOf(o.item)}, ${offerSetName(o)}, ${stonesText(o.price)}`);
      const r = rarityAttr(o.item);
      if (r) row.dataset.rarity = r;
      const tile = el('span', 'tile');
      const pic = picture?.(o.item) ?? null;
      if (pic && typeof pic === 'object') tile.append(fittedImg(pic));
      else if (pic) { const img = el('img'); img.setAttribute('src', pic); img.setAttribute('alt', ''); tile.append(img); } else tile.textContent = nameOf(o.item).split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
      const frame = el('span', 'broker-frame');
      if (r) frame.dataset.rarity = r;
      markSetFrame(frame, o.item);
      frame.dataset.sigil = '';
      frame.append(tile);
      const text = el('div', 'broker-offer-body');
      text.append(el('span', 'broker-name', nameOf(o.item)), el('span', 'broker-set', `${offerSetName(o)} · ${RARITIES[r ?? 'common']?.label ?? ''}`));
      const price = el('span', 'broker-price', stonesText(o.price));
      const buy = el('button', 'act broker-buy', buyLabel(s));
      buy.setAttribute('type', 'button');
      buy.setAttribute('aria-label', s.ok ? `Buy ${nameOf(o.item)} for ${stonesText(o.price)}` : `${nameOf(o.item)}: ${BROKER_REFUSALS[s.reason] ?? ''}`);
      if (s.ok && (pendingInsig || deps.insigniaBusy?.())) buy.setAttribute('disabled', '');
      buy.onclick = (e) => {
        e.stopPropagation();
        if (pendingInsig || deps.insigniaBusy?.()) return;
        const done = deps.buy(o);
        note = done?.ok ? { ok: true, text: BROKER_SOLD(nameOf(o.item), o.price) } : { ok: false, text: done?.text ?? BROKER_REFUSALS[done?.reason] ?? t('broker.refuse.default', 'The Broker will not sell that.') };
        pickedSlot = o.slot;
        render();
      };
      if (!s.ok) refusePress(buy, BROKER_REFUSALS[s.reason] ?? '', refused);
      row.append(frame, text, price, buy);
      pressable(row, () => { pickedSlot = o.slot; pickedInsig = null; render({ reveal: true }); });
      list.append(row);
    }
    const insig = deps.insignia?.() ?? [];
    if (insig.length) {
      const head = el('li', 'broker-insignia-head');
      head.setAttribute('role', 'presentation');
      head.append(el('span', 'broker-insignia-title', INSIGNIA_HEAD), el('span', 'broker-set', INSIGNIA_SUB));
      list.append(head);
      const have = brokerOfferState(null, state).have, busy = !!deps.insigniaBusy?.();
      for (const g of insig) {
        const row = el('li', `broker-offer broker-insig${pickedInsig === g.id ? ' on' : ''}${g.owned ? ' owned' : ''}${g.worn ? ' worn' : ''}`);
        row.dataset.insignia = g.id;
        row.setAttribute('aria-pressed', pickedInsig === g.id ? 'true' : 'false');
        row.setAttribute('aria-label', `${g.name}, ${g.kind === 'title' ? t('broker.aria.title', 'a title') : t('broker.aria.aura', 'an aura')}, ${stonesText(g.price)}${g.owned ? t('broker.aria.owned', ', owned') : ''}${g.worn ? t('broker.aria.worn', ', worn') : ''}`);
        const frame = el('span', 'broker-frame insignia-frame');
        frame.append(insigniaSign(g));
        const text = el('div', 'broker-offer-body');
        text.append(el('span', 'broker-name', g.name), el('span', 'broker-set', INSIGNIA_LINE[g.kind] ?? ''));
        const price = el('span', 'broker-price', g.owned ? (g.worn ? t('broker.label.worn', 'Worn') : t('broker.label.owned', 'Owned')) : stonesText(g.price));
        const btn = el('button', 'act broker-buy', insigniaLabel(g, { have, busy, pending: pendingInsig === g.id }));
        btn.setAttribute('type', 'button');
        const can = g.owned || have >= g.price;
        if (busy || pendingInsig) btn.setAttribute('disabled', '');
        btn.onclick = (e) => {
          e.stopPropagation();
          const act = g.owned ? deps.wearInsignia : deps.buyInsignia;
          if (!act || pendingInsig) return;
          pendingInsig = g.id; pickedInsig = g.id;
          render();
          Promise.resolve().then(() => act(g)).then((done) => {
            note = done?.ok ? { ok: true, text: done.text ?? '' } : { ok: false, text: done?.text ?? t('broker.refuse.default', 'The Broker will not sell that.') };
          }, () => { note = { ok: false, text: t('broker.refuse.default', 'The Broker will not sell that.') }; }).finally(() => { pendingInsig = null; render(); });
        };
        if (!can && !busy && !pendingInsig) refusePress(btn, BROKER_REFUSALS.stones, refused);
        row.append(frame, text, price, btn);
        pressable(row, () => { pickedInsig = g.id; render({ reveal: true }); });
        list.append(row);
      }
    }
    const panRows = deps.panoply?.rows;
    const pan = typeof panRows === 'function' ? panRows() : [];
    const panPick = pickedPan && pickedSlot === -1 && !pickedInsig ? pan.find((x) => x.id === pickedPan) ?? null : null;
    if (pan.length) {
      const head = el('li', 'broker-insignia-head broker-panoply-head');
      head.setAttribute('role', 'presentation');
      head.append(el('span', 'broker-insignia-title', PANOPLY_HEAD), el('span', 'broker-set', `${stonesText(EG_SINK_EMBERS)}. ${PANOPLY_SUB}`));
      list.append(head);
      const have = brokerOfferState(null, state).have, busy = !!pendingInsig || !!deps.insigniaBusy?.();
      for (const p of pan) {
        const row = el('li', `broker-offer broker-panoply${panPick?.id === p.id ? ' on' : ''}${p.bought ? ' owned' : ''}`);
        row.dataset.panoply = p.id;
        row.setAttribute('aria-pressed', panPick?.id === p.id ? 'true' : 'false');
        row.setAttribute('aria-label', `${p.name}, ${stonesText(EG_SINK_EMBERS)}${p.bought ? t('broker.aria.bought', ', bought this week') : ''}`);
        const frame = el('span', 'broker-frame');
        frame.append(el('span', 'tile', String(p.kind ?? p.name).split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase()));
        const text = el('div', 'broker-offer-body');
        text.append(el('span', 'broker-name', p.name), el('span', 'broker-set', p.kind ?? ''));
        const price = el('span', 'broker-price', p.bought ? t('broker.label.bought', 'Bought') : stonesText(EG_SINK_EMBERS));
        const btn = el('button', 'act broker-buy', panoplyLabel(p, { have, pending: pendingPan === p.id }));
        btn.setAttribute('type', 'button');
        const why = panoplyWhy(p, have);
        if (why || busy) btn.setAttribute('disabled', '');
        if (why) btn.setAttribute('title', why);
        btn.onclick = (e) => {
          e.stopPropagation();
          if (why || pendingPan || pendingInsig || deps.insigniaBusy?.() || !deps.panoply?.buy) return;
          pendingPan = p.id; pickedPan = p.id; pickedSlot = -1; pickedInsig = null;
          render();
          Promise.resolve().then(() => deps.panoply?.buy(p.id)).then((done) => {
            note = done?.ok ? { ok: true, text: done.text ?? BROKER_SOLD(p.name, EG_SINK_EMBERS) } : { ok: false, text: done?.text ?? t('broker.refuse.default', 'The Broker will not sell that.') };
          }, () => { note = { ok: false, text: t('broker.refuse.default', 'The Broker will not sell that.') }; }).finally(() => { pendingPan = null; render(); });
        };
        row.append(frame, text, price, btn);
        pressable(row, () => { pickedPan = p.id; pickedSlot = -1; pickedInsig = null; render({ reveal: true }); });
        list.append(row);
      }
    }
    card?.remove();
    card = null;
    const pickedG = pickedInsig ? insig.find((x) => x.id === pickedInsig) : null;
    if (pickedG) {
      card = el('div', 'card broker-card broker-insignia-card');
      const hero = el('div', 'insignia-hero');
      hero.append(insigniaSign(pickedG, true));
      const [name, what, kept] = INSIGNIA_CARD[pickedG.kind] ?? [pickedG.name, '', ''];
      card.append(hero, el('h3', null, name), el('p', 'insignia-what', what), el('p', 'insignia-kept', kept));
      card.append(el('p', 'boundline', pickedG.owned ? (pickedG.worn ? t('broker.card.ownedWorn', 'Owned and worn.') : t('broker.card.owned', 'Owned.')) : `${stonesText(pickedG.price)}. One per account.`));
      body.append(card);
      if (reveal && globalThis.matchMedia?.('(max-width: 720px)')?.matches) card.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
      return;
    }
    if (panPick) {
      card = el('div', 'card broker-card broker-panoply-card');
      card.append(el('h3', null, panPick.name), el('p', 'insignia-what', PANOPLY_CARD[0]), el('p', 'insignia-kept', PANOPLY_CARD[1]));
      card.append(el('p', 'boundline', panPick.bought ? t('broker.card.bought', 'Bought this week.') : panPick.spent ? t('broker.card.spent', 'This week\'s piece is bought. Come back next week.') : `${stonesText(EG_SINK_EMBERS)}. One a week.`));
      body.append(card);
      if (reveal && globalThis.matchMedia?.('(max-width: 720px)')?.matches) card.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
      return;
    }
    const o = offers.find((x) => x.slot === pickedSlot) ?? offers[0];
    if (o) {
      card = el('div', 'card broker-card');
      const r = rarityAttr(o.item);
      if (r) card.dataset.rarity = r;
      card.append(el('h3', null, nameOf(o.item)));
      const lines = rarityLines(o.item, { sigil: false, set: false });
      if (lines.length) { const ul = el('ul', 'rarity'); for (const l of lines) ul.append(el('li', null, l)); card.append(ul); }
      const sb = sigilCard(o.item);
      if (sb) card.append(sb);
      const set = setCard(o.item, deps.wearer ?? null, nameOf);
      if (set) card.append(set);
      if (isBound(o.item)) card.append(el('p', 'boundline', BOUND_LINE));
      body.append(card);
      if (reveal && globalThis.matchMedia?.('(max-width: 720px)')?.matches) card.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    }
  };
  render();
  host.append(shell);
  if (deps.insigniaLoad) Promise.resolve().then(() => deps.insigniaLoad()).catch(() => null).then(() => render());
  if (deps.panoply?.load) Promise.resolve().then(() => deps.panoply?.load?.()).catch(() => null).then(() => render());
  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); exit(); }
  };
  globalThis.addEventListener('keydown', onKey, { capture: true });
  const offOutside = closeOnOutsideTap(shell, '.broker-win', exit);
  const tick = setInterval(() => render(), BROKER_REPAINT_MS);
  /** @type {any} */ (tick)?.unref?.();
  return {
    repaint: () => render(),
    unmount() {
      if (!alive) return;
      alive = false;
      clearInterval(tick);
      globalThis.removeEventListener('keydown', onKey, { capture: true });
      offOutside();
      shell.remove();
    },
  };
}
