// @ts-check
// The hidden bosses' clue books: port books (items/portBooks.js merges them into PORT_BOOKS, so the shelves, shops and
// reader treat them as classic), each named by a boss file's `{ kind: 'book', ref }` clue. An id sits above every
// classic one, and its low byte matches no classic book's nor another port book's (the filename uses the low byte).
// A book whose boss is switched off (mods/contentOff.js) is left off the shelves. Card: tools/codex/cards/bestiary-clues.md.
import { bestiaryOn } from '../mods/contentOff.js';

/** @typedef {import('../items/portBooks.js').PortBook} PortBook */

const TITLE_FONT = 5;   // portBooks.js BOOK_TITLE_FONT (not imported: portBooks.js imports this file)
/** @type {(head: string, text: string) => ReadonlyArray<string|{ text: string, center?: boolean }>} */
const section = (head, text) => Object.freeze([{ text: head, center: true }, '', text, '']);

/** Each clue book: its id, the clue `ref` that names it, the boss it belongs to, and its pages.
 *  @type {ReadonlyArray<{ id: number, ref: string, slug: string, book: PortBook }>} */
export const CLUE_BOOKS = Object.freeze([{
  id: 420,
  ref: 'the-oath-at-the-beacon',
  slug: 'sir-aldric-the-drowned',
  book: Object.freeze({
    title: 'The Oath at the Beacon',
    author: 'Hollis Venn',
    pages: Object.freeze([
      Object.freeze([
        { text: 'The Oath at the Beacon', center: true, font: TITLE_FONT }, '',
        { text: 'by Hollis Venn', center: true },
        { text: 'Keeper of the Eternal Beacon', center: true }, '',
        'Keepers of the Beacon hear a great many stories, most of them from sailors, and most of those untrue. This one I have heard from sailors, from shepherds, and once from my own window, and I set it down so that whoever keeps the fire after me will know what walks below it.',
        '',
      ]),
      section('The knight', 'Sir Aldric was a knight of Daggerfall in the reign of King Gothryd\'s grandfather. He was not a great lord. He held no land worth the name and wore an old helm that had been his father\'s. What he had was a name for keeping his word, which in the Bay is rarer than land.'),
      section('The oath', 'In a winter of wrecks the King asked for a knight to keep the shore below the Beacon, where the reefs lie close and the wreckers wait for ships to break. Aldric took the charge. He climbed the Beacon and swore by its fire to keep that water until the fire went out. The fire has never gone out. The Keepers of that day wrote down his words, and the stone at the Beacon\'s foot still bears the last of them.'),
      section('The drowning', 'In the third winter a ship came onto the reef in a gale, after midnight, with her lamps out. Aldric rode into the surf in his armour to bring her crew a line. The sea took his horse first, then the line, then him. He was not found. His sword was found on the sand a month later and went to his kin, and from his kin, in a hard year, to a pawnbroker, and from there nobody knows where.'),
      section('What walks', 'Since then, in the small hours, between midnight and the third hour, something stands in the water below the Beacon. It is a knight, and it is wet through, and it looks for something it has lost. Most nights it finds nothing and goes back into the sea. Shepherds say it comes out of the water for one who carries its sword, and that it does not know friend from wrecker anymore.'),
      section('The sword', 'Where is the sword now? The dead of the Daggerfall wilds are said to carry it, the bone-men the herders call rattlers, that rise blue as drowned men and fight from a distance. Why the dead should want a knight\'s sword I cannot say. Perhaps they are only keeping it for him.'),
      section('Counsel', 'Do not go alone. He was strong living and the sea has made him stronger, and when he is pressed the water itself rises for him. Those who would lay him to rest should know that the stone on the shore remembers the names of whoever does it first. I would like to read a name there before my own watch ends.'),
    ]),
  }),
}]);

/** The clue books of switched-on bosses, as port books by id. @returns {[number, PortBook][]} */
export const clueBookEntries = () => CLUE_BOOKS.filter((b) => bestiaryOn('bosses') && bestiaryOn(b.slug)).map((b) => [b.id, b.book]);
/** A clue's book id by its ref, else null. @param {string} ref */
export const clueBookId = (ref) => CLUE_BOOKS.find((b) => b.ref === ref)?.id ?? null;
