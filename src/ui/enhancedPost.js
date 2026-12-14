// @ts-check
import { REFUSALS } from '../net/accountClient.js';
import { placeBeside } from './enhancedTimers.js';
import { reportPane, reportPaneKey } from './enhancedReport.js';
import { t } from './textManager.js';
import { claimableOf } from '../net/postLaw.js';

const goldText = (/** @type {number} */ gold) => t('post.gold', '{gold, number} gold', { gold });

export const POST_TICK_MS = 500;

const POST_WORDS = Object.freeze({
  'signed-out': 'Sign in to an account to receive post.',
  busy: 'A claim is already under way.',
});
export const postRefusalText = (/** @type {string|undefined} */ w) => (w && (POST_WORDS[w] ?? REFUSALS[w])) || t('post.refusalDefault', 'The mailbox could not do that right now. Try again in a moment.');

export const postDayText = (/** @type {number} */ sentAtS) => new Date(sentAtS * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export const postRarity = (/** @type {string|null} */ r) => (typeof r === 'string' && /^[a-z]{1,16}$/.test(r) ? r : null);

/**
 * @param {Document} doc
 * @param {{ onOpen: () => void, open?: boolean, count?: number }} o
 */
export function postMark(doc, { onOpen, open = false, count = 0 }) {
  const b = doc.createElement('button');
  b.type = 'button';
  b.className = 'px-postmark';
  b.setAttribute('aria-haspopup', 'dialog');
  b.setAttribute('aria-expanded', open ? 'true' : 'false');
  b.title = t('post.mailbox', 'Mailbox');
  const env = doc.createElement('span');
  env.className = 'px-envelope';
  env.setAttribute('aria-hidden', 'true');
  const badge = doc.createElement('span');
  badge.className = 'px-postbadge';
  badge.setAttribute('aria-hidden', 'true');
  b.append(env, badge);
  setPostCount(b, count);
  b.addEventListener('click', () => onOpen());
  return b;
}

export function setPostCount(/** @type {any} */ mark, /** @type {number} */ count) {
  const n = Number.isSafeInteger(count) && count > 0 ? count : 0;
  const badge = mark?.querySelector?.('.px-postbadge');
  const text = n ? (n > 99 ? '99+' : String(n)) : '';
  if (badge && badge.textContent !== text) badge.textContent = text;
  mark?.setAttribute?.('aria-label', n ? `Mailbox: ${n} waiting` : t('post.mailbox', 'Mailbox'));
  mark?.classList?.toggle?.('waiting', n > 0);
}

/**
 * @param {any} mark
 * @param {() => any} box
 */
export function watchPostMark(mark, box, every = POST_TICK_MS) {
  let seen = -1;
  let tick = null;
  const step = () => {
    if (mark?.isConnected === false && tick) { clearInterval(tick); tick = null; return; }
    const b = box();
    if (!b || b.version === seen) return;
    seen = b.version;
    setPostCount(mark, b.waiting);
  };
  step();
  tick = setInterval(step, every);
  return () => { if (tick) clearInterval(tick); tick = null; };
}

/**
 * @param {any} mark
 * @param {any} glass
 * @param {any} profile
 * @param {any} host
 */
export function anchorPost(mark, glass, profile, host, gap = 10) {
  const place = () => { if (glass) placeBeside(glass, profile, host, gap); placeBeside(mark, glass ?? profile, host, gap); };
  globalThis.requestAnimationFrame?.(place);
  const RO = globalThis.ResizeObserver;
  const ro = RO ? new RO(place) : null;
  for (const n of [profile, glass, host]) if (n) ro?.observe?.(n);
  globalThis.addEventListener?.('resize', place);
  globalThis.document?.fonts?.ready?.then?.(place).catch?.(() => {});
  return () => { ro?.disconnect?.(); globalThis.removeEventListener?.('resize', place); };
}

/**
 * @param {Document} doc
 * @param {{ box: () => any, onClose: () => void, every?: number, keep?: { openId?: string|null, said?: string, ok?: boolean, view?: string|null, which?: string, reportId?: string } }} o
 */
export function postWindow(doc, { box, onClose, every = POST_TICK_MS, keep = {} }) {
  const el = (/** @type {string} */ tag, /** @type {string|null} */ cls, /** @type {string|null} */ text = null) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const button = (/** @type {string} */ cls, /** @type {string} */ text, /** @type {() => void} */ fn) => {
    const b = /** @type {any} */ (el('button', `act ${cls}`, text));
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  const win = el('div', 'px-win px-postwin');
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-modal', 'true');
  win.setAttribute('aria-labelledby', 'pm-title');
  for (const c of ['tl', 'tr', 'bl', 'br']) win.append(el('span', `px-gem px-corner px-${c}`));
  const body = el('div', 'px-body');
  const head = el('div', 'pm-head');
  const title = el('h3', 'pm-title', t('post.mailbox', 'Mailbox'));
  title.id = 'pm-title';
  const close = button('pm-close', 'Close', () => onClose());
  head.append(title, close);
  const say = el('p', 'pm-say');
  say.setAttribute('role', 'status');
  const view = el('div', 'pm-view');
  body.append(head, say, view);
  win.append(body);

  /** @type {string|null} */
  let openId = typeof keep.openId === 'string' ? keep.openId : null;
  /** @type {any} */
  let opened = null;
  /** @type {string|null} */
  let seen = null;
  /** @type {any} */ let pane = null;
  /** @type {string|null} */ let focusTo = null;
  const tell = (/** @type {string} */ text, ok = false) => { keep.said = text; keep.ok = ok; say.textContent = text; say.classList?.toggle?.('ok', ok); };
  if (keep.said) tell(keep.said, !!keep.ok);
  const setOpen = (/** @type {string|null} */ id) => { openId = id; keep.openId = id; };

  const focusKeyOf = () => {
    const a = /** @type {any} */ (doc).activeElement;
    return a && view.contains?.(a) ? (a.getAttribute?.('data-key') ?? null) : null;
  };
  const keyed = (/** @type {any} */ n, /** @type {string} */ key) => { n.setAttribute('data-key', key); n.setAttribute('data-focus', `pm-${key}`); return n; };
  const focusKey = (/** @type {string|null} */ key) => {
    if (!key) return;
    const n = /** @type {HTMLElement|null} */ (view.querySelector?.(`[data-key="${key}"]`));
    if (n) { n.focus?.({ preventScroll: true }); return; }
    const first = keep.view ? /** @type {HTMLElement|null} */ (view.querySelector?.('[data-key]:not([disabled])')) : null;
    (first ?? close).focus?.();
  };

  const empty = (/** @type {string} */ text) => view.append(el('p', 'pm-empty', text));

  const go = (/** @type {string|null} */ to, /** @type {any} */ extra = {}) => {
    const { focus = null, ...rest } = extra;
    keep.view = to;
    Object.assign(keep, rest);
    setOpen(null); opened = null; pane = null;
    tell('');
    focusTo = focus;
    draw(true);
  };
  const reportDoors = (/** @type {any} */ b) => {
    if (!b?.desk || b.state === 'unknown' || b.state === 'signed-out') return;
    const doors = el('div', 'pm-foot pm-doors');
    doors.append(keyed(button('pm-report', t('report.door', 'Report a bug or exploit'), () => go('report', { focus: 'kind-exploit' })), 'report'));
    if (b.reports) doors.append(keyed(button('pm-inbox', b.reports.unread ? t('report.inboxDoorNew', 'Private reports ({n} new)', { n: b.reports.unread }) : t('report.inboxDoor', 'Private reports'), () => go('inbox', { which: 'open', focus: 'tab-open' })), 'inbox'));
    view.append(doors);
  };
  const kit = (/** @type {any} */ b) => ({
    keep, box: b, el, button, keyed, tell, go, day: postDayText,
    refusal: (/** @type {string|undefined} */ w) => (w === 'signed-out' ? t('report.signIn', 'Sign in to an account to send a private report.') : postRefusalText(w)),
    held: focusKeyOf, focus: (/** @type {string|null} */ key) => { if (key) focusKey(key); },
  });

  const drawList = (/** @type {any} */ b) => {
    if (!b || b.state === 'unknown') { empty(t('post.looking', 'Looking in your mailbox...')); return; }
    if (b.state === 'signed-out') { empty(postRefusalText('signed-out')); return; }
    if (b.state === 'guest') { empty(postRefusalText('post-needs-account')); return; }
    if (b.state === 'error' && !b.post.length) {
      empty(t('post.readFailed', 'The mailbox could not be read right now.'));
      view.append(keyed(button('pm-retry', t('post.tryAgain', 'Try again'), () => { b.refresh?.()?.catch?.(() => {}); focusTo = 'retry'; }), 'retry'));
      return;
    }
    if (!b.post.length) { empty(t('post.empty', 'Your mailbox is empty.')); return; }
    const waiting = b.post.filter((/** @type {any} */ p) => claimableOf(p) && !p.claimed).length;
    if (waiting >= 2) {
      const row = el('div', 'pm-foot pm-claimrow');
      const all = keyed(button('pm-claimall', b.claimingAll ? t('post.claiming', 'Claiming...') : t('post.claimAll', 'Claim all ({n})', { n: waiting }), () => claimAllNow()), 'claimall');
      if (b.busy || b.claimingAll) all.disabled = true;
      row.append(all);
      view.append(row);
    }
    const list = el('div', 'pm-list');
    for (const p of b.post) {
      const row = /** @type {any} */ (keyed(el('button', `pm-row${p.read ? '' : ' unread'}${claimableOf(p) && !p.claimed ? ' gift' : ''}`), p.id));
      row.type = 'button';
      const text = el('span', 'pm-text');
      text.append(el('span', 'pm-subject', p.subject), el('span', 'pm-from', `${p.from} - ${postDayText(p.sentAt)}`));
      row.append(el('span', 'pm-dot'), text);
      if (!p.read) row.append(el('span', 'pm-sr', t('post.unreadSr', ' - unread')));
      if (claimableOf(p)) {
        const chip = el('span', 'pm-chip');
        const name = el('span', null, p.item ? p.item.name : goldText(p.gold));
        const rar = p.item ? postRarity(p.item.rarity) : null;
        if (rar) name.setAttribute('data-rarity', rar);
        chip.append(name, el('span', 'pm-state', p.claimed ? t('post.stateClaimed', 'Claimed') : t('post.stateWaiting', 'Waiting')));
        row.append(chip);
      }
      row.addEventListener('click', () => openOne(p.id));
      list.append(row);
    }
    view.append(list);
  };

  const drawOne = (/** @type {any} */ b) => {
    const head = b?.post?.find((/** @type {any} */ p) => p.id === openId) ?? null;
    if (!head) { setOpen(null); opened = null; drawList(b); return; }
    const back = keyed(button('pm-back', t('post.back', 'Back'), () => { const was = openId; setOpen(null); opened = null; tell(''); focusTo = was; draw(true); }), 'back');
    const piece = el('article', 'pm-piece');
    piece.append(el('h4', 'pm-subject', head.subject), el('p', 'pm-from', t('post.fromLine', 'From {from} - {day}', { from: head.from, day: postDayText(head.sentAt) })));
    if (opened?.error) {
      piece.append(el('p', 'pm-body', t('post.openFailed', 'This message could not be opened.')));
      piece.append(keyed(button('pm-retry', t('post.tryAgain', 'Try again'), () => { focusTo = 'retry'; openOne(head.id); }), 'retry'));
    } else piece.append(el('p', 'pm-body', opened?.body ?? t('post.opening', 'Opening...')));
    if (claimableOf(head)) {
      const card = el('div', 'pm-item');
      const label = [head.item?.name, head.gold ? goldText(head.gold) : null].filter(Boolean).join(', ');
      const name = el('span', 'pm-itemname', label);
      const rar = head.item ? postRarity(head.item.rarity) : null;
      if (rar) name.setAttribute('data-rarity', rar);
      card.append(name);
      if (head.claimed) card.append(el('span', 'pm-state', t('post.claimedDot', 'Claimed.')));
      else {
        const claim = keyed(button('pm-claim', b.busy ? t('post.claiming', 'Claiming...') : t('post.claim', 'Claim'), () => claimOne(head.id)), 'claim');
        claim.setAttribute('aria-label', t('post.claimItem', 'Claim {name}', { name: label }));
        if (b.busy || b.claimingAll) claim.disabled = true;
        card.append(claim);
      }
      piece.append(card);
    }
    const foot = el('div', 'pm-foot');
    foot.append(back);
    if (!claimableOf(head) || head.claimed) foot.append(keyed(button('pm-throw', t('post.throwAway', 'Throw away'), () => throwOne(head.id)), 'throw'));
    piece.append(foot);
    view.append(piece);
  };

  const draw = (force = false) => {
    const b = box();
    const v = b ? `${b.version}.${b.desk?.version ?? 0}` : '-';
    if (!force && v === seen) return;
    seen = v;
    const paned = !!(keep.view && b?.desk);
    title.textContent = !paned ? t('post.title', 'Mailbox') : keep.view === 'report' ? t('report.title', 'Report privately') : t('report.inboxDoor', 'Private reports');
    if (paned && pane && pane.key === reportPaneKey(keep, b)) {
      pane.update();
      if (focusTo) { const to = focusTo; focusTo = null; focusKey(to); }
      return;
    }
    if (!paned) pane = null;
    const had = focusKeyOf();
    view.textContent = '';
    if (paned) { pane = reportPane(kit(b)); view.append(pane.root); }
    else if (openId) drawOne(b);
    else { drawList(b); reportDoors(b); }
    if (say.textContent !== (keep.said ?? '')) say.textContent = keep.said ?? '';
    const to = focusTo ?? had;
    focusTo = null;
    focusKey(to);
  };

  const openOne = async (/** @type {string} */ id, again = false) => {
    setOpen(id); opened = null;
    if (!again) tell('');
    focusTo = 'back';
    draw(true);
    const b = box();
    const r = b ? await b.open(id) : { ok: false, error: 'signed-out' };
    if (openId !== id) return;
    if (r.ok) opened = r.post;
    else { tell(postRefusalText(r.error)); if (r.error === 'no-post') setOpen(null); else opened = { error: r.error }; }
    draw(true);
  };
  const claimOne = async (/** @type {string} */ id) => {
    const b = box();
    if (!b || b.busy) return;
    tell('');
    const going = b.claim(id);
    focusTo = 'claim';
    draw(true);
    const r = await going;
    if (r.ok) {
      const lines = [...(r.item ? [t('post.inPack', '{name} is in your pack.', { name: r.item.name })] : []), ...(r.gold ? [t('post.inPurse', '{gold, number} gold is in your purse.', { gold: r.gold })] : [])];
      tell(lines.join(' ') || t('post.inPack', '{name} is in your pack.', { name: 'The item' }), true);
      focusTo = 'back';
    }
    else tell(postRefusalText(r.error));
    draw(true);
  };
  const claimAllNow = async () => {
    const b = box();
    if (!b || b.busy || b.claimingAll) return;
    tell('');
    const going = b.claimAll();
    focusTo = 'claimall';
    draw(true);
    const r = await going;
    const n = r.items?.length ?? 0;
    const got = [...(n ? [t('post.claimedAll', 'Claimed {n, plural, one {# item} other {# items}} to your pack.', { n })] : []),
      ...(r.gold ? [t('post.inPurse', '{gold, number} gold is in your purse.', { gold: r.gold })] : [])].join(' ');
    if (r.ok) tell(got || t('post.claimedAll', 'Claimed {n, plural, one {# item} other {# items}} to your pack.', { n }), true);
    else tell(got ? `${got} ${postRefusalText(r.error)}` : postRefusalText(r.error));
    draw(true);
  };
  const throwOne = async (/** @type {string} */ id) => {
    const b = box();
    if (!b) return;
    const r = await b.remove(id);
    if (r.ok) { setOpen(null); opened = null; tell(''); } else tell(postRefusalText(r.error));
    draw(true);
    if (r.ok) (view.querySelector?.('.pm-row') ?? close).focus?.();
  };

  const b0 = box();
  if (b0 && (b0.state === 'unknown' || b0.state === 'error')) b0.refresh?.()?.catch?.(() => {});
  draw(true);
  if (openId) openOne(openId, true);
  let tick = null;
  const step = () => { if (win.isConnected === false && tick) { clearInterval(tick); tick = null; return; } draw(); };
  tick = setInterval(step, every);
  if (!openId) {
    globalThis.requestAnimationFrame?.(() => {
      const a = /** @type {any} */ (doc).activeElement;
      if (a && win.contains?.(a)) return;
      if (keep.view === 'report') focusKey(`kind-${box()?.desk?.draft?.kind ?? 'exploit'}`); else close.focus?.();
    });
  }
  return { root: win, stop: () => { if (tick) clearInterval(tick); tick = null; }, draw, close, openOne };
}
