// BUNNYFALL: Forts of Daggerfall phase 4, the quest lines the fort quests say (src/quests/files/FOD*.js), ported from
// FortQuestActions.cs, FortQuests.cs, FortQuestBatch2.cs, FortQuestBatch3.cs, FortQuestOccupation.cs, FortQuestPools.cs
// and FortConquest.cs. Each action keeps the quest's side here (its saved state, when it is true, what it says) and asks
// the world for the rest through fortHost() (fortQuestBus.js): placing foes and captives, the garrison's state, the gate.
// With no world host (questCheck, the tests) every world question answers "not here".
// Registered by the quest bridge (src/systems/quest/questBridge.js) and the node quest fixture beside the other mods'.

import { ActionTemplate } from '../../../systems/quest/actions.js';
import { Symbol as QuestSymbol } from '../../../systems/quest/symbol.js';
import { parseInt as questParseInt } from '../../../systems/quest/parseUtils.js';
import { GENDERS, BANK_TYPES, fullName } from '../../../characters/nameHelper.js';
import { makeHead, headsIn, carriedHead } from '../people/fortHeads.js';
import { BANDIT_LOOKS, OUTLAWS, fortKind, fortMix, fortRng, leaderNameFor, soldierForRegion, marshalFor, HAMMERFELL_REGIONS, HIGH_ROCK_REGIONS } from '../people/fortKinds.js';
import { fortHost, today, setLive, liveOf, recentNoble, spendNobleClick } from './fortQuestBus.js';
import { fortFacts, FORT_FACTS, mapPixelId, textRows, RANSOM_DEFAULT, YIELD_COURT, YIELD_LEGAL, KILL_COURT, KILL_LEGAL, settled } from './fortQuestLaw.js';
import { askRefill, holderOf, takeFort } from './fortQuestSave.js';
import { addIntoQuestTables } from '../../../systems/quest/tables.js';
import { fortPlaceRows } from './fortQuestLaw.js';

// The fixed place rows the fort quests name (`Place _fort_ permanent FodQuestFort`), each standing on a fort until an offer
// points it at the one chosen (Table.setValue): a quest that names one always parses.
addIntoQuestTables({ places: Object.entries(fortPlaceRows()).map(([row, loc]) => ({ line: `${row}, ${loc}, 0, 0`, unlessKey: row })) });

const NAME = '[a-zA-Z0-9_.-]+';

/** The fort a quest place names (its mapId), or 0. */
export function fortOfPlace(/** @type {any} */ quest, /** @type {any} */ symbol) {
  const mapId = quest?.getPlace?.(symbol)?.siteDetails?.mapId;
  if (mapId == null) return 0;
  if (fortFacts(mapId)) return mapId >>> 0;
  const px = mapPixelId(mapId);
  return FORT_FACTS.find((f) => mapPixelId(f.mapId) === px)?.mapId ?? 0;
}
/** A seeded draw per quest (the C# seeded System.Random with the quest's uid). */
export const questRng = (/** @type {any} */ quest, salt = '') => fortRng(fortMix(`quest${salt}`, Number(BigInt.asUintN(32, BigInt(quest?.uid ?? 0)))));
/** The player: the quest hook (a function, machine.js _buildHooks), else the fort host's. */
const playerOf = (/** @type {any} */ quest) => { const h = quest?.hooks?.playerEntity; return (typeof h === 'function' ? h() : h) ?? fortHost().player?.() ?? null; };
const say = (/** @type {string} */ text, seconds = 3) => fortHost().say?.(text, seconds);
const box = (/** @type {string} */ text) => { const h = fortHost(); if (h.box) h.box(textRows(text).join('\n')); else h.say?.(text, 5); };
export const foeName = (/** @type {any} */ foe) => String(foe?.displayName || foe?.symbol?.name || '');

/** QuestFort.Recast: a parsed quest foe becomes a Forts kind with a name (and, count > 0, that many). */
export function recastFoe(/** @type {any} */ foe, /** @type {number} */ kind, /** @type {string} */ name, count = 0, female = false) {
  if (!foe) return;
  foe.foeType = kind;
  foe.typeName = fortKind(kind)?.name ?? foe.typeName;
  foe.humanoidGender = female ? GENDERS.Female : GENDERS.Male;
  foe.displayName = name;
  foe.namePending = false;
  if (count > 0) foe.spawnCount = Math.min(Math.max(count | 0, 1), 8);
}

/**
 * The shared shape: a pattern, its named groups read into fields ('sym' a quest symbol, 'int' a number, 'str' text), the
 * fields saved, and whether it is a trigger condition. `state` lists the extra fields saved with it.
 */
