// @ts-check
// Floating words at the enemy for its spell defenses: the share resisted, resistance building, and ward hits.
import { t } from './textManager.js';
import { showFoeWord, broadcastFoeIndicator, foeHeadPos } from './spellFeedbackIndicators.js';
import { registerCombatNotes } from '../combat/core/combatNotes.js';

const SEEN_MAX = 64;

/** The words one note shows, once each per enemy and cast, and none for a damage-over-time round. A 'held' word is a
 * defense that took from the blow, and a 'broke' word is one that gave way.
 * @param {any} note @returns {{ text: string, kind: 'held'|'broke' }[]} */
export function defenseTagsOf(note) {
  if (note?.type !== 'hit' || note.whole || note.round) return [];
  const out = [];
  const held = (/** @type {string} */ text) => out.push({ text, kind: /** @type {const} */ ('held') });
  const broke = (/** @type {string} */ text) => out.push({ text, kind: /** @type {const} */ ('broke') });
  if (note.kind === 'spell' && note.resisted >= 0.005) held(t('spellDefense.word.resisted', 'Resisted {pct}%', { pct: Math.round(note.resisted * 100) }));
  const w = note.ward;
  if (w?.ward > 0 && w.broke) broke(t('spellDefense.word.shatter', 'Shatter'));
  else if (w?.ward > 0 && w.wardX >= 2) broke(t('spellDefense.word.double', 'x2'));
  if (w?.ward > 0 && !w.broke && !(note.dealt > 0)) held(t('spellDefense.word.absorbed', 'Absorbed'));
  return out;
}
/** @param {any} note */
export const defenseWordsOf = (note) => defenseTagsOf(note).map((w) => w.text);

export function mountDefenseWords() {
  /** @type {Map<string, Set<string>>} */
  const seen = new Map();
  registerCombatNotes('defenseWords', (note) => {
    if (note?.ally || note?.peer) return;
    const f = note?.foe;
    const pos = foeHeadPos(f);
    if (!pos) return;
    const id = f.uid ?? f.seq ?? f.entity?.id ?? null;
    const key = `${id}|${note.cast ?? ''}|${note.by ? String(note.by.description ?? note.by) : ''}`;
    let said = note.cast != null ? seen.get(key) : null;
    if (note.cast != null && !said) {
      said = new Set();
      seen.set(key, said);
      const first = seen.size > SEEN_MAX ? seen.keys().next().value : undefined;
      if (first !== undefined) seen.delete(first);
    }
    for (const w of defenseTagsOf(note)) {
      if (said?.has(w.text)) continue;
      said?.add(w.text);
      showFoeWord(w.kind, w.text, { position: pos });
      broadcastFoeIndicator(id, 'word', w.text, pos);
    }
  });
  return () => registerCombatNotes('defenseWords', null);
}
