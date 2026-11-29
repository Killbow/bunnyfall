// The question and answer half of the classic talk manager: question text, answer dispatch, where-is, and
// key-subject hints.

import { cromwarkSettlementRemoved } from '../world/wild/cromwarkSettlements.js';
import {
  ANSWERS_TO_DIRECTIONS, ANSWERS_TO_NON_DIRECTIONS, KNOWLEDGE_MODIFIERS,
  CHANCE_TO_REVEAL_LOCATION_ON_MAP, DIRECTION_TEXT_ID, MAP_REVEAL_TEXT_ID,
} from './talkTopics.js';
import { QUESTION_TYPE, NPC_KNOWLEDGE, BUILDING_HINT_TYPE, FACTIONS_AND_BUILDINGS } from './topicTree.js';
import { lettersOnMap } from '../travel/portPlaces.js';
import { randomRangeInclusive, srand } from '../formats/dfRandom.js';
import { stringHash } from '../formats/netRuntime.js';
import { localizedStrings, getLocalizedLocationName, getLocalizedRegionName } from '../ui/textManager.js';

export const QUESTION_RECORDS = Object.freeze({
  news: 7231,
  tellMeAbout: 7212,
  whereIs: 7225,
});

export const WORK_RECORDS = Object.freeze({ noWork: 8078, tier0: 8075, tier1: 8076, tier2: 8077 });

export const WORK_STRING_RECORD = 7211;
export const PC_GREETING_RECORD = 7215;
export const PC_FOLLOWUP_RECORD = 7218;
export const PC_STRANGER_RECORD = 7221;

export const ORGANIZATION_INFO_BASE = 860;
export const organizationInfoRecord = (index) => ORGANIZATION_INFO_BASE + (index > 7 ? index + 1 : index);

export const REGIONAL_FOUND_RECORD = 10;
export const REGIONAL_NOT_FOUND_RECORD = 11;

export const REGIONAL_LOOKUP_INDEXES = Object.freeze([
  0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d, 0x0d,
  0x19, 0x1a, 0x1b, 0x1d, 0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23,
  0x24, 0x27,
  0x00, 0x0b, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x0a, 0x0c,
]);

export function getClassicQuestionIndex(questionType) {
  switch (questionType) {
    case QUESTION_TYPE.LocalBuilding:
    case QUESTION_TYPE.Regional:
      return 0;
    case QUESTION_TYPE.Person:
      return 1;
    case QUESTION_TYPE.Thing:
      return 2;
    case QUESTION_TYPE.Work:
      return 3;
    case QUESTION_TYPE.QuestLocation:
    case QUESTION_TYPE.OrganizationInfo:
      return 4;
    case QUESTION_TYPE.QuestPerson:
      return 5;
    case QUESTION_TYPE.QuestItem:
      return 6;
    default:
      return 2;
  }
}

// The classic location key is three flag bytes (temples, stores, guilds), and `((flags << n) & 0xff) >> 7`
// reads bit 7 - n as the classic shift does.
const bitAt = (flags, shiftLeft) => (((flags << shiftLeft) & 0xff) >> 7);

export function checkLocationKeyForRegionalBuilding(key, index, faction) {
  const templeFlags = key & 0xff;
  const storeFlags = (key >> 8) & 0xff;
  const guildFlags = (key >> 16) & 0xff;
  if (index > 0x27) return 0;
  switch (index) {
    case 0: return storeFlags & 1;
    case 3: return bitAt(storeFlags, 6);
    case 4: return bitAt(storeFlags, 5);
    case 5: return bitAt(storeFlags, 4);
    case 6: return bitAt(storeFlags, 3);
    case 7: return bitAt(storeFlags, 2);
    case 8: return bitAt(storeFlags, 1);
    case 0xa: return storeFlags >> 7;
    case 0xb: return guildFlags & 1;
    case 0xc: return bitAt(guildFlags, 1);
    case 0xd:
      switch (faction) {
        case 21: return bitAt(templeFlags, 6);
        case 22: return templeFlags >> 7;
        case 24: return bitAt(templeFlags, 2);
        case 26: return templeFlags & 1;
        case 27: return bitAt(templeFlags, 4);
        case 29: return bitAt(templeFlags, 5);
        case 33: return bitAt(templeFlags, 1);
        case 35: return bitAt(templeFlags, 3);
        default: return 0;
      }
    case 0x19: case 0x1a: case 0x1b: case 0x1d: case 0x1e:
    case 0x1f: case 0x20: case 0x21: case 0x22: case 0x23:
      return bitAt(guildFlags, 6);
    case 0x24: return bitAt(guildFlags, 5);
    case 0x27: return bitAt(guildFlags, 2);
    default: return 0;
  }
}


