// BUNNYFALL: Forts of Daggerfall phase 4, the main quest's lines ("The Duke's Daughter", FODMQ01-05), ported from
// FortMainQuest.cs. As in fortQuestActions.js the quest's side lives here and the world's side (figures, the truce, the
// siege) goes through fortHost(). The sword is in fortRewards.js. Lady Karis's free conversation and her spells
// (KarenConversation.cs, LadyKarenMagic.cs) are not ported yet: she says the scripts' lines and fights as her kind.

import { Symbol as QuestSymbol } from '../../../systems/quest/symbol.js';
import { fortHost, heard, isListening, tryClick, nobleKey } from './fortQuestBus.js';
import { fortOfPlace } from './fortQuestActions.js';
import { BODIUS_PRICE, LOCKET_NAME, VOCCO_SWORD_NAME, textRows } from './fortQuestLaw.js';
import { setMainEnding } from './fortQuestSave.js';
import { makeSwordOfVocco } from './fortRewards.js';
import { ActionTemplate } from '../../../systems/quest/actions.js';

const NAME = '[a-zA-Z0-9_.-]+';
const GATES = `(?: after (?<after>${NAME}))?(?: until (?<until>${NAME}))?`;
const say = (/** @type {string} */ text, seconds = 3) => fortHost().say?.(text, seconds);
const box = (/** @type {string} */ text) => { const h = fortHost(); if (h.box) h.box(textRows(text).join('\n')); else h.say?.(text, 5); };
/** The player: the quest hook (a function, machine.js _buildHooks), else the fort host's. */
const playerOf = (/** @type {any} */ quest) => { const h = quest?.hooks?.playerEntity; return (typeof h === 'function' ? h() : h) ?? fortHost().player?.() ?? null; };

// --- Bodius's terms (stop 6): clicked while the quest waits on him ------------------------------------------------------
export const DEAL_KEY = 'bodius-deal';
let deal = /** @type {string | null} */ (null);
/** A click on Bodius Copper-Beard: a waiting "fort met bodius" first, then his terms. True when the quest took the click. */
export function bodiusClicked() {
  if (tryClick('bodius')) return true;
  if (!isListening(DEAL_KEY)) return false;
  const pick = fortHost().pick;
  const options = [`Pay ${BODIUS_PRICE} gold`, 'Collect his debt', 'Walk away'];
  if (pick) pick(options, (i) => { if (i === 0) chooseDeal('paid'); else if (i === 1) chooseDeal('hired'); });
  return true;
}
/** FortMainQuest.ChooseDeal: the price is paid at once (refused when the purse is short). */
export function chooseDeal(/** @type {'paid' | 'hired'} */ which, /** @type {any} */ hooks = fortHost().goldHooks?.()) {
  if (which === 'paid') {
    if ((hooks?.getGoldPieces?.() ?? 0) < BODIUS_PRICE) {
      box(`Bodius laughs in your face: "That is not ${BODIUS_PRICE} gold. Come back when you can count, or when you are rich."`);
      return false;
    }
    hooks?.deductGoldPieces?.(BODIUS_PRICE);
  }
  deal = which;
  return true;
}
export function resetMainQuestState() { deal = null; }

