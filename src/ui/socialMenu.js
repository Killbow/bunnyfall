import { isTextEntryTarget } from './input.js';
import { PIXELIFY_FIVE_FACE, PIXEL_FONT_CSS } from './pixelifyFive.js';
import { noteFirstUse } from './tutorials.js';
import { t } from './textManager.js';

export const SOCIAL_MENU_STYLE_ID = 'dagger-peermenu-style';

export const SOCIAL_MENU_CSS = `
${PIXELIFY_FIVE_FACE}
.dfpeer { position: fixed; left: 50%; top: 52%; transform: translate(-50%, 0); z-index: 6; display: none;
  min-width: 208px; max-width: min(320px, calc(100vw - 28px)); pointer-events: none;
  ${PIXEL_FONT_CSS} color: var(--bone, var(--ui-text)); }
.dfpeer[data-state="open"] { display: block; }
/* the CARD takes the pointer, not the root - ui/chatPanel.js's own split, so a gap around the box is still the world's */
.dfpeer-card { pointer-events: auto; background: rgba(14, 16, 19, .9); border: 1px solid var(--iron, var(--ui-line)); border-radius: 6px;
  backdrop-filter: blur(4px); padding: 8px; display: flex; flex-direction: column; gap: 4px;
  /* The card starts just under the crosshair, so a long list scrolls instead of running off the bottom of a short window. */
  max-height: calc(48vh - 12px); overflow-y: auto; overscroll-behavior: contain; }
.dfpeer-card:focus { outline: none; }
.dfpeer-name { font-size: 15px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; padding: 0 2px 4px;
  border-bottom: 1px solid var(--iron, var(--ui-line)); margin-bottom: 2px; }
.dfpeer-btn { display: flex; align-items: baseline; gap: 6px; width: 100%; text-align: left; min-height: 44px;
  background: var(--iron, var(--ui-line)); color: var(--bone, var(--ui-text)); border: 0; border-radius: 3px;
  font: inherit; font-size: var(--ui-fs-sm, 14px); padding: 6px 8px; cursor: pointer; }
.dfpeer-btn:hover:not([disabled]) { background: var(--brass, var(--ui-accent)); color: var(--ink, #0e1013); }
/* AUDIT SOC C12: a refused row must still be READ. At opacity .5 the dim reason measured 1.84:1 at 11px against the
   card - under every threshold there is. The opacity is .75 and the reason is its own lighter bone: 4.9:1 composited
   over the card whether the relief under it is black or bright (the numbers are in test/ui/soc5_interact.test.js). */
.dfpeer-btn[disabled] { opacity: .75; cursor: default; }
.dfpeer-btn.cancel { background: none; color: var(--dim, var(--ui-text-dim)); padding-top: 2px; padding-bottom: 2px; min-height: 0; }
.dfpeer-why { font-size: 11px; color: #c8c2b4; font-style: italic; margin-left: auto; }
.dfpeer-btn[disabled]:hover .dfpeer-why { color: #c8c2b4; }
`;

export function injectSocialMenuStyle(doc = document) {
  if (!doc?.getElementById || doc.getElementById(SOCIAL_MENU_STYLE_ID)) return;
  const s = doc.createElement('style');
  s.id = SOCIAL_MENU_STYLE_ID;
  s.textContent = SOCIAL_MENU_CSS;
  (doc.head ?? doc.body)?.append(s);
}

export function socialMenuRows({ peerId, canFriend = false, canInvite = false, whyNotFriend = null, whyNotInvite = null, canTrade, whyNotTrade = null, tradeLabel = null, canInspect, canReadPage, duelRow = null, canDeclineDuel = false, canEmote = false, throwRow = null, embraceRow = null } = {}) {
  const rows = [
    { key: 'friend', label: t('social.menu.addFriend', 'Add friend'), enabled: !!canFriend, why: canFriend ? null : (whyNotFriend ?? null), act: { k: 'friend.request', peer: peerId } },
    { key: 'invite', label: t('social.menu.inviteParty', 'Invite to party'), enabled: !!canInvite, why: canInvite ? null : (whyNotInvite ?? null), act: { k: 'party.invite', peer: peerId } },
  ];
  if (canReadPage) rows.unshift({ key: 'page', label: t('social.menu.readPage', 'Read their page'), enabled: true, why: null, act: { k: 'page.read', peer: peerId } });
  if (canInspect !== undefined) rows.unshift({ key: 'inspect', label: 'Inspect', enabled: !!canInspect, why: null, act: { k: 'profile.inspect', peer: peerId } });
  if (canTrade !== undefined) rows.push({ key: 'trade', label: tradeLabel || t('social.menu.trade', 'Trade'), enabled: !!canTrade, why: canTrade ? null : (whyNotTrade ?? null), act: { k: 'trade.request', peer: peerId } });
  if (duelRow && typeof duelRow.label === 'string' && typeof duelRow.k === 'string') rows.push({ key: 'duel', label: duelRow.label, enabled: !!duelRow.enabled, why: duelRow.enabled ? null : (duelRow.why ?? null), act: { k: duelRow.k, peer: peerId } });
  // C4: throw a party mate forward (net/coopThrowHost.js); offered only for party mates
  if (throwRow) rows.push({ key: 'throw', label: t('social.menu.throw', 'Throw forward'), enabled: !!throwRow.enabled, why: throwRow.enabled ? null : (throwRow.why ?? null), act: { k: 'coop.throw', peer: peerId } });
  // A vampire's offer to turn this player, or the answer to theirs (src/systems/vampire/embrace.js)
  if (embraceRow && typeof embraceRow.label === 'string' && typeof embraceRow.k === 'string') rows.push({ key: 'embrace', label: embraceRow.label, enabled: !!embraceRow.enabled, why: embraceRow.enabled ? null : (embraceRow.why ?? null), act: { k: embraceRow.k, peer: peerId } });
  if (canDeclineDuel) rows.push({ key: 'duel-decline', label: t('social.menu.declineDuel', 'Decline duel'), enabled: true, why: null, act: { k: 'duel.decline', peer: peerId } });
  if (canEmote) rows.unshift({ key: 'emotes', label: 'Emotes', enabled: true, why: null, act: { k: 'emote.wheel', peer: peerId } });
  rows.push({ key: 'cancel', label: 'Cancel', enabled: true, why: null, act: null });
  return rows;
}

