// @ts-check
// BUNNYFALL: quest files over the party link (the hub's `qf` frame, src/net/wire.js qfBody). Objective credit goes out
// when one of my copy's objectives latches and comes in for every copy at that stage (partyCredit.js); group
// conversation steps go both ways through groupTalk.js. src/net/onlineWorld.js calls wireQuestParty once per link.

import { setCreditSender, creditObjective } from './partyCredit.js';
import { questFileFor } from './index.js';
import { storyStages } from './questLaw.js';

/** The kind of an objective in the quest's current stage, from its file. @param {any} quest @param {string} id */
export function objectiveKind(quest, id) {
  const stage = storyStages(questFileFor(quest?.questName)).find((s) => s.id === quest?.qs?.stage);
  return stage?.objectives?.find((o) => o.id === id)?.kind ?? null;
}

/** @type {Array<(acct: string, name: string|null, f: any) => void>} */
const _hearers = [];
/** A further hearer of the party's quest words (groupTalk.js listens for `cv`). @param {(acct: string, name: string|null, f: any) => void} fn */
export function hearQuestWords(fn) { _hearers.push(fn); }

/** @type {((f: any) => boolean)|null} */
let _send = null;
/** Says a word to the party; false when there is no link that knows the frame. @param {any} f */
export const sayQuestWord = (f) => !!_send?.(f);

/**
 * @param {{ link: any, inMyParty: (acct: string) => boolean, machine: () => any }} o
 */
export function wireQuestParty({ link, inMyParty, machine }) {
  _send = (f) => !!link?.sendQf?.(f);
  setCreditSender((word) => { sayQuestWord({ k: 'qo', ...word }); });
  link.onQf = (/** @type {string} */ acct, /** @type {string|null} */ name, /** @type {any} */ f) => {
    if (!inMyParty(acct)) return;
    if (f.k === 'qo') {
      const m = machine();
      if (m?.quests) creditObjective(m.quests.values(), f, objectiveKind);
      return;
    }
    for (const fn of _hearers) fn(acct, name, f);
  };
}