export const SPECIAL_DUNGEON_TEXT_ID = Object.freeze({
  Daggerfall: 475, Wayrest: 476, Sentinel: 477,
});
export function specialDungeonName(regionName, locationName, textLine = () => null) {
  let name = locationName ?? '';
  if (regionName === locationName && SPECIAL_DUNGEON_TEXT_ID[regionName] != null) {
    name = textLine(SPECIAL_DUNGEON_TEXT_ID[regionName]) ?? name;
  }
  // The records read "Castle Daggerfall." and the answer adds its own full stop, so the trailing period is trimmed.
  return String(name).replace(/\.+$/, '');
}

export const TALK_STRINGS = localizedStrings({
  WhereAmI: 'Where am I?',
  AnswerTextWhereAmI: 'You are in {0} in {1}.',
  YouAreInSameBuilding: 'You have found {0}. You are in it.',
  // Row 396 is stored YAML-quoted in the source asset, so its quotes are not part of the string.
  NpcInSameBuilding: '{0} is around here in {1}.',
  Sir: 'Sir',
  "Ma'am": "Ma'am",
  toBeReplacedStringRegional: 'Any',
  replacementStringRegional: 'any',
  resolvingError: '...never mind...',
  residence: 'Residence',
  // The four pronoun pairs resolve for %g..%g4 from the potential questor's gender, not the talk partner's.
  pronounHe: 'he', pronounShe: 'she',
  pronounHim: 'him', pronounHer: 'her',
  pronounHis: 'his', pronounHer2: 'her',
  pronounHis2: 'his', pronounHers: 'hers',
  oldLeaderFate0: 'died of heart failure',
  oldLeaderFate1: 'fell and struck his head',
  oldLeaderFate2: 'died of the plague',
  oldLeaderFate3: 'stepped down under pressure',
  oldLeaderFate4: 'was overthrown',
  oldLeaderFate5: 'was found murdered in his bed',
});

export class AnswerPipeline {
  constructor(deps = {}) {
    this.deps = deps;
    this.currentQuestionListItem = null;
    this.currentKeySubject = '';
    this.currentKeySubjectType = 'Unset';
    this.currentKeySubjectBuildingKey = -1;
    this.numQuestionsAsked = 0;
    this.questionOpeningText = '';
    this.markLocationOnMap = false;
    this.locationOfRegionalBuilding = '';
    this.reactionToPlayer012 = 0;
    this.lastToneIndex = -1;
    // Without an npcSession seam this holds the tell-me-about counter, so the headless gate can still close
    // after the first successful answer.
    this.defaultSession = { socialGroup: 0, isSpyMaster: false, numAnswersGivenTellMeAboutOrRumors: 0 };
    this.greetingNameNPC = '';
  }

  // The reaction tier is recomputed only when the tone changed since the last question, and the recompute
  // stamps lastToneIndex.
  _refreshReactionTier(questionType) {
    const toneIndex = this.deps.toneIndex?.() ?? -1;
    if (this.lastToneIndex === toneIndex) return;
    const tier = this.deps.reactionTier?.(questionType, this._session().socialGroup);
    if (tier == null) return;
    this.reactionToPlayer012 = tier;
    this.lastToneIndex = toneIndex;
  }

