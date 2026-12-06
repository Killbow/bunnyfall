// The topic list core of the classic talk manager: the quest topic pipeline, the person and building lookups, and
// the four topic assemblers.

import { BUILDING_TYPES, isResidence, OPENED_SHOP_TYPES, OPENED_SHOP_GROUPS } from '../world/buildingNames.js';
import { QUEST_MESSAGES, isShelved } from '../systems/quest/quest.js';
import { NPC_CONTEXT } from '../characters/staticNpc.js';
import { localizedTable, localizedTextList } from '../ui/textManager.js';
import { getLocalizedFactionName } from '../ui/textManager.js';
import { shownPersonName } from '../systems/quest/person.js';
import { shownItemName } from '../items/itemInfo.js';
import { FOUND_KIND_ORDER, FOUND_TALK_GROUPS } from '../travel/portPlaces.js';
import { bunnyHallsCaption } from '../guilds/bunnyHall.js';

export const LIST_ITEM_TYPE = Object.freeze({ Item: 0, ItemGroup: 1, NavigationBack: 2 });

export const QUESTION_TYPE = Object.freeze({
  NoQuestion: 0, News: 1, WhereAmI: 2, OrganizationInfo: 3, Work: 4,
  LocalBuilding: 5, Regional: 6, Person: 7, Thing: 8,
  QuestLocation: 9, QuestPerson: 10, QuestItem: 11,
});

export const NPC_KNOWLEDGE = Object.freeze({ NotSet: 0, DoesNotKnowAboutItem: 1, KnowsAboutItem: 2 });

export const QUEST_INFO_RESOURCE_TYPE = Object.freeze({ NotSet: 0, Location: 1, Person: 2, Thing: 3 });

export const BUILDING_HINT_TYPE = Object.freeze({ None: 0, ReceivedDirectionalHints: 1, LocationWasMarkedOnMap: 2 });

export const INFO_FACTION_IDS = Object.freeze([
  42, 40, 108, 129, 306, 353, 41, 67, 82, 84, 88, 92, 94, 106, 36, 83,
  85, 89, 93, 95, 99, 107, 37, 368, 408, 409, 410, 411, 413, 414, 415, 416, 417, 98,
]);

export const FACTIONS_AND_BUILDINGS = Object.freeze([
  0x1a, 0x15, 0x1d, 0x1b, 0x23, 0x18, 0x21, 0x16,
  0x19e, 0x170, 0x19d, 0x198, 0x19a, 0x19b, 0x199, 0x19f, 0x1a0, 0x1a1,
  0x28, 0x29,
  0x0f, 0x0a, 0x0d, 0x2, 0x0, 0x3, 0x5, 0x6, 0x8, 0xc,
]);

export const KNIGHTLY_ORDER_REGIONS = Object.freeze([0x05, 0x11, 0x12, 0x14, 0x15, 0x16, 0x17, 0x2b, 0x33, 0x37]);

export const regionalBuildingNames = () => localizedTextList('buildingNames', [
  'Temple of Akatosh', 'Temple of Arkay', 'Temple of Dibella', 'Temple of Julianos',
  'Temple of Kynareth', 'Temple of Mara', 'Temple of Stendarr', 'Temple of Zen',
  'Order of the Raven', 'Knights of the Dragon', 'Knights of the Owl', 'Order of the Candle',
  'Knights of the Flame', 'Host of the Horn', 'Knights of the Rose', 'Knights of the Wheel',
  'Order of the Scarab', 'Knights of the Hawk',
  'Mages Guild', 'Fighters Guild',
  'Tavern', 'Library', 'Weapon Smith', 'Armorer', 'Alchemist', 'Bank',
  'Bookstore', 'Clothing store', 'Gem store', 'Pawn shop',
]);

export const EN = localizedTable({
  anyNews: ['AnyNews', 'Any news?'],
  whereAmI: ['WhereAmI', 'Where am I?'],
  previousList: ['PreviousList', 'Previous List'],
  general: ['General', 'General'],
  regional: ['Regional', 'Regional'],
  any: ['any', 'Any %s'],
});

const GROUP_STRING_BY_TYPE = localizedTable({
  [BUILDING_TYPES.Alchemist]: ['Alchemists', 'Alchemists'],
  [BUILDING_TYPES.Armorer]: ['Armorers', 'Armorers'],
  [BUILDING_TYPES.Bank]: ['Banks', 'Banks'],
  [BUILDING_TYPES.Bookseller]: ['Bookstores', 'Bookstores'],
  [BUILDING_TYPES.ClothingStore]: ['Clothingstores', 'Clothing stores'],
  [BUILDING_TYPES.GemStore]: ['Gemstores', 'Gem stores'],
  [BUILDING_TYPES.GeneralStore]: ['Generalstores', 'General stores'],
  [BUILDING_TYPES.GuildHall]: ['Guilds', 'Guilds'],
  [BUILDING_TYPES.Library]: ['Libraries', 'Libraries'],
  [BUILDING_TYPES.PawnShop]: ['Pawnshops', 'Pawn shops'],
  [BUILDING_TYPES.Tavern]: ['Taverns', 'Taverns'],
  [BUILDING_TYPES.WeaponSmith]: ['Weaponsmiths', 'Weapon smiths'],
  [BUILDING_TYPES.Temple]: ['Localtemples', 'Local temples'],
});
export const buildingTypeToGroupString = (buildingType) => GROUP_STRING_BY_TYPE[buildingType] ?? '';

