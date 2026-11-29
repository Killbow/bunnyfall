// @ts-check
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction } from './input.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { BOUNTY_CSS, rarityVarsCss } from './enhancedPlusStyle.js';
import { frameCss } from './enhancedFrame.js';
import { isEnhancedPlus } from './uiSkin.js';
import { scopeRules } from './brokerWindow.js';
import { bountyTimeText, BOUNTY_ACTIVE_MAX } from '../guilds/bountyBoard.js';
import { rankLine } from './huntRank.js';
import { BOSS_TRAIT_WORDS } from '../characters/bossTraits.js';
import { t, intlLocale } from './textManager.js';

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const button = (cls, text, onPress) => {
  const b = el('button', `act ${cls}`, text);
  b.setAttribute('type', 'button');
  b.onclick = (e) => { e.stopPropagation(); onPress(); };
  return b;
};

export function itemHint(rule) {
  const cond = rule.condition >= 1 ? t('hunt.board.condFull', 'in full condition') : rule.condition >= 0.75 ? t('hunt.board.condLight', 'lightly worn (75% condition)') : t('hunt.board.condWell', 'well worn (50% condition)');
  return rule.magicChance > 0 ? `a weapon or armor piece ${cond}, Common or Magic` : `a Common weapon or armor piece, ${cond}`;
}
export function stateWord(row) {
  if (row.state === 'held') return `${row.held?.killed ?? 0}/${row.posting.count} slain`;
  if (row.state === 'paid') return t('hunt.board.claimed', 'Claimed');
  if (row.state === 'full') return t('hunt.board.handsFull', 'Hands full');
  return row.mates?.length ? `${row.mates[0]} is hunting` : t('hunt.board.open', 'Open');
}
export const markStateWord = (/** @type {string} */ state) => (state === 'held' ? t('hunt.mark.stateHeld', 'Hunting')
  : state === 'paid' ? t('hunt.mark.statePaid', 'Slain') : t('hunt.mark.stateOpen', 'Open'));
export function nextOpenNotice(rows, from) {
  for (let k = 1; k < rows.length; k++) {
    const i = (from + k) % rows.length;
    if (rows[i]?.state === 'open') return i;
  }
  return from;
}
export const LANDED_LINE = 'Taken. Pick it on the left to share it or give it up.';
export const BOUNTY_REPAINT_MS = 5_000;

export const BOUNTY_SKIN_STYLE_ID = 'bounty-skin-style';
export const bountySkinCss = () => [rarityVarsCss('.bounty-shell '), BOUNTY_CSS, scopeRules(frameCss(), (sel) => sel.includes('bounty'))].join('\n');
function injectSkin(doc = document) {
  if (isEnhancedPlus() || doc.getElementById?.(BOUNTY_SKIN_STYLE_ID)) return;
  const st = doc.createElement('style');
  st.id = BOUNTY_SKIN_STYLE_ID;
  st.textContent = bountySkinCss();
  (doc.head ?? doc.body).append(st);
}

function shellOf(host, label, exit) {
  injectEnhancedStyle();
  injectEnhancedFonts();
  injectSkin();
  const shell = el('div', 'bounty-shell');
  shell.setAttribute('role', 'dialog');
  shell.setAttribute('aria-label', label);
  const win = el('div', 'bounty-win');
  shell.append(win);
  host.append(shell);
  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); exit(); }
  };
  globalThis.addEventListener('keydown', onKey, { capture: true });
  const offOutside = closeOnOutsideTap(shell, '.bounty-win', exit);
  return { shell, win, off: () => { globalThis.removeEventListener('keydown', onKey, { capture: true }); offOutside(); shell.remove(); } };
}

/**
 * @param {HTMLElement} host
 * @param {{ town:{name:string}, rows:() => any[], held:() => any[], nextDayIn:() => number, inParty:() => boolean, take:(id:string) => {ok:boolean, text?:string}, drop:(id:string) => {ok:boolean}, share:(id:string) => {ok:boolean, shut?:Array<{name:string, lv:number, low:boolean}>}, hunt?: () => ({ rank: any, mark: any, takeMark: (id:string) => {ok:boolean, text?:string}, dropMark: (id:string) => {ok:boolean} } | null), onExit?: (() => void) | null }} deps
 */