class FortAction extends ActionTemplate {
  /** @type {Array<[string, string, 'sym' | 'int' | 'str']>} */ static spec = [];
  /** @type {string[]} */ static state = [];
  /** @type {RegExp | null} */ static re = null;
  static trigger = false;
  constructor(/** @type {any} */ parentQuest) {
    super(parentQuest);
    const C = /** @type {typeof FortAction} */ (this.constructor);
    this.isTriggerCondition = C.trigger;
    for (const [f, , k] of C.spec) this[f] = k === 'sym' ? null : k === 'int' ? 0 : '';
  }
  get pattern() { return /** @type {typeof FortAction} */ (this.constructor).re; }
  get saveShape() {
    const C = /** @type {typeof FortAction} */ (this.constructor);
    return [...C.spec.map(([f, , k]) => (k === 'sym' ? [f, 'sym'] : [f])), ...C.state.map((f) => [f])];
  }
  createNew(/** @type {string} */ source, /** @type {any} */ parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const C = /** @type {any} */ (this.constructor);
    const a = new C(parentQuest);
    for (const [f, g, k] of C.spec) {
      const v = m.groups?.[g];
      a[f] = k === 'sym' ? (v ? new QuestSymbol(v) : null) : k === 'int' ? questParseInt(v ?? '') : (v ?? '');
    }
    a.parsed();
    return a;
  }
  /** After the line is read (the C# named some foes here, so the offer already says who they are). */
  parsed() {}
  fort(/** @type {any} */ symbol) { return fortOfPlace(this.parentQuest, symbol); }
  /** At that fort now, outdoors (QuestFort.Level). */
  here(/** @type {number} */ fort) { return fort !== 0 && !!fortHost().atFort?.(fort); }
}

// --- FortQuestActions.cs --------------------------------------------------------------------------------------------------