/** @returns {{ id: string, label: string, disabled?: true, why?: string|null }[]} */
export function socialPlaqueRows(peerId, acts) {
  if (!peerId || !acts) return [];
  return socialMenuRows({ peerId, ...acts }).filter((r) => r.act)
    .map((r) => (r.enabled ? { id: r.key, label: r.label } : { id: r.key, label: r.label, disabled: true, why: r.why ?? null }));
}

/** @returns {{ act: object|null, refusal: string|null }|null} */
export function plaqueRowFor(id, peerId, acts) {
  if (!peerId || !acts) return null;
  const r = socialMenuRows({ peerId, ...acts }).find((x) => x.key === id && x.act);
  if (!r) return null;
  return r.enabled ? { act: r.act, refusal: null } : { act: null, refusal: `${r.label}: ${r.why || t('social.menu.notNow', 'not now')}.` };
}

export function createSocialMenu({ onAct = null, canOpen = () => true, onOpen = null, onClose = null, above = () => false, doc = document, win = globalThis } = {}) {
  injectSocialMenuStyle(doc);
  const el = (tag, cls, text) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const root = el('div', 'dfpeer');
  root.dataset.state = 'closed';
  const card = el('div', 'dfpeer-card');
  card.setAttribute('role', 'menu');
  card.setAttribute('tabindex', '-1');
  const nameNode = el('div', 'dfpeer-name');
  card.setAttribute('aria-labelledby', 'dfpeer-name-node');
  nameNode.id = 'dfpeer-name-node';
  card.append(nameNode);
  root.append(card);
  doc.body?.append(root);

  let alive = true;
  let open = false;
  let shown = null;

  const paint = (name, rows) => {
    nameNode.textContent = name || t('social.menu.someone', 'Someone');
    card.replaceChildren(nameNode);
    for (const row of rows) {
      const b = el('button', `dfpeer-btn${row.key === 'cancel' ? ' cancel' : ''}`);
      b.type = 'button';
      b.dataset.row = row.key;
      b.setAttribute('role', 'menuitem');
      b.append(el('span', 'dfpeer-label', row.label));
      if (!row.enabled && row.why) b.append(el('span', 'dfpeer-why', row.why));
      if (!row.enabled) { b.disabled = true; b.setAttribute('disabled', ''); }
      if (row.why) b.title = row.why;
      b.addEventListener('click', () => {
        if (!open || b.disabled) return;
        const act = row.act;
        // The card closes first, so a failed send never leaves it open over a peer who walked away.
        hide();
        if (act) onAct?.(act, row);
      });
      card.append(b);
    }
  };

  const hide = () => {
    if (!alive || !open) return false;
    open = false;
    shown = null;
    root.dataset.state = 'closed';
    onClose?.();
    return true;
  };

  const show = ({ name = null, peerId = null, actions = null } = {}) => {
    if (!alive || !peerId || !canOpen()) return false;
    noteFirstUse('party');
    const rows = socialMenuRows({ peerId, ...(actions ?? {}) });
    paint(name, rows);
    shown = { peerId, rows };
    const was = open;
    open = true;
    root.dataset.state = 'open';
    card.focus?.();
    if (!was) onOpen?.();
    return true;
  };

  const onKey = (e) => {
    if (!open) return;
    if (isTextEntryTarget(e.target)) return;
    if (e.code !== 'Escape') return;
    if (above()) return;
    e.preventDefault();
    // No other window listener sees this Escape, so the host's pause door and sibling surfaces stay put.
    e.stopImmediatePropagation();
    hide();
  };
  win.addEventListener('keydown', onKey, true);
  const swallow = (e) => e.stopPropagation();
  for (const t of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) card.addEventListener(t, swallow);

  return {
    root,
    show, hide,
    isOpen: () => open,
    peerId: () => shown?.peerId ?? null,
    render({ covered = false } = {}) {
      if (!alive) return;
      if (covered && open) hide();
    },
    destroy() {
      if (!alive) return;
      alive = false;
      open = false;
      win.removeEventListener('keydown', onKey, true);
      root.remove?.();
    },
  };
}
