// @ts-check
// Street crimes in the world: mugging townsfolk and protection money from shopkeepers (Steal mode with a weapon out),
// and moon sugar (used from the pack: sold to someone, or stirred into a tavern's keg). Rules in streetLaw.js; one
// line in bootWorld creates this, and townTalk.js and worldModes.js each ask it once before their own Steal action.
import {
  STREET, WATCH_JOBS, createStreetBook, createGiddy, settleMugging, muggingChance, racketChance, informChance, questPay,
  sugarPrice, peddleReportChance, witnessRadius, rollPct, rollBetween,
} from './streetLaw.js';
import { STREET_TEXT, buyerLine, giggleLine } from './streetWords.js';
import { CRIMES } from '../crimes.js';
import { addGoldPieces, addItem } from '../../items/inventory.js';
import { mintMoonSugar, spendMoonSugar, moonSugarHeld, setMoonSugarUser } from '../../items/moonSugar.js';
import { tallyCrimeGuildRequirements } from '../../guilds/crimeGuilds.js';
import { liveStat } from '../../characters/statMods.js';
import { firstNameOf } from '../../systems/livingWorld/lines.js';

export const STREET_VENDOR = 'StreetCrime';
const PALM_MINUTES = 30;
const GIGGLE_EVERY_S = 25;

/**
 * @param {{
 *   playerEntity: any,
 *   on: () => boolean,
 *   drawn: () => boolean,
 *   night: () => boolean,
 *   now: () => number,
 *   say: (text: string) => void,
 *   confirm: (o: { title: string, text: string, confirm: string, cancel: string }) => Promise<boolean>,
 *   crime: (crime: number, inside: boolean) => void,
 *   tavernHere: () => ({ key: string, name: string } | null),
 *   inTown: () => boolean,
 *   saveSoon?: () => void,
 *   today?: () => number,
 *   rng?: () => number,
 * }} d
 */
