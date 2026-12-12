// The world's hover pickers: the namers that turn a hovered key into its tooltip, with the mod
// namers. It also picks the person or peer under the cursor and builds the hover contents.
import { composeContents } from '../player/worldHover.js';
import { FISH_KEY_PREFIX } from '../underwater/deepWatersFish.js';
import { lootPileName, mobilePersonName } from './worldTooltips.js';
import { MOBILE_NPC_ACTIVATION_DISTANCE } from '../player/activate.js';
import { nearestPerson } from '../talk/townTalk.js';
import { peerRayPick, SOCIAL_REACH } from '../player/socialPick.js';
import { wagonHoverName } from '../player/eotbWagon.js';
import { waterSourceHoverName } from '../systems/survival/items.js';
import { bloodHoverLine } from '../scenes/vampire/vampireFeed.js';
import { kitHoverName } from '../bestiary/kitTargets.js';

/** @param {any} shared */
export function createHoverPickersWorld(shared) {
  const {
    _talkPersons, camps, csaHoverName, droppedLoot, droppedTorches, dwFish, hcc, peerInSight, springAt,
  } = shared;
  const _hoverNamers = [
    (key) => shared.gatherHost?.hoverName?.(key) ?? shared.yards?.hoverName?.(key) ?? null,
    (key) => shared.gatePool?.hoverName(key) ?? null,
    (key) => shared.sigilBroker?.hoverName(key) ?? shared.cromwark?.hoverName(key) ?? shared.mines?.hoverName(key) ?? shared.fortPeople?.hoverName(key) ?? null,
    (key) => shared.riteHost?.hoverName(key) ?? null,
    (key) => shared.reachEvents.fireHover(key) ?? camps.hoverName?.(key) ?? null,
    (key) => droppedTorches.hoverName?.(key) ?? null,
    (key) => shared.exteriorFoes.hoverName?.(key) ?? null,
    (key) => shared.cityGuards.hoverName?.(key) ?? null,
    (key) => (typeof key === 'string' && key.startsWith('droppedLoot:')
      ? { title: droppedLoot.labelFor?.(key) ?? lootPileName(droppedLoot.contents?.(key) ?? null) } : null),
    (key) => (typeof key === 'string' && key.startsWith(FISH_KEY_PREFIX)
      ? { title: lootPileName(dwFish?.fishFor(key)?.loot.items ?? null) } : null),
    (key) => (typeof key === 'string' && key.startsWith('water:')
      ? waterSourceHoverName(!!springAt(key)?.dry) : null),
    (key) => wagonHoverName(key),
    (key) => hcc.hoverName(key),
    (key) => csaHoverName(key),
    (key) => shared.lefay?.hoverName(key) ?? null,
    (key) => shared.counterStall?.hoverName(key) ?? shared.merchantYards?.hoverName(key) ?? null,   // COUNTER C: a market stall's key is a yard's
    (key) => shared.portHost?.hoverName(key) ?? null,
    (key) => shared.witches?.hoverName(key) ?? null,
    (key) => kitHoverName(key),
    (key) => shared.peerHoverName(key),
  ];
  const _hoverModNamers = [
    (key) => shared.exteriorFoes.liveHoverName?.(key) ?? null,
    (key) => shared.cityGuards.liveHoverName?.(key) ?? null,
    (key) => {
      if (typeof key !== 'string' || !key.startsWith('mobileNpc:')) return null;
      const person = _talkPersons()[Number(key.split(':')[1])]?.person;
      const t = mobilePersonName(person?.nameNPC);
      const blood = t ? bloodHoverLine(person) : null;
      return t ? (blood ? { title: t, subs: [blood] } : { title: t }) : null;
    },
  ];
  const _hoverPersonPick = (eye, dir) => {
    const n = nearestPerson(eye, dir, _talkPersons());
    return n && Number.isFinite(n.distance)
      ? { key: `mobileNpc:${n.index}`, distance: n.distance, reach: MOBILE_NPC_ACTIVATION_DISTANCE }
      : null;
  };
  const _hoverPeerPick = (eye, dir) => peerRayPick(peerInSight(eye, dir), SOCIAL_REACH);

  const _hoverContents = composeContents([
    (key) => (typeof key === 'string' && key.startsWith('droppedLoot:') ? (droppedLoot.contents?.(key) ?? null) : null),
    (key) => shared.exteriorFoes.hoverContents?.(key) ?? null,
    (key) => shared.cityGuards.hoverContents?.(key) ?? null,
    (key) => (typeof key === 'string' && key.startsWith(FISH_KEY_PREFIX) ? (dwFish?.fishFor(key)?.loot.items ?? null) : null),
  ]);
  return { _hoverContents, _hoverModNamers, _hoverNamers, _hoverPeerPick, _hoverPersonPick };
}