export function mountBountyBoard(host, deps) {
  const exit = () => deps.onExit?.();
  const { win, off } = shellOf(host, `Bounty board of ${deps.town.name}`, exit);
  const head = el('header', 'bounty-head');
  const title = el('div', 'bounty-title');
  const sub = el('p', 'bounty-sub');
  const note = el('p', 'bounty-note');
  note.setAttribute('aria-live', 'polite');
  const rankBox = el('div', 'bounty-rankbox');
  title.append(el('h2', null, `Bounty Board of ${deps.town.name}`), sub, rankBox, note);
  head.append(title, button('bounty-close', 'Close', exit));
  const body = el('div', 'bounty-body');
  const side = el('div', 'bounty-side');
  const list = el('ul', 'bounty-posts');
  list.setAttribute('role', 'list');
  const heldHead = el('h3', 'bounty-heldhead', t('hunt.board.yourBounties', 'Your bounties'));
  const heldList = el('ul', 'bounty-held');
  side.append(list, heldHead, heldList);
  body.append(side);
  win.append(head, body);
  let picked = /** @type {number|'mark'} */ (0);
  let card = null;
  let word = null;
  let armed = null;
  let landed = null;
  let alive = true;

  const FOCUS_RE = /\b(bounty-post-i(?:\d+|mark)|bounty-take|bounty-share|bounty-drop)\b/;
  const focusKey = () => { const m = FOCUS_RE.exec(String(globalThis.document?.activeElement?.className ?? '')); return m ? m[1] : null; };
  const render = (keep = focusKey()) => {
    draw();
    if (keep) /** @type {HTMLElement|null} */ (win.querySelector?.(`.${keep}`))?.focus?.();
  };
  const draw = () => {
    if (!alive) return;
    const rows = deps.rows();
    const held = deps.held();
    sub.textContent = `New notices in ${bountyTimeText(deps.nextDayIn())} · ${held.length} of ${BOUNTY_ACTIVE_MAX} bounties held`;
    note.textContent = word?.text ?? '';
    note.className = `bounty-note${word?.ok ? ' ok' : ''}`;
    for (const c of [...list.children]) c.remove();
    const hv = deps.hunt?.() ?? null;
    for (const c of [...rankBox.children]) c.remove();
    const rl = rankLine(el, hv?.rank ?? null);
    if (rl) rankBox.append(rl);
    const mk = hv?.mark ?? null;
    if (picked === 'mark' && !mk) picked = 0;
    if (mk) list.append(markRow(mk));
    if (!rows.length) list.append(el('li', 'bounty-empty', t('hunt.board.noneToday', 'No bounties are posted here today.')));
    rows.forEach((r, i) => {
      const p = r.posting;
      const li = el('li', `bounty-post bounty-post-i${i}${i === picked ? ' on' : ''} st-${r.state}`);
      li.setAttribute('role', 'button');
      li.setAttribute('tabindex', '0');
      li.setAttribute('aria-pressed', i === picked ? 'true' : 'false');
      const main = el('div', 'bounty-post-body');
      main.append(el('span', 'bounty-post-title', p.title), el('span', 'bounty-post-meta', `Tier ${p.tier} · ${p.count} ${p.foes} · ${p.graveyard ? 'graveyard' : p.kind === 'dungeon' ? 'dungeon' : p.far} · ${p.gold} gold`));
      li.append(main, el('span', `bounty-state st-${r.state}`, stateWord(r)));
      const pick = () => { picked = i; word = null; armed = null; landed = null; render(); };
      li.onclick = pick;
      li.onkeydown = (e) => { if (e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault?.(); pick(); } };
      list.append(li);
    });
    for (const c of [...heldList.children]) c.remove();
    heldHead.style.display = held.length ? '' : 'none';
    for (const h of held) {
      const li = el('li', 'bounty-heldrow');
      li.append(el('span', 'bounty-post-title', `${h.posting.title} · ${h.posting.town.name} · Tier ${h.posting.tier}`),
        el('span', 'bounty-post-meta', `${h.killed}/${h.posting.count} slain · ${bountyTimeText(h.left)} left${h.from ? ` · from ${h.from}` : ''}`));
      heldList.append(li);
    }
    card?.remove();
    card = null;
    if (picked === 'mark' && mk) { card = markCard(mk, hv); body.append(card); return; }
    const r = rows[/** @type {number} */ (picked)] ?? rows[0];
    if (!r) return;
    const p = r.posting;
    card = el('div', 'bounty-card');
    const page = el('div', 'bounty-cardpage');
    page.append(el('h3', null, p.title));
    page.append(el('p', 'bounty-tier', p.tierLabel));
    page.append(el('p', 'bounty-story', p.story));
    page.append(el('p', 'bounty-poster', `- posted by ${p.poster}`));
    const mapLine = el('p', 'bounty-mapline', p.mapLine);
    page.append(mapLine);
    const reward = el('div', 'bounty-reward');
    reward.append(el('span', 'bounty-reward-head', t('hunt.board.reward', 'Reward')), el('span', 'bounty-gold', `${p.gold} gold pieces`), el('span', 'bounty-itemhint', itemHint(p.item)));
    page.append(reward);
    if (r.held) page.append(el('p', 'bounty-progress', `${r.held.killed} of ${p.count} slain · ${bountyTimeText(r.held.left)} left`));
    if (r.mates?.length && r.state !== 'held') page.append(el('p', 'bounty-mates', `${r.mates.join(', ')} ${r.mates.length > 1 ? 'are' : 'is'} already on this hunt. Take it to join them.`));
    card.append(page);
    const acts = el('div', 'bounty-acts');
    if (r.state === 'open') {
      acts.append(button('primary bounty-take', r.mates?.length ? t('hunt.board.joinHunt', 'Join the hunt') : t('hunt.board.takeBounty', 'Take bounty'), () => {
        const keep = focusKey();
        const done = deps.take(p.id);
        word = done.ok ? { ok: true, text: `Taken: ${p.title}. Look for the black circle on your map.` } : { ok: false, text: done.text ?? t('hunt.board.cannotTake', 'You cannot take that.') };
        if (done.ok) { const at = /** @type {number} */ (picked); const next = nextOpenNotice(deps.rows(), at); landed = next === at ? p.slotKey : null; picked = next; }
        armed = null;
        render(keep);
      }));
    } else if (r.state === 'held' && landed === p.slotKey) {
      acts.append(el('p', 'bounty-why bounty-landed', LANDED_LINE));
    } else if (r.state === 'held') {
      const heldId = deps.held().find((h) => h.posting.slotKey === p.slotKey)?.id ?? p.id;
      acts.append(button('bounty-drop', armed === heldId ? t('hunt.board.giveUpConfirm', 'Click again to give up') : t('hunt.board.giveUp', 'Give up'), () => {
        if (armed !== heldId) { armed = heldId; render(); return; }
        armed = null;
        const keep = focusKey();
        deps.drop(heldId);
        word = { ok: false, text: `You gave up the hunt for the ${p.foes}.` };
        render(keep === 'bounty-drop' ? 'bounty-take' : keep);
      }));
      if (deps.inParty() && !r.held?.shared) acts.append(button('bounty-share', t('hunt.board.shareParty', 'Share with party'), () => {
        const done = deps.share(heldId);
        const shut = (done?.shut ?? []).map((m) => `${m.name} (level ${m.lv}) is too ${m.low ? 'low' : 'high'} level to take it but can help`);
        word = { ok: !shut.length, text: shut.length ? `Shared. ${shut.join('; ')}.` : t('hunt.board.sharedParty', 'Shared with your party.') };
        render();
      }));
    } else {
      const why = el('p', 'bounty-why', r.state === 'paid' ? t('hunt.board.alreadyClaimed', 'You have already claimed this bounty today.') : `You can hold no more than ${BOUNTY_ACTIVE_MAX} bounties at once.`);
      acts.append(why);
    }
    card.append(acts);
    body.append(card);
  };
  function markRow(/** @type {any} */ mk) {
    const p = mk.posting;
    const li = el('li', ['bounty-post', 'bounty-mark', 'bounty-post-imark', picked === 'mark' ? 'on' : '', `st-${mk.state}`].filter(Boolean).join(' '));
    li.setAttribute('role', 'button');
    li.setAttribute('tabindex', '0');
    li.setAttribute('aria-pressed', picked === 'mark' ? 'true' : 'false');
    const main = el('div', 'bounty-post-body');
    main.append(el('span', 'bounty-post-title', p.title), el('span', 'bounty-post-meta', t('hunt.mark.meta', 'Named beast · Tier {tier} · {gold} gold · a trophy', { tier: p.tier, gold: p.gold })));
    li.append(main, el('span', ['bounty-state', `st-${mk.state}`].join(' '), markStateWord(mk.state)));
    const pick = () => { picked = 'mark'; word = null; armed = null; landed = null; render(); };
    li.onclick = pick;
    li.onkeydown = (e) => { if (e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault?.(); pick(); } };
    return li;
  }
  const traitList = (/** @type {string[]} */ names) => {
    try { return new Intl.ListFormat(intlLocale(), { type: 'conjunction' }).format(names); } catch { return names.join(', '); }
  };
  function markCard(/** @type {any} */ mk, /** @type {any} */ hv) {
    const p = mk.posting;
    const c = el('div', 'bounty-card bounty-markcard');
    const page = el('div', 'bounty-cardpage');
    page.append(el('h3', null, p.title), el('p', 'bounty-tier', p.tierLabel), el('p', 'bounty-story', p.story));
    const traits = (p.traits ?? []).map((id) => BOSS_TRAIT_WORDS[/** @type {keyof typeof BOSS_TRAIT_WORDS} */ (id)]?.() ?? id);
    if (traits.length) page.append(el('p', 'bounty-marktraits', t('hunt.mark.traitsList', 'Its traits: {traits}.', { traits: traitList(traits) })));
    page.append(el('p', 'bounty-poster', `- ${t('hunt.mark.postedBy', 'posted by {poster}', { poster: p.poster })}`), el('p', 'bounty-mapline', p.mapLine));
    const reward = el('div', 'bounty-reward');
    reward.append(el('span', 'bounty-reward-head', t('hunt.mark.rewardHead', 'Reward')), el('span', 'bounty-gold', t('hunt.mark.gold', '{gold} gold pieces', { gold: p.gold })), el('span', 'bounty-itemhint', t('hunt.mark.rewardHint', 'a mounted trophy of the beast, to hang in your home')));
    page.append(reward);
    c.append(page);
    const acts = el('div', 'bounty-acts');
    if (mk.state === 'open') {
      acts.append(button('primary bounty-take', t('hunt.mark.take', 'Take bounty'), () => {
        const done = hv?.takeMark?.(p.id) ?? { ok: false };
        word = done.ok ? { ok: true, text: t('hunt.mark.tookLine', 'Taken: {title}. Look for the black circle on your map.', { title: p.title }) } : { ok: false, text: done.text ?? t('hunt.mark.cannot', 'You cannot take that.') };
        armed = null;
        render();
      }));
    } else if (mk.state === 'held') {
      acts.append(button('bounty-drop', armed === p.id ? t('hunt.mark.dropArmed', 'Click again to give up') : t('hunt.mark.drop', 'Give up'), () => {
        if (armed !== p.id) { armed = p.id; render(); return; }
        armed = null;
        hv?.dropMark?.(p.id);
        word = { ok: false, text: t('hunt.mark.gaveUp', 'You gave up the hunt for {title}.', { title: p.title }) };
        render('bounty-take');
      }));
    } else acts.append(el('p', 'bounty-why', t('hunt.mark.slainWeek', 'You have slain this week\'s named beast. A new one is posted at the Turning.')));
    c.append(acts);
    return c;
  }
  render();
  const tick = setInterval(render, BOUNTY_REPAINT_MS);
  /** @type {any} */ (tick)?.unref?.();
  return {
    repaint: () => render(),
    unmount() { if (!alive) return; alive = false; clearInterval(tick); off(); },
  };
}