const SKIP_LIST = new Set([
  BUILDING_TYPES.AllValid, BUILDING_TYPES.FurnitureStore,
  BUILDING_TYPES.House1, BUILDING_TYPES.House2, BUILDING_TYPES.House3,
  BUILDING_TYPES.House4, BUILDING_TYPES.House5, BUILDING_TYPES.House6,
  BUILDING_TYPES.HouseForSale, BUILDING_TYPES.Palace, BUILDING_TYPES.Ship,
  BUILDING_TYPES.Special1, BUILDING_TYPES.Special2, BUILDING_TYPES.Special3,
  BUILDING_TYPES.Special4, BUILDING_TYPES.Town23, BUILDING_TYPES.Town4,
]);
export const checkBuildingTypeInSkipList = (buildingType) => SKIP_LIST.has(buildingType);

export const newListItem = (over = {}) => ({
  type: LIST_ITEM_TYPE.Item,
  caption: 'undefined',
  key: '',
  factionID: -1,
  questionType: QUESTION_TYPE.NoQuestion,
  npcKnowledgeAboutItem: NPC_KNOWLEDGE.NotSet,
  buildingKey: -1,
  npcInSameBuildingAsTopic: false,
  questID: 0,
  index: -1,
  listChildItems: null,
  listParentItems: null,
  ...over,
});

export const newQuestResourceInfo = () => ({
  resourceType: QUEST_INFO_RESOURCE_TYPE.NotSet,
  anyInfoAnswers: null,
  rumorsAnswers: null,
  availableForDialog: true,
  hasEntryInTellMeAbout: false,
  hasEntryInWhereIs: false,
  questPlaceResourceHintTypeReceived: BUILDING_HINT_TYPE.None,
  dialogLinkedLocations: [],
  dialogLinkedPersons: [],
  dialogLinkedThings: [],
  questResource: null,
});

export function getQuestInfoResourceType(questResource) {
  if (questResource?.isPerson) return QUEST_INFO_RESOURCE_TYPE.Person;
  if (questResource?.isPlace) return QUEST_INFO_RESOURCE_TYPE.Location;
  if (questResource?.isItem) return QUEST_INFO_RESOURCE_TYPE.Thing;
  return QUEST_INFO_RESOURCE_TYPE.NotSet;
}

export class TopicTree {
  constructor(deps = {}) {
    this.deps = deps;
    this.dictQuestInfo = new Map();
    this.listTopicTellMeAbout = [];
    this.listTopicLocation = [];
    this.listTopicPerson = [];
    this.listTopicThing = [];
    this.listBuildings = null;
    this.rebuildTopicLists = true;
    this.instantRebuildTopicListTellMeAbout = false;
    this.instantRebuildTopicListLocation = false;
    this.instantRebuildTopicListPerson = false;
    this.instantRebuildTopicListThing = false;
  }

  forceTopicListsUpdate() { this.assembleTopicLists(); }

  // RumorsDuringQuest is message id 1005, not 1007, which is RumorsPostSuccess.
  addQuestTopicsForQuest(quest) {
    const message = quest.getMessage(QUEST_MESSAGES.RumorsDuringQuest);
    if (message != null) this.deps.addOrReplaceQuestProgressRumor?.(quest.uid, message);
    for (const resource of quest.resources.values()) {
      const type = getQuestInfoResourceType(resource);
      const anyInfoAnswers = resource.getMessage(resource.infoMessageID);
      const rumorsAnswers = resource.getMessage(resource.rumorsMessageID);
      this.addQuestTopicWithInfoAndRumors(quest.uid, resource, resource.symbol?.name, type, anyInfoAnswers, rumorsAnswers);
    }
  }

  addQuestTopicWithInfoAndRumors(questID, questResource, resourceName, resourceType, anyInfoAnswers, rumorsAnswers) {
    // The bag is fetched or created before the name check, so an empty name on a new quest id leaves no entry.
    const questResources = this.dictQuestInfo.get(questID) ?? { resourceInfo: new Map() };
    if (resourceName == null || resourceName === '') return;
    const info = questResources.resourceInfo.get(resourceName) ?? newQuestResourceInfo();
    info.anyInfoAnswers = anyInfoAnswers;
    info.rumorsAnswers = rumorsAnswers;
    info.resourceType = resourceType;
    // The tell-me-about flag is only ever set, so a re-add with null answers keeps a previous true.
    if (info.anyInfoAnswers != null || info.rumorsAnswers != null) info.hasEntryInTellMeAbout = true;
    info.hasEntryInWhereIs = resourceType === QUEST_INFO_RESOURCE_TYPE.Person || resourceType === QUEST_INFO_RESOURCE_TYPE.Location;
    info.questResource = questResource;
    questResources.resourceInfo.set(resourceName, info);
    this.dictQuestInfo.set(questID, questResources);
    if (info.resourceType === QUEST_INFO_RESOURCE_TYPE.Location) {
      this.undiscoverQuestResidence(questID, resourceName, info);
    }
    this.rebuildTopicLists = true;
  }