/** A line that can wait for another task ("after _task_") and stop once a later one is done ("until _task_"). */
class FortGated extends ActionTemplate {
  /** @type {Array<[string, string, 'sym' | 'str']>} */ static spec = [];
  /** @type {string[]} */ static state = [];
  /** @type {RegExp | null} */ static re = null;
  static trigger = true;
  constructor(/** @type {any} */ parentQuest) {
    super(parentQuest);
    const C = /** @type {typeof FortGated} */ (this.constructor);
    this.isTriggerCondition = C.trigger;
    this.after = null; this.until = null;
    for (const [f, , k] of C.spec) this[f] = k === 'sym' ? null : '';
  }
  get pattern() { return /** @type {typeof FortGated} */ (this.constructor).re; }
  get saveShape() {
    const C = /** @type {typeof FortGated} */ (this.constructor);
    return [['after', 'sym'], ['until', 'sym'], ...C.spec.map(([f, , k]) => (k === 'sym' ? [f, 'sym'] : [f])), ...C.state.map((f) => [f])];
  }
  createNew(/** @type {string} */ source, /** @type {any} */ parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const C = /** @type {any} */ (this.constructor);
    const a = new C(parentQuest), g = m.groups ?? {};
    for (const [f, grp, k] of C.spec) a[f] = k === 'sym' ? (g[grp] ? new QuestSymbol(g[grp]) : null) : (g[grp] ?? '');
    if (g.after) a.after = new QuestSymbol(g.after);
    if (g.until) a.until = new QuestSymbol(g.until);
    return a;
  }
  /** The after/until gates (FortGated.Open). */
  open() {
    if (this.after) { const t = this.parentQuest.getTask(this.after); if (!t?.getTriggerValue?.()) return false; }
    if (this.until) { const t = this.parentQuest.getTask(this.until); if (t?.getTriggerValue?.()) return false; }
    return true;
  }
  fort(/** @type {any} */ s) { return fortOfPlace(this.parentQuest, s); }
  here(/** @type {number} */ fort) { return fort !== 0 && !!fortHost().atFort?.(fort); }
}

/** The click key of a quest figure ("fort figure _person_ ..."). */
export const figureKey = (/** @type {any} */ quest, /** @type {string} */ person) => `figure:${quest?.uid}:${person}`;

/**
 * "fort met vocco|karis|bodius|noble|_figure_ [at _fort_] [holding locket] [after _task_] [until _task_]": the player clicked
 * that person (the click is taken from the talk menu while this waits).
 */
export class FortMet extends FortGated {
  static typeName = 'FortMet';
  static spec = /** @type {any} */ ([['who', 'who', 'str'], ['place', 'aPlace', 'sym'], ['thing', 'thing', 'str']]);
  static re = new RegExp(`^\\s*fort met (?<who>${NAME})(?: at (?<aPlace>${NAME}))?(?: holding (?<thing>[a-z]+))?${GATES}`);
  get key() {
    if (this.who === 'noble') return nobleKey(this.fort(this.place));
    return this.who.startsWith('_') ? figureKey(this.parentQuest, new QuestSymbol(this.who).name) : this.who;
  }
  checkTrigger(/** @type {any} */ caller) {
    if (caller?.getTriggerValue?.()) return true;
    if (!this.open()) return false;
    if (this.thing === 'locket' && !(playerOf(this.parentQuest)?.items ?? []).some((/** @type {any} */ i) => i?.name === LOCKET_NAME)) return false;
    return heard(this.key);
  }
}

/** "fort rename _symbol_ as Some Name": a quest item, person or foe gets a fixed name. */
export class FortRename extends ActionTemplate {
  static typeName = 'FortRename';
  constructor(/** @type {any} */ q) { super(q); this.target = null; this.name = ''; }
  get pattern() { return new RegExp(`^\\s*fort rename (?<target>${NAME}) as (?<name>.+)$`); }
  get saveShape() { return [['target', 'sym'], ['name']]; }
  createNew(/** @type {string} */ source, /** @type {any} */ q) {
    const m = this.test(source);
    if (!m) return null;
    const a = new FortRename(q);
    a.target = new QuestSymbol(m.groups?.target ?? '');
    a.name = String(m.groups?.name ?? '').trim();
    return a;
  }
  update() {
    const q = this.parentQuest, item = q.getItem(this.target), person = q.getPerson(this.target), foe = q.getFoe(this.target);
    const it = item?.daggerfallUnityItem;
    if (it) { it.name = this.name; if ('shortName' in it) it.shortName = this.name; }
    if (person) person.displayName = this.name;
    if (foe) { foe.displayName = this.name; foe.namePending = false; }
    this.setComplete();
  }
}

