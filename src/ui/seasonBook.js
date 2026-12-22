// @ts-check
import { arenaSeasonOf, arenaSeasonDay, arenaSeasonEndsS, ARENA_SEASON_EPOCH_S, ARENA_SEASON_S } from '../net/arenaLaw.js';
import { seasonOf, seatWeekOf, seatWeekStartMs, seatSeasonName } from '../net/townSeatLaw.js';
import { festivalAt, festivalNext } from '../net/festivalLaw.js';
import { monthNames } from '../world/gameDate.js';
import { t } from './textManager.js';

export const SEASON_BOOK_DAYS = ARENA_SEASON_S / 86_400;
// These match the Arena, Iliac Hand, and Gambit champion minimums on the server; Spire Champion is not one of them.
export const SEASON_TITLE_GAMES = 10;
export const SEASON_TITLE_FOES = 5;

export function realmSeasonAt(/** @type {number} */ nowMs) {
  const s = Math.floor(nowMs / 1000), n = arenaSeasonOf(s);
  // Before the epoch the day holds at 1, as the season does.
  const day = Number.isFinite(s) && s >= ARENA_SEASON_EPOCH_S ? arenaSeasonDay(s) : 1;
  return { n, day, days: SEASON_BOOK_DAYS, startMs: (ARENA_SEASON_EPOCH_S + (n - 1) * ARENA_SEASON_S) * 1000, endMs: arenaSeasonEndsS(n) * 1000 };
}

export function seatSeasonAt(/** @type {number} */ nowMs, /** @type {number|null} */ zero, open = true) {
  if (!open || zero == null) return null;
  const week = seatWeekOf(nowMs), s = seasonOf(week, zero);
  if (!s) return null;
  const numeral = / ([IVXLCDM]+)$/.exec(seatSeasonName(s.n) ?? '')?.[1] ?? null;
  return { n: s.n, week: week - s.start + 1, weeks: s.end - s.start, endMs: seatWeekStartMs(s.end), trial: s.n === 0, month: s.n > 0 ? (s.n - 1) % 12 : null, numeral };
}
export function seatSeasonTitle(/** @type {{ trial: boolean, month: number|null, numeral: string|null }} */ seat) {
  if (seat.trial || seat.month == null) return t('season.book.seats.zero', 'Season 0');
  const month = `${monthNames()[seat.month] ?? ''}${seat.numeral ? ` ${seat.numeral}` : ''}`;
  return t('season.book.seats.named', 'Season of {month}', { month });
}

function boardLine(/** @type {any} */ src, /** @type {any} */ b, /** @type {(data: any) => string|null} */ line) {
  if (src?.guest) return t('season.book.guest', 'Add a username to be ranked.');
  if (src?.signedIn === false) return t('season.book.signin', 'Sign in to be ranked.');
  if (!b) return null;
  if (b.state === 'asking') return t('season.book.asking', 'Reading the board...');
  if (b.state !== 'ok' || !b.data) return t('season.book.unread', 'The board can\'t be read right now.');
  return line(b.data) ?? t('season.book.signin', 'Sign in to be ranked.');
}