  dialogLinkForQuestInfoResource(questID, resourceName, resourceType, linkedResourceName = null, linkedResourceType = QUEST_INFO_RESOURCE_TYPE.NotSet) {
    void resourceType;
    const questResources = this.dictQuestInfo.get(questID);
    if (!questResources) {
      console.log(`AddDialogLinkForQuestInfoResource() could not find quest with questID ${questID}`);
      return;
    }
    const questResource = questResources.resourceInfo.get(resourceName);
    if (!questResource) {
      console.log(`AddDialogLinkForQuestInfoResource() could not find a quest info resource with name ${resourceName}`);
      return;
    }
    switch (linkedResourceType) {
      case QUEST_INFO_RESOURCE_TYPE.NotSet:
        break;
      case QUEST_INFO_RESOURCE_TYPE.Location:
        if (!questResource.dialogLinkedLocations.includes(linkedResourceName)) questResource.dialogLinkedLocations.push(linkedResourceName);
        break;
      case QUEST_INFO_RESOURCE_TYPE.Person:
        if (!questResource.dialogLinkedPersons.includes(linkedResourceName)) questResource.dialogLinkedPersons.push(linkedResourceName);
        break;
      case QUEST_INFO_RESOURCE_TYPE.Thing:
        if (!questResource.dialogLinkedThings.includes(linkedResourceName)) questResource.dialogLinkedThings.push(linkedResourceName);
        break;
      default:
        console.log('AddDialogLinkForQuestInfoResource(): unknown linked quest resource type');
        // An unknown linked type returns before the hide, and a NotSet type falls through to it.
        return;
    }
    questResource.availableForDialog = false;
    if (linkedResourceName != null) {
      const linked = questResources.resourceInfo.get(linkedResourceName);
      if (linked) linked.availableForDialog = false;
      else console.log('AddDialogLinkForQuestInfoResource(): linked quest resource not found');
    }
    this.assembleTopiclistTellMeAbout();
  }

  addDialogForQuestInfoResource(questID, resourceName, resourceType, instantRebuildTopicLists = true) {
    void resourceType;
    const questResources = this.dictQuestInfo.get(questID);
    if (!questResources) {
      console.log(`AddDialogLinkForQuestInfoResource() could not find quest with questID ${questID}`);
      return;
    }
    if (resourceName != null) {
      const info = questResources.resourceInfo.get(resourceName);
      if (!info) {
        console.log(`AddDialogLinkForQuestInfoResource() could not find a quest info resource with name ${resourceName}`);
        return;
      }
      info.availableForDialog = true;
      if (info.hasEntryInTellMeAbout) this.instantRebuildTopicListTellMeAbout = true;
      if (info.resourceType === QUEST_INFO_RESOURCE_TYPE.Location) this.instantRebuildTopicListLocation = true;
      else if (info.resourceType === QUEST_INFO_RESOURCE_TYPE.Person) this.instantRebuildTopicListPerson = true;
      else if (info.resourceType === QUEST_INFO_RESOURCE_TYPE.Thing) this.instantRebuildTopicListThing = true;
    }
    // A null resourceName skips the body but still rebuilds.
    if (instantRebuildTopicLists) this.assembleTopicLists(true);
    else this.rebuildTopicLists = true;
  }

  removeQuestInfoTopicsForSpecificQuest(questID) {
    this.dictQuestInfo.delete(questID);
    this.rebuildTopicLists = true;
  }

  // The person lookups throw the classic literals, including the null-symbol arm's misleading text.
  getPersonResource(questID, resourceName) {
    const questResources = this.dictQuestInfo.get(questID);
    if (!questResources) throw new Error(`GetBuildingKeyForPersonResource(): Could not find quest with questID ${questID}`);
    if (resourceName == null || resourceName === '') throw new Error('GetBuildingKeyForPersonResource(): No valid resourceName was provided.');
    const info = questResources.resourceInfo.get(resourceName);
    if (!info) throw new Error(`GetBuildingKeyForPersonResource(): Could not find resource with resourceName ${resourceName} for quest with questID ${questID}`);
    if (info.resourceType !== QUEST_INFO_RESOURCE_TYPE.Person) throw new Error('GetBuildingKeyForPersonResource(): Resource is not of type Person but was expected to be');
    return info.questResource;
  }

  getPersonBuildingKey(person) {
    if (person.isQuestor) {
      if (person.questorData.buildingKey !== 0) return person.questorData.buildingKey;
      const found = (this.listBuildings ?? []).find((x) => x.name === person.homeBuildingName);
      return found?.buildingKey ?? 0;
    }
    const assignedPlaceSymbol = person.getAssignedPlaceSymbol();
    if (assignedPlaceSymbol == null) throw new Error('GetBuildingKeyForPersonResource(): Resource is not of type Person but was expected to be');
    return person.parentQuest.getPlace(assignedPlaceSymbol).siteDetails.buildingKey;
  }

