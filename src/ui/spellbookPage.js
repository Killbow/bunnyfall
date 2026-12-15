// Which page the Spellbook opens on (UX-06). It remembers the last page for the session; the Abilities action asks
// for the Abilities page once; a character with no spells starts on Abilities.
let _last = null, _asked = null;

export function requestSpellbookPage(page) { _asked = page === 'abilities' || page === 'spells' ? page : null; }
export function clearSpellbookRequest() { _asked = null; }
export function noteSpellbookPage(page) { _last = page; }

/** The page to open on, and the request spent. */
export function openingSpellbookPage({ abilities = true, hasSpells = true } = {}) {
  const asked = _asked;
  _asked = null;
  if (!abilities) return 'spells';
  return asked ?? _last ?? (hasSpells ? 'spells' : 'abilities');
}

export function _resetSpellbookPage() { _last = null; _asked = null; }
