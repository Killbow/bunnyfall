// @ts-check
import { pageLaw, PAGE_LINES_MAX } from './wire.js';
import { breakableNote } from '../ui/notebook.js';

/** @typedef {{ head: string, lines: string[] }} Page */
/** @typedef {{ formatting: string, text: string }} NoteToken */

const LINE_TOKENS = new Set(['text', 'highlight', 'question', 'answer']);
const DRAWN_TOKENS = new Set([...LINE_TOKENS, 'newline']);

/**
 * @param {unknown} entry
 * @returns {{ page: Page } | { error: string }}
 */
export function pageOfNote(entry) {
  const tokens = /** @type {NoteToken[]} */ (Array.isArray(entry) ? entry : []).filter((t) => DRAWN_TOKENS.has(t?.formatting));
  const headed = tokens[0]?.formatting === 'highlight';
  const head = headed ? String(tokens[0].text ?? '') : '';
  const lines = (headed ? tokens.slice(1) : tokens).map((t) => (t.formatting === 'newline' ? '' : String(t.text ?? '')));
  return pageLaw({ head, lines });
}

export function pageRefusalText(error) {
  if (error === 'no-words') return 'There is nothing written on this page.';
  if (error === 'page-long') return `This page is too long to show. A page holds at most ${PAGE_LINES_MAX} lines.`;
  if (error === 'line-long') return 'A line on this page is too long to show.';
  if (error === 'head-long') return 'The date on this page is too long to show.';
  return 'This page cannot be shown.';
}

const noteTokensOf = (lines) => lines.map((l) => ({ formatting: 'text', text: l ? breakableNote(l) : '' }));

/**
 * @param {string | null} name
 * @param {Page} page
 * @returns {NoteToken[]}
 */
export function keptPageTokens(name, page) {
  const who = name || 'someone';
  return noteTokensOf([page.head ? `From the journal of ${who}: ${page.head}` : `From the journal of ${who}:`, '', ...page.lines]);
}

/**
 * @param {{ from: string, subject: string, body: string }} letter
 * @returns {NoteToken[]}
 */
export function keptLetterTokens(letter) {
  return noteTokensOf([`A letter from ${letter.from}: ${letter.subject}`, '', ...String(letter.body ?? '').split('\n')]);
}

export const PAGE_LETTER_SUBJECT = 'A page from my journal';

/**
 * @param {Page} page
 * @returns {{ subject: string, body: string }}
 */
export function letterOfPage(page) {
  return { subject: PAGE_LETTER_SUBJECT, body: (page.head ? [page.head, '', ...page.lines] : page.lines).join('\n') };
}

export const PAGE_HOLD_MS = 5 * 60 * 1000;
export const PAGE_NOTICE_MS = 30 * 1000;
export const PAGE_OFFERS_MAX = 8;

export class PageOffers {
  /** @param {{ now?: () => number }} [o] */
  constructor({ now = () => performance.now() } = {}) {
    this.now = now;
    /** @type {Map<string, { page: Page, name: string | null, at: number, saidAt: number, kept: boolean }>} */
    this.held = new Map();
  }

  offer(id, page, name = null) {
    const t = this.now();
    const was = this.held.get(id);
    const say = !was || t - was.saidAt >= PAGE_NOTICE_MS;
    this.held.delete(id);
    this.held.set(id, { page, name: name || null, at: t, saidAt: say ? t : was.saidAt, kept: false });
    while (this.held.size > PAGE_OFFERS_MAX) this.held.delete(this.held.keys().next().value);
    return say;
  }

  get(id) {
    const o = this.held.get(id);
    if (!o) return null;
    if (this.now() - o.at > PAGE_HOLD_MS) { this.held.delete(id); return null; }
    return { page: o.page, name: o.name, kept: o.kept };
  }

  markKept(id, page) { const o = this.held.get(id); if (o && o.page === page) o.kept = true; }

  keepOnly(ids) {
    for (const id of this.held.keys()) if (!ids.has(id)) this.held.delete(id);
  }

  clear() { this.held.clear(); }
}

export function pageOfferText(name, how = null) {
  return `${name || 'Someone'} holds out a page of their journal: ${how || 'turn to them'} to read it.`;
}

export const pageShownText = (name) => `You hold out the page to ${name || 'them'}.`;
export const pageTooFarText = (name) => `${name || 'They'} ${name ? 'is' : 'are'} not near enough any more.`;
export const PAGE_UNSUPPORTED_TEXT = 'This server cannot share journal pages yet.';
export const PAGE_NO_READERS_TEXT = 'No one is near enough to show it to.';
export const PAGE_GONE_TEXT = 'That page is no longer held out to you.';
