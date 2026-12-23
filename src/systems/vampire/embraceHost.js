// @ts-check
// Wires the Embrace (embrace.js) to the online world: the coop frame, the player's character and clock, and the
// answer prompt at the top of the screen. src/net/onlineWorld.js makes it on first use.

import { createEmbrace, takeEmbrace, embraceRefusal, EMBRACE_ASK_TTL_MS } from './embrace.js';
import { clanName } from './clanLaw.js';
import { liveVampirism } from '../../afflictions/racialLive.js';
import { ownMinutes } from '../../world/worldTick.js';
import { MINUTES_PER_DAY } from '../../world/gameDate.js';
import { createDuelPrompt } from '../../ui/duelPrompt.js';
import { isTouchDevice } from '../../ui/touchDevice.js';
import { t } from '../../ui/textManager.js';

/**
 * @param {object} o
 * @param {() => any} o.online  the live online session (sendCoop, embraceOk)
 * @param {any} o.entity  the player's character
 * @param {() => number[]} o.myFeet
 * @param {(peer: string) => (number[]|null)} o.peerFeet
 * @param {(peer: string) => string} o.name
 * @param {(line: string) => void} o.say
 * @param {() => void} o.saved  ask for a save soon
 * @param {() => number} [o.regionIndex]
 * @param {Document} [o.doc]
 */
export function createEmbraceHost({ online, entity, myFeet, peerFeet, name, say, saved, regionIndex = () => -1, doc = document }) {
  const ready = () => !!online()?.coopOk && !!online()?.embraceOk;
  const mgr = createEmbrace({
    send: (d) => ready() && online()?.sendCoop?.(d) === true,
    ready,
    myClan: () => liveVampirism(entity)?.clan ?? null,
    distance: (peer) => {
      const a = myFeet(), b = peerFeet(peer);
      return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) : Infinity;
    },
    take: (clan) => {
      const why = takeEmbrace(entity, clan, { day: Math.floor(ownMinutes() / MINUTES_PER_DAY), regionIndex: regionIndex() });
      if (!why) saved();
      return why;
    },
    refusal: () => embraceRefusal(entity),
    name, clanName, say,
    now: () => performance.now(),
  });
  const prompt = createDuelPrompt({
    asks: () => mgr.asks(), now: () => performance.now(), name, touch: isTouchDevice(), doc, third: true, ttlMs: EMBRACE_ASK_TTL_MS,
    line: (peer, who) => t('embrace.prompt', '{name} offers you the Embrace of the {clan} bloodline. You would become a vampire.', { name: who, clan: clanName(mgr.clanOf(peer) ?? 0) }),
    accept: (peer) => { mgr.accept(peer); },
    decline: (peer) => { mgr.decline(peer); },
  });
  return {
    actionsFor: mgr.actionsFor,
    offer: mgr.offer,
    accept: mgr.accept,
    receive: mgr.receive,
    /** Each frame: lapse old offers, drop peers out of reach, repaint the prompt. @param {(peer: string) => boolean} here */
    frame(here) { mgr.tick(here); prompt.render(); },
    destroy() { prompt.destroy(); },
  };
}
