// @ts-check
import { gossipRows } from '../written/writtenRumours.js';
import { BARD_RANK_SHARE, bardGoldMultiplier, songFavor, tavernReputation } from '../net/tavernFavorLaw.js';
import { tavernProgress } from './bunnyMembership.js';
import { addGoldPieces, goldPiecesOf } from '../items/inventory.js';
import { changeReputation } from './factionRep.js';
import { bunnyGuildOfKey } from './bunnyGuilds.js';
import { bunnyMembershipOf, performedOn, notePerformed, surveyedCount, noteSurveyed } from './bunnyMembership.js';
import { discoveredLocationCount } from '../maps/discovery.js';
import { t } from '../ui/textManager.js';
import { tavernWords, TIP_CHOICES } from '../trade/tavern/tavernLaw.js';
import { fortuneTavernRows } from '../rp/rolls/fortunes.js';   // BUNNYFALL RP-ROLLS
import { counterRuns } from '../net/counterLaw.js';
import { contentOn } from '../mods/contentOff.js';
import { counterMembersLine } from '../trade/counter/counterWords.js';
import { noteAct } from '../systems/questlines/qlActs.js';

export const QUEST_REP = 2;
export const BARD_NOTE_GOLD = 12;
export const BARD_BASE_GOLD = 16;
export const BARD_NIGHT_GOLD = 24;
export const BARD_STRUCK_GOLD = 0.5;
export const BARD_GOOD_SHARE = 0.6;
export { BARD_RANK_SHARE };
export const MAP_PRICE = 200;
export const MAP_RANK_OFF = 0.08;
export const SURVEY_GOLD = 40;
export const SURVEY_RANK_SHARE = 0.1;
export const SURVEY_REP_EVERY = 3;
export const SURVEY_REP_MAX = 5;

const factionOf = (/** @type {string} */ key) => bunnyGuildOfKey(key)?.factionId ?? 0;
const gainRep = (/** @type {any} */ entity, /** @type {string} */ key, /** @type {number} */ n) => {
  if (n > 0 && entity?.factionRep) changeReputation(entity.factionRep, factionOf(key), n);
};
export const bunnyGainRep = gainRep;

export const bardPay = (/** @type {number} */ hits, /** @type {number} */ rank) =>
  Math.round((BARD_BASE_GOLD + BARD_NOTE_GOLD * hits) * bardGoldMultiplier(rank));
export const bardSongPay = (/** @type {number} */ perfect, /** @type {number} */ good, /** @type {number} */ rank) =>
  Math.round((BARD_NIGHT_GOLD + BARD_STRUCK_GOLD * (Math.max(0, perfect | 0) + BARD_GOOD_SHARE * Math.max(0, good | 0))) * bardGoldMultiplier(rank));
export const bardRep = (/** @type {number} */ hits, /** @type {number} */ notes) => (hits >= notes ? 2 : hits >= Math.ceil(notes * 0.66) ? 1 : 0);
export const mapPrice = (/** @type {number} */ rank) => Math.round(MAP_PRICE * (1 - MAP_RANK_OFF * Math.max(0, rank)));
export const surveyPay = (/** @type {number} */ n, /** @type {number} */ rank) => Math.round(n * SURVEY_GOLD * (1 + SURVEY_RANK_SHARE * Math.max(0, rank)));

// Online only: the faction is registered there alone, and changeReputation does nothing for a faction the
// dictionary lacks.
export function bunnyQuestEnded(/** @type {any} */ quest, /** @type {any} */ entity) {
  if (quest?.questSuccess) gainRep(entity, 'adventurers', QUEST_REP);
}

/**
 * @param {{ entity: any, openCompany?: (() => boolean) | null, openBoard?: ((focus: any) => boolean) | null, openBounties?: (() => boolean) | null, openDuty?: (() => boolean) | null,
 *   revealLocation?: (() => { shown: string } | null) | null, openFavor?: (() => void) | null, openClerk?: (() => void) | null }} doors
 * `openClerk`: the Merchants' League clerk's window (Merchant's Counter, Phase B), offered while the counter runs; it
 * sells only to members.
 */
