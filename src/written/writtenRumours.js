// @ts-check
// BUNNYFALL WRITTEN WORLD: gossip about what players did. The account service makes the rumours (written.js
// harvestRumours); this keeps the region's few in memory, words them, and hands one to an NPC's news answer now and
// then (questSessionWorld.js getNewsOrRumors) and a handful to the innkeeper's Gossip row (bunnyServices.js).
import { MAX_ANSWERS_TELL_ME_ABOUT_OR_RUMORS } from '../talk/rumorMill.js';
import { rumourRowOk } from '../net/writtenLaw.js';
import { t } from '../ui/textManager.js';
import { writtenApi, writtenOn } from './writtenClient.js';

export const RUMOURS_REFRESH_MS = 5 * 60_000;
export const RUMOUR_NEWS_CHANCE = 0.35;
export const GOSSIP_LINES = 3;

/** @type {{ region: number, at: number, list: any[], asking: boolean, optedOut: boolean|null }} */
const held = { region: -2, at: -Infinity, list: [], asking: false, optedOut: null };
const said = new Set();

/** One rumour in plain words. @param {any} r */
export function rumourWords(r) {
  const v = { name: r.name, other: r.other ?? '', what: r.what ?? '' };
  switch (r.kind) {
    case 'book': return t('written.rumour.book', 'They say {name} has bound a book called "{what}". Copies are going about.', v);
    case 'festival': return r.what ? t('written.rumour.festival', 'They say {name} threw a festival in {what}. Folk are still talking about it.', v) : t('written.rumour.festivalAny', 'They say {name} threw a festival not long ago.', v);
    case 'home': return t('written.rumour.home', 'They say {name} has bought a house hereabouts.', v);
    case 'raid': return t('written.rumour.raid', 'They say {name} helped drive a raiding party out of town.', v);
    case 'serpent': return t('written.rumour.serpent', 'They say {name} stood against the sea serpent and lived to tell of it.', v);
    case 'duel': return t('written.rumour.duel', 'They say {name} won a duel not long ago. Mind your manners around that one.', v);
    case 'wedding': return r.other ? t('written.rumour.wedding', 'They say {name} and {other} were wed. A fine match, by all accounts.', v) : t('written.rumour.weddingOne', 'They say {name} was wed not long ago.', v);
    case 'charter': return t('written.rumour.charter', 'They say the Company {name} has won the charter of {what}.', v);
    default: return '';
  }
}

/** Keeps the region's rumours fresh; cheap to call every frame. @param {number} region @param {string|null} character @param {number} [nowMs] */
export function refreshRumours(region, character, nowMs = Date.now()) {
  if (!writtenOn() || !Number.isInteger(region) || held.asking) return;
  if (region === held.region && nowMs - held.at < RUMOURS_REFRESH_MS) return;
  held.asking = true;
  held.at = nowMs;
  void writtenApi.rumours(region, character).then((r) => {
    held.asking = false;
    if (!r?.ok) return;
    if (held.region !== region) said.clear();
    held.region = region;
    held.list = (r.data.rumours ?? []).filter(rumourRowOk);
    held.optedOut = typeof r.data.optedOut === 'boolean' ? r.data.optedOut : null;
  }, () => { held.asking = false; });
}
export const heldRumours = () => held.list.slice();
export const rumourOptedOut = () => held.optedOut;
export const forgetRumours = () => { held.at = -Infinity; };

const pickFresh = (/** @type {() => number} */ rolls) => {
  const fresh = held.list.filter((r) => !said.has(`${r.kind}:${r.name}:${r.at}`));
  const pool = fresh.length ? fresh : held.list;
  const r = pool[Math.min(pool.length - 1, Math.floor(rolls() * pool.length))];
  if (r) said.add(`${r.kind}:${r.name}:${r.at}`);
  return r ?? null;
};

/** An NPC's news answer, sometimes: the same gate as Daggerfall's own rumours (one an NPC unless a spymaster).
 *  @param {{ region?: number } | null} here @param {any} session @param {{ rolls?: () => number }} [opts] */
export function playerRumour(here, session, { rolls = Math.random } = {}) {
  if (!writtenOn() || !session || !held.list.length) return null;
  if (here && Number.isInteger(here.region) && here.region !== held.region) return null;
  if (!((session.numAnswersGivenTellMeAboutOrRumors | 0) < MAX_ANSWERS_TELL_ME_ABOUT_OR_RUMORS || session.isSpyMaster)) return null;
  if (!(rolls() < RUMOUR_NEWS_CHANCE)) return null;
  const r = pickFresh(rolls);
  if (!r) return null;
  session.numAnswersGivenTellMeAboutOrRumors = (session.numAnswersGivenTellMeAboutOrRumors | 0) + 1;
  return rumourWords(r);
}

/** The innkeeper's Gossip row. @param {{ region: number, say: (l: string) => void, rolls?: () => number }} deps */
export function gossipRows({ region, say, rolls = Math.random }) {
  if (!writtenOn()) return [];
  return [{ code: 'KeyG', label: t('written.gossip.row', 'G - Local gossip'), action: () => {
    Promise.resolve().then(() => {
      const list = held.region === region ? held.list : [];
      if (!list.length) { say(t('written.gossip.none', 'The innkeeper shrugs. "Nothing worth repeating this week."')); return; }
      const lines = [];
      for (let i = 0; i < Math.min(GOSSIP_LINES, list.length); i++) { const r = pickFresh(rolls); if (r) lines.push(rumourWords(r)); }
      for (const l of [...new Set(lines)]) say(l);
    }).catch(() => {});
  } }];
}