/** "place fort foe _foe_ at _fort_": the foe waits in the fort's courtyard whenever the player is there, until killed. */
export class FortPlaceFoe extends FortAction {
  static typeName = 'FortPlaceFoe';
  static spec = /** @type {any} */ ([['foe', 'aFoe', 'sym'], ['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*place fort foe (?<aFoe>${NAME}) at (?<aPlace>${NAME})`);
  update() {
    const foe = this.parentQuest.getFoe(this.foe);
    if (!foe) return;
    const left = foe.spawnCount - foe.killCount;
    if (left <= 0) { this.setComplete(); return; }
    const fort = this.fort(this.place);
    if (this.here(fort)) fortHost().placeQuestFoe?.(fort, this.parentQuest, foe, left);
  }
}

/** "fort outlaw _foe_": the foe becomes an outlaw with a bandit leader's look and nickname. */
export class FortOutlaw extends FortAction {
  static typeName = 'FortOutlaw';
  static spec = /** @type {any} */ ([['foe', 'aFoe', 'sym']]);
  static re = new RegExp(`^\\s*fort outlaw (?<aFoe>${NAME})`);
  parsed() { this.name(); }
  name() {
    const foe = this.parentQuest?.getFoe?.(this.foe);
    if (!foe) return;
    const rng = questRng(this.parentQuest, 'outlaw');
    const look = BANDIT_LOOKS[Math.floor(rng() * BANDIT_LOOKS.length)];
    recastFoe(foe, look.id, leaderNameFor(Math.floor(rng() * 1e9), look), 0, look.female);
  }
  update() { this.name(); this.setComplete(); }
}

export const NICKNAMES = Object.freeze(['Old Grim', 'Ironhide', 'Grey Maw', 'Bonecruncher', 'Black Tooth', 'the Widowmaker',
  'Gristle', 'Old Scar', 'the Butcher', 'Redjaw', 'Hollow Eye', 'the Mangler']);
/** "fort nickname _foe_": the hunted beast's name among the locals, given while the quest is read so the offer says it. */
export class FortNickname extends FortAction {
  static typeName = 'FortNickname';
  static spec = /** @type {any} */ ([['foe', 'aFoe', 'sym']]);
  static re = new RegExp(`^\\s*fort nickname (?<aFoe>${NAME})`);
  parsed() {
    const foe = this.parentQuest?.getFoe?.(this.foe);
    if (foe) { foe.displayName = NICKNAMES[Math.floor(questRng(this.parentQuest, 'nick')() * NICKNAMES.length)]; foe.namePending = false; }
  }
  update() { this.setComplete(); }
}

/** A quest foe's head: a head sack named after it, tied to no fort (the Bounty Warden leaves it to the quest). */
export const foeHeadName = (/** @type {any} */ foe) => `${foeName(foe)}'s Head`;
const carriedFoeHead = (/** @type {any} */ quest, /** @type {any} */ foe) =>
  headsIn(playerOf(quest)?.items).find((h) => (h.message >>> 0) === 0 && h.name === foeHeadName(foe)) ?? null;
function dropItem(/** @type {any} */ quest, /** @type {any} */ item) {
  if (!item) return;
  if (quest.hooks?.removeItemFromPlayer) { quest.hooks.removeItemFromPlayer(item); return; }
  const items = playerOf(quest)?.items, i = items?.indexOf(item) ?? -1;
  if (i >= 0) items.splice(i, 1);
}

/** "fort head of _foe_ to pc": the slain foe's head goes into the player's pack. */
export class FortFoeHead extends FortAction {
  static typeName = 'FortFoeHead';
  static spec = /** @type {any} */ ([['foe', 'aFoe', 'sym']]);
  static re = new RegExp(`^\\s*fort head of (?<aFoe>${NAME}) to pc`);
  update() {
    const foe = this.parentQuest.getFoe(this.foe);
    if (foe) {
      const head = makeHead(foeName(foe), foe.foeType < 128, 0);
      const pe = playerOf(this.parentQuest);
      if (this.parentQuest.hooks?.giveItemToPlayer) this.parentQuest.hooks.giveItemToPlayer(head, true);
      else pe?.items?.push(head);
      say(`You take ${head.name}.`);
    }
    this.setComplete();
  }
}

/** "toting head of _foe_ and _person_ clicked": the player hands that foe's head to the person (the click is spent only then). */
export class FortFoeHeadGiven extends FortAction {
  static typeName = 'FortFoeHeadGiven';
  static spec = /** @type {any} */ ([['foe', 'aFoe', 'sym'], ['person', 'anNPC', 'sym']]);
  static re = new RegExp(`^\\s*toting head of (?<aFoe>${NAME}) and (?<anNPC>${NAME}) clicked`);
  static trigger = true;
  checkTrigger(/** @type {any} */ caller) {
    if (caller?.getTriggerValue?.()) return true;
    const who = this.parentQuest.getPerson(this.person), foe = this.parentQuest.getFoe(this.foe);
    if (!who || !foe || !who.hasPlayerClicked || !carriedFoeHead(this.parentQuest, foe)) return false;
    this.parentQuest.scheduleClickRearm(who);
    return true;
  }
}

/** "take head of _foe_": the quest-giver keeps it. */
export class FortFoeHeadTaken extends FortAction {
  static typeName = 'FortFoeHeadTaken';
  static spec = /** @type {any} */ ([['foe', 'aFoe', 'sym']]);
  static re = new RegExp(`^\\s*take head of (?<aFoe>${NAME})`);
  update() {
    const foe = this.parentQuest.getFoe(this.foe);
    if (foe) dropItem(this.parentQuest, carriedFoeHead(this.parentQuest, foe));
    this.setComplete();
  }
}

/** "fort ballistas silenced at _fort_": every tower ballista of that fort has lost its crew. */
export class FortBallistasSilenced extends FortAction {
  static typeName = 'FortBallistasSilenced';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*fort ballistas silenced at (?<aPlace>${NAME})`);
  static trigger = true;
  checkTrigger() { const fort = this.fort(this.place); return this.here(fort) && !!fortHost().ballistasSilenced?.(fort); }
}

/** "fort scouted at _fort_": the player stands on the keep's top storey or roof. */
export class FortScouted extends FortAction {
  static typeName = 'FortScouted';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*fort scouted at (?<aPlace>${NAME})`);
  static trigger = true;
  checkTrigger() { const fort = this.fort(this.place); return this.here(fort) && !!fortHost().onKeepTop?.(fort); }
}

/**
 * "fort pay pc _item_ [notify nnnn]": a quest gold item's amount goes into the player's purse, once per item (the ransom
 * purse must match the lord's price, so it is not scaled or shared as a reward is).
 */
export class FortPayGold extends FortAction {
  static typeName = 'FortPayGold';
  static spec = /** @type {any} */ ([['item', 'anItem', 'sym'], ['id', 'id', 'int']]);
  static re = new RegExp(`^\\s*fort pay pc (?<anItem>${NAME})(?: notify (?<id>\\d+))?`);
  update() {
    const item = this.parentQuest.getItem(this.item), hooks = this.parentQuest.hooks;
    if (item && !item.goldPaid) {
      item.goldPaid = true;
      const amount = Math.max(0, item.daggerfallUnityItem?.stackCount ?? 0);
      if (amount > 0) { hooks?.addGold?.(amount); say(`You receive ${amount} gold pieces.`); }
    }
    if (this.id) this.parentQuest.showMessagePopup(this.id);
    this.setComplete();
  }
}

// --- FortQuests.cs: the warband ---------------------------------------------------------------------------------------

/** The fort's lord is dead now (its saved state; an unvisited fort's lord lives). */
export const lordSlain = (/** @type {number} */ fort) => fort !== 0 && !!fortHost().lordSlain?.(fort);

/** "fort lord slain at _fort_": true once the bandit leader or orc warchief of that fort is dead. */
export class FortLordSlain extends FortAction {
  static typeName = 'FortLordSlain';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*fort lord slain at (?<aPlace>${NAME})`);
  static trigger = true;
  checkTrigger() { return lordSlain(this.fort(this.place)); }
}

/** "toting fort head for _fort_ and _person_ clicked": the head of that fort's lord, brought to the questor while the lord is dead. */
export class FortHeadGiven extends FortAction {
  static typeName = 'FortHeadGiven';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym'], ['person', 'anNPC', 'sym']]);
  static re = new RegExp(`^\\s*toting fort head for (?<aPlace>${NAME}) and (?<anNPC>${NAME}) clicked`);
  static trigger = true;
  checkTrigger(/** @type {any} */ caller) {
    if (caller?.getTriggerValue?.()) return true;
    const who = this.parentQuest.getPerson(this.person), fort = this.fort(this.place);
    if (!who || !fort || !who.hasPlayerClicked) return false;
    if (!carriedHead(playerOf(this.parentQuest)?.items, fort) || !lordSlain(fort)) return false;
    this.parentQuest.scheduleClickRearm(who);
    return true;
  }
}

/** "take fort head for _fort_": the questor keeps the head. */
export class FortHeadTaken extends FortAction {
  static typeName = 'FortHeadTaken';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*take fort head for (?<aPlace>${NAME})`);
  update() {
    const fort = this.fort(this.place);
    dropItem(this.parentQuest, carriedHead(playerOf(this.parentQuest)?.items, fort));
    this.setComplete();
  }
}

/** The forts whose heads running quests are waiting for (the Bounty Warden leaves those, and every quest foe's head, alone). */
export function promisedHead(/** @type {any} */ head, /** @type {Iterable<any>} */ quests) {
  const fort = head?.message >>> 0;
  if (!fort) return true;
  for (const q of quests ?? []) {
    if (q?.questComplete) continue;
    for (const t of q?.tasks?.values?.() ?? []) for (const a of t.actions ?? []) {
      if ((a instanceof FortHeadGiven || a instanceof FortHeadTaken) && fortOfPlace(q, a.place) === fort) return true;
    }
  }
  return false;
}

// --- FortQuestPools.cs ------------------------------------------------------------------------------------------------

/** "fort cleared at _fort_": nothing hostile is left alive in the fort (soldiers, prisoners and captives do not count). */
export class FortCleared extends FortAction {
  static typeName = 'FortCleared';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*fort cleared at (?<aPlace>${NAME})`);
  static trigger = true;
  checkTrigger() { const fort = this.fort(this.place); return this.here(fort) && !!fortHost().fortCleared?.(fort); }
}

/** "fort restock at _fort_": a cleared conjurer tower or lair, or an emptied cache, fills again before the player gets there. */
export class FortRestock extends FortAction {
  static typeName = 'FortRestock';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*fort restock at (?<aPlace>${NAME})`);
  update() {
    const fort = this.fort(this.place);
    if (fort) { askRefill(fort); fortHost().restock?.(fort); }
    this.setComplete();
  }
}