  startNewConversation() {
    this.numQuestionsAsked = 0;
    this.questionOpeningText = '';
    this.currentQuestionListItem = null;
  }

  // resetToneSession is separate from startNewConversation: the tone reset runs on the click, the question reset
  // when a conversation starts.
  resetToneSession() { this.lastToneIndex = -1; }

  _rolls() { return this.deps.rolls ?? Math.random; }
  _record(id) { return this.deps.expandRandomTextRecord?.(id) ?? ''; }
  _text(key) { return this.deps.localizedText?.(key) ?? ''; }
  _session() { return this.deps.npcSession?.() ?? this.defaultSession; }
  _knowsEverything() { return this.deps.npcsKnowEverything?.() ?? false; }

  getQuestionText(listItem, toneIndex = 1) {
    this.currentKeySubject = listItem.caption;
    this.currentQuestionListItem = listItem;
    switch (listItem.questionType) {
      case QUESTION_TYPE.News:
        return this._record(QUESTION_RECORDS.news + toneIndex);
      case QUESTION_TYPE.WhereAmI:
        return this._text('WhereAmI');
      case QUESTION_TYPE.OrganizationInfo:
        this.currentKeySubjectType = 'Organization';
        return this._record(QUESTION_RECORDS.tellMeAbout + toneIndex);
      case QUESTION_TYPE.LocalBuilding:
        this.currentKeySubjectType = 'Building';
        this.currentKeySubjectBuildingKey = listItem.buildingKey;
        return this._record(QUESTION_RECORDS.whereIs + toneIndex);
      case QUESTION_TYPE.Person:
        this.currentKeySubjectType = 'Person';
        return this._record(QUESTION_RECORDS.whereIs + toneIndex);
      case QUESTION_TYPE.Thing:
        return 'Not implemented';
      case QUESTION_TYPE.Regional:
        this.currentKeySubjectType = 'Building';
        this.currentKeySubject = this.currentKeySubject.replace(this._text('toBeReplacedStringRegional'), this._text('replacementStringRegional'));
        return this._record(QUESTION_RECORDS.whereIs + toneIndex);
      case QUESTION_TYPE.QuestLocation:
      case QUESTION_TYPE.QuestPerson:
      case QUESTION_TYPE.QuestItem:
        this.currentKeySubjectType = 'QuestTopic';
        return this._record(QUESTION_RECORDS.tellMeAbout + toneIndex);
      case QUESTION_TYPE.Work:
        this.currentKeySubjectType = 'Work';
        return this._record(QUESTION_RECORDS.tellMeAbout + toneIndex);
      default:
        return '';
    }
  }

  // greetingNameNPC is set before the greeting record expands and cleared right after. Set late, the greeting draws
  // a random name. Left set, later expansions inherit this NPC.
  getPCGreetingOrFollowUpText(toneIndex = 1, reactionToPlayer = 0, nameNPC = '') {
    if (this.numQuestionsAsked === 0) {
      this.greetingNameNPC = reactionToPlayer <= 0 ? this._record(PC_STRANGER_RECORD + toneIndex) : nameNPC;
      this.questionOpeningText = this._record(PC_GREETING_RECORD + toneIndex);
      this.greetingNameNPC = '';
    } else {
      this.questionOpeningText = this._record(PC_FOLLOWUP_RECORD + toneIndex);
    }
    return this.questionOpeningText;
  }

  getWorkString() { return this._record(WORK_STRING_RECORD); }

  getOrganizationInfo(listItem) { return this._record(organizationInfoRecord(listItem.index)); }

  getHonoric(gender) { return gender === 'male' ? this._text('Sir') : this._text("Ma'am"); }
  getOldLeaderFateString(index) { return this._text(`oldLeaderFate${index}`); }

