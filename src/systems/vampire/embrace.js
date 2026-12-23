// @ts-check
// The Embrace: a vampire player offers another player their bloodline with a `coop` frame, and the other player's
// client decides. Accepting starts the classic vampirism infection with the bloodline already chosen, so the turn
// runs its usual course (dream, fever, death, waking) with no visit to a Court. Each client changes only itself.

import { INFECTION, infectionAccepted, startInfection } from '../../afflictions/infection.js';
import { isClanId } from './bloodlineLeaf.js';
import { t } from '../../ui/textManager.js';

export const EMBRACE_RANGE_M = 5;
export const EMBRACE_ASK_TTL_MS = 60_000;
export const EMBRACE_INCOMING_MAX = 4;
// Reasons sent back in a `noembrace` frame's `n`.
export const EMBRACE_NO = Object.freeze({ busy: 0, declined: 1, young: 2, vampire: 3, cursed: 4, promised: 5, far: 6, lapsed: 7 });

/** Why this character cannot take a bloodline now, or null. @param {any} entity */
export function embraceRefusal(entity) {
  const curse = entity?.racialOverride;
  if (curse) return curse.racial === 'vampirism' ? 'vampire' : 'cursed';
  if (entity?.racialOverridePending) return 'cursed';
  const fever = (entity?.activeEffects ?? []).find((a) => a?.infection === INFECTION.Vampirism && !a.ended);
  if (fever) return fever.deployed ? 'cursed' : isClanId(fever.chosenClan) ? 'promised' : null;
  if ((entity?.level ?? 0) < 2) return 'young';
  return infectionAccepted(entity, INFECTION.Vampirism) ? null : 'cursed';
}

/**
 * Give this character the bloodline: a fever already running is claimed for it, otherwise one starts now.
 * @param {any} entity @param {number} clan @param {{ day?: number, regionIndex?: number }} [opts]
 * @returns {string|null} a refusal, or null once the fever carries the bloodline
 */
export function takeEmbrace(entity, clan, { day = 0, regionIndex = -1 } = {}) {
  if (!isClanId(clan)) return 'busy';
  const no = embraceRefusal(entity);
  if (no) return no;
  const fever = (entity.activeEffects ?? []).find((a) => a?.infection === INFECTION.Vampirism && !a.ended && !a.deployed)
    ?? startInfection(entity, INFECTION.Vampirism, { day, regionIndex });
  if (!fever) return 'cursed';
  fever.chosenClan = clan;
  fever.embracedBy = true;
  return null;
}

/** @param {string} why @param {string} name */
export function embraceWhyText(why, name = 'They') {
  switch (why) {
    case 'declined': return t('embrace.why.declined', '{name} turned down the Embrace.', { name });
    case 'young': return t('embrace.why.young', '{name} is too new to the world to be turned. They need to reach level 2.', { name });
    case 'vampire': return t('embrace.why.vampire', '{name} is a vampire already.', { name });
    case 'cursed': return t('embrace.why.cursed', '{name} carries another curse, so your blood won\'t take.', { name });
    case 'promised': return t('embrace.why.promised', '{name} has already promised their blood to a clan.', { name });
    case 'far': return t('embrace.why.far', '{name} needs to stand within {m} m of you.', { name, m: EMBRACE_RANGE_M });
    case 'lapsed': return t('embrace.why.lapsed', '{name} didn\'t answer, and the offer lapsed.', { name });
    default: return t('embrace.why.busy', '{name} can\'t answer the offer right now.', { name });
  }
}

/** @param {string} why */
export function embraceMineText(why) {
  switch (why) {
    case 'young': return t('embrace.mine.young', 'You are too new to the world to be turned. Reach level 2 first.');
    case 'vampire': return t('embrace.mine.vampire', 'You are a vampire already.');
    case 'cursed': return t('embrace.mine.cursed', 'You carry another curse, so their blood won\'t take.');
    case 'promised': return t('embrace.mine.promised', 'You have already promised your blood to a clan.');
    case 'far': return t('embrace.mine.far', 'Stand within {m} m of them to answer.', { m: EMBRACE_RANGE_M });
    default: return t('embrace.mine.busy', 'The Embrace didn\'t take.');
  }
}

const whyCode = (/** @type {string} */ why) => /** @type {Record<string, number>} */ (EMBRACE_NO)[why] ?? EMBRACE_NO.busy;
const whyOfCode = (/** @type {number} */ n) => Object.keys(EMBRACE_NO).find((k) => /** @type {Record<string, number>} */ (EMBRACE_NO)[k] === n) ?? 'busy';

/**
 * @param {object} o
 * @param {(d: any) => boolean} o.send  one coop frame out; true when it left
 * @param {() => boolean} o.ready  the relay routes the Embrace
 * @param {() => number|null} o.myClan  my bloodline when I am a vampire, else null
 * @param {(peer: string) => number} o.distance  meters to the peer, Infinity when out of sight
 * @param {(clan: number) => string|null} o.take  takeEmbrace on my character; a refusal or null
 * @param {() => string|null} o.refusal  embraceRefusal on my character
 * @param {(peer: string) => string} o.name
 * @param {(clan: number) => string} o.clanName
 * @param {(line: string) => void} o.say
 * @param {() => number} [o.now]  ms
 */