  getPersonSiteDetails(person) {
    const assignedPlaceSymbol = person.getAssignedPlaceSymbol();
    if (assignedPlaceSymbol == null) throw new Error('GetBuildingKeyForPersonResource(): Resource is not of type Person but was expected to be');
    return person.parentQuest.getPlace(assignedPlaceSymbol).siteDetails;
  }

  getBuildingTypeForBuildingKey(buildingKey) {
    if (this.listBuildings == null) this.getBuildingList();
    const matching = this.listBuildings.filter((x) => x.buildingKey === buildingKey);
    if (matching.length === 0) throw new Error('GetBuildingTypeForBuildingKey(): No building with the queried key found');
    if (matching.length > 1) throw new Error('GetBuildingTypeForBuildingKey(): More than one building with the queried key found');
    return matching[0].buildingType;
  }

  // Both throws are kept, so a stale quest site key surfaces an error rather than a nameless building.
  getBuildingNameForBuildingKey(buildingKey) {
    if (this.listBuildings == null) this.getBuildingList();
    const matching = this.listBuildings.filter((x) => x.buildingKey === buildingKey);
    if (matching.length === 0) throw new Error('GetBuildingNameForBuildingKey(): No building with the queried key found');
    if (matching.length > 1) throw new Error('GetBuildingNameForBuildingKey(): More than one building with the queried key found');
    return matching[0].name;
  }

  isBuildingQuestResource(mapID, buildingKey) {
    const out = this._questBuildingResource(mapID, buildingKey);
    // BUNNYFALL (quest files): a building a quest file names keeps that name, before its quest, during it and after,
    // and is ringed on the map while its quest waits there (src/quests/fileSites.js).
    const site = this.deps.fileSite?.(mapID, buildingKey) ?? null;
    if (!site) return out;
    return { ...out, isQuestResource: true, pcLearnedAboutExistence: true, overrideBuildingName: site.name,
      locationWasMarkedOnMapByNPC: out.locationWasMarkedOnMapByNPC || site.waits };
  }

  _questBuildingResource(mapID, buildingKey) {
    const out = {
      isQuestResource: false, overrideBuildingName: '',
      pcLearnedAboutExistence: false, receivedDirectionalHints: false, locationWasMarkedOnMapByNPC: false,
    };
    for (const questID of this.deps.getAllActiveQuestIds?.() ?? []) {
      const quest = this.deps.getQuest?.(questID);
      const questInfo = this.dictQuestInfo.get(questID);
      if (!quest || !questInfo) continue;
      for (const resource of quest.resources.values()) {
        if (!resource.isPlace) continue;
        const key = resource.symbol?.name;
        if (resource.siteDetails.mapId !== mapID || resource.siteDetails.buildingKey !== buildingKey) continue;
        const info = questInfo.resourceInfo.get(key);
        if (info) {
          if (info.availableForDialog) out.pcLearnedAboutExistence = true;
          if (info.questPlaceResourceHintTypeReceived >= BUILDING_HINT_TYPE.ReceivedDirectionalHints) out.receivedDirectionalHints = true;
          if (info.questPlaceResourceHintTypeReceived === BUILDING_HINT_TYPE.LocationWasMarkedOnMap) out.locationWasMarkedOnMapByNPC = true;
          out.overrideBuildingName = resource.siteDetails.buildingName;
          out.isQuestResource = true;
          return out;
        }
      }
    }
    return out;
  }

  undiscoverQuestResidence(questID, resourceName, questResourceInfo) {
    const quest = this.deps.getQuest?.(questID);
    if (!quest) return;
    if (questResourceInfo.resourceType !== QUEST_INFO_RESOURCE_TYPE.Location) return;
    for (const resource of quest.resources.values()) {
      if (!resource.isPlace) continue;
      if (resource.symbol?.name !== resourceName) continue;
      this.deps.undiscoverBuilding?.(resource.siteDetails.buildingKey, resource.siteDetails.buildingName);
    }
  }

  // ResetNPCKnowledge forgets all four topic lists and asks for a deferred rebuild. TalkToNpc calls it only for a
  // different target.
  resetNPCKnowledge() {
    this.resetNPCKnowledgeInTopicListRecursively(this.listTopicLocation);
    this.resetNPCKnowledgeInTopicListRecursively(this.listTopicPerson);
    this.resetNPCKnowledgeInTopicListRecursively(this.listTopicThing);
    this.resetNPCKnowledgeInTopicListRecursively(this.listTopicTellMeAbout);
    this.rebuildTopicLists = true;
  }

  resetNPCKnowledgeInTopicListRecursively(list) {
    if (list == null) return;
    for (const item of list) {
      item.npcKnowledgeAboutItem = NPC_KNOWLEDGE.NotSet;
      item.npcInSameBuildingAsTopic = false;
      if (item.type === LIST_ITEM_TYPE.ItemGroup && item.listChildItems != null) {
        this.resetNPCKnowledgeInTopicListRecursively(item.listChildItems);
      }
    }
  }