  getNPCKnowledgeAboutItem(listItem, npcSeed = 0) {
    const tree = this.deps.tree;
    const session = this._session();
    if (tree && !tree.checkNPCcanKnowAboutTellMeAboutTopic(listItem)) return NPC_KNOWLEDGE.DoesNotKnowAboutItem;
    if ((tree && tree.checkNPCisInSameBuildingAsTopic(listItem)) || session.isSpyMaster || this._knowsEverything()) {
      return NPC_KNOWLEDGE.KnowsAboutItem;
    }
    // An NPC of an organization knows about it, which fixes a classic gap.
    if (listItem.questionType === QUESTION_TYPE.OrganizationInfo
      && (this.deps.isFaction2RelatedToFaction1?.(session.factionData?.id ?? 0, listItem.factionID) ?? false)) {
      return NPC_KNOWLEDGE.KnowsAboutItem;
    }
    // An NPC who cannot place the building cannot place the person inside it, which fixes a classic gap.
    if (listItem.questionType === QUESTION_TYPE.Person && this.currentKeySubjectBuildingKey !== -1 && tree) {
      for (const group of tree.listTopicLocation) {
        const buildingListItem = (group.listChildItems ?? []).find((x) => x.buildingKey === this.currentKeySubjectBuildingKey);
        if (buildingListItem) {
          if (buildingListItem.npcKnowledgeAboutItem === NPC_KNOWLEDGE.NotSet) {
            buildingListItem.npcKnowledgeAboutItem = this.getNPCKnowledgeAboutItem(buildingListItem, npcSeed);
          }
          if (buildingListItem.npcKnowledgeAboutItem === NPC_KNOWLEDGE.DoesNotKnowAboutItem) return NPC_KNOWLEDGE.DoesNotKnowAboutItem;
          break;
        }
      }
    }
    // The roll is stable per NPC and topic: the NPC identity plus the building key, else the resource key's hash,
    // else the caption's.
    let seed = npcSeed >>> 0;
    if (listItem.buildingKey !== -1) seed = (seed + (listItem.buildingKey >>> 0)) >>> 0;
    else if (listItem.key !== '') seed = (seed + (stringHash(listItem.key) >>> 0)) >>> 0;
    else seed = (seed + (stringHash(listItem.caption) >>> 0)) >>> 0;
    srand(seed);
    const classicQuestionIndex = getClassicQuestionIndex(listItem.questionType);
    const rollToBeat = KNOWLEDGE_MODIFIERS[classicQuestionIndex * 5 + session.socialGroup] + 10;
    return randomRangeInclusive(1, 20) <= rollToBeat ? NPC_KNOWLEDGE.KnowsAboutItem : NPC_KNOWLEDGE.DoesNotKnowAboutItem;
  }

  getAnswerText(listItem, { npcSeed = 0, workAvailable = false } = {}) {
    this._refreshReactionTier(listItem.questionType);
    this.currentQuestionListItem = listItem;
    let answer = '';
    switch (listItem.questionType) {
      case QUESTION_TYPE.News:
        answer = this.deps.getNewsOrRumors?.(this._session()) ?? '';
        break;
      case QUESTION_TYPE.WhereAmI:
        answer = this.getAnswerWhereAmI();
        break;
      case QUESTION_TYPE.LocalBuilding:
      case QUESTION_TYPE.Person:
      case QUESTION_TYPE.Thing:
        answer = this.getAnswerWhereIs(listItem, npcSeed);
        break;
      case QUESTION_TYPE.Regional:
        answer = this.getAnswerWhereIsRegionalBuilding(listItem);
        break;
      case QUESTION_TYPE.OrganizationInfo:
      case QUESTION_TYPE.QuestLocation:
      case QUESTION_TYPE.QuestPerson:
      case QUESTION_TYPE.QuestItem:
        answer = this.getAnswerTellMeAboutTopic(listItem, npcSeed);
        break;
      case QUESTION_TYPE.Work:
        if (!workAvailable) { answer = this._record(WORK_RECORDS.noWork); break; }
        if (this.reactionToPlayer012 === 0) { answer = this._record(WORK_RECORDS.tier0); break; }
        if (this.reactionToPlayer012 === 1) answer = this._record(WORK_RECORDS.tier1);
        else if (this.reactionToPlayer012 === 2) answer = this._record(WORK_RECORDS.tier2);
        this.deps.setRandomQuestor?.();
        break;
      default:
        break;
    }
    this.numQuestionsAsked++;
    this.questionOpeningText = '';
    return answer;
  }

