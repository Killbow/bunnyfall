// @ts-check
// The Borrowed Skins, a book the classic table lacks (items/portBooks.js lists it). Reading it teaches the druid kit
// (druidRuntime.js). portBooks.js imports this file, so it imports only the pure druidIds.js.
import { DRUID_BOOK_ID } from './druidIds.js';

const TITLE_FONT = 5;   // portBooks.js BOOK_TITLE_FONT (not imported: portBooks.js imports this file)
const section = (/** @type {string} */ head, /** @type {string} */ text) => Object.freeze([{ text: head, center: true }, '', text, '']);

export const DRUID_BOOK = Object.freeze({
  title: 'The Borrowed Skins',
  author: 'Ysenne of the Ninth Grove',
  pages: Object.freeze([
    Object.freeze([
      { text: 'The Borrowed Skins', center: true, font: TITLE_FONT }, '',
      { text: 'Take the shape of animals and bend what grows to your will', center: true }, '',
      { text: 'by Ysenne of the Ninth Grove', center: true }, '',
      'The groves of the Bay are older than its kingdoms. Their keepers do not ask the beasts to serve them. They ask to borrow a skin for a while, and they give it back. Read these pages to the end and the words stay with you: every shape and every working below goes into your book of spells.',
      '',
    ]),
    section('Borrowing a shape', 'A shape lasts twenty seconds when you are new to it, and five seconds longer for each step you have grown since. Press the key you use to greet other people (F, unless you changed it) to give the skin back early. Taking a new shape gives back the old one.'),
    section('The Bear', 'For the front of a fight. The bear is stronger and tougher than you, carries a thick layer of extra health that takes blows before your own, and heals one point of health every five seconds.'),
    section('The Spider', 'Fast, and a sure climber: you hold any wall you walk into. Jump under a ceiling or an overhang to cling to it and crawl along it, and jump again to drop. Your blows bite with poison, and now and then the bite holds the prey still.'),
    section('The Rat', 'Small and quiet, and very good at sneaking. Rats know family and leave you alone. A rat\'s nose finds what is worth taking, so treasure nearby shows itself.'),
    section('The Bat', 'Flight. Move where you look, up and down as you please. When the shape ends in the air you drift down slowly instead of falling.'),
    section('The Fish', 'Only in water: the working fails on dry land. You breathe under water and swim much faster than any person.'),
    section('Entangle', 'Throw it where you want the roots. Everything caught where it lands is slowed for twenty seconds, and most are held fast for the first few.'),
    section('Spore Bloom', 'A carpet of poison mushrooms spreads across the ground at your feet and lasts twenty-five seconds. Anything that stands in it is poisoned. You are not.'),
    section('Barkskin', 'For thirty seconds your skin is bark. Blows hurt you less, and a share of each one comes back at the one who struck it.'),
    section('Commune with Nature', 'A flower grows beside you and stays for eighty seconds. Be nice to her. She follows you, tells you which way the nearest creatures are, whether undead or animals lurk about, and, outdoors, where the nearest grove stands. Keep her company and do not burn things near her, and she may teach you a spell she knows.'),
  ]),
});

/** @returns {Array<[number, typeof DRUID_BOOK]>} */
export const druidBookEntries = () => [[DRUID_BOOK_ID, DRUID_BOOK]];
