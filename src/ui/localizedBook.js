import { localeDocument } from './textManager.js';
import { PACK_KIND } from './translationPacks.js';

export const BOOK_DOCUMENT = PACK_KIND.BOOK;
const LOC_SUFFIX = '-LOC';

export function localizedBookName(filename) {
  if (!filename) return null;
  const base = String(filename).replace(/\\/g, '/').split('/').pop().replace(/\.[^.]*$/, '');
  return (base.endsWith(LOC_SUFFIX) ? base.slice(0, -LOC_SUFFIX.length) : base).toUpperCase();
}

export function readAllLines(text) {
  const lines = String(text ?? '').split(/\r\n|\r|\n/);
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

const startsWithCI = (line, keyword) => line.slice(0, keyword.length).toLowerCase() === keyword.toLowerCase();
const tryParseBool = (s) => (/^\s*true\s*$/i.test(s) ? true : /^\s*false\s*$/i.test(s) ? false : null);
function tryParseInt(s) {
  if (!/^\s*[+-]?\d+\s*$/.test(s)) return null;
  const n = Number(s.trim());
  return n >= -2147483648 && n <= 2147483647 ? n : null;
}

export function parseLocalizedBook(lines) {
  const book = { title: null, author: null, isNaughty: false, price: 0, isUnique: false, whenVarSet: null, content: '' };
  let readingContent = false;
  for (const raw of lines ?? []) {
    if (readingContent) { book.content += `${raw}\n`; continue; }
    const line = raw.trim();
    let v;
    if (startsWithCI(line, 'Title:')) book.title = line.slice(6).trim();
    else if (startsWithCI(line, 'Author:')) book.author = line.slice(7).trim();
    else if (startsWithCI(line, 'IsNaughty:')) {
      v = line.slice(10).trim();
      book.isNaughty = tryParseBool(v) ?? false;
      if (tryParseBool(v) === null) console.error(`Could not parse IsNaughty bool from '${v}'. Value must be True or False.`);
    } else if (startsWithCI(line, 'Price:')) {
      v = line.slice(6).trim();
      book.price = tryParseInt(v) ?? 0;
      if (tryParseInt(v) === null) console.error(`Could not parse Price int from '${v}'. Value must be numerical.`);
    } else if (startsWithCI(line, 'IsUnique:')) {
      v = line.slice(9).trim();
      book.isUnique = tryParseBool(v) ?? false;
      if (tryParseBool(v) === null) console.error(`Could not parse IsUnique bool from '${v}'. Value must be True or False.`);
    } else if (startsWithCI(line, 'WhenVarSet:')) book.whenVarSet = line.slice(11).trim();
    else if (startsWithCI(line, 'Content:')) readingContent = true;
  }
  return book;
}

const localizedBookDocument = (filename) => {
  const name = localizedBookName(filename);
  return name ? localeDocument(BOOK_DOCUMENT, name) : null;
};

export const localizedBookExists = (filename) => localizedBookDocument(filename) != null;

export function openLocalizedBookFile(filename) {
  const text = localizedBookDocument(filename);
  if (text == null) return null;
  const lines = readAllLines(text);
  return lines.length ? parseLocalizedBook(lines) : null;
}

const _headers = new Map();
export function localizedBookHeader(filename) {
  const text = localizedBookDocument(filename);
  if (text == null) return null;
  let header = _headers.get(text);
  if (header === undefined) {
    const lines = readAllLines(text);
    header = lines.length ? { ...parseLocalizedBook(lines), content: undefined } : null;
    if (_headers.size >= 256) _headers.clear();
    _headers.set(text, header);
  }
  return header;
}