  getAnswerTellMeAboutTopic(listItem, npcSeed = 0) {
    const session = this._session();
    if (listItem.npcKnowledgeAboutItem === NPC_KNOWLEDGE.NotSet) {
      listItem.npcKnowledgeAboutItem = this.getNPCKnowledgeAboutItem(listItem, npcSeed);
    }
    const gateClosed = session.numAnswersGivenTellMeAboutOrRumors >= 1
      && !(this.deps.tree?.checkNPCisInSameBuildingAsTopic(listItem) ?? false)
      && !session.isSpyMaster && !this._knowsEverything();
    if (listItem.npcKnowledgeAboutItem === NPC_KNOWLEDGE.DoesNotKnowAboutItem || gateClosed) {
      return this._record(ANSWERS_TO_NON_DIRECTIONS[3 * session.socialGroup + this.reactionToPlayer012]);
    }
    session.numAnswersGivenTellMeAboutOrRumors++;
    return this._record(ANSWERS_TO_NON_DIRECTIONS[15 + 3 * session.socialGroup + this.reactionToPlayer012]);
  }

  // The doesn't-know arm checks NPCsKnowEverything but not isSpyMaster, unlike the tell-me-about arm.
  getAnswerWhereIs(listItem, npcSeed = 0) {
    const session = this._session();
    if (listItem.npcKnowledgeAboutItem === NPC_KNOWLEDGE.NotSet) {
      listItem.npcKnowledgeAboutItem = this.getNPCKnowledgeAboutItem(listItem, npcSeed);
    }
    if (listItem.npcKnowledgeAboutItem === NPC_KNOWLEDGE.DoesNotKnowAboutItem && !this._knowsEverything()) {
      return this._record(ANSWERS_TO_DIRECTIONS[3 * session.socialGroup + this.reactionToPlayer012]);
    }
    if (listItem.questionType === QUESTION_TYPE.LocalBuilding && listItem.npcInSameBuildingAsTopic) {
      return format(this._text('YouAreInSameBuilding'), listItem.caption);
    }
    if (listItem.questionType === QUESTION_TYPE.Person && listItem.npcInSameBuildingAsTopic) {
      const building = this.deps.tree?.getBuildingInfoCurrentBuildingOrPalace();
      if (building && building.name !== '') return format(this._text('NpcInSameBuilding'), listItem.caption, building.name);
      return this._text('resolvingError');
    }
    return this._record(ANSWERS_TO_DIRECTIONS[15 + 3 * session.socialGroup + this.reactionToPlayer012]);
  }

  getAnswerWhereAmI() {
    const tmpl = this._text('AnswerTextWhereAmI');
    if (this.deps.isPlayerInside?.() ?? false) {
      const buildingKey = this.deps.currentExteriorDoorBuildingKey?.() ?? null;
      if (buildingKey != null) {
        const discovered = this.deps.getAnyBuilding?.(buildingKey) ?? null;
        if (discovered) return format(tmpl, discovered.displayName, this._shownLocationName());
        const currentBuilding = (this.deps.tree?.listBuildings ?? []).find((x) => x.buildingKey === buildingKey);
        return format(tmpl, currentBuilding?.name ?? '', this._shownLocationName());
      }
      if ((this.deps.isPlayerInsideCastle?.() ?? false) || (this.deps.isPlayerInsideDungeon?.() ?? false)) {
        return format(tmpl, this.deps.specialDungeonName?.() ?? '', this.deps.dungeonRegionName?.() ?? '');
      }
    } else {
      return format(tmpl, this._shownLocationName(), this._shownRegionName());
    }
    return this._text('resolvingError');
  }