export function arenaStanding(/** @type {any} */ board) {
  const me = board?.me;
  if (!me) return null;
  const rating = Number(me.pvp?.rating) || 0, bouts = (Number(me.pvp?.wins) || 0) + (Number(me.pvp?.losses) || 0) + (Number(me.pvp?.draws) || 0);
  const line = !bouts ? t('season.book.arena.none', 'Rating {rating} · no rated bouts yet', { rating })
    : Number.isSafeInteger(me.rank) && me.rank > 0 ? t('season.book.arena.ranked', '#{rank} · rating {rating}', { rank: me.rank, rating })
      : t('season.book.arena.rated', 'Rating {rating}', { rating });
  const banner = me.banner === 'red' ? t('season.book.arena.red', 'Red Banner') : me.banner === 'blue' ? t('season.book.arena.blue', 'Blue Banner') : null;
  return banner ? t('season.book.arena.withBanner', '{line} · {points, plural, one {# point} other {# points}} for the {banner}', { line, banner, points: Number(me.points) || 0 }) : line;
}
export function spireStanding(/** @type {any} */ data) {
  const h = Number(data?.best?.h);
  return Number.isSafeInteger(h) && h > 0 ? t('season.book.spire.best', 'Your best Descent: Hall {hall}', { hall: h }) : t('season.book.spire.none', 'No Descent yet this season');
}
export function ladderStanding(/** @type {any} */ data) {
  const me = data?.me;
  if (!me) return null;
  const games = Number(me.games) || 0;
  if (!games) return t('season.book.ladder.none', 'No rated games yet');
  const mine = [...(Array.isArray(data.rows) ? data.rows : []), data.pinned].find((r) => r?.you);
  const args = { rating: Number(me.rating) || 0, games };
  return Number.isSafeInteger(mine?.rank) && mine.rank > 0 ? t('season.book.ladder.ranked', '#{rank} · rating {rating} · {games, plural, one {# game} other {# games}}', { rank: mine.rank, ...args })
    : t('season.book.ladder.rated', 'Rating {rating} · {games, plural, one {# game} other {# games}}', args);
}
export function seaStanding(/** @type {any} */ figures, /** @type {number} */ n) {
  if (!figures || figures.n !== n || (!(figures.deepest > 0) && !(figures.legends > 0))) return t('season.book.sea.none', 'No voyage counted yet this season');
  return t('season.book.sea.figures', 'Deepest: {leagues, plural, one {# league} other {# leagues}} past the Veil · {legends, plural, one {# legend} other {# legends}} ended', { leagues: Math.floor(figures.deepest) || 0, legends: Math.floor(figures.legends) || 0 });
}