export function bunnyHallServices(doors) {
  return (/** @type {string} */ key, /** @type {{ member: { rank: number } | null, again: (note?: string) => void }} */ { member, again }) => {
    const rank = member ? member.rank : -1;
    const out = [];
    if (key === 'adventurers') {
      if (doors.openCompany) out.push({ code: 'KeyC', label: t('bguild.adv.company', 'C - Company affairs'), action: () => { doors.openCompany?.(); } });
      if (doors.openBoard) out.push({ code: 'KeyW', label: t('bguild.adv.work', 'W - Work and contracts'), action: () => { doors.openBoard?.({ tab: 'work', hall: key }); } });
    }
    if (key === 'cartographers') {
      const price = mapPrice(rank);
      if (doors.revealLocation) {
        out.push({ code: 'KeyB', label: t('bguild.carto.buy', 'B - Buy a map ({price} gold)', { price }), action: () => {
          if (goldPiecesOf(doors.entity) < price) { again(t('bguild.carto.poor', "You can't afford a map.")); return; }
          const found = doors.revealLocation?.();
          if (!found) { again(t('bguild.carto.none', "We have no maps of this region that you don't already know.")); return; }
          addGoldPieces(doors.entity, -price);
          again(t('bguild.carto.bought', 'The map shows the way to {place}.', { place: found.shown }));
        } });
      }
      if (member) {
        const n = Math.max(0, discoveredLocationCount() - surveyedCount());
        out.push({ code: 'KeyS', label: t('bguild.carto.sell', 'S - Sell survey notes ({n} new places)', { n }), action: () => {
          if (!n) { again(t('bguild.carto.nothing', "You haven't found any new places since your last notes.")); return; }
          const gold = surveyPay(n, rank);
          addGoldPieces(doors.entity, gold);
          gainRep(doors.entity, key, Math.min(SURVEY_REP_MAX, Math.floor(n / SURVEY_REP_EVERY)));
          noteSurveyed(discoveredLocationCount());
          again(t('bguild.carto.sold', 'The Society pays {gold} gold for your notes on {n} places.', { gold, n }));
        } });
      }
    }
    if (key === 'merchants' && doors.openBoard) {
      out.push({ code: 'KeyM', label: t('bguild.merch.market', 'M - Market'), action: () => { doors.openBoard?.({ tab: 'market', hall: key }); } });
      out.push({ code: 'KeyT', label: t('bguild.merch.traders', 'T - Traders'), action: () => { doors.openBoard?.({ tab: 'vendors', hall: key }); } });
      out.push({ code: 'KeyW', label: t('bguild.merch.deliveries', 'W - Delivery writs'), action: () => { doors.openBoard?.({ tab: 'work', hall: key, sift: { kind: 'court' } }); } });
    }
    // L is the members' "Leave the guild", so the clerk answers to C.
    if (key === 'merchants' && doors.openClerk && counterRuns()) {
      out.push({ code: 'KeyC', label: t('bguild.merch.clerk', 'C - League clerk'), action: () => { if (member) doors.openClerk?.(); else again(counterMembersLine()); } });
    }
    if (key === 'hunters' && doors.openBounties) {
      out.push({ code: 'KeyB', label: t('bguild.hunt.bounties', 'B - Bounties'), action: () => { doors.openBounties?.(); } });
    }
    if (key === 'hunters' && doors.openDuty && contentOn('dutyFinder')) {
      out.push({ code: 'KeyD', label: t('bguild.hunt.duty', 'D - Duty Finder'), action: () => { doors.openDuty?.(); } });
    }
    if (key === 'apothecaries' && doors.openBoard) {
      out.push({ code: 'KeyW', label: t('bguild.apoth.writs', 'W - Potion writs'), action: () => { doors.openBoard?.({ tab: 'work', hall: key, crafts: ['potion'] }); } });
    }
    if (key === 'artisans' && doors.openBoard) {
      out.push({ code: 'KeyW', label: t('bguild.art.writs', 'W - Crafting writs and commissions'), action: () => { doors.openBoard?.({ tab: 'work', hall: key, crafts: ['kit'], sift: { kind: 'commission' } }); } });
    }
    if (key === 'bards') {
      if (doors.openFavor) out.push({ code: 'KeyF', label: t('tavern.favor.shop', 'F - Favor Token shop'), action: doors.openFavor });
      out.push({ code: 'KeyP', label: t('bguild.bards.how', 'P - How to perform'), action: () => {
        again(member
          ? t('bguild.bards.howMember', 'Speak to any innkeeper and ask to play. Each tavern lets you play once a day.')
          : t('bguild.bards.howVisitor', 'Join us, and any innkeeper will let you play for the house.'));
      } });
    }
    return out;
  };
}

// Legend chapter 2 (src/quests/files/LG02.js): a crowd that heard you play or drank your round talks about the song.
// Counted once per tavern per game day, so one tavern cannot stand in for three. Kept for this session only.
const crowdHeardOn = new Map();
export function noteTavernCrowd(/** @type {string} */ where, /** @type {number} */ day) {
  if (!where || crowdHeardOn.get(where) === day) return false;
  crowdHeardOn.set(where, day);
  noteAct('tavern-crowd');
  return true;
}

/**
 * @param {{ entity: any, where: string, day: number, perform: (onDone: (hits: number, song?: { perfect: number, good: number, total: number, seconds?: number } | null) => string[], hooks?: { keepAlive: () => void, onCancel: () => void }) => void, notes: number,
 *   tavern?: any, say?: (s: string) => void, festival?: any, region?: number, city?: string, roomShare?: (() => number) | null }} o
 * @returns {Array<{ code: string, label: string, action: () => void }>}
 */