/** "fort cache taken at _fort_": the fort's hidden cache (any treasure chest of the fort, if it has none) is emptied. */
export class FortCacheTaken extends FortAction {
  static typeName = 'FortCacheTaken';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*fort cache taken at (?<aPlace>${NAME})`);
  static trigger = true;
  checkTrigger() { const fort = this.fort(this.place); return this.here(fort) && !!fortHost().cacheTaken?.(fort); }
}

/** "toting _item_ to fort noble at _fort_": the player talks to the noble of that town fort with the item. */
export class FortDispatchDelivered extends FortAction {
  static typeName = 'FortDispatchDelivered';
  static spec = /** @type {any} */ ([['item', 'anItem', 'sym'], ['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*toting (?<anItem>${NAME}) to fort noble at (?<aPlace>${NAME})`);
  static trigger = true;
  checkTrigger(/** @type {any} */ caller) {
    if (caller?.getTriggerValue?.()) return true;
    const noble = recentNoble();
    if (!noble || noble !== this.fort(this.place)) return false;
    const item = this.parentQuest.getItem(this.item), hooks = this.parentQuest.hooks;
    if (!item || !hooks?.carriesQuestItem?.(item)) return false;
    hooks.releaseQuestItem?.(this.parentQuest.uid, item);
    spendNobleClick();
    return true;
  }
}