/** "fort begin quest FODMQnn": the next part of the main quest. */
export class FortBegin extends ActionTemplate {
  static typeName = 'FortBegin';
  constructor(/** @type {any} */ q) { super(q); this.name = ''; }
  get pattern() { return /^\s*fort begin quest (?<name>FODMQ\d\d)/; }
  get saveShape() { return [['name']]; }
  createNew(/** @type {string} */ source, /** @type {any} */ q) {
    const m = this.test(source);
    if (!m) return null;
    const a = new FortBegin(q);
    a.name = String(m.groups?.name ?? '');
    return a;
  }
  update() { fortHost().beginMainQuest?.(this.name); this.setComplete(); }
}

/**
 * "fort figure _person_ at _fort_ as orc|survivor": while the player is at the fort that person stands near its courtyard,
 * harmless and unhurtable, until the quest ends. Click to talk ("fort met _person_").
 */
export class FortFigure extends FortGated {
  static typeName = 'FortFigure';
  static spec = /** @type {any} */ ([['person', 'anNPC', 'sym'], ['place', 'aPlace', 'sym'], ['look', 'look', 'str']]);
  static re = new RegExp(`^\\s*fort figure (?<anNPC>${NAME}) at (?<aPlace>${NAME}) as (?<look>orc|survivor)`);
  static trigger = false;
  update() {
    const fort = this.fort(this.place);
    if (!this.here(fort)) return;
    const orc = this.look === 'orc', who = this.parentQuest.getPerson(this.person);
    fortHost().figure?.(fort, this.parentQuest, {
      key: figureKey(this.parentQuest, this.person?.name ?? ''), look: this.look, name: who?.displayName || (orc ? 'Old orc' : 'Survivor'),
      line: orc ? 'The old orc squints at you: "Speak, if you\'ve come to speak."' : '"Are they gone? The orcs - are they gone?" He will not stop shaking.',
    });
  }
  dispose() { fortHost().figureGone?.(figureKey(this.parentQuest, this.person?.name ?? '')); }
}

/** "fort truce at _fort_": while its task runs the fort's garrison holds its fire; striking any of them ends it for the visit. */
export class FortTruce extends FortGated {
  static typeName = 'FortTruce';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*fort truce at (?<aPlace>${NAME})`);
  static trigger = false;
  update() { const fort = this.fort(this.place); if (this.here(fort)) fortHost().truce?.(fort, this.parentQuest); }
}

/** "fort reached _fort_ [after _task_]": the player is at that fort. */
export class FortReached extends FortGated {
  static typeName = 'FortReached';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*fort reached (?<aPlace>${NAME})${GATES}`);
  checkTrigger(/** @type {any} */ caller) { return !!caller?.getTriggerValue?.() || (this.open() && this.here(this.fort(this.place))); }
}

/** "fort bodius deal paid|hired [after _task_] [until _task_]": the player paid Bodius's price or agreed to collect his debt. */
export class FortBodiusDeal extends FortGated {
  static typeName = 'FortBodiusDeal';
  static spec = /** @type {any} */ ([['deal', 'deal', 'str']]);
  static re = new RegExp(`^\\s*fort bodius deal (?<deal>paid|hired)${GATES}`);
  checkTrigger(/** @type {any} */ caller) {
    if (caller?.getTriggerValue?.()) return true;
    if (!this.open()) return false;
    heard(DEAL_KEY);
    if (deal !== this.deal) return false;
    deal = null;
    return true;
  }
}

