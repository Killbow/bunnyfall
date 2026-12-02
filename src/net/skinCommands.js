export const SKIN_COMMANDS = Object.freeze(['hideskin', 'showskin', 'hiddenskins']);
const RE = new RegExp(`^/(${SKIN_COMMANDS.join('|')})(?:\\s+([\\s\\S]*))?$`, 'i');
const WEAR_RE = /^\/skin(?:\s+([\s\S]*))?$/i;
/** @returns {{ op: 'hide'|'show'|'list', name: string }|{ op: 'wear', name: string }|{ op: 'off'|'auto'|'mine' }|{ error: string }|null} */
export function parseSkinCommand(/** @type {string} */ text) {
  const line = String(text ?? '').trim();
  const w = WEAR_RE.exec(line);
  if (w) {
    const name = (w[1] ?? '').trim();
    const word = name.toLowerCase();
    if (!name) return { op: 'mine' };
    if (word === 'off' || word === 'auto') return { op: word };
    return { op: 'wear', name };
  }
  const m = RE.exec(line);
  if (!m) return null;
  const op = m[1].toLowerCase();
  if (op === 'hiddenskins') return { op: 'list', name: '' };
  const name = (m[2] ?? '').trim();
  if (!name) return { error: `Usage: /hideskin <name> stops drawing their custom skin. /showskin <name> undoes it, and /hiddenskins lists them.` };
  return { op: op === 'hideskin' ? 'hide' : 'show', name };
}

/** Match a typed name to one of the player's approved skins: exact first, else a unique prefix. */
export function pickSkinByName(/** @type {string} */ name, /** @type {{ id: string, name: string }[]} */ approved) {
  const want = String(name ?? '').trim().toLowerCase();
  const exact = approved.find((k) => k.name.toLowerCase() === want);
  if (exact) return { id: exact.id };
  const hits = approved.filter((k) => want && k.name.toLowerCase().startsWith(want));
  if (hits.length === 1) return { id: hits[0].id };
  return { error: hits.length ? 'many' : 'none' };
}