// --- FortQuestBatch2.cs -----------------------------------------------------------------------------------------------

/**
 * "fort captive _person_ at _fort_ as lady|soldier|prisoner|witness": while the player is at the fort the captive sits in
 * one of its cages (the world places and shows her: never saved with the fort, never harmed). True once her cage is open
 * (or, cage-less, the player reaches her), or the ransom is paid.
 */
export class FortQuestCaptive extends FortAction {
  static typeName = 'FortQuestCaptive';
  static spec = /** @type {any} */ ([['person', 'anNPC', 'sym'], ['place', 'aPlace', 'sym'], ['kind', 'kind', 'str']]);
  static state = ['freed', 'freedFromCage'];
  static re = new RegExp(`^\\s*fort captive (?<anNPC>${NAME}) at (?<aPlace>${NAME}) as (?<kind>lady|soldier|prisoner|witness)`);
  static trigger = true;
  constructor(/** @type {any} */ q) { super(q); this.freed = false; this.freedFromCage = false; }
  get key() { return `${this.parentQuest?.uid}:${this.person?.name ?? ''}`; }
  checkTrigger() {
    if (this.freed) return true;
    setLive('captive', this.parentQuest.uid, this);
    const fort = this.fort(this.place);
    if (!this.here(fort)) return false;
    const who = this.parentQuest.getPerson(this.person);
    const r = fortHost().captive?.(fort, this.parentQuest, { key: this.key, kind: this.kind, look: 0, name: who?.displayName ?? '', female: who?.gender === GENDERS.Female });
    if (r?.open || (r && !r.cage && r.near)) { this.freedFromCage = !!r.cage; this.free(); }
    return this.freed;
  }
  free() {
    if (this.freed) return;
    this.freed = true;
    fortHost().captiveGone?.(this.key);
    if (this.kind === 'witness') return;   // the main quest tells what the freed witness says
    const name = this.parentQuest.getPerson(this.person)?.displayName || (this.kind === 'lady' ? 'The lady' : 'The soldier');
    box(this.kind === 'prisoner'
      ? `"Bless you! I'll make my own way home - thank the temple for me."\n\n- ${name}`
      : this.kind === 'lady'
        ? `"Thank you! Oh, thank the gods. My family's entourage will come for me soon - you need not see me home. Go, tell the Marshal I am safe."\n\n- ${name}`
        : `"Free! I owe you my life. I can find my own way home from here - tell the Marshal I'm coming."\n\n- ${name}`);
  }
}

/**
 * "fort ransom _purse_ for _person_ at _fort_": the garrison holds its fire while the player parleys; its lord takes the
 * purse for the captive (talk to him). True once paid. Striking anyone, or opening the cage first, ends the parley.
 */
export class FortRansom extends FortAction {
  static typeName = 'FortRansom';
  static spec = /** @type {any} */ ([['purse', 'anItem', 'sym'], ['person', 'anNPC', 'sym'], ['place', 'aPlace', 'sym']]);
  static state = ['paid', 'broken'];
  static re = new RegExp(`^\\s*fort ransom (?<anItem>${NAME}) for (?<anNPC>${NAME}) at (?<aPlace>${NAME})`);
  static trigger = true;
  constructor(/** @type {any} */ q) { super(q); this.paid = false; this.broken = false; }
  get price() { return Math.max(1, this.parentQuest?.getItem?.(this.purse)?.daggerfallUnityItem?.stackCount ?? RANSOM_DEFAULT); }
  checkTrigger() {
    if (this.paid) return true;
    setLive('ransom', this.parentQuest.uid, this);
    const fort = this.fort(this.place);
    if (!this.here(fort)) return false;
    if (!this.broken && liveOf('captive', this.parentQuest.uid)?.freedFromCage) this.breakOff(fort, '"Thief! Kill them!" The parley is over!');
    const r = this.broken ? null : fortHost().parley?.(fort, this.parentQuest, { key: String(this.parentQuest.uid), offer: (lord) => this.offer(lord), broken: () => this.broken });
    if (r?.struck) this.breakOff(fort, 'The parley is over!');
    return false;
  }
  breakOff(/** @type {number} */ fort, /** @type {string} */ line) { this.broken = true; fortHost().breakParley?.(fort); say(line, 4); }
  offer(/** @type {string} */ lord) {
    if (this.paid) return;
    if (this.broken) { say('The parley is over - there will be no deal now.'); return; }
    const ask = fortHost().ask;
    const text = `${lord} weighs you up: "So the Marshal wants his man back. ${this.price} gold, and he walks."\n\nPay the ransom?`;
    if (ask) ask(textRows(text).join('\n'), () => this.pay(lord));
    else this.pay(lord);
  }
  pay(/** @type {string} */ lord) {
    const price = this.price, hooks = this.parentQuest.hooks;
    if (this.paid || this.broken) return false;
    if ((hooks?.getGoldPieces?.() ?? 0) < price) { box(`"That is not ${price} gold. Come back when you can count."`); return false; }
    hooks?.deductGoldPieces?.(price);
    this.paid = true;
    liveOf('captive', this.parentQuest.uid)?.free?.();
    say(`${lord} counts the coin: "Take him and go."`, 4);
    return true;
  }
}