export function createStreetCrimeHost(d) {
  const rng = d.rng ?? Math.random;
  let book = createStreetBook(null);
  const giddy = createGiddy();
  /** @type {Set<string>} */
  const staticTried = new Set();
  /** @type {Set<string>} */
  const lifted = new Set();
  let palmedUntil = -1;
  let giggleIn = GIGGLE_EVERY_S;
  let lastWall = -1;
  const items = () => (d.playerEntity.items ??= []);
  const day = () => Math.floor(d.now() / 1440);
  const utcDay = d.today ?? (() => Math.floor(Date.now() / 86_400_000));
  const level = () => Math.max(1, Number(d.playerEntity.level) || 1);
  const strength = () => liveStat(d.playerEntity, 'strength') ?? 50;
  const saved = () => d.saveSoon?.();
  const palmed = () => palmedUntil > d.now() && moonSugarHeld(items()) > 0;
  const giveSugar = (n) => { if (n > 0) addItem(items(), mintMoonSugar(n)); };

  /** The people who could see a spot, within the night or day witness radius. */
  function streetWitnesses(person, persons) {
    const pos = person?.pos;
    if (!pos) return 0;
    const r = witnessRadius(d.night());
    const town = person?.living?.town;
    if (town?.witnesses) {
      return town.witnesses(pos, person.living.id).filter((/** @type {any} */ res) => {
        const row = town.pool?.find?.((/** @type {any} */ x) => x.res === res);
        const p = row?.person?.pos;
        return !p || Math.hypot(p[0] - pos[0], p[2] - pos[2]) <= r;
      }).length;
    }
    return (persons ?? []).filter((/** @type {any} */ e) => e?.person !== person && e?.pos
      && Math.hypot(e.pos[0] - pos[0], e.pos[2] - pos[2]) <= r).length;
  }

  /**
   * What a job that worked pays: a quest's worth while today's quest-sized paydays last, else its small amount.
   * @param {number} small @param {string|null} [job] the payer's work, for their wealth
   */
  function payday(small, job = undefined) {
    if (book.takeBig(utcDay())) return questPay(level(), rng, job);
    d.say(STREET_TEXT.bigSpent());
    return small;
  }

  const nameOf = (/** @type {any} */ person) => firstNameOf(person?.living?.res?.name ?? person?.nameNPC ?? '') || STREET_TEXT.someone();
  const giddyKey = (/** @type {any} */ person) => person?.living?.id ?? person;

  function peddle({ name, job, guard, key, witnesses, inside, onCaught = null }) {
    if (!spendMoonSugar(items())) { palmedUntil = -1; return; }
    palmedUntil = -1;
    if (guard) {
      d.say(STREET_TEXT.sugarGuard());
      d.crime(CRIMES.Smuggling, inside);
      saved();
      return;
    }
    const gold = payday(sugarPrice(job, rng), job);
    addGoldPieces(d.playerEntity, gold);
    giddy.set(key, d.now());
    tallyCrimeGuildRequirements(d.playerEntity, true, 1);
    d.say(`${name}: ${buyerLine(rng)}`);
    d.say(STREET_TEXT.sugarSold(name, gold));
    if (rollPct(peddleReportChance(witnesses), rng)) {
      onCaught?.();
      d.say(STREET_TEXT.sugarSeen());
      d.crime(CRIMES.Smuggling, inside);
    }
    saved();
  }

  async function mug(target, persons) {
    const person = target.person;
    const name = nameOf(person);
    const res = person?.living?.res ?? null;
    if (res?.guard || WATCH_JOBS.has(res?.job)) { d.say(STREET_TEXT.mugGuard()); return; }
    if (person.muggedAttempted) { d.say(STREET_TEXT.mugAgain(name)); return; }
    const targetLevel = res?.level ?? null;
    const isGiddy = giddy.is(giddyKey(person), d.now());
    const pct = muggingChance({ level: level(), targetLevel, strength: strength(), giddy: isGiddy });
    const yes = await d.confirm({ title: STREET_TEXT.mugTitle(), text: STREET_TEXT.mugAsk(name, pct), confirm: STREET_TEXT.mugGo(), cancel: STREET_TEXT.mugStay() });
    if (!yes || person.muggedAttempted) return;
    person.muggedAttempted = true;
    const out = settleMugging({ level: level(), targetLevel, strength: strength(), giddy: isGiddy, job: res?.job ?? null, witnesses: streetWitnesses(person, persons), rng });
    person.living?.town?.struck?.(person);
    if (out.success) {
      const gold = payday(out.gold, res?.job ?? null);
      addGoldPieces(d.playerEntity, gold);
      giveSugar(out.sugar);
      tallyCrimeGuildRequirements(d.playerEntity, true, 1);
      d.say(STREET_TEXT.mugGot(name, gold));
      if (out.sugar) d.say(STREET_TEXT.mugSugar());
    } else d.say(STREET_TEXT.mugRefused(name));
    if (out.reported) {
      if (out.success) d.say(STREET_TEXT.mugWatch());
      d.crime(CRIMES.Assault, false);
    }
    saved();
  }

  async function racket({ key, name, quality, sugar }) {
    const held = book.racket(key);
    if (held) {
      const owed = book.owedDays(key, day());
      if (owed < 1) { d.say(STREET_TEXT.racketEmpty()); return; }
      if (rollPct(informChance(book.count), rng)) {
        book.end(key);
        d.say(STREET_TEXT.racketInformed());
        d.crime(CRIMES.Criminal_Conspiracy, true);
        saved();
        return;
      }
      const got = book.collect(key, day());
      if (!got) return;
      const gold = payday(got.gold);
      addGoldPieces(d.playerEntity, gold);
      giveSugar(got.sugar);
      tallyCrimeGuildRequirements(d.playerEntity, true, 1);
      d.say(STREET_TEXT.racketPaid(gold));
      if (got.sugar) d.say(STREET_TEXT.racketPaidSugar());
      saved();
      return;
    }
    if (staticTried.has(key)) { d.say(STREET_TEXT.racketNo()); return; }
    if (book.full()) { d.say(STREET_TEXT.racketFull(STREET.racket.most)); return; }
    const pct = racketChance({ level: level(), quality, strength: strength() });
    const yes = await d.confirm({ title: STREET_TEXT.racketTitle(), text: STREET_TEXT.racketAsk(name, pct), confirm: STREET_TEXT.racketGo(), cancel: STREET_TEXT.racketStay() });
    if (!yes || book.racket(key) || staticTried.has(key)) return;
    staticTried.add(key);
    if (!rollPct(pct, rng)) {
      d.say(STREET_TEXT.racketNo());
      d.crime(CRIMES.Criminal_Conspiracy, true);
      saved();
      return;
    }
    // The first day is paid at once, so the shakedown itself is worth something.
    if (!book.start({ key, name, quality, sugar }, day() - 1)) return;
    const got = book.collect(key, day());
    const gold = got ? payday(got.gold) : 0;
    if (got) { addGoldPieces(d.playerEntity, gold); giveSugar(got.sugar); }
    tallyCrimeGuildRequirements(d.playerEntity, true, 1);
    d.say(STREET_TEXT.racketYes(name, gold));
    if (sugar) d.say(STREET_TEXT.racketSugar());
    d.say(STREET_TEXT.racketCount(book.count));
    saved();
  }

  function spike(tavern) {
    if (book.spikedToday(tavern.key, day())) return STREET_TEXT.sugarSpikedToday();
    if (!spendMoonSugar(items())) return STREET_TEXT.sugarNotHere();
    book.spike(tavern.key, day());
    giddy.set(`tavern:${tavern.key}`, d.now());
    giggleIn = 3;
    if (rollPct(STREET.sugar.spikeCaught, rng)) {
      d.say(STREET_TEXT.sugarSpikeCaught());
      d.crime(CRIMES.Smuggling, true);
    } else d.say(STREET_TEXT.sugarSpiked(tavern.name));
    saved();
    return '';
  }

  /** A giggling patron in a spiked tavern doesn't notice a hand in their purse. */
  function liftInSpikedTavern(id, name) {
    const tavern = d.tavernHere();
    if (!tavern || id == null || !giddy.is(`tavern:${tavern.key}`, d.now())) return false;
    const who = name || STREET_TEXT.someone();
    if (lifted.has(id)) { d.say(STREET_TEXT.sugarLiftedAlready(who)); return true; }
    lifted.add(id);
    const [lo, hi] = STREET.sugar.purseLift;
    const gold = payday(rollBetween(rng, lo, hi));
    addGoldPieces(d.playerEntity, gold);
    tallyCrimeGuildRequirements(d.playerEntity, true, 1);
    d.say(STREET_TEXT.sugarLifted(who, gold));
    saved();
    return true;
  }

  const api = {
    /**
     * A Steal-mode click on a townsperson (talk/townTalk.js). True when a street crime took the click.
     * @param {{ person: any, pos: number[] }} target
     * @param {any[]} persons
     */
    lean(target, persons) {
      if (!d.on() || !target?.person) return false;
      const person = target.person;
      if (palmed()) {
        // Someone you just robbed, or who can't stand you, won't buy from you.
        if (person.muggedAttempted || person?.living?.town?.refuses?.(person)) { d.say(STREET_TEXT.sugarRefused(nameOf(person))); return true; }
        const res = person?.living?.res ?? null;
        peddle({ name: nameOf(person), job: res?.job ?? null, guard: !!res?.guard || WATCH_JOBS.has(res?.job), key: giddyKey(person),
          witnesses: streetWitnesses(person, persons), inside: false, onCaught: () => person.living?.town?.caught?.(person) });
        return true;
      }
      if (person?.living?.id && liftInSpikedTavern(person.living.id, nameOf(person))) return true;
      if (!d.drawn()) return false;
      mug(target, persons).catch((e) => console.error('[street] mug', e));
      return true;
    },
    /**
     * A Steal-mode click on a person standing in a building (scenes/worldModes.js activateStaticNpc).
     * @param {{ id: string, name: string, merchant: boolean, tavern: boolean, shopKey: string|null, shopName: string,
     *   quality: number, alchemist: boolean, others: number }} c
     */
    atStaticNpc(c) {
      if (!d.on()) return false;
      if (palmed()) {
        peddle({ name: c.name || STREET_TEXT.someone(), job: c.merchant ? 'keeper' : null, guard: false, key: c.id, witnesses: c.others, inside: true });
        return true;
      }
      if (!c.merchant && liftInSpikedTavern(c.id, c.name)) return true;
      if (!c.merchant || !c.shopKey || (!book.racket(c.shopKey) && !d.drawn())) return false;
      racket({ key: c.shopKey, name: c.shopName, quality: c.quality, sugar: c.alchemist }).catch((e) => console.error('[street] racket', e));
      return true;
    },
    /** A pickpocket that worked sometimes turns up moon sugar too. */
    pickedPocket() {
      if (!d.on() || !(rng() < STREET.sugar.pocketFind)) return false;
      giveSugar(1);
      d.say(STREET_TEXT.pocketSugar());
      return true;
    },
    /** Using moon sugar from the pack. Returns the pack's line; '' closes the pack. */
    useSugar() {
      if (!d.on()) return STREET_TEXT.sugarNotHere();
      const tavern = d.tavernHere();
      if (tavern) return spike(tavern);
      if (!d.inTown()) return STREET_TEXT.sugarNotHere();
      palmedUntil = d.now() + PALM_MINUTES;
      return STREET_TEXT.sugarPalmed();
    },
    /** Giggles from a spiked tavern while the player is in it. @param {number} wallS seconds on any steady clock */
    frame(wallS) {
      const dt = lastWall < 0 ? 0 : Math.min(1, Math.max(0, wallS - lastWall));
      lastWall = wallS;
      const tavern = d.on() ? d.tavernHere() : null;
      if (!tavern || !giddy.is(`tavern:${tavern.key}`, d.now())) return;
      if ((giggleIn -= dt) > 0) return;
      giggleIn = GIGGLE_EVERY_S;
      d.say(giggleLine(rng));
    },
    rackets: () => book.rackets(),
    snapshot: () => book.snapshot(),
    /** @param {any} rec */
    restore(rec) { book = createStreetBook(rec); giddy.clear(); staticTried.clear(); lifted.clear(); palmedUntil = -1; },
    dispose() { setMoonSugarUser(null); },
  };
  setMoonSugarUser(() => api.useSugar());
  return api;
}
