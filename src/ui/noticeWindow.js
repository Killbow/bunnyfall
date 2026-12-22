// @ts-check
import { closeOnOutsideTap } from './enhancedOverlays.js';
import { overlayAction, isTextEntryTarget } from './input.js';
import { injectEnhancedStyle, injectEnhancedFonts } from './enhancedStyle.js';
import { NOTICE_CSS, PROF_CSS } from './enhancedPlusStyle.js';
import { frameCss } from './enhancedFrame.js';
import { scopeRules } from './brokerWindow.js';
import {
  NOTE_DAYS, NOTE_BUTTONS, NOTE_BUTTON_LABEL, NOTE_SUBJECT_MAX, NOTE_BODY_MAX, NOTE_LINES_MAX, NOTICE_DAYS_MAX,
  BOUNTY_BOARD_LINE, noteIsNew, NOTE_KINDS, noteStartsIn,
} from '../net/boardLaw.js';
import { accountRefusalText } from '../net/accountClient.js';
import { hallPosterName, isChapterWrit, meritLineOf, chapterLineOf, chapterFocusLineOf, chapterPatronSheetLine, chapterPatronBidLine, chapterPatronBidsOf, chapterPatronBidSaid,
  chapterBandOf, chapterBandEffectsLine, chapterDutiesLine, meritEarnsOf, chapterSeasonOf,
  MERIT_WRIT, MERIT_RECEIPT, MERIT_TENURE_S, MERIT_CAP_WEEK, STRENGTH_START, STRENGTH_MIN, STRENGTH_MAX, STRENGTH_STEP_MAX, STRENGTH_IDLE, STRENGTH_SHORT, STRENGTH_TARGET,
  CHAPTER_FAILING_FALL, CHAPTER_FAILING_MEETS, CHAPTER_EVENT_EFFECTS, CHAPTER_BANDS, CHAPTER_SEATS, SEAT_RANK, SEAT_TENURE_S, SEAT_ACCOUNT_AGE_S,
  SEAT_MERIT_WEEKS, CHAPTER_EVENTS, CHAPTER_PATRON_MIN, CHAPTER_PATRON_BAND, ROLL_BOOK_RANK_MAX, ROLL_GAIN_DAY_MAX, HALL_WRIT_REP, RECEIPT_REP } from '../net/npcChapterLaw.js';
import { chapterSeasonLines, chapterBackChoices, chapterBackedLine } from '../net/chapterEvents.js';
import { t } from './textManager.js';
import { uiEmpty, uiError, uiLoading, uiListState } from './kit/kit.js';
import { movedFirstText } from '../net/bagLaw.js';
import { createMarketTab } from './marketTab.js';
import { craftNeedText, craftMadeText, craftPayText, craftHeldText, craftShortText, craftFilledText } from '../net/craftWritLaw.js';
import { createWorkTab, writWalledText } from './workTab.js';
import { createSeatTab, boardFold } from './seatTab.js';
import { createVendorTab } from './vendorTab.js';
import { bannerSvg } from './heraldryArt.js';
import { freshSift, siftWork, workSiftBar, workSiftFoot, updateSiftBar, wordsOf } from './workSift.js';

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const button = (cls, text, onPress) => {
  const b = /** @type {HTMLButtonElement} */ (el('button', `act ${cls}`, text));
  b.setAttribute('type', 'button');
  b.onclick = (e) => { e.stopPropagation(); onPress(); };
  return b;
};

export const NOTICE_SEALS = Object.freeze({ town: 'The town', bounty: 'The bounty board', server: 'The server', player: 'A player', guild: 'A company' });
export function timeLeftText(expiresAt, nowS) {
  const s = Math.max(0, (Number(expiresAt) || 0) - nowS);
  if (s >= 86400) { const d = Math.floor(s / 86400); return `${d} day${d === 1 ? '' : 's'} left`; }
  if (s >= 3600) { const h = Math.floor(s / 3600); return `${h} hour${h === 1 ? '' : 's'} left`; }
  return t('notice.window.underHour', 'under an hour left');
}
export const snippetOf = (body, lines = 4) => String(body ?? '').split('\n').filter((l) => l.trim()).slice(0, lines).join('\n');

export const recruitPosters = (board) => (board?.notes ?? []).filter((n) => n?.button === 'guild' && n.guild);
export const GUILD_BOARD_EMPTY = Object.freeze({
  'no-guild': 'Join a company to read its board.',
  shut: 'Company boards are closed to you.',
  slow: 'Your company\'s board did not load.',
  none: (name) => `No notes from ${name} yet.`,
});
// RP9: a listing's category and start, in words
export const listingKindText = (k) => (k === 'event' ? t('notice.kind.event', 'Event') : k === 'adventure' ? t('notice.kind.adventure', 'Adventure') : '');
export function listingStartText(starts, now) {
  const s = noteStartsIn(starts, now);
  if (!s) return '';
  if (s.unit === 'started') return t('notice.starts.started', 'Started');
  if (s.unit === 'min') return t('notice.starts.min', 'Starts in {n} min', { n: s.n });
  if (s.unit === 'h') return t('notice.starts.h', 'Starts in {n} h', { n: s.n });
  return t('notice.starts.days', 'Starts in {n} days', { n: s.n });
}
/** A datetime-local field's value as unix seconds, or null when empty or unreadable. */
export const localStartS = (v) => { if (!v) return null; const ms = new Date(v).getTime(); return Number.isFinite(ms) ? Math.floor(ms / 1000) : null; };
export const BOARD_WORDS = Object.freeze({
  reading: 'Reading the board...',
  stale: 'This may be out of date. The server is slow to answer.',
  closed: 'The Notice Board is closed to you. Only the town\'s news is shown.',
  slow: 'Players\' notes did not load. Only the town\'s news is shown.',
  noNotes: 'No notes from players yet.',
  news: 'News',
  notes: 'Players\' notes',
  writsShut: 'Court work is closed to you.',
  writsSlow: 'The writs did not load.',
  writsNone: (region) => `No Court writs in ${region} today. They go up once players have gathered in the region.`,
  writsReading: 'Reading the writs...',
  noRecruits: 'No company is recruiting here.',
  hidden: 'Hidden after reports until a moderator looks at it. You can still take it down.',
  guestAnswer: 'Only a registered account can answer a note.',
  pinTip: 'Answers come to you as letters. A recruit button needs a company rank that can invite.',
  noticeTip: 'Goes up on every board, under the red seal.',
});