/** "fort deserter _foe_ as _person_": the foe becomes the deserter, a soldier of the Marshal's region with the person's name. */
export class FortDeserter extends FortAction {
  static typeName = 'FortDeserter';
  static spec = /** @type {any} */ ([['foe', 'aFoe', 'sym'], ['person', 'anNPC', 'sym']]);
  static re = new RegExp(`^\\s*fort deserter (?<aFoe>${NAME}) as (?<anNPC>${NAME})`);
  update() {
    const foe = this.parentQuest.getFoe(this.foe), who = this.parentQuest.getPerson(this.person);
    const region = fortHost().region?.()?.name ?? '';
    if (foe) recastFoe(foe, soldierForRegion(region), who?.displayName || foeName(foe));
    this.setComplete();
  }
}

/**
 * "fort skulk _foe_ in _town_ [asked about as _item_]": the nervous man. While the player is outdoors in that town he
 * stands out of sight behind a house, harmless, until the player comes within a few paces; then he attacks.
 */
export class FortHide extends FortAction {
  static typeName = 'FortHide';
  static spec = /** @type {any} */ ([['foe', 'aFoe', 'sym'], ['place', 'aPlace', 'sym'], ['topic', 'aTopic', 'sym']]);
  static re = new RegExp(`^\\s*fort skulk (?<aFoe>${NAME}) in (?<aPlace>${NAME})(?: asked about as (?<aTopic>${NAME}))?`);
  /** FortQuests.Prepare: a man in a male prisoner's look with an outlaw's stats, named for his look (before the offer). */
  parsed() {
    const foe = this.parentQuest?.getFoe?.(this.foe);
    if (!foe || foe.fortRecast) return;
    const rng = questRng(this.parentQuest, 'nervous');
    recastFoe(foe, OUTLAWS[Math.floor(rng() * OUTLAWS.length)], fullName(BANK_TYPES.Breton, GENDERS.Male));
    foe.fortRecast = true;
  }
  update() {
    const foe = this.parentQuest.getFoe(this.foe), site = this.parentQuest.getPlace(this.place);
    if (!foe || !site) return;
    if (foe.killCount >= foe.spawnCount) { this.setComplete(); return; }
    fortHost().skulk?.(mapPixelId(site.siteDetails?.mapId ?? 0), this.parentQuest, foe);
  }
}

// --- FortQuestBatch3.cs -----------------------------------------------------------------------------------------------

/** "fort gate opened at _fort_": the fort's main portcullis is up at night; then four of the Marshal's soldiers pour in. */
export class FortGateOpened extends FortAction {
  static typeName = 'FortGateOpened';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static state = ['region'];
  static re = new RegExp(`^\\s*fort gate opened at (?<aPlace>${NAME})`);
  static trigger = true;
  constructor(/** @type {any} */ q) { super(q); this.region = ''; }
  parsed() { this.region = fortHost().region?.()?.name ?? ''; }
  checkTrigger(/** @type {any} */ caller) {
    if (caller?.getTriggerValue?.()) return true;
    const fort = this.fort(this.place), h = fortHost();
    if (!this.here(fort) || !h.gateOpen?.(fort) || !h.isNight?.()) return false;
    h.allies?.(fort, this.region || h.region?.()?.name || '', 'arrival');
    say("The Marshal's soldiers pour in through the open gate!", 4);
    return true;
  }
}

/** The answers a palace guard gives during the spy hunt (FortSpy.Answer). */
export function spyAnswer(/** @type {boolean} */ spy, /** @type {number} */ index, /** @type {string} */ region, /** @type {string} */ rival, /** @type {() => number} */ rng) {
  const name = fullName(BANK_TYPES.Breton, GENDERS.Male);
  const years = 2 + Math.floor(rng() * 14) + (index % 3);
  return spy
    ? `"${name}, at your service. I have served the ${rival} Marshal... the ${region} Marshal, I mean. The ${region} Marshal. These ${years} years." He looks away.`
    : `"${name}. I have served the ${region} Marshal these ${years} years, and my father before me."`;
}