export function createEmbrace({ send, ready, myClan, distance, take, refusal, name, clanName, say, now = () => Date.now() }) {
  /** @type {{ peer: string, at: number } | null} */
  let outgoing = null;
  /** @type {Map<string, { clan: number, at: number }>} */
  const incoming = new Map();
  const near = (/** @type {string} */ peer) => distance(peer) <= EMBRACE_RANGE_M;
  const no = (/** @type {string} */ peer, /** @type {string} */ why) => send({ to: peer, k: 'noembrace', n: whyCode(why) });

  const mgr = {
    /** The peer menu's row. @param {string} peer */
    actionsFor(peer) {
      if (incoming.has(peer)) {
        const why = refusal() ? embraceMineText(/** @type {string} */ (refusal())) : near(peer) ? null : embraceMineText('far');
        return { embraceRow: { label: t('embrace.row.accept', 'Accept the Embrace'), k: 'embrace.accept', enabled: !why, why } };
      }
      if (myClan() == null) return {};
      const label = t('embrace.row.offer', 'Offer the Embrace');
      if (!ready()) return { embraceRow: { label, k: 'embrace.offer', enabled: false, why: t('embrace.row.relay', 'The server does not support this yet.') } };
      if (outgoing?.peer === peer) return { embraceRow: { label, k: 'embrace.offer', enabled: false, why: t('embrace.row.sent', 'Waiting for their answer.') } };
      if (outgoing) return { embraceRow: { label, k: 'embrace.offer', enabled: false, why: t('embrace.row.busy', 'Another offer stands.') } };
      if (!near(peer)) return { embraceRow: { label, k: 'embrace.offer', enabled: false, why: t('embrace.row.far', 'Stand within {m} m of them.', { m: EMBRACE_RANGE_M }) } };
      return { embraceRow: { label, k: 'embrace.offer', enabled: true, why: null } };
    },
    /** @param {string} peer */
    offer(peer) {
      const clan = myClan();
      if (clan == null || !isClanId(clan) || outgoing || !ready() || !near(peer)) return false;
      // Marked before the send, so an answer that comes back at once finds the offer.
      const mine = outgoing = { peer, at: now() };
      say(t('embrace.sent', 'You offer {name} the Embrace. They have a minute to answer.', { name: name(peer) }));
      if (send({ to: peer, k: 'embrace', n: clan })) return true;
      if (outgoing === mine) outgoing = null;
      say(t('embrace.notSent', 'Your offer didn\'t reach {name}.', { name: name(peer) }));
      return false;
    },
    /** @param {string} peer */
    accept(peer) {
      const ask = incoming.get(peer);
      if (!ask) return false;
      const why = refusal() ?? (near(peer) ? null : 'far');
      if (why) { say(embraceMineText(why)); if (why !== 'far') { incoming.delete(peer); no(peer, why); } return false; }
      const taken = take(ask.clan);
      incoming.delete(peer);
      if (taken) { say(embraceMineText(taken)); no(peer, taken); return false; }
      send({ to: peer, k: 'embraced' });
      say(t('embrace.taken', 'You drink from {name}. A fever takes hold: in a few days you will die and wake as a vampire of the {clan} bloodline. A temple can still cure the fever before then.', { name: name(peer), clan: clanName(ask.clan) }));
      return true;
    },
    /** @param {string} peer */
    decline(peer) {
      if (!incoming.delete(peer)) return false;
      no(peer, 'declined');
      return true;
    },
    /** A coop frame at me; true when it was the Embrace's. @param {string} from @param {{ k: string, n?: number }} d */
    receive(from, d) {
      if (d.k === 'embrace') {
        if (!isClanId(d.n)) return true;
        if (!incoming.has(from) && incoming.size >= EMBRACE_INCOMING_MAX) { no(from, 'busy'); return true; }
        const why = refusal();
        if (why) { no(from, why); return true; }
        incoming.set(from, { clan: /** @type {number} */ (d.n), at: now() });
        say(t('embrace.asked', '{name} offers you the Embrace of the {clan} bloodline. Accepting makes you a vampire.', { name: name(from), clan: clanName(/** @type {number} */ (d.n)) }));
        return true;
      }
      if (d.k !== 'embraced' && d.k !== 'noembrace') return false;
      if (outgoing?.peer !== from) return true;
      outgoing = null;
      say(d.k === 'embraced'
        ? t('embrace.accepted', '{name} drinks from you. Your blood has taken: their fever has begun, and they will wake as one of your bloodline.', { name: name(from) })
        : embraceWhyText(whyOfCode(d.n ?? 0), name(from)));
      return true;
    },
    /** Offers waiting for my answer, oldest first, for the prompt. */
    asks() { return [...incoming].map(([peer, a]) => ({ peer, at: a.at, clan: a.clan })); },
    /** @param {string} peer */
    clanOf(peer) { return incoming.get(peer)?.clan ?? null; },
    /** Lapse old offers both ways; forget peers who left. @param {(peer: string) => boolean} [here] */
    tick(here = () => true) {
      const at = now();
      for (const [peer, a] of incoming) if (at - a.at > EMBRACE_ASK_TTL_MS || !here(peer)) incoming.delete(peer);
      if (outgoing && (at - outgoing.at > EMBRACE_ASK_TTL_MS + 5_000 || !here(outgoing.peer))) {
        say(embraceWhyText('lapsed', name(outgoing.peer)));
        outgoing = null;
      }
    },
    get outgoing() { return outgoing; },
  };
  return mgr;
}