export const CHAPTER_GUIDE_TITLE = 'How chapters work';
export function chapterGuide() {
  const n = (/** @type {number} */ x) => Number(x).toLocaleString('en-US');
  const days = (/** @type {number} */ s) => n(s / 86_400);
  const bands = CHAPTER_BANDS.map((b, i) => (i ? `${b.name} from ${b.from}` : `${b.name} under ${CHAPTER_BANDS[1].from}`)).join(', ');
  const events = CHAPTER_EVENTS.map((e) => e.name);
  const patronBand = /** @type {{ name: string }} */ (CHAPTER_BANDS.find((b) => b.band === CHAPTER_PATRON_BAND)).name;
  return [
    ['What a chapter is', 'Every guild, including the Fighters and Mages Guilds, the temples and the knightly orders, keeps a chapter in each region where it has a hall. All players online share it. The cards below are this region\'s chapters. Join a guild at one of its halls and its chapters are yours.'],
    [t('notice.chapters.rank.name', 'Your rank'), t('notice.chapters.rank.words', 'Your guild still promotes you as usual, up to rank {cap}. Ranks {officer} and {master} are the chairs (see below). A chair\'s services are at its own chapter\'s halls, for members at rank {cap}.', { cap: ROLL_BOOK_RANK_MAX, officer: SEAT_RANK.officer, master: SEAT_RANK.master })],
    [t('notice.chapters.standing.name', 'Standing'), t('notice.chapters.standing.words', 'Your standing with these guilds is kept online. Quests raise it, more slowly than offline: each rank takes 75% more work. A chapter writ, yours or the chapter’s, adds {writ}. Closing a Breach or defending a town adds {receipt} to each guild with a chapter there, plus {writ} for the first each day if the chapter asks for it.', { max: ROLL_GAIN_DAY_MAX, writ: HALL_WRIT_REP, receipt: RECEIPT_REP })],
    ['Merit', `Your work for a chapter this week. You earn ${n(MERIT_WRIT)} for filling your own chapter writ (one a day, and bought goods earn none), and a share of ${n(MERIT_RECEIPT)} for each Dagon's Breach closed or raided town defended in the region. It counts after ${days(MERIT_TENURE_S)} real days in the company, at most ${n(MERIT_CAP_WEEK)} an account a week in each chapter, and in only one chapter of each guild a week.`],
    ['Strength', `The chapter's health, from ${STRENGTH_MIN} to ${STRENGTH_MAX}, starting at ${STRENGTH_START}. The week's mark is ${STRENGTH_TARGET} Merit for every 100 active players (at least ${STRENGTH_TARGET}). At each Turning (Sunday 18:00 UTC), Strength rises 1 for each mark its members' Merit reached that week, up to ${STRENGTH_STEP_MAX}. A week below the mark moves a chapter above ${STRENGTH_START} back ${STRENGTH_SHORT} toward it. A week with no Merit costs ${STRENGTH_IDLE}. A Failing chapter loses ${CHAPTER_FAILING_FALL} more unless its Merit reaches ${CHAPTER_FAILING_MEETS === 2 ? 'twice' : `${CHAPTER_FAILING_MEETS} times`} the mark. A Rivalry's winner takes ${CHAPTER_EVENT_EFFECTS.rivalrySwing} from the loser, and a Season's end moves every chapter halfway back to ${STRENGTH_START}.`],
    ['Band', `Strength's name: ${bands}. The band sets the halls' prices, what they stock and how many chapter writs they post. Each card says what its band does.`],
    ['The chairs', `Rank ${SEAT_RANK.master} (the Master) and rank ${SEAT_RANK.officer} (${CHAPTER_SEATS.officer} council chairs) go at each Turning to the members with the most Merit over the last ${SEAT_MERIT_WEEKS} weeks. A member needs ${days(SEAT_TENURE_S)} real days in the company, enough standing for rank ${SEAT_RANK.officer} and an account ${days(SEAT_ACCOUNT_AGE_S)} real days old. The Master picks the week's Focus: the goods the chapter writs ask for.`],
    ['Season', `Each Season a chapter draws one event: ${events.slice(0, -1).join(', ')} or ${events[events.length - 1]}. A Schism or a Succession asks members to back a side. The card says what this Season's event does.`],
    ['Patron', `A player company's Captain can bid Imperial Argents (at least ${n(CHAPTER_PATRON_MIN)}) to be a chapter's patron next Season. The highest bid is spent and the others are returned. The patron's members pay ${patronBand} prices for training and spells in its halls, or the chapter's own prices if lower.`],
  ];
}

/** @param {{ town:{name:string}, rumour?:string[], bountyLine?:boolean, gate?:({subject:string, body:string}|null), sd?:({subject:string, body:string}|null), board?:any, seenAt?:number|null }} o */
export function noticeCards({ town, rumour = [], bountyLine = false, gate = null, sd = null, board = null, seenAt = null }) {
  const cards = [];
  const lines = (rumour ?? []).map((l) => String(l ?? '').trim()).filter(Boolean);
  if (lines.length) cards.push({ key: 'rumour', seal: 'town', subject: t('notice.window.newsOf', 'News of {town}', { town: town.name || 'the town' }), body: lines.join('\n') });
  if (bountyLine) cards.push({ key: 'bounty', seal: 'bounty', subject: 'Bounties', body: BOUNTY_BOARD_LINE });
  if (gate) cards.push({ key: 'gate', seal: 'server', subject: gate.subject, body: gate.body });
  if (sd) cards.push({ key: 'sd', seal: 'server', subject: sd.subject, body: sd.body });
  for (const n of board?.notices ?? []) {
    cards.push({ key: `notice:${n.id}`, seal: 'server', subject: n.subject, body: n.body, from: n.from, at: n.at, expiresAt: n.expiresAt, notice: n, isNew: noteIsNew(n, seenAt) });
  }
  for (const n of board?.notes ?? []) {
    cards.push({ key: `note:${n.id}`, seal: n.guild ? 'guild' : 'player', subject: n.subject, body: n.body, from: n.from, at: n.at, expiresAt: n.expiresAt, note: n, isNew: noteIsNew(n, seenAt) });
  }
  return cards;
}

export const NOTICE_SKIN_STYLE_ID = 'notice-skin-style';
const BOARD_KIT_SEL = /\.notice-(?:shell|win|head)\b/;
export const noticeSkinCss = () => [NOTICE_CSS, PROF_CSS, scopeRules(frameCss(), (sel) => BOARD_KIT_SEL.test(sel))].join('\n');
function injectSkin(doc = document) {
  return;
  const st = doc.createElement('style');
  st.id = NOTICE_SKIN_STYLE_ID;
  st.textContent = noticeSkinCss();
  (doc.head ?? doc.body).append(st);
}

/**
 * @param {HTMLElement} host
 * @param {{ town: { name: string, mapId: number }, rumour?: string[], bountyLine?: boolean, gate?: () => ({subject:string, body:string}|null), sd?: () => ({subject:string, body:string}|null), book: any, answer?: (note: any) => ({ ok: boolean, text?: string } | void), character?: () => (string|null), nowS?: () => number, onExit?: (() => void) | null, tab?: string, sift?: any, craftKinds?: string[], work?: ({ book: any, region: number, regionName: string, climate?: number | null, countName: (key: string, n: number) => string, onTaken?: (r: any) => (string|void), sayLate?: (text: string) => void, setFocus?: ((faction: number, focus: string) => Promise<any>) | null, back?: ((faction: number, side: number) => Promise<any>) | null, patron?: ((faction: number, marks: number) => Promise<any>) | null, writs?: any, regionNameOf?: (r: number) => string, pieces?: (c: any) => any[], settle?: () => any, onList?: (data: any) => void, forgetMarket?: () => void, crafts?: ({ held: (w: any) => { pack: number, made: number, ready: boolean }, deliver: (w: any) => Promise<any> } | null) } | null), market?: (any | null), guilds?: boolean, guildOnly?: ({ name: string } | null), seat?: ({ seat: any, book: any, nameOf?: (key: number) => (string|null) } | null), seatBattle?: (seat: any, fight: any) => boolean, seatRoyal?: (seat: any, royal: any, watch: boolean) => boolean, seatRecords?: (seat: any) => Promise<boolean>, vendors?: any, traderOnly?: { title: string, sub?: string } | null, questlines?: (() => ({ cards: Array<{ id: string, title: string, giver: string, text: string }>, take: (id: string) => { ok: boolean, text: string } } | null)) | null, }} deps
 */