export function seasonBookModel(/** @type {any} */ src) {
  const now = Number(src?.now) || 0;
  const sections = [];
  const realm = realmSeasonAt(now);
  const b = src?.boards ?? {};
  sections.push({
    id: 'realm',
    title: t('season.book.realm.title', 'Season {n}', { n: realm.n }),
    sub: t('season.book.realm.sub', 'Day {day} of {days}', { day: realm.day, days: realm.days }),
    at: realm.endMs, atLabel: 'ends',
    lead: t('season.book.realm.lead', 'Every board here starts fresh each season.'),
    rows: [
      { id: 'arena', name: t('season.book.arena.name', 'The Arena'),
        about: t('season.book.arena.about', 'Rated bouts set your season rating. The leader wears Arena Champion, and the banner with more points wears the laurel next season.'),
        standing: boardLine(src, b.arena, arenaStanding), door: src?.doors?.arena && !src?.guest ? 'arena' : null },
      { id: 'spire', name: t('season.book.spire.name', 'The Spire'),
        about: t('season.book.spire.about', 'Each bracket ranks companies by their deepest Descent from Hall 1. The top ten are Spire Champions next season. A new season lets you start from half your deepest Redoubt.'),
        standing: boardLine(src, b.spire, spireStanding), door: src?.doors?.spire ? 'spire' : null },
      { id: 'iliac', name: t('season.book.iliac.name', 'Iliac Hand'),
        about: t('season.book.iliac.about', 'Rated games at the card table. The leader wears Iliac Champion.'),
        standing: boardLine(src, b.iliac, ladderStanding), door: null },
      { id: 'gambit', name: t('season.book.gambit.name', 'The King\'s Gambit'),
        about: t('season.book.gambit.about', 'Rated games between registered accounts. The leader wears Grandmaster.'),
        standing: boardLine(src, b.gambit, ladderStanding), door: null },
      { id: 'sea', name: t('season.book.sea.name', 'The season\'s captains'),
        about: t('season.book.sea.about', 'Ranks the deepest voyage past the Veil and the most legends sunk or taken. The board is at any freeport\'s harbormaster.'),
        standing: src?.boards ? seaStanding(src.sea, realm.n) : null, door: null },
    ],
    foot: t('season.book.realm.foot', 'Arena Champion, Iliac Champion and Grandmaster are worn by the leader, once they have {games} rated bouts or games against {foes} different opponents.', { games: SEASON_TITLE_GAMES, foes: SEASON_TITLE_FOES }),
  });
  const seat = seatSeasonAt(now, src?.zero ?? null, !!src?.seatsOpen);
  if (seat) {
    sections.push({
      id: 'seats',
      title: t('season.book.seats.title', 'The Seats: {name}', { name: seatSeasonTitle(seat) }),
      sub: t('season.book.seats.sub', 'Week {week} of {weeks}', { week: seat.week, weeks: seat.weeks }),
      at: seat.endMs, atLabel: 'ends',
      lead: seat.trial
        ? t('season.book.seats.trialLead', 'Season 0 is the beta. When it ends, the seats\' war is wiped and no one is crowned. Imperial Argents, the Stores and your professions stay.')
        : t('season.book.seats.lead', 'The companies\' war for the towns. A Season ends at its last Sunday Turning.'),
      rows: [
        ...(seat.trial ? [] : [
          { id: 'crowns', name: t('season.book.crowns.name', 'Crowns and keepers'),
            about: t('season.book.crowns.about', 'Each crown\'s captain earns Crowned in Season {n}. The captain of a company that holds a seat all Season earns Keeper of its town.', { n: seat.n }) },
          { id: 'ribbon', name: t('season.book.ribbon.name', 'The banner ribbon'),
            about: t('season.book.ribbon.about', 'Members of a company that kept a seat all Season wear its ribbon through the next.') },
          { id: 'reset', name: t('season.book.reset.name', 'The turn of the Season'),
            about: t('season.book.reset.about', 'Standing drifts halfway back to 50 and every fortification loses a tier. Charters stay.') },
        ]),
        { id: 'tides', name: t('season.book.tides.name', 'Tides'),
          about: t('season.book.tides.about', 'Each week every kingdom, the Marches and the Free Lands draw a Tide, like a harvest, a plague or raiders, or stay Calm.') },
        { id: 'chapters', name: t('season.book.chapters.name', 'Guild chapters'),
          about: t('season.book.chapters.about', 'Every chapter draws an event when the Season opens. In a Schism or a Succession, members back a side.') },
      ].map((r) => ({ ...r, standing: null, door: null })),
      foot: t('season.book.seats.foot', 'The Notice Board\'s Seat tab has the week\'s standings.'),
    });
  }
  const fest = festivalNext(now), open = festivalAt(now);
  if (fest) {
    sections.push({
      id: 'festival',
      title: t('season.book.festival.title', 'The Witches\' Festival'),
      sub: open ? t('season.book.festival.open', 'On now') : t('season.book.festival.coming', 'Coming'),
      at: open ? fest.toMs : fest.fromMs, atLabel: open ? 'ends' : 'opens',
      lead: null,
      rows: [
        { id: 'cakes', name: t('season.book.cakes.name', 'Soul Cakes'),
          about: t('season.book.cakes.about', 'Most often found on foes, the undead and summoned creatures, and also through gathering, crafting, looting and sailing. Spend them with the Wyrd Sister outside any tavern. Finds count double on 31 October (UTC) and on in-game nights when the dead walk.') },
        { id: 'starfall', name: t('season.book.starfall.name', 'The Starfall'),
          about: t('season.book.starfall.about', 'Every in-game night, about once a real hour, one coven pulls three stars down near its region\'s towns. Hold the crater against the waves.') },
      ].map((r) => ({ ...r, standing: null, door: null })),
      foot: src?.guest ? t('season.book.festival.guest', 'Add a username to join the festival.')
        : src?.signedIn === false ? t('season.book.festival.signin', 'Sign in to join the festival.') : null,
    });
  }
  return { sections };
}
