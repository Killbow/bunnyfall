// @ts-check
const LEET = new Map(Object.entries({
  0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g',
  '@': 'a', $: 's', '!': 'i', '|': 'i', '+': 't', '(': 'c', '<': 'c', '£': 'l',
}));

const PAD = /^[x_\-0-9]*$/;

const TAILS = Object.freeze(['s', 'es', 'z', 'er', 'ers', 'ed', 'ing', 'y', 'ie', 'ies']);

export function normaliseName(name) {
  const flat = String(name ?? '').normalize('NFKD').toLowerCase();
  let out = '';
  for (const ch of flat) {
    const mapped = LEET.get(ch) ?? ch;
    if (mapped >= 'a' && mapped <= 'z') out += mapped;
  }
  return out;
}

export const collapseRuns = (flat) => String(flat ?? '').replace(/(.)\1+/g, '$1');

export const CRUDE = Object.freeze([
  'anus', 'arse', 'arsehole', 'ass', 'asshole', 'bastard', 'bitch', 'bollock', 'boner', 'boob', 'bullshit', 'clit',
  'cock', 'cum', 'cunt', 'dick', 'dickhead', 'dildo', 'dipshit', 'dumbass', 'fuck', 'jizz', 'knob', 'minge',
  'nonce', 'penis', 'piss', 'prick', 'pussy', 'scrotum', 'semen', 'shit', 'shithead',
  'slut', 'smegma', 'spunk', 'testicle', 'tit', 'twat', 'vagina', 'wank', 'whore',
]);

export const SLURS = Object.freeze([
  'chink', 'coon', 'dyke', 'fag', 'faggot', 'gook', 'kike', 'nig', 'nigga', 'nigger',
  'paki', 'raghead', 'retard', 'spic', 'tard', 'tranny', 'wetback',
]);

export const IMPERSONATION = Object.freeze(['admin', 'moderator', 'mod', 'staf', 'sistem', 'ofical', 'server']);

export const ANYWHERE = Object.freeze([
  Object.freeze({ kind: 'slur', words: Object.freeze(['faggot', 'nigga', 'nigger']) }),
  Object.freeze({ kind: 'crude', words: Object.freeze(['cocksuck', 'fuck', 'prostitute', 'strangler']) }),
]);

export const INNOCENT = Object.freeze(['snigger', 'niggard', 'spicy', 'spiced', 'spices', 'titter', 'titters', 'titer', 'titers',
  'booby', 'cocky', 'cocked', 'cocking', 'dicker', 'dickers', 'knobby', 'knobbed', 'pricked', 'pricking', 'spunky']);
function anywhereIn(flat) {
  const holds = (plain) => {
    const stretched = collapseRuns(plain);
    for (const { kind, words } of ANYWHERE) {
      const word = words.find((w) => plain.includes(w) || stretched.includes(w));
      if (word) return { kind, word };
    }
    return null;
  };
  return holds(flat) && holds(INNOCENT.reduce((s, w) => s.split(w).join(' '), flat));
}

// Every list entry must survive normaliseName unchanged, or it can never match.
export const listIsNormalised = (words) => words.every((w) => normaliseName(w) === w);

const LISTS = Object.freeze([
  { kind: 'slur', words: SLURS },
  { kind: 'crude', words: CRUDE },
  { kind: 'impersonation', words: IMPERSONATION },
]);

export function standsAlone(flat, word) {
  const strip = (s) => s.replace(/^the/, '').replace(/the$/, '');
  const tailOk = (s) => {
    if (PAD.test(s)) return true;
    for (const t of TAILS) if (s.startsWith(t) && PAD.test(s.slice(t.length))) return true;
    return false;
  };
  for (let i = flat.indexOf(word); i >= 0; i = flat.indexOf(word, i + 1)) {
    const before = strip(flat.slice(0, i));
    const after = strip(flat.slice(i + word.length));
    if (PAD.test(before) && tailOk(after)) return true;
  }
  return false;
}

export function checkName(name) {
  const raw = String(name ?? '').trim();
  const flat = normaliseName(raw);
  if (!flat) return { ok: false, kind: 'empty', word: '', reason: 'A name needs some letters in it.' };
  // The list word stays as written against the collapsed text; collapsing it too would read `coon` as `con`.
  const stretched = collapseRuns(flat);
  const any = anywhereIn(flat);
  if (any) return { ok: false, kind: any.kind, word: any.word, reason: `That name reads as "${any.word}". Please pick another.` };
  for (const { kind, words } of LISTS) {
    for (const word of words) {
      if (!standsAlone(flat, word) && !standsAlone(stretched, word)) continue;
      return {
        ok: false, kind, word,
        reason: kind === 'impersonation'
          ? `"${word}" is reserved. Please pick another name.`
          : `That name reads as "${word}". Please pick another.`,
      };
    }
  }
  return { ok: true };
}