/**
 * "fort spy among guards of _person_": while the player is inside the questor's palace, its guards can be questioned or
 * accused. One of them is a rival region's agent. Accused, he fights; an honest guard wrongly accused ends the quest.
 * The world seats the suspects (spyGuards) and calls question/accuse with a guard's index.
 */
export class FortSpy extends FortAction {
  static typeName = 'FortSpy';
  static spec = /** @type {any} */ ([['person', 'anNPC', 'sym']]);
  static state = ['accused', 'wrong', 'rival', 'agentDead'];
  static re = new RegExp(`^\\s*fort spy among guards of (?<anNPC>${NAME})`);
  constructor(/** @type {any} */ q) { super(q); this.accused = false; this.wrong = false; this.rival = ''; this.agentDead = false; }
  agentOf(/** @type {number} */ count) { return count > 0 ? Number(BigInt.asUintN(32, BigInt(this.parentQuest?.uid ?? 0)) % BigInt(count)) : -1; }
  update() {
    setLive('spy', this.parentQuest.uid, this);
    if (this.accused || this.wrong) return;
    const h = fortHost();
    if (!this.rival) {
      const own = h.region?.()?.name ?? '', rng = questRng(this.parentQuest, 'spy');
      const names = [...HAMMERFELL_REGIONS, 'Daggerfall', 'Wayrest', 'Kambria', 'Anticlere', 'Ykalon', 'Glenpoint'].filter((n) => n !== own);
      this.rival = names[Math.floor(rng() * names.length)];
    }
    h.spyGuards?.(this.parentQuest, this);
  }
  question(/** @type {number} */ index, /** @type {number} */ count) {
    box(spyAnswer(index === this.agentOf(count), index, fortHost().region?.()?.name ?? '', this.rival, fortRng(fortMix('spy-answer', index))));
  }
  /** Returns true when the accused guard was the spy (the world turns him on the player). */
  accuse(/** @type {number} */ index, /** @type {number} */ count) {
    if (this.accused || this.wrong) return false;
    if (index === this.agentOf(count)) {
      this.accused = true;
      say(`"Curse you! ${this.rival} will hear of this!" The spy draws his blade.`, 4);
      return true;
    }
    this.wrong = true;
    box('"Me? I have served this palace half my life!" The guards close ranks around him. The Marshal will hear of this.');
    return false;
  }
}

/** "fort spy unmasked": the accused spy is dead. "fort spy wrongly accused": an honest guard was accused. */
export class FortSpyOutcome extends FortAction {
  static typeName = 'FortSpyOutcome';
  static spec = /** @type {any} */ ([['what', 'what', 'str']]);
  static re = /^\s*fort spy (?<what>unmasked|wrongly accused)/;
  static trigger = true;
  checkTrigger() {
    const hunt = liveOf('spy', this.parentQuest.uid);
    if (!hunt) return false;
    return this.what === 'wrongly accused' ? !!hunt.wrong : !!hunt.accused && !!hunt.agentDead;
  }
}

// --- FortQuestOccupation.cs -------------------------------------------------------------------------------------------

/** "fort occupy _town_ with _band_ under _leader_ [asked about as _item_]": the band and its captain hold the town's streets. */
export class FortOccupy extends FortAction {
  static typeName = 'FortOccupy';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym'], ['band', 'aBand', 'sym'], ['leader', 'aLeader', 'sym'], ['topic', 'aTopic', 'sym']]);
  /** @type {number | null} */ left = null;
  static re = new RegExp(`^\\s*fort occupy (?<aPlace>${NAME}) with (?<aBand>${NAME}) under (?<aLeader>${NAME})(?: asked about as (?<aTopic>${NAME}))?`);
  /** FortOccupation.Muster: 4-7 soldiers of another region and a captain in its Marshal's look (before the offer). */
  parsed() {
    const men = this.parentQuest?.getFoe?.(this.band), captain = this.parentQuest?.getFoe?.(this.leader);
    if (!men || !captain || men.fortRecast) return;
    const rng = questRng(this.parentQuest, 'occupy'), home = fortHost().region?.()?.name ?? '';
    const pool = [...HIGH_ROCK_REGIONS, ...HAMMERFELL_REGIONS].filter((r) => r !== home);
    const region = pool[Math.floor(rng() * pool.length)];
    const redguard = HAMMERFELL_REGIONS.includes(region);
    recastFoe(men, soldierForRegion(region), region, 4 + Math.floor(rng() * 4));
    recastFoe(captain, marshalFor(region), `Captain ${fullName(redguard ? BANK_TYPES.Redguard : BANK_TYPES.Breton, GENDERS.Male)}`);
    men.fortRecast = true;
  }
  update() {
    const site = this.parentQuest.getPlace(this.place), men = this.parentQuest.getFoe(this.band), captain = this.parentQuest.getFoe(this.leader);
    if (!site || !men || !captain) return;
    if (men.killCount >= men.spawnCount && captain.killCount >= captain.spawnCount) { this.setComplete(); return; }
    // How many still hold the town, said when one of them falls (not saved: a reload says it again at the next kill).
    const left = Math.max(0, men.spawnCount - men.killCount) + Math.max(0, captain.spawnCount - captain.killCount);
    if (this.left != null && left > 0 && left < this.left) say(`${left} of the ${foeName(men)} soldiers left.`, 3);
    this.left = left;
    fortHost().occupy?.(mapPixelId(site.siteDetails?.mapId ?? 0), this.parentQuest, { band: men, leader: captain, region: foeName(men) });
  }
}

