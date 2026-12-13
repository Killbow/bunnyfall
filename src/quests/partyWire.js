// @ts-check
// BUNNYFALL: quest files over the party link (the hub's `qf` frame, src/net/wire.js qfBody). Objective credit goes out
// when one of my copy's objectives latches and comes in for every copy at that stage (partyCredit.js); group
// conversation steps go both ways through groupTalk.js. src/net/onlineWorld.js calls wireQuestParty once per link.

import { setCreditSender, creditObjective } from './partyCredit.js';
import { questFileFor } from './index.js';
import { storyStages, CONVERSATION_JOIN_M } from './questLaw.js';
import { setGroupLink, hearGroupWord } from './groupTalk.js';
import { openQuestConversation, showQuestConversation } from './talkDoor.js';

/** The kind of an objective in the quest's current stage, from its file. @param {any} quest @param {string} id */
export function objectiveKind(quest, id) {
  const stage = storyStages(questFileFor(quest?.questName)).find((s) => s.id === quest?.qs?.stage);
  return stage?.objectives?.find((o) => o.id === id)?.kind ?? null;
}

/** @type {Array<(acct: string, name: string|null, f: any) => void>} */
const _hearers = [];
/** A further hearer of the party's quest words (groupTalk.js listens for `cv`). @param {(acct: string, name: string|null, f: any) => void} fn */
export function hearQuestWords(fn) { _hearers.push(fn); }

// What party members have told me of their quests this session: acct -> quest name -> the objectives they finished
// (latest last). The Quests window reads it for its party faces (ui/quests/questBook.js). Nothing is sent for it:
// it is the objective credit words (`qo`) the party already trades.
/** @type {Map<string, { name: string|null, quests: Map<string, { stage: string, done: string[], at: number }> }>} */
const _heard = new Map();
/** @param {string} acct @param {string|null} name @param {{ q: string, o: string, s: string }} f */
export function noteMemberProgress(acct, name, f, now = Date.now()) {
  if (!acct || !f?.q || !f.o) return;
  const who = _heard.get(acct) ?? { name: null, quests: new Map() };
  if (name) who.name = name;
  const prev = who.quests.get(f.q);
  const rec = prev && prev.stage === f.s ? prev : { stage: f.s, done: [], at: now };
  rec.done = [...rec.done.filter((o) => o !== f.o), f.o];
  rec.at = now;
  who.quests.set(f.q, rec);
  _heard.set(acct, who);
}
/** Party members who reported progress on this quest: [{ acct, name, stage, done, at }], latest first. @param {string} questName */
export function memberQuestProgress(questName) {
  const out = [];
  for (const [acct, who] of _heard) {
    const rec = who.quests.get(String(questName ?? ''));
    if (rec) out.push({ acct, name: who.name, stage: rec.stage, done: rec.done, at: rec.at });
  }
  return out.sort((a, b) => b.at - a.at);
}
export function forgetMemberProgress() { _heard.clear(); }

/** @type {((f: any) => boolean)|null} */
let _send = null;
let _groupHeard = false;
/** Says a word to the party; false when there is no link that knows the frame. @param {any} f */
export const sayQuestWord = (f) => !!_send?.(f);

/**
 * @param {{ link: any, inMyParty: (acct: string) => boolean, machine: () => any,
 *   metresTo: (acct: string) => number|null, nameOf: (acct: string) => string, inParty: () => boolean }} o
 *   metresTo: how far a party member stands from me, or null when not in sight
 */
export function wireQuestParty({ link, inMyParty, machine, metresTo, nameOf, inParty }) {
  _send = (f) => !!link?.sendQf?.(f);
  setCreditSender((word) => { sayQuestWord({ k: 'qo', ...word }); });
  setGroupLink({
    me: () => (inParty() && link?.qfOk ? link.acct ?? null : null),
    say: sayQuestWord,
    inParty: inMyParty,
    near: (acct) => { const m = metresTo(acct); return m != null && m <= CONVERSATION_JOIN_M; },
    nameOf,
    now: () => Date.now(),
    quests: () => machine()?.quests?.values?.() ?? [],
    openConv: openQuestConversation,
    show: showQuestConversation,
  });
  if (!_groupHeard) { _groupHeard = true; hearQuestWords((acct, _name, f) => { if (f.k === 'cv') hearGroupWord(acct, f); }); }
  link.onQf = (/** @type {string} */ acct, /** @type {string|null} */ name, /** @type {any} */ f) => {
    if (!inMyParty(acct)) return;
    if (f.k === 'qo') {
      noteMemberProgress(acct, name ?? nameOf(acct) ?? null, f);
      const m = machine();
      if (m?.quests) creditObjective(m.quests.values(), f, objectiveKind);
      return;
    }
    for (const fn of _hearers) fn(acct, name, f);
  };
}