  getBuildingInfoCurrentBuildingOrPalace() {
    if (this.deps.isPlayerInsideBuilding?.() ?? false) {
      return (this.listBuildings ?? []).find((x) => x.buildingKey === (this.deps.currentBuildingKey?.() ?? -1));
    }
    return (this.listBuildings ?? []).find((x) => x.buildingType === BUILDING_TYPES.Palace);
  }

  checkNPCcanKnowAboutTellMeAboutTopic(item) {
    const quest = this.deps.getQuest?.(item.questID);
    if (item.questionType === QUESTION_TYPE.QuestLocation) {
      const place = quest.getResource({ name: item.key });
      if (place.siteDetails.regionName !== (this.deps.currentRegionName?.() ?? '')) return false;
    } else if (item.questionType === QUESTION_TYPE.QuestPerson) {
      const person = quest.getResource({ name: item.key });
      if (person.homeRegionIndex !== -1 && person.homeRegionName !== (this.deps.currentRegionName?.() ?? '')) return false;
    }
    return true;
  }

  // The first gate keeps the classic precedence: `!inside || a && b && c && d`.
  checkNPCisInSameBuildingAsTopic(item) {
    if (!(this.deps.isPlayerInside?.() ?? false)
      || (item.questionType !== QUESTION_TYPE.LocalBuilding && item.questionType !== QUESTION_TYPE.Person
        && item.questionType !== QUESTION_TYPE.QuestPerson && item.questionType !== QUESTION_TYPE.QuestLocation)) {
      return false;
    }
    const buildingInfoCurrentBuilding = this.getBuildingInfoCurrentBuildingOrPalace();
    if (item.questionType === QUESTION_TYPE.LocalBuilding) {
      if (buildingInfoCurrentBuilding && item.buildingKey === buildingInfoCurrentBuilding.buildingKey) {
        item.npcInSameBuildingAsTopic = true;
        return true;
      }
      return false;
    }
    const quest = this.deps.getQuest?.(item.questID);
    const questResource = quest.getResource({ name: item.key });
    let person = null;
    let assignedPlaceSymbol = null;
    let place = null;
    if (questResource?.isPerson) {
      person = questResource;
      assignedPlaceSymbol = person.getAssignedPlaceSymbol();
    }
    if (assignedPlaceSymbol != null) place = quest.getPlace(assignedPlaceSymbol);
    else if (person != null) place = person.getHomePlace();
    if (place == null) return false;
    if (place.siteDetails.regionName !== (this.deps.currentRegionName?.() ?? '')) return false;
    if (place.siteDetails.locationName !== (this.deps.currentLocationName?.() ?? '')) return false;
    if (place.siteDetails.buildingKey !== 0) {
      // A building key can be 0 for palaces, so it is compared only when set.
      if (!buildingInfoCurrentBuilding || place.siteDetails.buildingKey !== buildingInfoCurrentBuilding.buildingKey) return false;
    } else if (!buildingInfoCurrentBuilding || place.siteDetails.buildingName !== buildingInfoCurrentBuilding.name) {
      return false;
    }
    item.npcInSameBuildingAsTopic = true;
    return true;
  }

  getBuildingList() {
    this.listBuildings = this.deps.getBuildingList?.() ?? [];
  }

  assembleTopicLists(isInstantRebuild = false) {
    if (!isInstantRebuild) {
      this.assembleTopiclistTellMeAbout();
      this.assembleTopicListLocation();
      this.assembleTopicListPerson();
      this.assembleTopicListThing();
    } else {
      if (this.instantRebuildTopicListTellMeAbout) this.assembleTopiclistTellMeAbout();
      if (this.instantRebuildTopicListLocation) this.assembleTopicListLocation();
      if (this.instantRebuildTopicListPerson) this.assembleTopicListPerson();
      if (this.instantRebuildTopicListThing) this.assembleTopicListThing();
      this.instantRebuildTopicListTellMeAbout = false;
      this.instantRebuildTopicListLocation = false;
      this.instantRebuildTopicListPerson = false;
      this.instantRebuildTopicListThing = false;
      this.deps.onTopicListsUpdated?.();
    }
  }

  _dialogPartnerIsSamePerson(person, captionString) {
    const partner = this.deps.talkPartner?.() ?? null;
    if (!partner || !partner.isStatic || partner.nameNPC !== captionString) return false;
    const inside = this.deps.isPlayerInside?.() ?? false;
    const insideCastle = this.deps.isPlayerInsideCastle?.() ?? false;
    return (inside && !insideCastle && partner.buildingKey === (this.deps.currentBuildingKey?.() ?? -1))
      // NPCData.context is a number (Custom 0, Dungeon 1, Building 2), not a string.
      || (insideCastle && person.isQuestor && person.questorData?.context === NPC_CONTEXT.Dungeon);
  }