/** "fort routed _band_ and _leader_": every soldier of the band and its captain is dead. */
export class FortRouted extends FortAction {
  static typeName = 'FortRouted';
  static spec = /** @type {any} */ ([['band', 'aBand', 'sym'], ['leader', 'aLeader', 'sym']]);
  static re = new RegExp(`^\\s*fort routed (?<aBand>${NAME}) and (?<aLeader>${NAME})`);
  static trigger = true;
  checkTrigger() {
    const men = this.parentQuest.getFoe(this.band), captain = this.parentQuest.getFoe(this.leader);
    return !!men && !!captain && men.killCount >= men.spawnCount && captain.killCount >= captain.spawnCount;
  }
}

// --- FortConquest.cs --------------------------------------------------------------------------------------------------

/** Is the fort a town fort, or another region's settled holding, to its attacker (FortConquered.Arrive)? */
export function conquestIsWar(/** @type {number} */ fort, /** @type {number} */ day) {
  const h = holderOf(fort, day);
  return !!fortFacts(fort)?.town || (!!h && settled(h, day));
}

/**
 * "fort conquered _fort_": the player takes the fort for the region the quest was given in. At a raider fort the lord must
 * die; at a town fort (or another region's holding) its noble must yield or fall: war, not crime, at a cost in standing.
 */
export class FortConquered extends FortAction {
  static typeName = 'FortConquered';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static state = ['region', 'regionIndex', 'won'];
  static re = new RegExp(`^\\s*fort conquered (?<aPlace>${NAME})`);
  static trigger = true;
  constructor(/** @type {any} */ q) { super(q); this.region = ''; this.regionIndex = -1; this.won = false; }
  parsed() { const r = fortHost().region?.(); this.region = r?.name ?? ''; this.regionIndex = r?.index ?? -1; }
  checkTrigger(/** @type {any} */ caller) {
    if (this.won || caller?.getTriggerValue?.()) return true;
    setLive('conquest', this.parentQuest.uid, this);
    const fort = this.fort(this.place);
    if (!this.here(fort)) return false;
    const day = today(), town = conquestIsWar(fort, day);
    const r = fortHost().conquest?.(fort, this.parentQuest, { region: this.region, town, key: String(this.parentQuest.uid) });
    const done = town ? !!r?.done : lordSlain(fort);
    if (!done) return false;
    if (town) fortHost().warCost?.(fort, r?.yielded ? YIELD_COURT : KILL_COURT, r?.yielded ? YIELD_LEGAL : KILL_LEGAL);
    takeFort(fort, { region: this.region, regionIndex: this.regionIndex, takenDay: day, raider: !town, cleared: false });
    fortHost().holdsChanged?.(fort);
    say(`${fortFacts(fort)?.name ?? 'The fort'} is taken for ${this.region}!`, 5);
    this.won = true;
    return true;
  }
}

export const fortQuestActionTemplates = () => [
  new FortPlaceFoe(null), new FortOutlaw(null), new FortNickname(null), new FortFoeHead(null), new FortFoeHeadGiven(null),
  new FortFoeHeadTaken(null), new FortBallistasSilenced(null), new FortScouted(null), new FortPayGold(null),
  new FortLordSlain(null), new FortHeadGiven(null), new FortHeadTaken(null),
  new FortCleared(null), new FortRestock(null), new FortCacheTaken(null), new FortDispatchDelivered(null),
  new FortQuestCaptive(null), new FortRansom(null), new FortDeserter(null), new FortHide(null),
  new FortGateOpened(null), new FortSpy(null), new FortSpyOutcome(null), new FortOccupy(null), new FortRouted(null), new FortConquered(null),
];
