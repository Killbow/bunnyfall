// @ts-check
// BUNNYFALL WRITTEN WORLD: blank journals and the books players bind from them. A journal is a Books item whose
// `message` is WRITTEN_MSG_BASE; binding turns that same item into the book (message = base + id), and a journal can
// instead become a copy of a book its holder carries, so no item is ever minted from nothing.
// The reader's one door (src/ui/bookDoor.js makeOpenBookHook) hands both kinds here first.
import { mintCondition } from '../items/itemTemplates.js';
import { setBookAuthor } from '../items/itemInfo.js';
import { playerEntity } from '../characters/playerEntity.js';
import { characterIdOf } from '../characters/characterId.js';
import { isOnlinePage } from '../platform/onlineLane.js';
import { t } from '../ui/textManager.js';
import {
  WRITTEN_MSG_BASE, WRITTEN_ITEM_VALUE, writtenBookMessage, writtenBookIdOf, isWrittenBlank, isWrittenBook,
} from '../net/writtenLaw.js';
import { writtenApi, writtenOn, writtenRefusal, writtenRegion } from './writtenClient.js';
import { openWritingWindow } from './writingWindow.js';

export const BOOK_TEMPLATE_INDEX = 277;
export const BLANK_JOURNAL_NAME = 'Blank journal';
export const JOURNALS_ON_SHELF = 2;

export function createBlankJournal() {
  return mintCondition({ group: 'Books', templateIndex: BOOK_TEMPLATE_INDEX, name: BLANK_JOURNAL_NAME, message: WRITTEN_MSG_BASE, variant: 0, value: WRITTEN_ITEM_VALUE });
}

/** Blank journals on a general store's or bookseller's first shelf, online only. Rolls nothing, so seeded stock keeps.
 *  @param {'GeneralStore'|'Bookseller'|null} kind @param {number} shelfIndex */
export function writtenShelfStock(kind, shelfIndex) {
  if (shelfIndex !== 0 || !kind || !writtenOn() || !isOnlinePage()) return [];
  return Array.from({ length: JOURNALS_ON_SHELF }, () => createBlankJournal());
}

/** Escapes Daggerfall's book markup in player words: `[/` would start a tag. */
const plain = (/** @type {string} */ s) => String(s ?? '').replace(/\[\//g, '[ /').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-');

/** The reader's content: title and author centred, then the pages, each line its own. @param {{ title: string, author: string, pages: string[] }} b */
export function writtenBookContent(b) {
  // Font 5 is the port books' title face (portBooks.js BOOK_TITLE_FONT); 0 is the reader's own body face.
  const out = [`[/font=5][/center]${plain(b.title)}`, '', `[/font=0][/center]${t('written.book.by', 'by {author}', { author: plain(b.author) })}`, ''];
  b.pages.forEach((p, i) => {
    if (i > 0) out.push('', '[/center]~', '');
    for (const line of String(p).split('\n')) out.push(line ? plain(line) : '');
  });
  return out.join('\n');
}

/** Turns a journal item into the book `face` names (bind or copy). @param {any} item @param {{ id: number, title: string, author: string }} face */
export function becomeBook(item, face) {
  item.message = writtenBookMessage(face.id);
  item.name = face.title.slice(0, 120);
  item.value = WRITTEN_ITEM_VALUE;
  setBookAuthor(item.message, face.author);
}

/** Books the player carries, for the copy list. */
export const carriedBooks = () => (playerEntity?.items ?? []).filter((/** @type {any} */ it) => isWrittenBook(it));

let _saved = () => {};
/** The host's save nudge, so a bound book is kept at once. @param {() => void} fn */
export const setWrittenSaved = (fn) => { _saved = typeof fn === 'function' ? fn : () => {}; };

/**
 * The reader's door asks here first. Returns true when the item is a journal or a player's book.
 * @param {any} item @param {(w: any) => void} showReader @param {(() => void) | undefined} onFail
 * @param {(model: any) => any} makeReader
 */
export function openWrittenItem(item, showReader, onFail, makeReader) {
  if (isWrittenBlank(item)) {
    if (!writtenOn()) { onFail?.(); return true; }
    openWritingWindow({
      item, api: writtenApi, refusal: writtenRefusal, books: carriedBooks,
      author: () => String(playerEntity?.name ?? ''), character: () => characterIdOf(playerEntity), region: writtenRegion,
      becomeBook: (face) => { becomeBook(item, face); _saved(); },
    });
    return true;
  }
  const id = writtenBookIdOf(item?.message);
  if (item?.group !== 'Books' || id == null) return false;
  void writtenApi.read(id).then((r) => {
    if (!r?.ok) { showReader(makeReader({ title: item.name ?? '', author: '', content: `[/center]${plain(writtenRefusal(r?.error))}` })); return; }
    const d = r.data;
    setBookAuthor(item.message, d.author);
    const pages = d.hidden && !d.staff ? [t('written.book.hidden', 'The pages have been torn out.')] : d.pages;
    showReader(makeReader({ title: d.title, author: d.author, content: writtenBookContent({ title: d.title, author: d.author, pages }) }));
  }, () => onFail?.());
  return true;
}