/** "fort warlord slain at _fort_ [after _task_]": Bodius Copper-Beard is dead, and the player is in his fort. */
export class FortWarlordSlain extends FortGated {
  static typeName = 'FortWarlordSlain';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*fort warlord slain at (?<aPlace>${NAME})${GATES}`);
  checkTrigger(/** @type {any} */ caller) {
    if (caller?.getTriggerValue?.()) return true;
    const fort = this.fort(this.place);
    return this.open() && this.here(fort) && !!fortHost().warlordSlain?.(fort);
  }
}

/** "fort sacked _fort_ [after _task_]": on the first visit after the task everyone in the fort's garrison lies dead. */
export class FortSacked extends FortGated {
  static typeName = 'FortSacked';
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static state = ['sacked'];
  static re = new RegExp(`^\\s*fort sacked (?<aPlace>${NAME})${GATES}`);
  constructor(/** @type {any} */ q) { super(q); this.sacked = false; }
  checkTrigger(/** @type {any} */ caller) {
    if (this.sacked || caller?.getTriggerValue?.()) return true;
    const fort = this.fort(this.place);
    if (!this.open() || !this.here(fort)) return false;
    this.sacked = !!fortHost().sacked?.(fort, this.parentQuest);
    return this.sacked;
  }
}

/** "fort fallen lady with _item_ and _item_ at _fort_ [after _task_]": a dead woman lies in the courtyard with both items. */
export class FortFallenLady extends FortGated {
  static typeName = 'FortFallenLady';
  static spec = /** @type {any} */ ([['first', 'first', 'sym'], ['second', 'second', 'sym'], ['place', 'aPlace', 'sym']]);
  static re = new RegExp(`^\\s*fort fallen lady with (?<first>${NAME}) and (?<second>${NAME}) at (?<aPlace>${NAME})${GATES}`);
  checkTrigger(/** @type {any} */ caller) {
    if (caller?.getTriggerValue?.()) return true;
    if (!this.open()) return false;
    const a = this.parentQuest.getItem(this.first), b = this.parentQuest.getItem(this.second), items = playerOf(this.parentQuest)?.items ?? [];
    if (!a || !b) return false;
    const held = (/** @type {any} */ r) => items.includes(r.daggerfallUnityItem);
    if (held(a) && held(b)) return true;
    const fort = this.fort(this.place);
    if (this.here(fort)) fortHost().fallenLady?.(fort, this.parentQuest, [a, b].filter((r) => !held(r)).map((r) => r.daggerfallUnityItem));
    return false;
  }
}

/**
 * "fort siege at _fort_" (Vocco ending): Karis's warband storms the bridge while the Marshal of Kambria and Vocco's soldiers
 * stand with the player; true once every orc is dead and Karis has yielded. "fort storm at _fort_" (Karis ending): the gate
 * raised at night lets her orcs in and Vocco's soldiers turn on the player; true once Vocco has yielded.
 */
class FortBattle extends FortGated {
  static spec = /** @type {any} */ ([['place', 'aPlace', 'sym']]);
  static state = ['won'];
  /** @type {'siege' | 'storm'} */ static kind = 'siege';
  constructor(/** @type {any} */ q) { super(q); this.won = false; }
  checkTrigger(/** @type {any} */ caller) {
    if (this.won || caller?.getTriggerValue?.()) return true;
    const fort = this.fort(this.place);
    if (!this.open() || !this.here(fort)) return false;
    const C = /** @type {typeof FortBattle} */ (this.constructor);
    const r = fortHost().battle?.(fort, this.parentQuest, { kind: C.kind, key: `${C.kind}:${this.parentQuest.uid}` });
    this.won = !!r?.done;
    return this.won;
  }
}
export class FortSiege extends FortBattle {
  static typeName = 'FortSiege';
  static kind = /** @type {'siege'} */ ('siege');
  static re = new RegExp(`^\\s*fort siege at (?<aPlace>${NAME})${GATES}`);
}
export class FortStorm extends FortBattle {
  static typeName = 'FortStorm';
  static kind = /** @type {'storm'} */ ('storm');
  static re = new RegExp(`^\\s*fort storm at (?<aPlace>${NAME})${GATES}`);
}

/** "fort main ending vocco|karis": how the main quest ended (saved; it changes Fort Vocco and Fort Karis for good). */
export class FortMainEnding extends ActionTemplate {
  static typeName = 'FortMainEnding';
  constructor(/** @type {any} */ q) { super(q); this.ending = 0; }
  get pattern() { return /^\s*fort main ending (?<who>vocco|karis)/; }
  get saveShape() { return [['ending']]; }
  createNew(/** @type {string} */ source, /** @type {any} */ q) {
    const m = this.test(source);
    if (!m) return null;
    const a = new FortMainEnding(q);
    a.ending = m.groups?.who === 'vocco' ? 1 : 2;
    return a;
  }
  update() { setMainEnding(this.ending); fortHost().mainEnded?.(this.ending); this.setComplete(); }
}

/** "fort hand _item_ to pc": the quest item goes straight into the pack (no reward window). */
export class FortHandItem extends ActionTemplate {
  static typeName = 'FortHandItem';
  constructor(/** @type {any} */ q) { super(q); this.item = null; }
  get pattern() { return new RegExp(`^\\s*fort hand (?<anItem>${NAME}) to pc`); }
  get saveShape() { return [['item', 'sym']]; }
  createNew(/** @type {string} */ source, /** @type {any} */ q) {
    const m = this.test(source);
    if (!m) return null;
    const a = new FortHandItem(q);
    a.item = new QuestSymbol(m.groups?.anItem ?? '');
    return a;
  }
  update() {
    const it = this.parentQuest.getItem(this.item)?.daggerfallUnityItem;
    if (it) {
      if (this.parentQuest.hooks?.giveItemToPlayer) this.parentQuest.hooks.giveItemToPlayer(it, true);
      else playerOf(this.parentQuest)?.items?.unshift(it);
      say(`You receive ${it.name ?? 'an item'}.`);
    }
    this.setComplete();
  }
}

/** "fort dress _person_ as vocco soldier": the quest Person stands in a Vocco soldier's look wherever the NPC is placed. */
export class FortDress extends ActionTemplate {
  static typeName = 'FortDress';
  constructor(/** @type {any} */ q) { super(q); this.person = null; }
  get pattern() { return new RegExp(`^\\s*fort dress (?<anNPC>${NAME}) as vocco soldier`); }
  get saveShape() { return [['person', 'sym']]; }
  createNew(/** @type {string} */ source, /** @type {any} */ q) {
    const m = this.test(source);
    if (!m) return null;
    const a = new FortDress(q);
    a.person = new QuestSymbol(m.groups?.anNPC ?? '');
    return a;
  }
  update() {
    const who = this.parentQuest.getPerson(this.person);
    if (who) fortHost().dress?.(this.parentQuest, who);
  }
}

/** "fort reward sword of vocco": the Duke's reward in the Vocco ending (fortRewards.js). */
export class FortVoccoSword extends ActionTemplate {
  static typeName = 'FortVoccoSword';
  get pattern() { return /^\s*fort reward sword of vocco/; }
  createNew(/** @type {string} */ source, /** @type {any} */ q) { return this.test(source) ? new FortVoccoSword(q) : null; }
  update() {
    const sword = makeSwordOfVocco(playerOf(this.parentQuest));
    if (sword) {
      if (this.parentQuest.hooks?.giveItemToPlayer) this.parentQuest.hooks.giveItemToPlayer(sword, true);
      else playerOf(this.parentQuest)?.items?.unshift(sword);
      say(`You receive the ${VOCCO_SWORD_NAME}.`, 4);
    }
    this.setComplete();
  }
}

export const fortMainQuestActionTemplates = () => [
  new FortMet(null), new FortRename(null), new FortBegin(null), new FortFigure(null), new FortTruce(null), new FortReached(null),
  new FortBodiusDeal(null), new FortWarlordSlain(null), new FortSacked(null), new FortFallenLady(null), new FortSiege(null),
  new FortStorm(null), new FortMainEnding(null), new FortHandItem(null), new FortDress(null), new FortVoccoSword(null),
];
