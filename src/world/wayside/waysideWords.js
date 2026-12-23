// @ts-check
// What the wayside finds say (waysideLaw.js has the rules).
import { t } from '../../ui/textManager.js';
import { N, NE, E, SE, S, SW, W, NW } from '../pathData.js';

export const WAYSIDE_TEXT = Object.freeze({
  name: Object.freeze({
    wreck: () => t('wayside.name.wreck', 'Broken cart'),
    fallen: () => t('wayside.name.fallen', 'Fallen traveller'),
    camp: () => t('wayside.name.camp', 'Abandoned camp'),
    cache: () => t('wayside.name.cache', 'Half-buried chest'),
    grave: () => t('wayside.name.grave', 'Roadside grave'),
    sign: () => t('wayside.name.sign', 'Waymarker'),
  }),
  act: Object.freeze({
    search: () => t('wayside.act.search', 'Search'),
    open: () => t('wayside.act.open', 'Open'),
    respects: () => t('wayside.act.respects', 'Pay respects'),
    read: () => t('wayside.act.read', 'Read'),
  }),
  searched: () => t('wayside.searched', 'Already searched'),
  respected: () => t('wayside.respected', 'You have paid your respects'),
  found: () => t('wayside.found', 'You find something worth taking.'),
  nothing: () => t('wayside.nothing', 'Someone has been here before you. Nothing is left.'),
  ambush: () => t('wayside.ambush', 'It was bait. Bandits come out of hiding!'),
  guarded: () => t('wayside.guarded', 'Whoever buried this left guards. They are coming for you!'),
  ghost: () => t('wayside.ghost', 'The air turns cold. Something rises from the grave!'),
  signNone: () => t('wayside.signNone', 'The waymarker is too weathered to read.'),
  signLine: (/** @type {string} */ dir, /** @type {string} */ town, /** @type {number} */ km) => t('wayside.signLine', '{dir}: {town}, {km} km', { dir, town, km }),
  signWild: (/** @type {string} */ dir) => t('wayside.signWild', '{dir}: the wilds', { dir }),
});

/** @type {Readonly<Record<number, () => string>>} */
const DIRS = Object.freeze({
  [N]: () => t('wayside.dir.n', 'North'), [NE]: () => t('wayside.dir.ne', 'Northeast'), [E]: () => t('wayside.dir.e', 'East'),
  [SE]: () => t('wayside.dir.se', 'Southeast'), [S]: () => t('wayside.dir.s', 'South'), [SW]: () => t('wayside.dir.sw', 'Southwest'),
  [W]: () => t('wayside.dir.w', 'West'), [NW]: () => t('wayside.dir.nw', 'Northwest'),
});
export const dirName = (/** @type {number} */ bit) => DIRS[bit]?.() ?? '';

/** What the scene tells you as you search it, one line a kind, picked by the find's roll. */
const NOTES = Object.freeze({
  wreck: [
    () => t('wayside.note.wreck.0', 'An axle snapped and the driver left the load behind. Some of it is still here.'),
    () => t('wayside.note.wreck.1', 'The horses were cut loose and the crates pried open. The robbers missed one sack.'),
    () => t('wayside.note.wreck.2', 'A wheel lies in the ditch. A bill of sale says the goods were bound for market.'),
    () => t('wayside.note.wreck.3', 'Whoever drove this cart left in a hurry. Their dinner is still in a sack.'),
  ],
  fallen: [
    () => t('wayside.note.fallen.0', 'A letter in the coat reads: "Come home before the snow. Your mother is asking for you."'),
    () => t('wayside.note.fallen.1', 'A worn map with one town circled, and a few coins sewn into the lining.'),
    () => t('wayside.note.fallen.2', 'An arrow is still in the pack. Whoever did this did not stop to take it.'),
    () => t('wayside.note.fallen.3', 'A pilgrim\'s token hangs from the belt. They never reached the temple.'),
    () => t('wayside.note.fallen.4', 'A notebook full of debts owed, the last line crossed out twice.'),
  ],
  camp: [
    () => t('wayside.note.camp.0', 'The ashes are still warm. Whoever slept here left before dawn.'),
    () => t('wayside.note.camp.1', 'Bedrolls for three, but only one set of tracks leads away.'),
    () => t('wayside.note.camp.2', 'A pot of stew has gone cold over the fire. Something scared them off.'),
    () => t('wayside.note.camp.3', 'Hunters camped here. Their snares are empty, but they forgot a sack.'),
  ],
  cache: [
    () => t('wayside.note.cache.0', 'A smuggler\'s mark is cut into the lid. They meant to come back for this.'),
    () => t('wayside.note.cache.1', 'The chest is wrapped in oilcloth and buried just under the roots.'),
    () => t('wayside.note.cache.2', 'Someone hid their savings here, far from any town and any tax collector.'),
  ],
  grave: [
    () => t('wayside.note.grave.0', '"Here lies a carter who knew every road but the last one."'),
    () => t('wayside.note.grave.1', '"Taken by wolves. Remembered by her sister."'),
    () => t('wayside.note.grave.2', '"A soldier of the Bay. He asked to be buried where he could see the road home."'),
    () => t('wayside.note.grave.3', 'The name has worn away. Fresh flowers lie on the stone anyway.'),
    () => t('wayside.note.grave.4', '"Rest, traveller. You walked far enough."'),
  ],
});

/** @param {string} kind @param {number} n */
export function noteOf(kind, n) {
  const list = /** @type {Record<string, Array<() => string>>} */ (NOTES)[kind];
  return list?.length ? list[Math.abs(n) % list.length]() : '';
}