  assembleTopiclistTellMeAbout() {
    this.listTopicTellMeAbout = [];
    this.listTopicTellMeAbout.push(newListItem({ questionType: QUESTION_TYPE.News, caption: EN.anyNews }));
    this.listTopicTellMeAbout.push(newListItem({ questionType: QUESTION_TYPE.WhereAmI, caption: EN.whereAmI }));
    for (const [questID, questInfo] of this.dictQuestInfo) {
      if (isShelved(this.deps.getQuest?.(questID))) continue;
      for (const [resourceName, info] of questInfo.resourceInfo) {
        const itemQuestTopic = newListItem({});
        let captionString = '';
        let dialogPartnerIsSamePersonAsPersonResource = false;
        switch (info.resourceType) {
          default:
          case QUEST_INFO_RESOURCE_TYPE.NotSet:
            itemQuestTopic.questionType = QUESTION_TYPE.NoQuestion;
            break;
          case QUEST_INFO_RESOURCE_TYPE.Location: {
            itemQuestTopic.questionType = QUESTION_TYPE.QuestLocation;
            const place = info.questResource;
            // This is a null test: an empty buildingName is still the caption.
            captionString = place.siteDetails.buildingName != null ? place.siteDetails.buildingName : place.siteDetails.locationName;
            break;
          }
          case QUEST_INFO_RESOURCE_TYPE.Person: {
            itemQuestTopic.questionType = QUESTION_TYPE.QuestPerson;
            const person = info.questResource;
            captionString = shownPersonName(person);
            dialogPartnerIsSamePersonAsPersonResource = this._dialogPartnerIsSamePerson(person, person.displayName);
            break;
          }
          case QUEST_INFO_RESOURCE_TYPE.Thing: {
            itemQuestTopic.questionType = QUESTION_TYPE.QuestItem;
            const item = info.questResource;
            if (item != null && item.daggerfallUnityItem != null) captionString = shownItemName(item.daggerfallUnityItem);
            break;
          }
        }
        itemQuestTopic.questID = questID;
        itemQuestTopic.caption = captionString;
        itemQuestTopic.key = resourceName;
        if (info.availableForDialog && info.hasEntryInTellMeAbout && !dialogPartnerIsSamePersonAsPersonResource) {
          this.listTopicTellMeAbout.push(itemQuestTopic);
        }
      }
    }
    for (let i = 0; i < INFO_FACTION_IDS.length; i++) {
      this.listTopicTellMeAbout.push(newListItem({
        questionType: QUESTION_TYPE.OrganizationInfo,
        factionID: INFO_FACTION_IDS[i],
        caption: getLocalizedFactionName(INFO_FACTION_IDS[i], this.deps.factionName?.(INFO_FACTION_IDS[i]) ?? ''),
        index: i,
      }));
    }
  }

  _newBackItem() {
    return newListItem({ type: LIST_ITEM_TYPE.NavigationBack, caption: EN.previousList, listParentItems: this.listTopicLocation });
  }