export function bunnyTavernRows({ entity, where, day, perform, notes, tavern = null, say = () => {}, festival = null, region = -1, city = where.split(':')[0], roomShare = null }) {
  const m = bunnyMembershipOf('bards');
  const social = tavern?.on?.() ? tavern : null;
  const fest = festival?.on?.() ? festival : null;
  const later = (/** @type {() => void} */ fn) => () => { Promise.resolve().then(fn).catch(() => {}); };
  /** @type {Array<{ code: string, label: string, action: () => void }>} */
  const rows = [];
  if (m) {
    if (performedOn(where) === day) {
      rows.push({ code: 'KeyP', label: t('bguild.bards.playedRow', 'P - Played here today'), action: later(() => say(t('bguild.bards.played', "You've already played here today. Come back tomorrow."))) });
    } else {
      rows.push({ code: 'KeyP', label: t('bguild.bards.perform', 'P - Perform'), action: later(() => {
        social?.startPlaying?.();
        perform((hits, song = null) => {
          notePerformed(where, day);
          const crowd = social?.stopPlaying?.() ?? { share: 1, lines: [] };
          const gold = Math.round((song ? bardSongPay(song.perfect, song.good, m.rank) : bardPay(hits, m.rank)) * crowd.share * (roomShare?.() ?? 1));
          const rep = bardRep(hits, notes);
          addGoldPieces(entity, gold);
          gainRep(entity, 'bards', rep);
          const favor = songFavor(song?.seconds ?? 0);
          tavernProgress().favor += favor;
          if (hits > 0) { tavernReputation(entity, tavernProgress(), region, city); noteTavernCrowd(where, day); }
          return [
            song ? t('bguild.bards.resultSong', 'You struck {hits} of {notes} notes.', { hits: song.perfect + song.good, notes: song.total }) : t('bguild.bards.result', 'You struck {hits} of {notes} notes.', { hits, notes }),
            ...crowd.lines,
            t('tavern.favor.songPaid', 'Favor Tokens: +{favor}. City and regional reputation: +{rep}.', { favor, rep: hits > 0 ? 1 : 0 }),
            t('bguild.bards.paid', 'The house pays you {gold} gold.', { gold }),
            ...(rep ? [t('bguild.bards.rep', 'Word of your playing reaches the College.')] : []),
          ];
        }, { keepAlive: () => social?.startPlaying?.(), onCancel: () => { social?.stopPlaying?.(); } });
      }) });
    }
  }
  if (social) {
    rows.push({ code: 'KeyB', label: tavernWords.buy(social.price()), action: later(() => {
      const lines = social.buyRound();
      if (lines[0] !== tavernWords.poor()) noteTavernCrowd(where, day);
      for (const l of lines) say(l);
    }) });
    social.bardsNear().slice(0, 2).forEach((/** @type {{ id: string, name: string }} */ b, /** @type {number} */ i) => {
      const gold = TIP_CHOICES[1] ?? TIP_CHOICES[0];
      rows.push({ code: `Digit${i + 1}`, label: tavernWords.tip(b.name, gold, String(i + 1)), action: later(async () => { for (const l of await social.tipBard(b.id, gold)) say(l); }) });
    });
  }
  if (fest) rows.push({ code: 'KeyH', label: fest.rowLabel(), action: later(() => fest.startHosting()) });
  rows.push(...fortuneTavernRows({ entity }));   // BUNNYFALL RP-ROLLS: the keeper reads the cards
  rows.push(...gossipRows({ region, say }));   // WRITTEN WORLD: the innkeeper repeats what players did
  return rows;
}

export const BOARD_HOMES = Object.freeze({ market: 'merchants', bounties: 'hunters' });
export const CRAFT_HOMES = Object.freeze({ potion: 'apothecaries', kit: 'artisans' });
export const CRAFTS_UNHOMED = Object.freeze(['dish']);

export const LODGE_RANK_SHARE = 0.1;
export const BOUNTY_REP = 2;
export const COURT_WRIT_REP = 1;
export const CRAFT_WRIT_REP = 2;

export function lodgeBountyGold(/** @type {number} */ gold) {
  const m = bunnyMembershipOf('hunters');
  return m ? Math.round(gold * (1 + LODGE_RANK_SHARE * m.rank)) : gold;
}
export const lodgeBountyPaid = (/** @type {any} */ entity) => gainRep(entity, 'hunters', BOUNTY_REP);
export const courtWritFilled = (/** @type {any} */ entity) => gainRep(entity, 'merchants', COURT_WRIT_REP);
export function craftWritDelivered(/** @type {any} */ entity, /** @type {string} */ kind) {
  const home = /** @type {Record<string, string>} */ (CRAFT_HOMES)[kind];
  if (home) gainRep(entity, home, CRAFT_WRIT_REP);
}

/**
 * @param {Set<string>} halls
 * @param {{ hall?: string, crafts?: string[] } | null} [from]
 */
export function boardFocus(halls, from = null) {
  if (from?.hall) return { market: from.hall === BOARD_HOMES.market, crafts: from.crafts ?? CRAFTS_UNHOMED, moved: [] };
  const moved = [];
  moved.push(halls.has(BOARD_HOMES.market)
    ? t('bguild.moved.market', 'Trade is done at the Merchants\' League hall in this town.')
    : t('bguild.moved.noMarket', 'There is no Merchants\' League here. Trade is done in towns that have one.'));
  moved.push(t('bguild.moved.crafts', 'Crafting writs for potions and repair kits are posted at the Apothecaries\' and Artisans\' halls.'));
  return { market: false, crafts: CRAFTS_UNHOMED, moved };
}