export const nameAllowed = (name) => checkName(name).ok;

/** @param {...(string|null|undefined)} candidates */
export function entryVerdict(...candidates) {
  const name = candidates.map((c) => String(c ?? '').trim()).find((c) => c) ?? '';
  if (!name) return { ok: true, kind: 'fallback', word: '', reason: '' };
  return checkName(name);
}

const isWordChar = (ch) => /[\p{L}\p{M}\p{N}]/u.test(ch) || LEET.has(ch);
const EDGE_HEAD = new Set(['!', '|', '(', '<', '+', '@']);
const EDGE_TAIL = new Set(['!', '|', '+']);
const TEXT_LISTS = Object.freeze([{ kind: 'slur', words: SLURS }, { kind: 'crude', words: CRUDE }]);
const SPELLED_MAX = 12;
const SENTENCE_WORDS = Object.freeze([...ANYWHERE.flatMap((g) => g.words), ...SLURS, ...CRUDE]);
const mayHold = (letters) => {
  const flat = normaliseName(letters), stretched = collapseRuns(flat);
  return SENTENCE_WORDS.some((w) => flat.includes(w) || stretched.includes(w));
};

function wordCaught(word) {
  if (/^\p{N}+$/u.test(word)) return null;
  const flat = normaliseName(word);
  if (!flat || INNOCENT.includes(flat)) return null;
  const any = anywhereIn(flat);
  if (any) return any.word;
  const stretched = collapseRuns(flat);
  for (const { words } of TEXT_LISTS) for (const w of words) if (standsAlone(flat, w) || standsAlone(stretched, w)) return w;
  return null;
}

/** @param {string} text */
function caughtWords(text) {
  const cps = Array.from(String(text ?? ''));
  /** @type {{from: number, to: number}[]} */
  const words = [];
  for (let i = 0; i < cps.length;) {
    if (!isWordChar(cps[i])) { i++; continue; }
    let j = i;
    while (j < cps.length && isWordChar(cps[j])) j++;
    words.push({ from: i, to: j });
    i = j;
  }
  /** @type {{from: number, to: number, word: string}[]} */
  const out = [];
  const taken = new Set();
  words.forEach((w, k) => {
    let { from, to } = w;
    while (from < to && EDGE_HEAD.has(cps[from])) from++;
    while (to > from && EDGE_TAIL.has(cps[to - 1])) to--;
    let word = from < to ? wordCaught(cps.slice(from, to).join('')) : null;
    if (!word && (from !== w.from || to !== w.to)) {
      ({ from, to } = w);
      word = wordCaught(cps.slice(from, to).join(''));
    }
    if (word) { out.push({ from, to, word }); taken.add(k); }
  });
  const letterOf = (w) => cps.slice(w.from, w.to).join('');
  const single = (k) => k < words.length && !taken.has(k) && /^\p{L}\p{M}*$/u.test(letterOf(words[k]));
  for (let k = 0; k < words.length;) {
    if (!single(k)) { k++; continue; }
    let end = k;
    while (single(end)) end++;
    for (let i = k; i < end;) {
      let hit = 0;
      const last = Math.min(end, i + SPELLED_MAX);
      if (mayHold(words.slice(i, last).map(letterOf).join(''))) {
        for (let j = i + 3; j <= last; j++) {
          const word = wordCaught(words.slice(i, j).map(letterOf).join(''));
          if (word) { for (let x = i; x < j; x++) out.push({ ...words[x], word }); hit = j; break; }
        }
      }
      i = hit || i + 1;
    }
    k = end;
  }
  return { cps, out };
}

export function textCaught(text) {
  const { out } = caughtWords(text);
  return out.length ? out.reduce((a, b) => (b.from < a.from ? b : a)).word : null;
}

// Each character of a caught word becomes one star, so the line never grows and a second pass changes nothing.
export function maskText(text) {
  const { cps, out } = caughtWords(text);
  if (!out.length) return String(text ?? '');
  for (const { from, to } of out) for (let i = from; i < to; i++) if (isWordChar(cps[i])) cps[i] = '*';
  return cps.join('');
}
