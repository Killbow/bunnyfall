// @ts-check
// BUNNYFALL: a quest file's conversations at run time. A stage's `talk` holds a tree per speaker; the first node
// opens it. Gates: a skill gate is always shown with its skill's tag and rolled once, seeded by the quest and the node,
// so reopening gives the same result; standing, item and choice gates hide the reply while unmet. A picked reply's
// effects run as its compiled task (src/quests/compile.js replyTask), so the machine does them and saves them.

import { storyStages } from './questLaw.js';
import { replyTask } from './compile.js';
import { qsOf } from './questState.js';
import { fileTextKey } from './stageRow.js';
import { Symbol as QuestSymbol } from '../systems/quest/symbol.js';

/** @typedef {import('./questLaw.js').QuestFile} QuestFile */
/** @typedef {import('./questLaw.js').ConvNode} ConvNode */
/** @typedef {import('./questLaw.js').Reply} Reply */
/**
 * @typedef {{ file: QuestFile, skill?: (name: string) => number, standing?: (who: string|number) => number,
 *   hasItem?: (quest: any, symbol: string) => boolean, expand?: (quest: any, text: string, key?: string) => string,
 *   portrait?: (quest: any, symbol: string) => string|null, openShop?: (quest: any, speaker: string) => void,
 *   words?: { goodbye: string, more: string } }} ConvCtx
 */

// Within this many points of the gate either way the roll decides; beyond it the skill does.
export const GATE_SPREAD = 25;

/** A 32-bit FNV-1a hash, then mulberry32: the same quest and node always draw the same number in [0, 1). */
export function seededRoll(/** @type {string} */ seed) {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  let t = (h + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** @param {number} skill @param {number} at */
export const gateChance = (skill, at) => Math.min(1, Math.max(0, (skill - at + GATE_SPREAD) / (2 * GATE_SPREAD)));

/**
 * The nodes a speaker has in the quest's current stage, or null.
 * @param {any} quest
 * @param {QuestFile|null} file
 * @param {string} speaker
 * @returns {ConvNode[]|null}
 */
export function speakerNodes(quest, file, speaker) {
  const stage = storyStages(file).find((s) => s.id === quest?.qs?.stage);
  const nodes = stage?.talk?.[speaker];
  return Array.isArray(nodes) && nodes.length ? nodes : null;
}

/**
 * @param {any} quest
 * @param {string} speaker a person symbol, e.g. `_keeper_`
 * @param {ConvCtx} ctx
 */
export function openConversation(quest, speaker, ctx) {
  const nodes = speakerNodes(quest, ctx?.file ?? null, speaker);
  if (!nodes) return null;
  const file = ctx.file;
  const stage = /** @type {string} */ (quest.qs.stage);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let node = nodes[0];
  let finished = false;
  const expand = (/** @type {string} */ text, /** @type {string} */ key) => (ctx.expand ? ctx.expand(quest, text, key) : text);
  const words = ctx.words ?? { goodbye: 'Goodbye.', more: 'Go on.' };

  /** @param {Reply} r @param {number} i */
  const gateShown = (r, i) => {
    const g = /** @type {any} */ (r.gate);
    if (!g || 'skill' in g) return true;
    if ('standing' in g) return (ctx.standing?.(g.standing) ?? 0) >= g.at;
    if ('item' in g) return !!ctx.hasItem?.(quest, g.item);
    if ('choice' in g) return qsOf(quest).choices[g.choice[0]] === g.choice[1];
    return i >= 0;
  };
  // A node with no replies offers one: on to `next`, or goodbye.
  const repliesOf = (/** @type {ConvNode} */ n) => (n.replies?.length ? n.replies : [{ text: n.next ? words.more : words.goodbye, to: n.next }]);

  /** @param {Reply} r @param {number} i */
  const rollGate = (r, i) => {
    const g = /** @type {any} */ (r.gate);
    if (!g || !('skill' in g)) return true;
    const qs = qsOf(quest);
    const key = `${stage}.${node.id}.${i}`;
    if (!qs.convo[key]) qs.convo[key] = seededRoll(`${quest.uid}|${key}`) < gateChance(ctx.skill?.(g.skill) ?? 0, g.at) ? 'pass' : 'fail';
    return qs.convo[key] === 'pass';
  };

  const finish = () => {
    finished = true;
    const qs = qsOf(quest);
    if (!qs.talked.includes(speaker)) qs.talked.push(speaker);
  };

  return {
    speaker,
    get node() { return node.id; },
    get done() { return finished; },
    line() {
      return { by: node.by, text: expand(node.say, fileTextKey(file.slug, 't', stage, speaker, node.id)), portrait: ctx.portrait?.(quest, node.by) ?? null };
    },
    replies() {
      return repliesOf(node).map((r, i) => {
        const g = /** @type {any} */ (r.gate);
        return {
          i,
          text: node.replies?.length ? expand(r.text, fileTextKey(file.slug, 't', stage, speaker, node.id, String(i))) : r.text,
          ...(g && 'skill' in g ? { gate: String(g.skill) } : {}),
          ...(r.party ? { party: true } : {}),
          shown: gateShown(r, i),
        };
      });
    },
    // The reply a member who has not picked takes: the last shown reply that needs no party agreement.
    neutral() {
      const list = this.replies().filter((r) => r.shown && !r.party);
      return list.length ? list[list.length - 1].i : null;
    },
    /** @param {number} i */
    pick(i, ctxPick = ctx) {
      if (finished) return { effects: [], party: false, done: true };
      const list = repliesOf(node);
      const r = list[i];
      if (!r || !gateShown(r, i)) return { effects: [], party: false, done: false, refused: true };
      if (!rollGate(r, i)) {
        node = byId.get(/** @type {string} */ (r.else)) ?? node;
        return { effects: [], party: false, done: false, failed: true };
      }
      const effects = r.do ?? [];
      if (effects.length && node.replies?.length) {
        const task = new QuestSymbol(replyTask(stage, speaker, node.id, i));
        quest.clearTask(task);
        quest.startTask(task);
      }
      if (effects.some((e) => 'shop' in e)) ctxPick.openShop?.(quest, speaker);
      const leaves = effects.some((e) => 'stage' in e);
      const to = r.to ? byId.get(r.to) : null;
      if (to && !leaves) node = to; else finish();
      return { effects, party: !!r.party, done: finished };
    },
    close() { if (!finished) finished = true; },
    /** The reply as the file writes it, at index i of the current node. @param {number} i */
    raw(i) { return repliesOf(node)[i] ?? null; },
    /** Moves to another node of this speaker's tree (a group conversation follows its opener). @param {string} id */
    goTo(id) { const n = byId.get(id); if (n && !finished) node = n; return !!n; },
  };
}

/** @typedef {NonNullable<ReturnType<typeof openConversation>>} Conv */
