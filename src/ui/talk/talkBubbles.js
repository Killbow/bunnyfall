// @ts-check
// BUNNYFALL RP-TALK: speech bubbles over heads, painted into the name layer's bubble (ui/nameLayer.js setTalk). Each
// speaker keeps a short stack of lines that type out with their voice, *actions* in italics, a language's name before
// its line, three dots while they type, and everything fainter with distance.
import { bubbleSaid } from '../nameLayer.js';
import { typedAt } from '../../net/talk/talkBabble.js';

export const TALK_STACK = 3;
export const TALK_HOLD_MS = 4500;
export const TALK_HOLD_PER_CHAR_MS = 40;
export const TALK_HOLD_MAX_MS = 8000;
export const TALK_FADE_MS = 1200;
export const TALK_DOTS_QUIET_MS = 1500;
export const TALK_NEAR = 12;
export const TALK_FAR = 60;
export const TALK_FAR_ALPHA = 0.35;
const STYLE_ID = 'dftalk-style';
const CSS = `.dfname-bubble .dftalk-line + .dftalk-line { margin-top: .25em; padding-top: .25em; border-top: 1px solid rgba(233, 228, 217, .14); }
.dfname-bubble .dftalk-act { font-style: italic; color: #a9d69a; }
.dfname-bubble .dftalk-lang { color: #d8c79a; font-size: .78em; letter-spacing: .04em; margin-right: .35em; }
.dfname-bubble .dftalk-dots { letter-spacing: .2em; min-width: 1.8em; text-align: left; color: color-mix(in srgb, var(--ui-text) 80%, transparent); }`;

/** @typedef {{ seq: number, text: string, score: import('../../net/talk/talkBabble.js').TalkScore|null, action: boolean, lang: string|null, at: number, life: number }} TalkLine */

/** How much of a line shows `age` ms after it began. @param {number} age @param {number} life */
export function talkLineAlpha(age, life) {
  if (!(age >= 0) || age >= life) return 0;
  const fadeAt = life - TALK_FADE_MS;
  return age < fadeAt ? 1 : Math.max(0, (life - age) / TALK_FADE_MS);
}
/** @param {number|undefined} depth */
export function talkDepthFade(depth) {
  if (!Number.isFinite(depth) || depth <= TALK_NEAR) return 1;
  if (depth >= TALK_FAR) return TALK_FAR_ALPHA;
  return 1 - (1 - TALK_FAR_ALPHA) * ((depth - TALK_NEAR) / (TALK_FAR - TALK_NEAR));
}

/** @param {{ now?: () => number, typingOf?: (id: string) => boolean, shown?: () => boolean, dotsShown?: () => boolean }} [o] */
export function createTalkBubbles({ now = () => Date.now(), typingOf = () => false, shown = () => true, dotsShown = () => true } = {}) {
  /** @type {Map<string, TalkLine[]>} */
  const stacks = new Map();
  /** @type {Map<string, number>} */
  const saidAt = new Map();
  /** @type {WeakMap<object, string>} */
  const painted = new WeakMap();
  let seq = 0;
  /** @type {WeakSet<object>} */
  const styled = new WeakSet();

  const style = (/** @type {any} */ doc) => {
    if (!doc || styled.has(doc)) return;
    styled.add(doc);
    if (doc.getElementById?.(STYLE_ID)) return;
    const el = doc.createElement('style');
    el.id = STYLE_ID; el.textContent = CSS;
    (doc.head ?? doc.body)?.append(el);
  };

  /** @param {string} id @param {{ text: string, score?: any, action?: boolean, lang?: string|null, at?: number }} line */
  const say = (id, { text, score = null, action = false, lang = null, at = now() }) => {
    const body = bubbleSaid(text);
    if (!id || !body) return false;
    const typeMs = score?.ms ?? 0;
    const life = typeMs + Math.min(TALK_HOLD_MAX_MS, TALK_HOLD_MS + TALK_HOLD_PER_CHAR_MS * body.length) + TALK_FADE_MS;
    const list = (stacks.get(id) ?? []).filter((l) => at - l.at < l.life);
    list.push({ seq: ++seq, text: body, score: score && score.at?.length === [...body].length ? score : null, action: !!action, lang, at, life });
    while (list.length > TALK_STACK) list.shift();
    stacks.set(id, list);
    saidAt.set(id, at);
    return true;
  };

  const off = (/** @type {any} */ node) => {
    if (node.className !== 'dfname-bubble off') node.className = 'dfname-bubble off';
    painted.delete(node);
    return false;
  };

  /** Writes `id`'s bubble into `node`; answers whether it shows. @param {any} node @param {{ id: string, depth?: number }} p @param {number} [t] */
  const paint = (node, p, t = now()) => {
    if (!node || !p?.id || !shown()) return off(node);
    let list = stacks.get(p.id) ?? null;
    if (list) {
      list = list.filter((l) => t - l.at < l.life);
      if (list.length) stacks.set(p.id, list); else stacks.delete(p.id);
    }
    const lines = list ?? [];
    const last = lines[lines.length - 1];
    const lastTyping = !!last?.score && t - last.at < last.score.ms;
    const dots = !lastTyping && dotsShown() && typingOf(p.id) && !(t - (saidAt.get(p.id) ?? -Infinity) < TALK_DOTS_QUIET_MS);
    if (!lines.length && !dots) return off(node);
    const rows = lines.map((l, i) => {
      const typed = l.score ? typedAt(l.score, t - l.at) : Infinity;
      return { l, typed, alpha: Math.round(talkLineAlpha(t - l.at, l.life) * 10) / 10, old: i < lines.length - 1 };
    });
    const phase = dots ? 1 + (Math.floor(t / 380) % 3) : 0;
    const key = `${rows.map((r) => `${r.l.seq}:${r.typed}:${r.alpha}:${r.old ? 1 : 0}`).join('|')}#${phase}`;
    const fade = talkDepthFade(p.depth);
    const top = Math.max(dots ? 1 : 0, ...rows.map((r) => r.alpha));
    const opacity = (top * fade).toFixed(2);
    if (node.style.opacity !== opacity) node.style.opacity = opacity;
    if (node.className !== 'dfname-bubble') node.className = 'dfname-bubble';
    if (painted.get(node) === key) return true;
    painted.set(node, key);
    const doc = node.ownerDocument;
    style(doc);
    node.textContent = '';
    for (const r of rows) {
      const div = doc.createElement('div');
      div.className = `dftalk-line${r.l.action ? ' dftalk-act' : ''}`;
      if (r.old || r.alpha < top) div.style.opacity = String(Math.max(0.15, (r.old ? 0.6 : 1) * (top ? r.alpha / top : 1)));
      if (r.l.lang) { const tag = doc.createElement('span'); tag.className = 'dftalk-lang'; tag.textContent = `[${r.l.lang}]`; div.append(tag); }
      div.append(doc.createTextNode(Number.isFinite(r.typed) ? [...r.l.text].slice(0, r.typed).join('') : r.l.text));
      node.append(div);
    }
    if (dots) {
      const div = doc.createElement('div');
      div.className = 'dftalk-line dftalk-dots';
      div.textContent = '.'.repeat(phase);
      node.append(div);
    }
    return true;
  };

  return {
    say,
    paint,
    /** @param {string} id */
    forget: (id) => { stacks.delete(id); saidAt.delete(id); },
    count: () => stacks.size,
  };
}