  assembleTopicListLocation() {
    this.listTopicLocation = [];
    this.getBuildingList();
    let itemBuildingTypeGroup = null;
    for (const buildingType of Object.values(BUILDING_TYPES)) {
      const matchingBuildings = this.listBuildings.filter((x) => x.buildingType === buildingType);
      if (checkBuildingTypeInSkipList(buildingType)) continue;
      if (matchingBuildings.length > 0) {
        itemBuildingTypeGroup = newListItem({
          type: LIST_ITEM_TYPE.ItemGroup,
          caption: buildingTypeToGroupString(buildingType),
          listChildItems: [],
        });
        itemBuildingTypeGroup.listChildItems.push(this._newBackItem());
        for (const buildingInfo of matchingBuildings) {
          itemBuildingTypeGroup.listChildItems.push(newListItem({
            questionType: QUESTION_TYPE.LocalBuilding,
            caption: buildingInfo.name,
            buildingKey: buildingInfo.buildingKey,
          }));
        }
        this.listTopicLocation.push(itemBuildingTypeGroup);
      }
    }
    for (const buildingType of OPENED_SHOP_TYPES) {
      const shops = this.listBuildings.filter((x) => x.buildingType === buildingType);
      if (!shops.length) continue;
      const shopGroup = newListItem({ type: LIST_ITEM_TYPE.ItemGroup, caption: OPENED_SHOP_GROUPS[buildingType], listChildItems: [] });
      shopGroup.listChildItems.push(this._newBackItem());
      for (const s of shops) shopGroup.listChildItems.push(newListItem({ questionType: QUESTION_TYPE.LocalBuilding, caption: s.name, buildingKey: s.buildingKey }));
      this.listTopicLocation.push(shopGroup);
    }
    for (const kind of FOUND_KIND_ORDER) {
      const yards = this.listBuildings.filter((x) => x.yard === kind);
      if (!yards.length) continue;
      const yardGroup = newListItem({ type: LIST_ITEM_TYPE.ItemGroup, caption: FOUND_TALK_GROUPS[kind], listChildItems: [] });
      yardGroup.listChildItems.push(this._newBackItem());
      for (const y of yards) yardGroup.listChildItems.push(newListItem({ questionType: QUESTION_TYPE.LocalBuilding, caption: y.name, buildingKey: y.buildingKey }));
      this.listTopicLocation.push(yardGroup);
    }
    const halls = this.listBuildings.filter((x) => x.bunnyHall);
    if (halls.length) {
      const hallGroup = newListItem({ type: LIST_ITEM_TYPE.ItemGroup, caption: bunnyHallsCaption(), listChildItems: [] });
      hallGroup.listChildItems.push(this._newBackItem());
      for (const h of halls) hallGroup.listChildItems.push(newListItem({ questionType: QUESTION_TYPE.LocalBuilding, caption: h.name, buildingKey: h.buildingKey }));
      this.listTopicLocation.push(hallGroup);
    }
    let alreadyCreatedGeneralSubSection = false;
    for (const [questID, questInfo] of this.dictQuestInfo) {
      if (isShelved(this.deps.getQuest?.(questID))) continue;
      for (const [resourceName, info] of questInfo.resourceInfo) {
        if (info.resourceType !== QUEST_INFO_RESOURCE_TYPE.Location) continue;
        const place = info.questResource;
        if ((this.deps.currentMapId?.() ?? 0) !== place.siteDetails.mapId) continue;
        if (place.siteDetails.buildingKey === 0) continue;
        let buildingType;
        try {
          buildingType = this.getBuildingTypeForBuildingKey(place.siteDetails.buildingKey);
        } catch (ex) {
          console.error(`Error in TalkManager.GetBuildingTypeForBuildingKey: ${ex.message}`);
          continue;
        }
        if (!isResidence(buildingType)) continue;
        const item = newListItem({
          questionType: QUESTION_TYPE.LocalBuilding,
          questID,
          caption: place.siteDetails.buildingName,
          buildingKey: place.siteDetails.buildingKey,
          key: resourceName,
        });
        if (info.availableForDialog && info.hasEntryInWhereIs) {
          if (!alreadyCreatedGeneralSubSection) {
            itemBuildingTypeGroup = newListItem({ type: LIST_ITEM_TYPE.ItemGroup, caption: EN.general });
            this.listTopicLocation.push(itemBuildingTypeGroup);
            alreadyCreatedGeneralSubSection = true;
          }
          if (itemBuildingTypeGroup.listChildItems == null) {
            itemBuildingTypeGroup.listChildItems = [this._newBackItem()];
          }
          itemBuildingTypeGroup.listChildItems.push(item);
        }
      }
    }
    // The palace arm shares the group variable, so it appends to whatever the variable last held.
    const palaces = this.listBuildings.filter((x) => x.buildingType === BUILDING_TYPES.Palace);
    if (palaces.length > 0) {
      if (!alreadyCreatedGeneralSubSection) {
        itemBuildingTypeGroup = newListItem({ type: LIST_ITEM_TYPE.ItemGroup, caption: EN.general });
        this.listTopicLocation.push(itemBuildingTypeGroup);
      }
      if (itemBuildingTypeGroup.listChildItems == null) {
        itemBuildingTypeGroup.listChildItems = [this._newBackItem()];
      }
      for (const buildingInfo of palaces) {
        itemBuildingTypeGroup.listChildItems.push(newListItem({
          questionType: QUESTION_TYPE.LocalBuilding,
          caption: buildingInfo.name,
          buildingKey: buildingInfo.buildingKey,
        }));
      }
    }
    itemBuildingTypeGroup = newListItem({ type: LIST_ITEM_TYPE.ItemGroup, caption: EN.regional, listChildItems: [] });
    itemBuildingTypeGroup.listChildItems.push(this._newBackItem());
    this.addRegionalItems(itemBuildingTypeGroup);
    this.listTopicLocation.push(itemBuildingTypeGroup);
  }

  // Rows 8-17 are the knightly orders gated on region, and rows 20 and up are stores searched by type.
  // Everything else, the temples and rows 18 and 19, is searched by faction.
  addRegionalItems(itemBuildingTypeGroup) {
    const playerRegion = this.deps.currentRegionIndex?.() ?? -1;
    for (let i = 0; i < FACTIONS_AND_BUILDINGS.length; i++) {
      if (i >= 8 && i <= 17) {
        if (playerRegion === KNIGHTLY_ORDER_REGIONS[i - 8] && !this.doesBuildingExistLocally(FACTIONS_AND_BUILDINGS[i], false)) {
          this.addRegionalBuildingTalkItem(i, itemBuildingTypeGroup);
        }
      } else if (i >= 20) {
        if (!this.doesBuildingExistLocally(FACTIONS_AND_BUILDINGS[i], true)) {
          this.addRegionalBuildingTalkItem(i, itemBuildingTypeGroup);
        }
      } else if (!this.doesBuildingExistLocally(FACTIONS_AND_BUILDINGS[i], false)) {
        this.addRegionalBuildingTalkItem(i, itemBuildingTypeGroup);
      }
    }
  }

  doesBuildingExistLocally(searchedFor, searchByBuildingType) {
    const buildings = this.deps.exteriorBuildings?.() ?? null;
    if (buildings == null) return false;
    for (const building of buildings) {
      if (searchByBuildingType) {
        if (building.buildingType === searchedFor) return true;
      } else if (building.factionId === searchedFor) return true;
    }
    return false;
  }

  addRegionalBuildingTalkItem(index, itemBuildingTypeGroup) {
    const buildingNames = regionalBuildingNames();
    if (index < 0 || index > buildingNames.length - 1) {
      throw new Error('buildingNames array text not found or idex out of range.');
    }
    itemBuildingTypeGroup.listChildItems.push(newListItem({
      questionType: QUESTION_TYPE.Regional,
      caption: EN.any.replaceAll('%s', buildingNames[index]),
      index,
    }));
  }

