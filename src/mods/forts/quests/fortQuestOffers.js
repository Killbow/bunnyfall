// BUNNYFALL: Forts of Daggerfall phase 4, how fort quests reach the player (FortQuests.OfferMarshal, FortQuestPools.cs,
// FortMainQuest's Begin, Rumour and PayAllowance). The Marshal's quests and Duke Vocco's are offered by name through the
// quest bridge (questBridge.offerNamedQuest) after the quest's place row is pointed at the fort chosen; the vanilla
// givers' twelve rows come from QuestList-FortsOfDaggerfall.txt, their forts from place rows refreshed whenever the player
// goes indoors, thinned so they do not crowd the boards (fortQuestLaw.js thinPool).

import { placesTable } from '../../../systems/quest/tables.js';
import { registerQuestList, setQuestPoolFilter } from '../../../systems/quest/questLists.js';
import { contentOn } from '../../contentOff.js';
import { fortPeopleOn } from '../people/fortInstall.js';
import { KARIS_ORC } from '../people/fortKinds.js';
import { fortHost, today } from './fortQuestBus.js';
import {
  fortFacts, fortFactsOfLocation, fortFactsOfKey, servedForts, pickFort, marshalKinds, thinPool, conquestTargets, isFortQuestName,
  QUEST_ROW, LORD_ROW, LAIR_ROW, CONJURER_ROW, TOWN_ROW, CITY_ROW, MQ, MQ_ROWS, MQ_NOBLE_ROW, allowanceGold, fortDistance,
} from './fortQuestLaw.js';
import { fortOfPlace, recastFoe, lordSlain } from './fortQuestActions.js';
import { fortQuestBook, mainEnding, holderOf } from './fortQuestSave.js';
import { Symbol as QuestSymbol } from '../../../systems/quest/symbol.js';

export const FORT_QUEST_LIST = 'FortsOfDaggerfall';
/** Fort quests run: the mod is on and so is its quest switch. */
export const fortQuestsOn = () => fortPeopleOn() && contentOn('quests.fortsofdaggerfall');

let installed = false;
/** The quest list and the pool thinning, once (questBridge.js, before the lists load). */
export function installFortQuests() {
  if (installed) return;
  installed = true;
  registerQuestList(FORT_QUEST_LIST, fortQuestsOn);
  setQuestPoolFilter((pool) => {
    if (!pool.some((q) => isFortQuestName(q?.name))) return pool;
    if (!fortQuestsOn()) return pool.filter((q) => !isFortQuestName(q?.name));
    const px = fortHost().pixel?.() ?? { x: -1e6, y: -1e6 };
    return thinPool(pool, rowFort, px, Math.random);
  });
}

// --- place rows ---------------------------------------------------------------------------------------------------------
/** Points a fixed place row at a fort (Table.setValue: the place is resolved while the quest is read). */
export function setRow(/** @type {string} */ row, /** @type {number} */ mapId) {
  const f = fortFacts(mapId) ?? fortFactsOfLocation(mapId);
  if (!f) return false;
  const t = placesTable();
  if (t.hasValue(row)) t.setValue('p1', row, String(f.locationId));
  else t.addIntoTable([`${row}, ${f.locationId}, 0, 0`]);
  return true;
}
/** The fort a place row names now, or 0. */
export function rowFort(/** @type {string} */ row) {
  try { return fortFactsOfLocation(Number(placesTable().getValue('p1', row)))?.mapId ?? 0; } catch { return 0; }
}

/** The forts named by running fort quests (FortQuests.Taken). */
export function takenForts(/** @type {any} */ machine) {
  const out = new Set();
  for (const q of machine?.quests?.values?.() ?? []) {
    if (!isFortQuestName(q?.questName) || q.questComplete || q.questTombstoned) continue;
    const id = fortOfPlace(q, new QuestSymbol('_fort_'));
    if (id) out.add(id);
  }
  return out;
}
/** A quest names some fort among its places (a fort-less quest's "remote hamlet" can be a town fort: read it again). */
export const namesFort = (/** @type {any} */ quest) =>
  [...(quest?.resources?.values?.() ?? [])].some((r) => r?.isPlace && r.siteDetails?.mapId && fortFacts(r.siteDetails.mapId));