/**
 * @param {HTMLElement} host
 * @param {{ notice:any, onExit?: (() => void) | null }} deps
 */
export function mountBountyNotice(host, deps) {
  const exit = () => deps.onExit?.();
  const n = deps.notice;
  const { win, off } = shellOf(host, n.title, exit);
  win.classList.add('bounty-noticewin');
  const head = el('header', 'bounty-head');
  const title = el('div', 'bounty-title');
  title.append(el('h2', null, n.title), el('p', 'bounty-sub', n.heading));
  head.append(title);
  const body = el('div', 'bounty-noticebody');
  if (n.byMate) body.append(el('p', 'bounty-mates', `${n.byMate} struck the last blow for your party.`));
  body.append(el('p', 'bounty-story', n.story));
  const box = el('div', 'bounty-card bounty-rewardbox');
  box.append(el('span', 'bounty-reward-head', t('hunt.board.received', 'You received')));
  box.append(el('span', 'bounty-gold', `+${n.reward.gold}`));
  const item = el('span', 'bounty-rewarditem', `+${n.reward.item}`);
  item.style.color = n.reward.colour;
  box.append(item, el('span', 'bounty-itemhint', [n.reward.tier, n.reward.condition].filter(Boolean).join(' · ')));
  body.append(box);
  const acts = el('div', 'bounty-acts');
  const ok = button('primary bounty-ok', t('hunt.board.takeReward', 'Take the reward'), exit);
  acts.append(ok);
  body.append(acts);
  win.append(head, body);
  setTimeout(() => ok.focus?.(), 0);
  return { repaint: () => {}, unmount: () => off() };
}
