// @ts-check
// What the game tells the adventure diary: a kind and its facts, from the places a moment happens (quests, levels,
// skills, Renown, places, party, duels, trades). Kept apart from diaryHost.js so a caller imports nothing heavy.
// The host listens (diaryHost.js); nothing is written while no host is installed. Card: tools/codex/cards/adventure-diary.md.

/** @type {Set<(kind: string, facts: any) => void>} */
const ears = new Set();

/** @param {string} kind @param {any} [facts] */
export function tellDiary(kind, facts = {}) {
  for (const fn of ears) { try { fn(kind, facts); } catch { } }
}

/** @param {(kind: string, facts: any) => void} fn @returns {() => void} */
export function hearDiary(fn) {
  ears.add(fn);
  return () => { ears.delete(fn); };
}