/**
 * FortQuestPools.Refresh: one fort per kind near the player, not the fort he stands in, not one a running quest names.
 * Run when the player goes indoors, where the givers wait.
 */
export function refreshPoolRows(/** @type {any} */ machine, rng = Math.random) {
  if (!fortQuestsOn()) return;
  const h = fortHost(), region = h.region?.()?.name ?? '', px = h.pixel?.() ?? { x: 0, y: 0 }, day = today();
  const here = servedForts().find((f) => f.px === px.x && f.py === px.y)?.mapId ?? 0;
  const taken = takenForts(machine);
  const of = (/** @type {(f: any) => boolean} */ fit) => servedForts().filter((f) => fit(f) && f.mapId !== here).map((f) => f.mapId);
  const set = (/** @type {string} */ row, /** @type {number} */ fort) => { if (fort) setRow(row, fort); };
  set(LORD_ROW, pickFort(of((f) => f.lord && !lordSlain(f.mapId)), region, px, rng, taken));
  set(LAIR_ROW, pickFort(of((f) => f.lair), region, px, rng, taken));
  set(CONJURER_ROW, pickFort(of((f) => f.conjurer), region, px, rng, taken));
  set(TOWN_ROW, pickFort(of((f) => f.town), region, px, rng, taken));
  const city = of((f) => f.city && !holderOf(f.mapId, day)).sort((a, b) => fortDistance(a, px) - fortDistance(b, px))[0] ?? 0;
  set(CITY_ROW, city);
}

// --- the Marshal ------------------------------------------------------------------------------------------------------
/**
 * FortQuests.OfferMarshal: the Marshal's quest kinds in a random order; the first that can be given here is offered.
 * Returns the offer step, or null when he has no work.
 * `name`: the Marshal's own name, given to the quest's questor so the journal and the letters say who sent the player.
 * @param {{ questBridge: any, factionId: number, rng?: () => number, spyGuards?: boolean, name?: string }} o
 */
export function offerMarshal({ questBridge, factionId, rng = Math.random, spyGuards = false, name = '' }) {
  if (!questBridge?.offerNamedQuest) return null;
  const h = fortHost(), region = h.region?.()?.name ?? '', px = h.pixel?.() ?? { x: 0, y: 0 }, day = today();
  const living = servedForts().filter((f) => f.lord && !lordSlain(f.mapId)).map((f) => f.mapId);
  const conquest = conquestTargets(region, (id) => holderOf(id, day), lordSlain, day);
  const taken = takenForts(questBridge.machine);
  for (const kind of marshalKinds({ living, conquest, spyGuards }, rng)) {
    if (kind.fitting === 'never') continue;
    const fort = kind.fitting === 'none' ? -1 : pickFort(kind.fitting, region, px, rng, taken);
    if (!fort) continue;
    if (fort > 0) setRow(QUEST_ROW, fort);
    let step = null;
    try { step = questBridge.offerNamedQuest(kind.name, factionId, fort > 0 ? null : (/** @type {any} */ q) => !namesFort(q)); } catch (e) {
      console.warn(`[forts] ${kind.name} not offered: ${/** @type {any} */ (e)?.message ?? e}`);
    }
    if (step?.kind === 'offer') { nameQuestor(questBridge.offerFlow?.offeredQuest, name); return step; }
  }
  return null;
}
/** The offered quest's questor takes a fixed name (the Marshal's, Duke Vocco's) before the quest starts. */
export function nameQuestor(/** @type {any} */ quest, /** @type {string} */ name) {
  if (!quest || !name) return;
  for (const r of quest.resources?.values?.() ?? []) if (r?.isPerson && r.isQuestor) r.displayName = name;
}

// --- the main quest ---------------------------------------------------------------------------------------------------
export function setMainRows() {
  for (const [row, key] of Object.entries(MQ_ROWS)) { const f = fortFactsOfKey(key); if (f) setRow(row, f.mapId); }
}
/** FortMainQuest.Running. */
export const mainQuestRunning = (/** @type {any} */ machine) =>
  [...(machine?.quests?.values?.() ?? [])].some((q) => /^FODMQ/.test(q?.questName ?? '') && !q.questComplete && !q.questTombstoned);