export function mountNoticeBoard(host, deps) {
  const exit = () => deps.onExit?.();
  const nowS = deps.nowS ?? (() => Math.floor(Date.now() / 1000));
  const map = deps.town.mapId;
  injectEnhancedStyle();
  injectEnhancedFonts();
  injectSkin();
  const shell = el('div', 'notice-shell');
  shell.setAttribute('role', 'dialog');
  shell.setAttribute('aria-label', `Notice board of ${deps.town.name}`);
  const win = el('div', 'notice-win');
  shell.append(win);
  host.append(shell);

  let view = 'board';
  const guildOnly = deps.guildOnly ?? null;
  const traderOnly = guildOnly ? null : (deps.traderOnly ?? null);
  let tab = guildOnly ? 'guilds' : traderOnly ? 'vendors' : (deps.tab ?? 'notices');
  let gboard = null, gerror = null, gstale = false, gbusy = false;
  const guildsShown = () => !!guildOnly || !!deps.guilds;
  const character = () => deps.character?.() ?? null;
  const gme = () => gboard?.me ?? { canPin: false, live: 0, max: 3, keeper: false };
  let writs = null, writsError = null, writsStale = false, writsBusy = false;
  let lineOffers;
  const linesOf = () => (lineOffers === undefined ? (lineOffers = deps.questlines?.() ?? null) : lineOffers);
  let chapterGuideOpen = null;
  const work = deps.work ?? null;
  const workShown = () => !!work && work.book?.state?.open === true;
  const sift = deps.sift ? { ...freshSift(), ...deps.sift } : work?.book?.state ? (work.book.state.workSift ??= freshSift()) : freshSift();
  const marketHost = deps.market ?? null;
  const marketAtOpen = !!marketHost && marketHost.book?.state?.open !== false;
  const marketShown = () => !!marketHost && (marketAtOpen || marketHost.book?.state?.open !== false || tab === 'market');
  let marketBusy = false;
  const market = marketHost ? createMarketTab(marketHost, {
    busy: () => marketBusy || !!marketHost.book?.busy,
    run: async (start) => {
      if (marketBusy) return;
      marketBusy = true; render();
      let r = null;
      try { r = await start(); } catch (e) { console.warn('[board] act', e); r = { ok: false, text: accountRefusalText('server') }; } finally { marketBusy = false; }
      if (!alive) return;
      word = { ok: !!r?.ok, text: r?.text ?? '' };
      render();
    },
    rerender: () => render(),
    hush: () => { word = null; },
    nowS,
    alive: () => alive,
  }) : null;
  let marketOpened = false;
  const vendorHost = guildOnly ? null : (deps.vendors ?? null);
  let vendorBusy = false, vendorOpened = false;
  const vendorTab = vendorHost ? createVendorTab(vendorHost, {
    busy: () => vendorBusy,
    run: async (start) => {
      if (vendorBusy) return;
      vendorBusy = true; render();
      let r = null;
      try { r = await start(); } catch (e) { console.warn('[board] act', e); r = { ok: false, text: accountRefusalText('server') }; } finally { vendorBusy = false; }
      if (!alive) return;
      word = { ok: !!r?.ok, text: r?.text ?? '' };
      render();
    },
    rerender: () => { if (alive) render(); },
    nowS,
    alive: () => alive,
  }) : null;
  const seatHost = guildOnly ? null : (deps.seat ?? null);
  const seatShown = () => !!seatHost && seatHost.book?.open === true;
  let seatBusy = false, seatOpened = false;
  const seatTab = seatHost ? createSeatTab({ ...seatHost, ...(deps.seatBattle ? { enterBattle: deps.seatBattle } : {}), ...(deps.seatRoyal ? { enterRoyal: deps.seatRoyal } : {}), ...(deps.seatRecords ? { readRecords: deps.seatRecords } : {}), banner: (h, w) => bannerImg(h, w) }, {
    busy: () => seatBusy,
    run: async (start) => {
      if (seatBusy) return;
      seatBusy = true; render();
      let r = null;
      try { r = await start(); } catch (e) { console.warn('[board] act', e); r = { ok: false, text: accountRefusalText('server') }; } finally { seatBusy = false; }
      if (!alive) return;
      word = { ok: !!r?.ok, text: r?.text ?? '' };
      render();
    },
    rerender: () => { if (alive) render(); },
    nowS,
    alive: () => alive,
  }) : null;
  let workBusy = false;
  const workMore = work?.writs ? createWorkTab({
    writs: work.writs, held: (m) => work.book.held(m), carrying: () => work.book.carrying?.() === true, region: work.region, regionName: work.regionName,
    walled: (m) => Number(work.book.walled?.(m)) || 0,
    regionNameOf: work.regionNameOf ?? ((r) => String(r)), countName: work.countName, pieces: work.pieces ?? (() => []),
    reload: () => { work.book.forgetWrits?.(); loadWrits(true); },
  }, {
    busy: () => workBusy || busy || !!work.writs.busy,
    nowMs: () => nowS() * 1000,
    run: async (start) => {
      if (workBusy) return;
      workBusy = true; render();
      let r = null;
      try { r = await start(); } catch (e) { console.warn('[board] act', e); r = { ok: false, text: accountRefusalText('server') }; } finally { workBusy = false; }
      if (!alive) return;
      word = { ok: !!r?.ok, text: r?.text ?? '' };
      render();
    },
    rerender: () => render(),
    nowS,
  }) : null;
  let reading = null;
  let word = null;
  let board = null, stale = false, error = null, busy = false;
  const seenAtOpen = deps.book.seenAt(map);
  let alive = true;
  const draft = deps.book.draft?.(map) ?? { subject: '', body: '', days: NOTE_DAYS[NOTE_DAYS.length - 1], button: '' };
  const noticeDraft = deps.book.noticeDraft?.() ?? { subject: '', body: '', days: 3 };

  const back = () => {
    if (tab === 'work' && workMore?.closeForm()) { render(); return; }
    if (tab === 'work' || tab === 'market' || tab === 'seat' || tab === 'vendors' || view === 'board') exit(); else { view = 'board'; reading = null; render(); }
  };
  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isTextEntryTarget(e.target) && e.key !== 'Escape') return;
    if (e.key === 'Escape' || overlayAction(e) === 'back') { e.preventDefault(); e.stopPropagation(); back(); }
  };
  globalThis.addEventListener('keydown', onKey, { capture: true });
  const offOutside = closeOnOutsideTap(shell, '.notice-win', exit);

  async function load(force = false) {
    if (guildOnly) { loadGuild(force); return; }
    if (traderOnly) { if (vendorTab && !vendorOpened) { vendorOpened = true; vendorTab.open(); } return; }
    busy = true; render();
    const r = await deps.book.read(map, { force });
    if (!alive) return;
    busy = false;
    board = r.board; stale = !!r.stale; error = r.error;
    if (board) deps.book.markSeen(map);
    render();
  }

  let guildSeq = 0;
  async function loadGuild(force = false) {
    const seq = ++guildSeq;
    gbusy = true; render();
    const r = await deps.book.readGuild(character(), { force });
    if (!alive || seq !== guildSeq) return;
    gbusy = false;
    gboard = r.data; gerror = r.error; gstale = !!r.stale;
    render();
  }
  async function gact(start, after = 'board') {
    if (gbusy || busy) return;
    gbusy = true; render();
    const r = await start();
    if (!alive) return;
    gbusy = false;
    word = { ok: !!r?.ok, text: r?.text ?? '' };
    if (r?.ok) { gboard = deps.book.cachedGuild(character()) ?? gboard; view = after; reading = null; }
    render();
  }

  async function act(start, after = 'board') {
    if (busy) return;
    busy = true; render();
    const r = await start();
    if (!alive) return;
    busy = false;
    word = { ok: !!r?.ok, text: r?.text ?? '' };
    if (r?.ok) { board = deps.book.cached(map) ?? board; view = after; reading = null; deps.book.markSeen(map); }
    render();
  }

  const me = () => board?.me ?? { canPin: false, live: 0, max: 3, moderator: false, developer: false };

  function header() {
    const head = el('header', 'notice-head');
    const title = el('div', 'notice-title');
    const notes = board?.notes?.length ?? 0;
    const gnotes = gboard?.notes?.length ?? 0;
    const sub = tab === 'guilds'
      ? (gboard ? `${gnotes} note${gnotes === 1 ? '' : 's'} on ${gboard.guild?.name ?? t('notice.window.yourCompanyLower', 'your company')}'s board · yours up: ${gme().live} of ${gme().max}` : (gbusy ? BOARD_WORDS.reading : ''))
      : board
        ? `${notes} note${notes === 1 ? '' : 's'} pinned here${me().canPin ? ` · yours up: ${me().live} of ${me().max}` : ''}`
        : (busy ? BOARD_WORDS.reading : '');
    title.append(el('h2', null, guildOnly ? `The board of ${gboard?.guild?.name ?? guildOnly.name}` : traderOnly ? traderOnly.title : `Notice Board of ${deps.town.name}`), el('p', 'notice-sub', traderOnly ? (traderOnly.sub ?? '') : sub));
    const line = el('p', `notice-word${word?.ok ? ' ok' : ''}`, word?.text ?? ((tab === 'guilds' ? gstale : stale) ? BOARD_WORDS.stale : ''));
    line.setAttribute('aria-live', 'polite');
    title.append(line);
    const acts = el('div', 'notice-headacts');
    if (tab === 'work' || tab === 'market' || tab === 'seat' || tab === 'vendors') {
      acts.append(button('notice-close', 'Close', exit));
      head.append(title, acts);
      return [head, tabsNode()];
    }
    if (tab === 'guilds') {
      if (view === 'board' && gboard && gme().canPin && gme().live < gme().max) acts.append(button('primary notice-pinbtn', t('notice.window.pinCompany', 'Pin a note for the company'), () => { view = 'gpin'; word = null; render(); }));
      acts.append(button('notice-close', view === 'board' ? t('notice.window.close', 'Close') : t('notice.window.back', 'Back'), back));
      head.append(title, acts);
      return [head, tabsNode()];
    }
    if (view === 'board' && me().canPin && me().live < me().max) acts.append(button('primary notice-pinbtn', t('notice.window.pin', 'Pin a note'), () => { view = 'pin'; word = null; render(); }));
    if (view === 'board' && me().developer) acts.append(button('notice-noticebtn', t('notice.window.postNotice', 'Post a notice'), () => { view = 'notice'; word = null; render(); }));
    acts.append(button('notice-close', view === 'board' ? t('notice.window.close', 'Close') : t('notice.window.back', 'Back'), back));
    head.append(title, acts);
    return [head, tabsNode()];
  }

  const tabCount = (id) => {
    if (id === 'notices') return noticeCards({ town: deps.town, board, seenAt: seenAtOpen }).filter((c) => c.isNew).length || null;
    if (id === 'work' && writs) return (writs.writs ?? []).filter((w) => w.state === 'open').length + (work?.crafts ? (writs.crafts?.writs ?? []).filter((w) => w.state === 'open').length : 0) + (writs.writsOpen === true ? (writs.guildWrits ?? []).filter((w) => w.state === 'open').length + (writs.commissions ?? []).filter((c) => c.state === 'open' && c.forMe).length : 0) || null;
    return null;
  };
  function tabsNode() {
    const tabs = el('nav', 'notice-tabs');
    const shown = guildOnly ? [['guilds', t('notice.window.companyNotes', 'Company notes')]] : traderOnly ? [['vendors', 'Trader']]
      : [['notices', 'Notices'], ...(workShown() ? [['work', 'Work']] : []), ...(marketShown() ? [['market', 'Market']] : []), ...(vendorTab ? [['vendors', 'Vendors']] : []), ...(guildsShown() ? [['guilds', 'Companies']] : []), ...(seatShown() ? [['seat', 'Seat']] : [])];
    if (!shown.some(([id]) => id === tab)) tab = shown[0][0];
    for (const [id, label] of shown) {
      const t = el(shown.length > 1 ? 'button' : 'span', `notice-tab${tab === id ? ' on' : ''}`, label);
      const n = shown.length > 1 ? tabCount(id) : null;
      if (n) { t.append(el('span', 'notice-tabcount', String(n))); t.setAttribute('aria-label', `${label}, ${n} ${id === 'work' ? 'open' : 'new'}`); }
      if (tab === id) t.setAttribute('aria-current', 'page');
      if (shown.length > 1) {
        t.setAttribute('type', 'button');
        t.onclick = () => {
          if (tab === id) return;
          tab = id; word = null;
          if (id === 'work') openWork();
          if (id === 'market' && market && !marketOpened) { marketOpened = true; market.open(); }
          if (id === 'seat' && seatTab && !seatOpened) { seatOpened = true; seatTab.open(); }
          if (id === 'vendors' && vendorTab && !vendorOpened) { vendorOpened = true; vendorTab.open(); }
          if (id === 'guilds') { view = 'board'; reading = null; if (!gboard && !gbusy) loadGuild(false); }
          else if (view === 'gpin') view = 'board';
          render();
        };
      }
      tabs.append(t);
    }
    Promise.resolve().then(() => { try { /** @type {any} */ (tabs.querySelector?.('.notice-tab.on'))?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } catch { } });
    return tabs;
  }

  const commissionsOpen = () => !!workMore && workShown() && (writs ? workMore.open(writs) : true);
  let workSettled = false;
  function openWork() {
    if (!workSettled && work?.settle) { workSettled = true; Promise.resolve(work.settle()).catch(() => {}).then(() => { if (alive && workMore) loadWrits(true); }); }
    if (!writs && !writsBusy) loadWrits(false);
  }

  let writsSeq = 0;
  async function loadWrits(force) {
    if (!work) return;
    const seq = ++writsSeq;
    writsBusy = true; render();
    const r = await work.book.writs(work.region, { force, climate: work.climate ?? null });
    if (!alive || seq !== writsSeq) return;
    writsBusy = false;
    writs = r.data; writsError = r.error; writsStale = !!r.stale;
    if (r.data && !r.stale) {
      try { work.onList?.(r.data); } catch (e) { console.warn('[work] list', e); }
      if ((r.data.yours?.commissions ?? []).some((c) => c.mine && c.state === 'filled')) { try { work.forgetMarket?.(); } catch { } }
    }
    render();
  }

  function writNode(w) {
    const poster = isChapterWrit(w.kind) ? hallPosterName(w.faction) ?? 'guild' : null;
    const own = w.kind === 'member';
    const li = el('li', `notice-card notice-writ ${poster ? 'seal-guild' : 'seal-court'}${w.state !== 'open' ? ' done' : ''}`);
    li.append(el('span', 'notice-pin'), el('span', 'writ-kind', writKindText(w)));
    li.append(el('p', 'writ-need', own
      ? `Yours to fill: ${w.qty} ${work.countName(w.material, w.qty)}, for the ${poster} in ${work.regionName}`
      : poster
        ? `Wanted: ${w.qty} ${work.countName(w.material, w.qty)}, for the ${poster} in ${work.regionName}`
        : `The Court of ${work.regionName} needs ${w.qty} ${work.countName(w.material, w.qty)}`));
    const m = own ? (writs?.merit ?? []).find((x) => x.faction === w.faction) : null;
    const earns = meritEarnsOf(m);
    li.append(el('p', 'writ-pay', `Pays ${w.pay.toLocaleString('en-US')} Imperial Argents, ${w.renown.toLocaleString('en-US')} Renown${own && earns ? `, standing and Merit with the ${poster}` : poster ? ` and standing with the ${poster}` : ''}`));
    li.append(el('p', 'writ-left', w.state === 'mine' ? t('notice.window.takenByYou', 'Taken by you') : w.state === 'taken' ? t('notice.window.filledByOther', 'Filled by another') : timeLeftText(w.expiresAt, nowS())));
    const held = work.book.held(w.material);
    const walled = w.state === 'open' && held < w.qty ? Number(work.book.walled?.(w.material)) || 0 : 0;
    const walledSaid = walled > 0 ? writWalledText(walled, work.countName(w.material, walled)) : null;
    const take = el('div', 'writ-take');
    if (w.state === 'open') {
      const full = writsFull();
      const b = button('primary notice-take', 'Take', () => takeWrit(w));
      b.disabled = busy || workBusy || held < w.qty || full;
      if (held < w.qty) b.title = walledSaid ?? (work.book.carrying?.() ? t('notice.window.shortAll', 'Not enough in your Stores, Materials Bag and pack together') : t('notice.window.shortStores', 'Not enough in your Stores'));
      else if (full) b.title = t('notice.window.filledToday', 'You have filled today\'s writs');
      take.append(b);
    }
    take.append(el('span', null, `${held.toLocaleString('en-US')} ${work.book.carrying?.() ? t('notice.window.held', 'held') : t('notice.window.inStores', 'in your Stores')}`));
    li.append(take);
    if (walledSaid) li.append(el('p', 'writ-walled', walledSaid));
    li.append(el('span', 'notice-seal', ''));
    return li;
  }

  const writsFull = () => (work.book.state.writs?.today ?? 0) >= (work.book.state.writs?.max ?? 3);
  function writKindText(w) { return w.kind === 'member' ? t('notice.window.writMember', 'Your chapter writ') : isChapterWrit(w.kind) ? t('notice.window.writChapter', 'Chapter writ') : t('notice.window.writCourt', 'Court writ'); }
  function writEntry(w) {
    const chapter = isChapterWrit(w.kind);
    const name = work.countName(w.material, 2), open = w.state === 'open';
    return { kind: chapter ? 'chapter' : 'court', open, fill: open && work.book.held(w.material) >= w.qty && !writsFull(), pay: Number(w.pay) || 0,
      ends: Number(w.expiresAt) || 0, name, words: wordsOf(name, work.countName(w.material, 1), writKindText(w), chapter ? hallPosterName(w.faction) : null), card: () => writNode(w) };
  }

  /** @param {any} w */
  function craftNode(w) {
    const li = el('li', ['notice-card', 'notice-writ', 'notice-craft', 'seal-guild', ...(w.state !== 'open' ? ['done'] : [])].join(' '));
    li.append(el('span', 'notice-pin'), el('span', 'writ-kind', t('notice.craftWrit.kind', 'Crafting writ')));
    li.append(el('p', 'writ-need', craftNeedText(w)));
    li.append(el('p', 'writ-made', craftMadeText(w.product)));
    li.append(el('p', 'writ-pay', craftPayText(w)));
    li.append(el('p', 'writ-left', w.state === 'mine' ? t('notice.craftWrit.mine', 'Filled by you') : timeLeftText(w.expiresAt, nowS())));
    if (w.state === 'open') {
      const h = work.crafts.held(w);
      const today = writs?.crafts?.today ?? { filled: 0, max: 3 };
      const full = today.filled >= today.max;
      const take = el('div', 'writ-take');
      const b = button('primary notice-take', t('notice.craftWrit.deliver', 'Deliver'), () => deliverCraft(w));
      b.disabled = busy || workBusy || !h.ready || full;
      const why = !h.ready ? craftShortText(w, h) : full ? t('notice.craftWrit.full', 'You have filled today\'s crafting writs') : null;
      if (why) { b.title = why; b.setAttribute('aria-label', `${t('notice.craftWrit.deliver', 'Deliver')}: ${why}`); }
      take.append(b, el('span', null, craftHeldText(w, h)));
      li.append(take);
      if (why) li.append(el('p', 'writ-walled', `${why}.`));
    }
    li.append(el('span', 'notice-seal', ''));
    return li;
  }

  /** @param {any} w */
  async function deliverCraft(w) {
    if (busy || workBusy || !work.crafts) return;
    busy = true; render();
    let r;
    try { r = await work.crafts.deliver(w); } catch (e) { console.warn('[work] a crafting writ would not deliver', e); r = { ok: false, error: 'server' }; }
    if (r?.ok && r.data) work.onTaken?.(r);
    const said = r?.ok ? craftFilledText(w, r.data) : craftRefusalText(r);
    if (!alive) { if (r?.ok) work.sayLate?.(said); return; }
    busy = false;
    if ((r?.ok || r?.error === 'craft-writ-filled') && writs?.crafts) {
      writs = { ...writs, crafts: { ...writs.crafts, writs: writs.crafts.writs.map((x) => (x.id === w.id ? { ...x, state: 'mine' } : x)) } };
    }
    word = { ok: !!r?.ok, text: said };
    loadWrits(true);
  }
  /** @param {any} r */
  function craftRefusalText(r) {
    if (r?.unknown) return t('notice.craftWrit.unknown', 'The realm didn’t answer. Rejoin and check the board again to see if the writ was filled.');
    if (r?.elsewhere || r?.error === 'elsewhere') return t('notice.craftWrit.elsewhere', 'You’re playing another character now, so the writ wasn’t delivered.');
    return accountRefusalText(r?.error);
  }

  /** @param {any} c */
  function chapterCard(c) {
    const card = el('section', 'notice-panel notice-chapter-card');
    card.append(el('h3', null, `${hallPosterName(c.faction) ?? t('notice.window.company', 'Company')} - ${chapterBandOf(c.strength).name}`));
    card.append(el('p', 'notice-chapter', `${chapterLineOf(c)}.`));
    const merit = (writs?.merit ?? []).find((m) => m.faction === c.faction);
    const band = chapterBandEffectsLine(c.strength, c.faction, { shut: !!chapterSeasonOf(c)?.shut });
    if (band) card.append(el('p', 'notice-chapter notice-band', band));
    if (merit) card.append(el('p', 'notice-merit', `${meritLineOf(merit, nowS())}.`));
    const focusLine = chapterFocusLineOf(c.faction, c.focus);
    if (focusLine) card.append(el('p', 'notice-chapter notice-focus', focusLine));
    if (c.master && c.focuses?.length && work.setFocus) {
      const row = el('p', 'notice-chapter notice-focus-pick', t('notice.window.focusPick', 'Your chapter\'s Focus this week: '));
      for (const f of c.focuses) row.append(button(f === c.focus ? 'on' : '', f, () => setFocus(c.faction, f)));
      card.append(row);
    }
    for (const line of chapterSeasonLines(c.faction, work.region, c)) card.append(el('p', 'notice-chapter notice-season', line));
    const choices = work.back && merit ? chapterBackChoices(c.faction, work.region, c) : [];
    if (choices.length) {
      const row = el('p', 'notice-chapter notice-back-pick', c.event === 'schism' ? t('notice.window.backSide', 'Back a side: ') : t('notice.window.nameFollower', 'Name who follows: '));
      for (const ch of choices) row.append(button(ch.side === c.backed ? 'on' : '', ch.label, () => backSide(c, ch.side)));
      card.append(row);
    }
    const patronLine = chapterPatronSheetLine(c.patron, c.faction);
    if (patronLine) card.append(el('p', 'notice-chapter notice-patron', patronLine));
    const bidLine = work.patron ? chapterPatronBidLine(c.patronBid) : null;
    if (bidLine) {
      card.append(el('p', 'notice-chapter notice-patron', bidLine));
      const row = el('p', 'notice-chapter notice-patron-pick', c.patronBid.marks > 0 ? t('notice.window.raiseBid', 'Raise the bid to: ') : t('notice.window.bidFor', 'Bid for it: '));
      for (const m of chapterPatronBidsOf(c.patronBid)) row.append(button('', `${m.toLocaleString('en-US')} Imperial Argents`, () => bidPatron(c, m)));
      card.append(row);
    }
    const duties = chapterDutiesLine(c.faction, writs?.receipts, merit);
    if (duties) card.append(el('p', 'notice-chapter notice-duties', duties));
    return card;
  }

  /**
   * @param {any} c
   * @param {number} side
   */
  async function backSide(c, side) {
    if (busy || workBusy || !work.back) return;
    busy = true; render();
    const r = await work.back(c.faction, side);
    const said = r?.ok ? { ok: true, text: chapterBackedLine(c.faction, work.region, c, side) ?? t('notice.window.done', 'Done.') } : { ok: false, text: accountRefusalText(r?.error) };
    if (!alive) { work.sayLate?.(said.text); return; }
    busy = false;
    word = said;
    loadWrits(true);
  }

  /**
   * @param {any} c
   * @param {number} marks
   */
  async function bidPatron(c, marks) {
    if (busy || workBusy || !work.patron) return;
    busy = true; render();
    const r = await work.patron(c.faction, marks);
    const said = r?.ok ? { ok: true, text: chapterPatronBidSaid(c.faction, r.data?.season ?? c.patronBid?.season, marks) ?? t('notice.window.bidMade', 'Bid made.') } : { ok: false, text: accountRefusalText(r?.error) };
    if (!alive) { work.sayLate?.(said.text); return; }
    busy = false;
    word = said;
    loadWrits(true);
  }

  async function setFocus(faction, focus) {
    if (busy || workBusy || !work.setFocus) return;
    busy = true; render();
    const r = await work.setFocus(faction, focus);
    const said = r?.ok ? { ok: true, text: chapterFocusLineOf(faction, focus) ?? t('notice.window.focusSet', 'Focus set.') } : { ok: false, text: accountRefusalText(r?.error) };
    if (!alive) { work.sayLate?.(said.text); return; }
    busy = false;
    word = said;
    loadWrits(true);
  }

  async function takeWrit(w) {
    if (busy || workBusy) return;
    busy = true; render();
    const r = await work.book.deliver(w.id, work.region, { material: w.material, qty: w.qty });
    const said = r?.ok ? work.onTaken?.(r) : null;
    if (!alive) { if (said) work.sayLate?.(said); return; }
    busy = false;
    if (r?.ok) {
      writs = work.book.state && writs ? { ...writs, writs: writs.writs.map((x) => (x.id === w.id ? { ...x, state: 'mine' } : x)), today: r.data?.today ?? writs.today } : writs;
      word = { ok: true, text: said || `Writ filled: ${r.data?.pay ?? w.pay} Imperial Argents.` };
    } else {
      word = { ok: false, text: `${accountRefusalText(r?.error)}${movedFirstText(r)}` };
      if (r?.error === 'writ-taken' || r?.error === 'writ-expired' || r?.error === 'no-writ' || r?.error === 'chapters-closed') loadWrits(true);
    }
    render();
  }

  function workBody() {
    const body = el('div', 'notice-cork');
    const today = writs?.today ?? { filled: work.book.state.writs?.today ?? 0, max: work.book.state.writs?.max ?? 3 };
    body.append(el('p', 'notice-worktoday', `Writs today: ${today.filled} of ${today.max}${writsStale ? t('notice.window.writsStale', '. The list may be out of date') : ''}`));
    const crafts = work.crafts ? (writs?.crafts?.writs ?? []).filter((w) => !deps.craftKinds || deps.craftKinds.includes(w.kind)) : [];
    if (crafts.length) {
      body.append(sectionHead(t('notice.craftWrit.head', 'Crafting writs: {filled, number} of {max, number} today', { filled: writs.crafts.today.filled, max: writs.crafts.today.max })));
      const cg = el('ul', 'notice-grid');
      cg.setAttribute('role', 'list');
      for (const w of crafts) cg.append(craftNode(w));
      body.append(cg);
      body.append(sectionHead(t('notice.craftWrit.court', 'Court and company writs')));
    }
    const grid = el('ul', 'notice-grid');
    grid.setAttribute('role', 'list');
    const list = writs?.writs ?? [];
    const entries = [...list.map(writEntry), ...(workMore ? workMore.entries(writs) : [])];
    const gridWords = () => {
      if (writsBusy && !writs) return [uiListState(uiLoading(BOARD_WORDS.writsReading))];
      if (!writs && writsError) {
        const shut = writsError === 'prof-closed' || writsError === 'no-session' || writsError === 'auth';
        return [uiListState(uiError(shut ? BOARD_WORDS.writsShut : BOARD_WORDS.writsSlow, { onRetry: shut ? null : () => loadWrits(true) }))];
      }
      const sifting = sift.kind !== 'all' || !!sift.find.trim() || sift.fill;
      return writs && !list.length && (!entries.length || !sifting) ? [uiListState(uiEmpty(BOARD_WORDS.writsNone(work.regionName)))] : [];
    };
    const foot = el('div', 'work-sift-foot');
    const bar = entries.length ? workSiftBar(sift, entries, () => refresh()) : null;
    const refresh = () => {
      const sifted = siftWork(entries, sift);
      grid.replaceChildren(...sifted.rows.map((e) => e.card()), ...gridWords());
      const more = workSiftFoot(sift, sifted.matched, sifted.rows.length, entries.length, refresh);
      foot.replaceChildren(...(more ? [more] : []));
      if (bar) updateSiftBar(bar, sift, entries, sifted.matched, sifted.rows.length);
    };
    refresh();
    if (bar) body.append(bar);
    body.append(grid, foot);
    const yours = workMore ? workMore.node(writs) : null;
    if (yours) body.append(yours);
    const carded = new Set((writs?.chapters ?? []).map((c) => c.faction));
    if (writs?.chapters?.length || (writs?.merit ?? []).some((m) => !carded.has(m.faction))) body.append(sectionHead(t('notice.chapters.head', 'Chapters in {region}', { region: work.regionName })));
    for (const m of writs?.merit ?? []) if (!carded.has(m.faction)) body.append(el('p', 'notice-merit', meritLineOf(m, nowS())));
    if (writs?.chapters?.length) {
      const guide = boardFold(el, 'notice-panel chapter-guide board-guide', CHAPTER_GUIDE_TITLE,
        chapterGuideOpen ?? !(writs?.merit ?? []).some((m) => Number(m?.merit) > 0), (o) => { chapterGuideOpen = o; });
      const steps = el('ol');
      for (const [name, words] of chapterGuide()) { const li = el('li'); li.append(el('b', null, `${name}. `), words); steps.append(li); }
      guide.append(steps);
      body.append(guide);
    }
    for (const c of writs?.chapters ?? []) body.append(chapterCard(c));
    return body;
  }

  function cardNode(c) {
    const li = el('li', `notice-card seal-${c.seal}${c.isNew ? ' new' : ''}${c.note?.hidden ? ' hidden' : ''}`);
    li.setAttribute('role', 'button');
    li.setAttribute('tabindex', '0');
    li.append(el('span', 'notice-pin'));
    if (c.note?.kind) li.append(el('span', 'notice-kind', listingKindText(c.note.kind)));   // RP9: a listing's category
    li.append(el('h4', null, c.subject), el('p', 'notice-snippet', snippetOf(c.body)));
    const foot = el('div', 'notice-foot');
    foot.append(el('span', 'notice-from', c.from ? `- ${c.from}` : NOTICE_SEALS[c.seal]));
    if (c.note?.starts) foot.append(el('span', 'notice-starts', listingStartText(c.note.starts, nowS())));
    if (c.isNew) foot.append(el('span', 'notice-new', 'new'));
    li.append(foot, el('span', 'notice-seal', ''));
    const open = () => { reading = c; view = 'read'; word = null; render(); };
    li.onclick = open;
    li.onkeydown = (e) => { if (e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault?.(); open(); } };
    return li;
  }

  function sectionHead(text, count = null) {
    const h = el('h3', 'notice-section', text);
    if (count != null) h.append(el('span', 'notice-sectioncount', String(count)));
    return h;
  }
  function gridOf(cards) {
    const grid = el('ul', 'notice-grid');
    grid.setAttribute('role', 'list');
    for (const c of cards) grid.append(cardNode(c));
    return grid;
  }
  function boardBody() {
    const body = el('div', 'notice-cork');
    const cards = noticeCards({ town: deps.town, rumour: deps.rumour, bountyLine: deps.bountyLine, gate: deps.gate?.() ?? null, sd: deps.sd?.() ?? null, board, seenAt: seenAtOpen });
    const news = cards.filter((c) => !c.note), notes = cards.filter((c) => c.note);
    if (news.length) body.append(sectionHead(BOARD_WORDS.news), gridOf(news));
    const work = (linesOf()?.cards ?? []).map((l) => ({ key: `ql:${l.id}`, seal: 'town', subject: l.title, body: l.text, from: l.giver, line: l }));
    if (work.length) body.append(sectionHead(t('ql.board.head', 'Help wanted'), work.length), gridOf(work));
    body.append(sectionHead(BOARD_WORDS.notes, board ? notes.length : null));
    const grid = gridOf(notes);
    if (!board && busy) grid.append(uiListState(uiLoading(BOARD_WORDS.reading)));
    else if (!board && error) {
      const shut = error === 'board-closed' || error === 'no-session' || error === 'auth';
      grid.append(uiListState(uiError(shut ? BOARD_WORDS.closed : BOARD_WORDS.slow, { onRetry: shut ? null : () => load(true) })));
    }
    else if (board && !notes.length) grid.append(uiListState(uiEmpty(BOARD_WORDS.noNotes, me().canPin ? t('notice.window.pinFirstHint', 'Pin the first.') : null)));
    body.append(grid);
    return body;
  }

  function bannerImg(heraldry, width) {
    if (!heraldry) return null;
    const img = /** @type {HTMLImageElement} */ (el('img', 'notice-banner'));
    img.alt = '';
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(bannerSvg(heraldry, { width }))}`;
    return img;
  }

  function posterNode(n) {
    const c = { key: `note:${n.id}`, seal: 'guild', subject: n.subject, body: n.body, from: n.from, at: n.at, expiresAt: n.expiresAt, note: n };
    const li = el('li', 'notice-card notice-poster seal-guild');
    li.setAttribute('role', 'button');
    li.setAttribute('tabindex', '0');
    const img = bannerImg(n.guild.heraldry, 38);
    li.append(el('span', 'notice-pin'));
    if (img) li.append(img);
    li.append(el('h4', null, `<${n.guild.tag}> ${n.guild.name}`), el('p', 'notice-snippet', n.subject));
    li.append(el('div', 'notice-foot', `- ${n.from}`), el('span', 'notice-seal', ''));
    const open = () => { reading = c; view = 'read'; word = null; render(); };
    li.onclick = open;
    li.onkeydown = (e) => { if (e.target === li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault?.(); open(); } };
    return li;
  }

  function guildsBody() {
    const body = el('div', 'notice-cork');
    const g = gboard?.guild ?? null;
    const head = el('h3', 'notice-section');
    const img = g ? bannerImg(g.heraldry, 30) : null;
    if (img) head.append(img);
    head.append(el('span', null, g ? `<${g.tag}> ${g.name} (members only)` : t('notice.window.yourCompany', 'Your company')));
    body.append(head);
    const grid = el('ul', 'notice-grid');
    grid.setAttribute('role', 'list');
    const notes = gboard?.notes ?? [];
    for (const n of notes) grid.append(cardNode({ key: `gnote:${n.id}`, seal: 'guild', subject: n.subject, body: n.body, from: n.from, at: n.at, expiresAt: n.expiresAt, gnote: n }));
    if (gbusy && !gboard) grid.append(uiListState(uiLoading(t('notice.window.readingGuild', 'Reading your company\'s board...'))));
    else if (!gboard && gerror) {
      const shut = gerror === 'board-closed' || gerror === 'no-session' || gerror === 'auth';
      if (gerror === 'no-guild') grid.append(uiListState(uiEmpty(GUILD_BOARD_EMPTY['no-guild'])));
      else grid.append(uiListState(uiError(shut ? GUILD_BOARD_EMPTY.shut : GUILD_BOARD_EMPTY.slow, { onRetry: shut ? null : () => loadGuild(true) })));
    }
    else if (gboard && !notes.length) grid.append(uiListState(uiEmpty(GUILD_BOARD_EMPTY.none(g?.name ?? t('notice.window.yourCompanyLower', 'your company')))));
    body.append(grid);
    if (!guildOnly) {
      const posters = recruitPosters(board);
      body.append(sectionHead(`Recruiting in ${deps.town.name}`));
      const pg = el('ul', 'notice-grid');
      pg.setAttribute('role', 'list');
      for (const n of posters) pg.append(posterNode(n));
      if (!posters.length) pg.append(uiListState(uiEmpty(BOARD_WORDS.noRecruits)));
      body.append(pg);
    }
    return body;
  }

  function guildPinBody() {
    const d = deps.book.guildDraft?.(character()) ?? { subject: '', body: '', days: NOTE_DAYS[NOTE_DAYS.length - 1] };
    const body = el('div', 'notice-cork');
    const form = el('form', 'notice-form');
    const subject = /** @type {HTMLInputElement} */ (el('input', 'notice-input'));
    subject.maxLength = NOTE_SUBJECT_MAX; subject.value = d.subject; subject.placeholder = t('notice.window.subjectHint', 'What is it about?');
    subject.setAttribute('data-focus', 'gsubject');
    const text = /** @type {HTMLTextAreaElement} */ (el('textarea', 'notice-textarea'));
    text.maxLength = NOTE_BODY_MAX; text.value = d.body; text.rows = 7; text.placeholder = t('notice.window.noteHint', 'Your note');
    text.setAttribute('data-focus', 'gbody');
    const counted = el('span', 'notice-count', `${d.body.length} / ${NOTE_BODY_MAX}`);
    subject.oninput = () => { d.subject = subject.value; };
    text.oninput = () => { d.body = text.value; counted.textContent = `${text.value.length} / ${NOTE_BODY_MAX}${text.value.split('\n').length > NOTE_LINES_MAX ? `, at most ${NOTE_LINES_MAX} lines` : ''}`; };
    const days = /** @type {HTMLSelectElement} */ (el('select', 'notice-select'));
    for (const n of NOTE_DAYS) { const o = /** @type {HTMLOptionElement} */ (el('option', null, `${n} day${n === 1 ? '' : 's'}`)); o.value = String(n); if (n === d.days) o.selected = true; days.append(o); }
    days.onchange = () => { d.days = Number(days.value); };
    form.append(field('Subject', subject), field('Note', text, counted), field(t('notice.window.keepFor', 'Keep it up for'), days));
    form.append(el('p', 'notice-tip', t('notice.window.membersOnly', 'Only members of {guild} can read it.', { guild: gboard?.guild?.name ?? 'your company' })));
    const acts = el('div', 'notice-acts');
    acts.append(button('primary notice-dopin', gbusy ? t('notice.window.pinning', 'Pinning...') : t('notice.window.pinIt', 'Pin it'), () => {
      gact(() => deps.book.pinGuild(character(), { subject: d.subject, body: d.body, days: d.days }))
        .then(() => { if (word?.ok) { d.subject = ''; d.body = ''; } });
    }));
    form.onsubmit = (e) => { e.preventDefault(); };
    form.append(acts);
    body.append(form);
    setTimeout(() => subject.focus?.(), 0);
    return body;
  }

  function readBody() {
    const c = reading;
    const body = el('div', 'notice-cork');
    const card = el('article', `notice-read seal-${c.seal}`);
    card.append(el('span', 'notice-pin'), el('h3', null, c.subject));
    const n = c.note;
    if (n?.guild) card.append(el('p', 'notice-guild', `Recruiting for <${n.guild.tag}> ${n.guild.name}`));
    if (n?.kind || n?.starts) card.append(el('p', 'notice-listing', [n.kind ? listingKindText(n.kind) : '', n.starts ? `${listingStartText(n.starts, nowS())} (${new Date(n.starts * 1000).toLocaleString()})` : ''].filter(Boolean).join(' · ')));   // RP9
    card.append(el('p', 'notice-text', c.body));
    const meta = el('p', 'notice-meta');
    meta.textContent = [c.from ? `Posted by ${c.from}${n?.title ? `, ${n.title}` : ''}` : NOTICE_SEALS[c.seal], c.expiresAt ? timeLeftText(c.expiresAt, nowS()) : ''].filter(Boolean).join(' · ');
    card.append(meta);
    if (!me().moderator && n?.mine && n.hidden) card.append(el('p', 'notice-mod', BOARD_WORDS.hidden));
    if (me().moderator && n?.hidden) card.append(el('p', 'notice-mod', `Hidden by ${n.reports} report${n.reports === 1 ? '' : 's'} · note ${n.id}`));
    else if (me().moderator && n) card.append(el('p', 'notice-mod', `Note ${n.id}${n.reports ? ` · ${n.reports} report${n.reports === 1 ? '' : 's'}` : ''}`));
    const acts = el('div', 'notice-acts');
    if (c.line) {
      const take = button('primary notice-take', t('ql.board.take', 'Take it'), () => {
        const r = linesOf()?.take(c.line.id) ?? { ok: false, text: '' };
        if (r.ok && lineOffers) lineOffers = { ...lineOffers, cards: lineOffers.cards.filter((x) => x.id !== c.line.id) };
        word = { ok: !!r.ok, text: r.text ?? '' };
        if (r.ok) { view = 'board'; reading = null; }
        render();
      });
      take.title = t('ql.board.takeTitle', 'Begin this questline. Its steps are on the Quests tab of the pause menu.');
      acts.append(take);
    }
    if (n && n.button && !n.mine && deps.answer) {
      const b = button('primary notice-answer', NOTE_BUTTON_LABEL[n.button] ?? t('notice.window.answer', 'Answer'), () => {
        if (n.button === 'commission') {
          if (!commissionsOpen()) { word = { ok: false, text: t('notice.window.noCommissions', 'Commissions are not open to you here.') }; render(); return; }
          workMore.openCommission(n.from);
          tab = 'work'; view = 'board'; reading = null; word = null;
          openWork();
          render();
          return;
        }
        const r = deps.answer?.(n);
        if (r && r.ok === false) { word = { ok: false, text: r.text ?? '' }; render(); }
      });
      if (!me().canPin) { b.disabled = true; b.title = BOARD_WORDS.guestAnswer; }
      else if (n.button === 'commission' && !commissionsOpen()) { b.disabled = true; b.setAttribute('title', t('notice.window.noCommissionsTitle', 'Commissions are not open to you here')); }
      acts.append(b);
    }
    if (n?.mine) acts.append(button('notice-takedown', t('notice.window.takeDown', 'Take it down'), () => act(() => deps.book.takeDown(map, n.id))));
    if (n && !n.mine && me().canPin) acts.append(button('notice-report', 'Report', () => act(() => deps.book.report(map, n.id))));
    if (n && me().moderator) {
      if (n.hidden) acts.append(button('notice-restore', 'Restore', () => act(() => deps.book.modRestore(map, n.id))));
      acts.append(button('notice-remove', 'Remove', () => act(() => deps.book.modRemove(map, n.id))));
    }
    if (c.notice && me().developer) acts.append(button('notice-remove', t('notice.window.takeNoticeDown', 'Take the notice down'), () => act(() => deps.book.noticeRemove(map, c.notice.id))));
    if (c.gnote && (c.gnote.mine || gme().keeper)) acts.append(button('notice-takedown', t('notice.window.takeDown', 'Take it down'), () => gact(() => deps.book.takeDownGuild(character(), c.gnote.id))));
    card.append(acts);
    body.append(card);
    return body;
  }

  function field(label, input, count = null) {
    const f = el('label', 'notice-field');
    f.append(el('span', 'notice-label', label), input);
    if (count) f.append(count);
    return f;
  }

  function pinBody() {
    const body = el('div', 'notice-cork');
    const form = el('form', 'notice-form');
    const subject = /** @type {HTMLInputElement} */ (el('input', 'notice-input'));
    subject.maxLength = NOTE_SUBJECT_MAX; subject.value = draft.subject; subject.placeholder = t('notice.window.subjectHint', 'What is it about?');
    const text = /** @type {HTMLTextAreaElement} */ (el('textarea', 'notice-textarea'));
    text.maxLength = NOTE_BODY_MAX; text.value = draft.body; text.rows = 7; text.placeholder = t('notice.window.noteHint', 'Your note');
    const counted = el('span', 'notice-count', `${draft.body.length} / ${NOTE_BODY_MAX}`);
    subject.oninput = () => { draft.subject = subject.value; };
    text.oninput = () => { draft.body = text.value; counted.textContent = `${text.value.length} / ${NOTE_BODY_MAX}${text.value.split('\n').length > NOTE_LINES_MAX ? `, at most ${NOTE_LINES_MAX} lines` : ''}`; };
    const days = /** @type {HTMLSelectElement} */ (el('select', 'notice-select'));
    for (const d of NOTE_DAYS) { const o = /** @type {HTMLOptionElement} */ (el('option', null, `${d} day${d === 1 ? '' : 's'}`)); o.value = String(d); if (d === draft.days) o.selected = true; days.append(o); }
    days.onchange = () => { draft.days = Number(days.value); };
    const btn = /** @type {HTMLSelectElement} */ (el('select', 'notice-select'));
    for (const k of ['', ...NOTE_BUTTONS]) { const o = /** @type {HTMLOptionElement} */ (el('option', null, k ? NOTE_BUTTON_LABEL[k] : t('notice.window.none', 'None'))); o.value = k; if (k === draft.button) o.selected = true; btn.append(o); }
    btn.onchange = () => { draft.button = btn.value; };
    // RP9: a note may be listed as an adventure or an event, with a start time within the note's life
    const kind = /** @type {HTMLSelectElement} */ (el('select', 'notice-select'));
    for (const k of ['', ...NOTE_KINDS]) { const o = /** @type {HTMLOptionElement} */ (el('option', null, k ? listingKindText(k) : t('notice.window.plainNote', 'A plain note'))); o.value = k; if (k === (draft.kind ?? '')) o.selected = true; kind.append(o); }
    kind.onchange = () => { draft.kind = kind.value; };
    const starts = /** @type {HTMLInputElement} */ (el('input', 'notice-input notice-starts-at'));
    starts.type = 'datetime-local'; starts.value = draft.startsLocal ?? '';
    starts.oninput = () => { draft.startsLocal = starts.value; };
    form.append(field('Subject', subject), field('Note', text, counted), field(t('notice.window.keepFor', 'Keep it up for'), days), field(t('notice.window.answerButton', 'Answer button'), btn),
      field(t('notice.window.listing', 'Listing'), kind), field(t('notice.window.startsAt', 'Starts (optional)'), starts));
    form.append(el('p', 'notice-tip', BOARD_WORDS.pinTip));
    const acts = el('div', 'notice-acts');
    const pin = button('primary notice-dopin', busy ? t('notice.window.pinning', 'Pinning...') : t('notice.window.pinIt', 'Pin it'), () => {
      act(() => deps.book.pin(map, { subject: draft.subject, body: draft.body, days: draft.days, button: draft.button || null, character: deps.character?.() ?? null, kind: draft.kind || null, starts: localStartS(draft.startsLocal) }))
        .then(() => { if (word?.ok) { draft.subject = ''; draft.body = ''; draft.button = ''; draft.kind = ''; draft.startsLocal = ''; } });
    });
    acts.append(pin);
    form.onsubmit = (e) => { e.preventDefault(); };
    form.append(acts);
    body.append(form);
    setTimeout(() => subject.focus?.(), 0);
    return body;
  }

  function noticeBody() {
    const body = el('div', 'notice-cork');
    const form = el('form', 'notice-form');
    const subject = /** @type {HTMLInputElement} */ (el('input', 'notice-input'));
    subject.maxLength = NOTE_SUBJECT_MAX; subject.value = noticeDraft.subject;
    const text = /** @type {HTMLTextAreaElement} */ (el('textarea', 'notice-textarea'));
    text.maxLength = NOTE_BODY_MAX; text.value = noticeDraft.body; text.rows = 6;
    const days = /** @type {HTMLInputElement} */ (el('input', 'notice-input notice-days'));
    days.type = 'number'; days.min = '1'; days.max = String(NOTICE_DAYS_MAX); days.value = String(noticeDraft.days);
    subject.oninput = () => { noticeDraft.subject = subject.value; };
    text.oninput = () => { noticeDraft.body = text.value; };
    days.oninput = () => { noticeDraft.days = Number(days.value); };
    form.append(field('Subject', subject), field('Notice', text), field(`Days (1 to ${NOTICE_DAYS_MAX})`, days));
    form.append(el('p', 'notice-tip', BOARD_WORDS.noticeTip));
    const acts = el('div', 'notice-acts');
    acts.append(button('primary notice-dopost', t('notice.window.postEvery', 'Post on every board'), () => {
      act(() => deps.book.notice(map, { ...noticeDraft })).then(() => { if (word?.ok) { noticeDraft.subject = ''; noticeDraft.body = ''; } });
    }));
    form.onsubmit = (e) => { e.preventDefault(); };
    form.append(acts);
    body.append(form);
    return body;
  }

  function keptOf() {
    const a = /** @type {any} */ (globalThis.document?.activeElement);
    const key = a && win.contains?.(a) ? a.getAttribute?.('data-focus') ?? null : null;
    let at = null;
    if (key) { try { at = [a.selectionStart, a.selectionEnd]; } catch { } }
    const b = /** @type {any} */ (win.querySelector?.('.notice-cork'));
    return { key, at, top: b?.scrollTop ?? 0, where: `${tab}|${view}` };
  }
  function giveBack(k) {
    const b = /** @type {any} */ (win.querySelector?.('.notice-cork'));
    if (b && k.top && k.where === `${tab}|${view}`) b.scrollTop = k.top;
    if (!k.key) return;
    const n = /** @type {any} */ ([...(win.querySelectorAll?.('input, select, textarea, button, summary') ?? [])].find((x) => x.getAttribute?.('data-focus') === k.key));
    if (!n) return;
    try { n.focus?.({ preventScroll: true }); } catch { n.focus?.(); }
    if (k.at && k.at[0] != null) { try { n.setSelectionRange(k.at[0], k.at[1]); } catch { } }
  }
  let painting = false, paintAgain = false;
  let composeWait = false;
  function composing() {
    const a = /** @type {any} */ (globalThis.document?.activeElement);
    if (a?.getAttribute?.('data-composing') !== '1' || !win.contains?.(a)) return false;
    if (!composeWait) {
      composeWait = true;
      const go = () => { if (!composeWait) return; composeWait = false; render(); };
      a.addEventListener?.('compositionend', go, { once: true });
      a.addEventListener?.('blur', go, { once: true });
    }
    return true;
  }
  let pressAt = 0, pressWait = false;
  const pressDown = () => { pressAt = Date.now(); };
  const pressUp = () => {
    if (!pressAt) return;
    pressAt = 0;
    if (pressWait) { pressWait = false; setTimeout(() => render(), 0); }
  };
  shell.addEventListener('pointerdown', pressDown, true);
  globalThis.addEventListener('pointerup', pressUp, true);
  globalThis.addEventListener('pointercancel', pressUp, true);
  const pressing = () => {
    if (!pressAt || Date.now() - pressAt > 2000) return false;
    pressWait = true;
    return true;
  };
  function render() {
    if (!alive) return;
    if (painting) { paintAgain = true; return; }
    if (composing() || pressing()) return;
    painting = true;
    try {
      do { paintAgain = false; paint(); } while (paintAgain && alive);
    } finally { painting = false; }
  }
  function paint() {
    const kept = keptOf();
    win.replaceChildren();
    win.append(...header());
    if (tab === 'work' && workShown()) win.append(workBody());
    else if (tab === 'market' && market && marketShown()) win.append(market.body());
    else if (tab === 'seat' && seatTab && seatShown()) win.append(seatTab.body());
    else if (tab === 'vendors' && vendorTab) win.append(vendorTab.body());
    else if (tab === 'guilds' && guildsShown()) win.append(view === 'gpin' ? guildPinBody() : view === 'read' && reading ? readBody() : guildsBody());
    else win.append(view === 'read' && reading ? readBody() : view === 'pin' ? pinBody() : view === 'notice' ? noticeBody() : boardBody());
    giveBack(kept);
  }

  render();
  load(false);
  if (market && marketShown()) market.prefetch?.();
  return {
    repaint: () => render(),
    unmount() {
      if (!alive) return;
      alive = false;
      globalThis.removeEventListener('keydown', onKey, { capture: true });
      globalThis.removeEventListener('pointerup', pressUp, true);
      globalThis.removeEventListener('pointercancel', pressUp, true);
      offOutside();
      shell.remove();
    },
  };
}
