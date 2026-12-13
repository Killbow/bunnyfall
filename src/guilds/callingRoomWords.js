// @ts-check
// BUNNYFALL: what the House of Spiders' parlour says (callingRoomHost.js): Rena Telvayn's talk and rumours, the Loom's
// reading and the House Ledger. The rumours are story hooks only: none of them starts a quest or changes the world.
import { t } from '../ui/textManager.js';
import { WEB_WEEKS } from '../net/callingLaw.js';

const WEEKS = Object.freeze(['no', 'one', 'two', 'three', 'four']);

/** Rena's answer on a topic: greet, who, loom, house. @param {string} topic @returns {string[]} */
export function renaLines(topic) {
  switch (topic) {
    case 'who': return [
      t('calling.rena.who.1', '"Rena Telvayn. I keep this room, the Loom and the ledger, and I keep the door open."'),
      t('calling.rena.who.2', '"Some call me the House\'s voice. I\'m not its head. The House doesn\'t have one."'),
    ];
    case 'loom': return [
      t('calling.rena.loom.1', '"Each red thread runs to a region where one of ours earned Renown in the last {weeks} weeks. Fight there, trade there, finish work there, and the thread holds."', { weeks: WEEKS[WEB_WEEKS] ?? WEB_WEEKS }),
      t('calling.rena.loom.2', '"Stop, and it comes loose. A web only holds where someone tends it."'),
    ];
    case 'house': return [
      t('calling.rena.house.1', '"The House of Spiders serves the Three, quietly. We\'re free agents, not soldiers."'),
      t('calling.rena.house.2', '"Every member holds the same rank. Anyone may walk into our hall, and anyone may work a day on our farms. Strangers who help us are remembered."'),
    ];
    default: return [
      t('calling.rena.greet.1', 'A Dunmer woman in Temple red looks up from the Loom.'),
      t('calling.rena.greet.2', '"Welcome to the House. Mind the threads. What do you need?"'),
    ];
  }
}

const WHISPERS = Object.freeze([
  (r) => t('calling.rena.whisper.caravan', '"A caravan leaving {r} paid for an escort and then took a different road. Who were they avoiding?"', { r }),
  (r) => t('calling.rena.whisper.watch', '"The watch in {r} is asking about a woman in a red shawl. It wasn\'t me. Probably."', { r }),
  (r) => t('calling.rena.whisper.shrine', '"Someone in {r} keeps leaving fresh ash at an old shrine to the Three. We\'d like to know who."', { r }),
  (r) => t('calling.rena.whisper.debt', '"A merchant in {r} owes half the market. When he falls, someone will pick up the pieces cheap."', { r }),
  (r) => t('calling.rena.whisper.ledger', '"A courier lost a sealed letter on the road through {r}. It was in our hands for an hour."', { r }),
  (r) => t('calling.rena.whisper.mages', '"Mages in {r} have stopped travelling alone. They\'re scared of something."', { r }),
]);

/**
 * One of Rena's rumours, from a region the House has a thread in (or the Bay at large with none).
 * @param {{ region: number }[] | null} web @param {readonly string[]} names @param {number} seed
 */
export function renaWhisper(web, names, seed) {
  const regions = (web ?? []).map((x) => names[x.region]).filter((n) => typeof n === 'string' && n);
  if (!regions.length) return [t('calling.rena.whisper.none', '"No threads, no rumours. Go out and earn us some, and I\'ll have plenty to tell you."')];
  const s = Math.abs(Math.floor(seed));
  return [WHISPERS[s % WHISPERS.length](regions[(s * 7) % regions.length]), t('calling.rena.whisper.end', '"That\'s what the threads say. Do what you like with it."')];
}

/** The Loom's reading: each thread's region, strongest first. @param {{ region: number, xp: number }[] | null} web @param {readonly string[]} names */
export function loomLines(web, names) {
  if (web === null) return [t('calling.loom.unread', 'The Loom\'s threads hang slack. You can\'t read them from here.')];
  if (!web.length) return [t('calling.loom.empty', 'The Loom is bare: no member has earned Renown anywhere lately.')];
  const shown = web.slice(0, 8).map((x) => names[x.region] ?? `Region ${x.region}`);
  return [
    t('calling.loom.count', '{n, plural, one {# red thread runs} other {# red threads run}} from the hall\'s knot. The thickest lead to:', { n: web.length }),
    shown.join(', ') + (web.length > shown.length ? ', ...' : '.'),
  ];
}

/** The House Ledger: the Chronicle's state, or a closed book. @param {any} r */
export function ledgerLines(r) {
  const c = r?.chronicle;
  if (!c) return [t('calling.ledger.shut', 'The ledger is written in a House cipher. Only members can read it.')];
  const next = (c.chapters ?? []).find((x) => x.n === c.chapter + 1);
  const lines = [t('calling.ledger.title', 'The House Ledger')];
  for (const l of (c.log ?? []).slice(0, 4)) lines.push(t('calling.ledger.done', 'Chapter {chapter}: first finished by {name}.', { chapter: l.chapter, name: l.name }));
  lines.push(next ? t('calling.ledger.next', 'Next: {title}.', { title: next.title }) : t('calling.ledger.end', 'The rest of the pages are blank. For now.'));
  return lines;
}