  _shownLocationName() {
    const name = this.deps.currentLocationName?.() ?? '';
    const region = this.deps.currentRegion?.() ?? null;
    const index = region?.mapNameLookup?.get?.(name);
    return getLocalizedLocationName(index == null ? undefined : region.mapTable?.[index]?.mapId, name);
  }

  _shownRegionName() {
    const canonical = () => this.deps.currentRegionName?.() ?? '';
    const index = this.deps.currentRegionIndex?.();
    return Number.isInteger(index) ? getLocalizedRegionName(index, canonical) : canonical();
  }

  getAnswerWhereIsRegionalBuilding(listItem) {
    return this.getRegionalLocationCityName(listItem)
      ? this._record(REGIONAL_FOUND_RECORD)
      : this._record(REGIONAL_NOT_FOUND_RECORD);
  }

  getRegionalLocationCityName(listItem) {
    const location = this.getLocationWithRegionalBuilding(REGIONAL_LOOKUP_INDEXES[listItem.index], FACTIONS_AND_BUILDINGS[listItem.index]);
    if (location) {
      const mapId = location.mapTableData?.mapId;
      this.locationOfRegionalBuilding = this.deps.localizedLocationName?.(mapId, location.name) ?? getLocalizedLocationName(mapId, location.name);
      return true;
    }
    return false;
  }

  getLocationWithRegionalBuilding(index, faction) {
    const region = this.deps.currentRegion?.() ?? null;
    if (!region) return null;
    let count = 0;
    for (let i = 0; i < region.locationCount; i++) {
      if (cromwarkSettlementRemoved(region.mapTable[i].mapId)) continue;
      count += checkLocationKeyForRegionalBuilding(region.mapTable[i].key, index, faction);
    }
    if (count <= 0) return null;
    let locationToChoose = Math.floor(this._rolls()() * count) + 1;
    for (let i = 0; i < region.locationCount; i++) {
      if (cromwarkSettlementRemoved(region.mapTable[i].mapId)) continue;
      locationToChoose -= checkLocationKeyForRegionalBuilding(region.mapTable[i].key, index, faction);
      if (locationToChoose === 0) {
        return this.deps.getLocation?.(this.deps.currentRegionIndex?.() ?? -1, i) ?? null;
      }
    }
    return null;
  }

  // A roll above the 0.35 chance, or being indoors, takes the direction arm.
  getKeySubjectBuildingDirection() {
    this.markLocationOnMap = false;
    return this._record(DIRECTION_TEXT_ID);
  }

  getKeySubjectBuildingOnMap() {
    this.markLocationOnMap = true;
    const answer = this._record(MAP_REVEAL_TEXT_ID);
    this.markLocationOnMap = false;
    return answer;
  }

  getKeySubjectBuildingHint() {
    const randomFloat = this._rolls()();
    if (this.deps.isPlayerInside?.() ?? false) return this.getKeySubjectBuildingDirection();
    if (!lettersOnMap(this.currentKeySubjectBuildingKey)) return this.getKeySubjectBuildingDirection();
    // A quest's own building is always marked outdoors by an NPC who knows it. Every other building keeps the
    // classic roll.
    const questRow = !!this._resourceInfo(this.currentQuestionListItem ?? { questID: 0, key: '' });
    if (randomFloat > CHANCE_TO_REVEAL_LOCATION_ON_MAP && !questRow) return this.getKeySubjectBuildingDirection();
    return this.getKeySubjectBuildingOnMap();
  }

