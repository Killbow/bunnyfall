// @ts-check
// BUNNYFALL DM tab: what the chat box's DM tab (dmPanel.js) sends for each tool, as the very chat command a storyteller
// could type, so the tab and the commands can never disagree. Pure: no DOM, no network, no clock.
import { STORY_NPC_NAME_MAX, STORY_HANDOUT_TITLE_MAX, STORY_HANDOUT_MAX, STORY_NARRATE_MAX, STORY_SCENE_MAX } from '../../net/storytellerLaw.js';
import { NOTE_TEXT_MAX } from '../../net/writtenLaw.js';
import { CHAT_MAX } from '../../net/wire.js';

// The tools Enter sends with in the DM tab. A handout has its own fields and button instead.
export const DM_MODES = Object.freeze(['narrate', 'npc', 'scene', 'note', 'handout']);
export const dmModeOk = (/** @type {unknown} */ m) => typeof m === 'string' && DM_MODES.includes(m);
// How many names and sounds the tab keeps to pick again.
export const DM_RECENT_MAX = 6;

/** How long the typed words may be in each tool (the chat input's maxLength there). */
export const DM_TEXT_MAX = Object.freeze({ narrate: STORY_NARRATE_MAX, npc: CHAT_MAX, scene: STORY_SCENE_MAX, note: NOTE_TEXT_MAX, handout: STORY_HANDOUT_MAX });

const plain = (/** @type {unknown} */ s, /** @type {number} */ n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const WHOLE = 1e5;
/** The letter's paragraphs: each line one, blank lines dropped, nothing cut. */
const paragraphs = (/** @type {unknown} */ body) => String(body ?? '').split(/\n+/).map((p) => plain(p, WHOLE)).filter(Boolean);
/** A name as the commands can carry it: one line, no colon, quote or bar. */
export const dmName = (/** @type {unknown} */ s) => plain(String(s ?? '').replace(/[:"|]/g, ' '), STORY_NPC_NAME_MAX);

/**
 * The line Enter sends in a tool, or null when there is nothing to send.
 * @param {string} mode @param {string} text @param {{ name?: string }} [o]
 */
export function dmLine(mode, text, { name = '' } = {}) {
  const x = plain(text, 2000);
  if (!x) return null;
  const n = dmName(name);
  if (mode === 'narrate') return `/narrate ${x}`;
  if (mode === 'npc') return n ? `/npc ${n}: ${x}` : `/npc ${x}`;
  if (mode === 'scene') return `/scene ${x}`;
  if (mode === 'note') return n ? `/npcnote ${n}: ${x}` : `/anonnote ${x}`;
  return null;
}

/**
 * A handout from the tab's fields: to (empty for everyone near), from (empty for no sender), a title (the parser reads
 * up to the first colon as one, so a letter always carries one: `untitled` when none is typed) and the words, each line
 * a paragraph. Null when there are no words.
 * @param {{ to?: string, from?: string, title?: string, body?: string, untitled: string }} o
 */
export function dmHandoutLine({ to = '', from = '', title = '', body = '', untitled }) {
  const paras = paragraphs(body);
  if (!paras.length) return null;
  const who = plain(String(to).replace(/"/g, ''), 24);
  const target = !who ? 'here' : /\s/.test(who) ? `"${who}"` : who;
  const head = plain(String(title).replace(/[:|]/g, ' '), STORY_HANDOUT_TITLE_MAX) || plain(String(untitled).replace(/[:|]/g, ' '), STORY_HANDOUT_TITLE_MAX);
  return `/handout ${target} from "${dmName(from)}" ${head}: ${paras.join(' | ')}`;
}

/** The handout's words as they will be counted (paragraph marks included), to warn before the storyteller sends. */
// Nothing is cut here: a letter over STORY_HANDOUT_MAX is refused out loud (the tab's count, the host's word), never shortened.
export const dmHandoutLength = (/** @type {string} */ body) => paragraphs(body).join(' | ').length;

/** A recent list with `v` first, no repeats, at most DM_RECENT_MAX. @param {unknown} list @param {string} v */
export function dmRecent(list, v) {
  const was = Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x && x !== v) : [];
  return (v ? [v, ...was] : was).slice(0, DM_RECENT_MAX);
}