/** FortMainQuest.PickNoble: a town fort's noble in the western half of them (nearer Fort Bodius). */
export function pickNoble(rng = Math.random) {
  const towns = servedForts().filter((f) => f.town).sort((a, b) => a.px - b.px);
  const west = towns.slice(0, Math.max(1, Math.ceil(towns.length / 2)));
  return west[Math.floor(rng() * west.length)]?.mapId ?? 0;
}

/** FortMainQuest.Begin: the next part, its rows set first; part 3's ambush wears Karis's orc look. */
export function beginMainQuest(/** @type {any} */ machine, /** @type {string} */ name, rng = Math.random) {
  if (!machine) return null;
  setMainRows();
  if (name === MQ.Part2) setRow(MQ_NOBLE_ROW, pickNoble(rng));
  let quest = null;
  try { quest = machine.scheduleQuestByName(name, 0); } catch (e) { console.warn(`[forts] main quest part ${name} did not start: ${/** @type {any} */ (e)?.message ?? e}`); }
  if (quest && name === MQ.Part3) recastFoe(quest.getFoe?.(new QuestSymbol('_korcs_')), KARIS_ORC, 'Orc of the Gold K', 3);
  return quest;
}

/** Duke Vocco's Get Quest: the main quest once. Returns { step } to offer, or { say } when he only answers. */
export function voccoOffer(/** @type {any} */ questBridge) {
  const ending = mainEnding();
  if (ending === 1) return { say: '"My daughter is home, and she complains about everything. The gods be thanked. I have no other work for you."' };
  if (ending === 2) return { say: '"Work? I am a prisoner in my own tower, thanks to you. Get out."' };
  if (mainQuestRunning(questBridge?.machine)) return { say: '"You have your task. Find my daughter."' };
  setMainRows();
  const step = questBridge?.offerNamedQuest?.(MQ.Part1, 0) ?? null;   // no faction: none loses standing when a part ends
  if (step?.kind === 'offer') nameQuestor(questBridge.offerFlow?.offeredQuest, 'Duke Vocco');
  return step?.kind === 'offer' ? { step } : { say: '"I have nothing for you."' };
}

/** FortMainQuest.Rumour: the first tavern of Kambria tells of the Duke's missing daughter and marks Fort Vocco. */
export function mainRumour(/** @type {{ machine: any, tavern: boolean }} */ o) {
  const book = fortQuestBook(), h = fortHost();
  if (!fortQuestsOn() || book.mainRumour || mainEnding() !== 0 || !o.tavern || h.region?.()?.name !== 'Kambria' || mainQuestRunning(o.machine)) return false;
  book.mainRumour = true;
  const vocco = fortFactsOfKey(MQ_ROWS.FodMqVocco);
  if (vocco) h.revealFort?.(vocco.mapId);
  h.box?.('Over their ale the locals talk of one thing: Duke Vocco of Fort Vocco seeks his missing daughter, Ashley, taken on the road with all her escort. The Duke pays well for news.\n\n(Fort Vocco is marked on your map.)');
  return true;
}

/** FortMainQuest.PayAllowance: the Karis ending's weekly purse (the first a week after the ending). */
export function payAllowance(/** @type {{ day: number, level: number, male: boolean, addGold: (n: number) => void }} */ o) {
  const book = fortQuestBook();
  if (mainEnding() !== 2) return 0;
  if (!book.allowanceDay) { book.allowanceDay = o.day; return 0; }
  if (o.day - book.allowanceDay < 7) return 0;
  book.allowanceDay = o.day;
  const gold = allowanceGold(o.level);
  o.addGold(gold);
  fortHost().box?.(`A courier in a pink tabard with a gold K finds you and hands over a heavy purse: ${gold} gold, your share of the week's plunder.\n\n"From Lady Karis, to her ${o.male ? 'male courtesan' : 'business partner'}. She says do not spend it all on ugly boots."`);
  return gold;
}