  getKeySubjectPersonHint() {
    const item = this.currentQuestionListItem;
    let key = item.key;
    if (item.key !== '') key = item.key;
    const backupKeySubject = this.currentKeySubject;
    this.currentKeySubject = '';
    const person = this.deps.tree.getPersonResource(item.questID, key);
    let buildingKey;
    if (person.isQuestor) {
      buildingKey = this.deps.tree.getPersonBuildingKey(person);
    } else {
      const siteDetails = this.deps.tree.getPersonSiteDetails(person);
      buildingKey = siteDetails.buildingKey;
      this.currentKeySubject = siteDetails.buildingName;
    }
    if (!this.currentKeySubject || this.currentKeySubject === this._text('residence')) {
      this.currentKeySubject = person.homeBuildingName;
    }
    this.currentKeySubjectBuildingKey = buildingKey;
    this.markLocationOnMap = true;
    const answer = this.getKeySubjectBuildingHint();
    this.markLocationOnMap = false;
    this.currentKeySubject = backupKeySubject;
    return answer;
  }

  getDialogHint(listItem) {
    const info = this._resourceInfo(listItem);
    if (info) return this._answerFromTokensArray(listItem.questID, info.anyInfoAnswers);
    return this._text('resolvingError');
  }

  getDialogHint2(listItem) {
    const info = this._resourceInfo(listItem);
    if (!info) return this._text('resolvingError');
    let answers = this._session().isSpyMaster ? info.anyInfoAnswers : info.rumorsAnswers;
    if (answers == null || answers.length === 0) answers = info.anyInfoAnswers;
    return this._answerFromTokensArray(listItem.questID, answers);
  }

  _resourceInfo(listItem) {
    return this.deps.tree?.dictQuestInfo.get(listItem.questID)?.resourceInfo.get(listItem.key) ?? null;
  }

  _answerFromTokensArray(questID, answers) {
    if (!answers || answers.length === 0) return this._text('resolvingError');
    const randomNumAnswer = Math.floor(this._rolls()() * answers.length);
    const tokens = answers[randomNumAnswer].map((t) => ({ ...t }));
    return this.deps.expandQuestTokens?.(questID, tokens) ?? tokens.map((t) => t.text ?? '').join('');
  }

  // Asking for directions stamps ReceivedDirectionalHints but never downgrades a resource already marked on the
  // map.
  getKeySubjectLocationCompassDirection() {
    const info = this._resourceInfo(this.currentQuestionListItem ?? { questID: 0, key: '' });
    if (info && info.questPlaceResourceHintTypeReceived !== BUILDING_HINT_TYPE.LocationWasMarkedOnMap) {
      info.questPlaceResourceHintTypeReceived = BUILDING_HINT_TYPE.ReceivedDirectionalHints;
    }
    return this.deps.buildingCompassDirection?.(this.currentKeySubjectBuildingKey) ?? this._text('resolvingError');
  }

  markKeySubjectLocationOnMap() {
    const tree = this.deps.tree;
    const buildingInfo = (tree?.listBuildings ?? []).find((x) => x.buildingKey === this.currentKeySubjectBuildingKey);
    if (buildingInfo && buildingInfo.buildingKey !== 0) {
      const item = this.currentQuestionListItem ?? { questID: 0, key: '' };
      const info = this._resourceInfo(item);
      if (info) info.questPlaceResourceHintTypeReceived = BUILDING_HINT_TYPE.LocationWasMarkedOnMap;
      // A hint about a person also marks the place assigned to them, which the town map's residence arm reads.
      if (item.questionType === QUESTION_TYPE.Person) {
        const placeKey = this.deps.tree.getPersonResource(item.questID, item.key)?.getAssignedPlaceSymbol?.()?.name ?? null;
        const placeInfo = placeKey ? this._resourceInfo({ questID: item.questID, key: placeKey }) : null;
        if (placeInfo) placeInfo.questPlaceResourceHintTypeReceived = BUILDING_HINT_TYPE.LocationWasMarkedOnMap;
      }
      this.deps.discoverBuilding?.(buildingInfo.buildingKey);
    }
  }
}

function format(template, ...args) {
  return String(template ?? '').replace(/\{(\d+)\}/g, (m, i) => (args[Number(i)] ?? m));
}