  assembleTopicListPerson() {
    this.listTopicPerson = [];
    for (const [questID, questInfo] of this.dictQuestInfo) {
      if (isShelved(this.deps.getQuest?.(questID))) continue;
      for (const [resourceName, info] of questInfo.resourceInfo) {
        if (info.resourceType !== QUEST_INFO_RESOURCE_TYPE.Person) continue;
        const person = info.questResource;
        const item = newListItem({
          questionType: QUESTION_TYPE.Person,
          questID,
          caption: shownPersonName(person),
          key: resourceName,
        });
        let isPlayerInSameLocationWorldCell = false;
        let dialogPartnerIsSamePersonAsPersonResource = false;
        if (person.isQuestor) {
          if (person.questorData.mapID === (this.deps.currentMapId?.() ?? 0)) isPlayerInSameLocationWorldCell = true;
          dialogPartnerIsSamePersonAsPersonResource = this._dialogPartnerIsSamePerson(person, person.displayName);
        } else {
          const assignedPlaceSymbol = person.getAssignedPlaceSymbol();
          if (assignedPlaceSymbol != null) {
            const quest = this.deps.getQuest?.(questID);
            const assignedPlace = quest.getPlace(assignedPlaceSymbol);
            if (assignedPlace.siteDetails.mapId === (this.deps.currentMapId?.() ?? 0)) isPlayerInSameLocationWorldCell = true;
          }
        }
        if (!dialogPartnerIsSamePersonAsPersonResource
          && info.availableForDialog
          && info.hasEntryInWhereIs
          && isPlayerInSameLocationWorldCell) {
          this.listTopicPerson.push(item);
        }
      }
    }
  }

  assembleTopicListThing() {
    this.listTopicThing = [];
  }

  // dictQuestInfo is saved as plain data. The live questResource references C# serializes are dropped, since
  // the relink overwrites them.
  getSaveData() {
    return {
      dictQuestInfo: [...this.dictQuestInfo.entries()].map(([questID, questResources]) => ({
        questID,
        resourceInfo: [...questResources.resourceInfo.entries()].map(([name, info]) => ({
          name,
          resourceType: info.resourceType,
          anyInfoAnswers: structuredClone(info.anyInfoAnswers),
          rumorsAnswers: structuredClone(info.rumorsAnswers),
          availableForDialog: info.availableForDialog,
          hasEntryInTellMeAbout: info.hasEntryInTellMeAbout,
          hasEntryInWhereIs: info.hasEntryInWhereIs,
          questPlaceResourceHintTypeReceived: info.questPlaceResourceHintTypeReceived,
          dialogLinkedLocations: [...info.dialogLinkedLocations],
          dialogLinkedPersons: [...info.dialogLinkedPersons],
          dialogLinkedThings: [...info.dialogLinkedThings],
        })),
      })),
    };
  }

  restoreSaveData(data) {
    this.dictQuestInfo = new Map();
    for (const row of data?.dictQuestInfo ?? []) {
      const resourceInfo = new Map();
      for (const r of row.resourceInfo ?? []) {
        resourceInfo.set(r.name, {
          ...newQuestResourceInfo(),
          resourceType: r.resourceType,
          anyInfoAnswers: structuredClone(r.anyInfoAnswers),
          rumorsAnswers: structuredClone(r.rumorsAnswers),
          availableForDialog: r.availableForDialog,
          hasEntryInTellMeAbout: r.hasEntryInTellMeAbout,
          hasEntryInWhereIs: r.hasEntryInWhereIs,
          questPlaceResourceHintTypeReceived: r.questPlaceResourceHintTypeReceived,
          dialogLinkedLocations: [...(r.dialogLinkedLocations ?? [])],
          dialogLinkedPersons: [...(r.dialogLinkedPersons ?? [])],
          dialogLinkedThings: [...(r.dialogLinkedThings ?? [])],
        });
      }
      this.dictQuestInfo.set(row.questID, { resourceInfo });
    }
    for (const questID of [...this.dictQuestInfo.keys()]) {
      if (!this.deps.getQuest?.(questID)) {
        console.log(`Save data contains orphaned quest info for quest with id ${questID}. Removing these entries...`);
        this.dictQuestInfo.delete(questID);
      }
    }
    for (const questID of this.dictQuestInfo.keys()) {
      const quest = this.deps.getQuest?.(questID);
      if (quest) this.relinkQuestResources(quest);
    }
    this.assembleTopiclistTellMeAbout();
  }

  // The relink re-couples every Person, Place, and Item resource whose symbol matches to the live object.
  // A shared-quest resync runs it over that one quest.
  relinkQuestResources(quest) {
    const questInfo = this.dictQuestInfo.get(quest.uid);
    if (!questInfo) return;
    for (const resource of quest.resources.values()) {
      if (!resource.isPerson && !resource.isPlace && !resource.isItem) continue;
      const info = questInfo.resourceInfo.get(resource.symbol?.name);
      if (info) info.questResource = resource;
    }
  }
}
