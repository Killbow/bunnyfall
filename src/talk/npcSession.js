// NPC session half of the classic talk manager: target selection, greeting ladder, questor pool, and conversation
// save halves.
import { srand } from '../formats/dfRandom.js';
import { randomRangeInclusive } from '../formats/dfRandom.js';
import { isAlly, isEnemy, flatArchive, flatRecord } from '../formats/factionFile.js';
import { tokensToString } from './rumorMill.js';
import { GENDERS } from '../characters/nameHelper.js';
import { getLocalizedFactionName } from '../ui/textManager.js';
import {
  NO_RESPONSE_TEXT_ID, MIN_NEUTRAL_REACTION, MIN_LIKE_REACTION,
  MIN_VERY_LIKE_REACTION, REFUSE_TALK_REACTION,
} from './talkSession.js';

export const FACTION_TYPE = Object.freeze({
  None: -1, Daedra: 0, God: 1, Group: 2, Subgroup: 3, Individual: 4,
  Official: 5, VampireClan: 6, Province: 7, WitchesCoven: 8, Temple: 9,
  KnightlyGuard: 10, MagicUser: 11, Generic: 12, Thieves: 13,
  Courts: 14, People: 15,
});

export const SOCIAL_GROUP = Object.freeze({
  None: -1, Commoners: 0, Merchants: 1, Scholars: 2, Nobility: 3,
  Underworld: 4, SGroup5: 5, SupernaturalBeings: 6, GuildMembers: 7,
});

export const RANDOM_RULER = 852;
export const RANDOM_NOBLE = 242;
export const RANDOM_KNIGHT = 853;

// Read as greetings[3 * index + n]: n=0 well liked, 1 ordinary, 2 rejection.
// Entries 8562, 8564, 8566, 8568, and 8570 each appear twice, as in the table.
export const GREETINGS = Object.freeze([
  8550, 8551, 8552, 8553, 8554, 8555, 8556, 8557, 8558, 8559, 8560, 8561, 8562, 8562,
  8563, 8564, 8564, 8565, 8566, 8566, 8567, 8568, 8568, 8569, 8570, 8570, 8571,
]);

export const DISLIKE_GREETING = 7206;
export const NEUTRAL_GREETING = 7207;
export const LIKE_GREETING = 7208;
export const VERY_LIKE_GREETING = 7209;

export const NPC_TYPE = Object.freeze({ Static: 'Static', Mobile: 'Mobile', Unset: 'Unset' });

// npcFactionName, pcFactionName, allyFactionName, and enemyFactionName are written but never read, as in the
// classic source.
export function newNPCData(over = {}) {
  return {
    race: '',
    socialGroup: SOCIAL_GROUP.Commoners,
    guildGroup: 0,
    factionData: null,
    npcFactionName: '',
    pcFactionName: '',
    allyFactionName: '',
    enemyFactionName: '',
    numAnswersGivenTellMeAboutOrRumors: 0,
    isSpyMaster: false,
    allowGuildResponse: true,
    ...over,
  };
}

const EMPTY_FACTION = Object.freeze({
  id: 0, parent: 0, type: 0, rep: 0, sgroup: 0, ggroup: 0, name: '',
  ally1: 0, ally2: 0, ally3: 0, enemy1: 0, enemy2: 0, enemy3: 0,
});

const shownName = (f) => getLocalizedFactionName(f.id, f.name);

export class NPCSession {
  constructor(deps = {}) {
    this.deps = deps;
    this.npcData = newNPCData();
    this.currentNPCType = NPC_TYPE.Unset;
    this.nameNPC = '';
    this.reactionToPlayer = 0;
    this.alreadyRejectedOnce = false;
    this.sameTalkTargetAsBefore = false;
    this.lastTargetStaticNPC = null;
    this.lastTargetMobileNPC = null;
    this.targetStaticNPC = null;
    this.npcGreetingText = '';
    this.toneReactionForTalkSession = [0, 0, 0];
    this.npcsWithWork = new Map();
    this.castleNPCsSpokenTo = new Map();
    this.selectedNpcWorkKey = 0;
    this.exteriorUsedForQuestors = 0;
  }

  _rolls() { return this.deps.rolls ?? Math.random; }
  _range(n) { return Math.floor(this._rolls()() * n); }
  _faction(id) { return this.deps.factionData?.(id) ?? null; }
  _factionName(id) { return getLocalizedFactionName(id, this.deps.factionName?.(id) ?? ''); }

  getStaticNPCFactionData(factionId, buildingType) {
    let id = factionId;
    if (id === 0) {
      id = buildingType === 'Palace'
        ? (this.deps.courtOfCurrentRegion?.() ?? 0)
        : (this.deps.peopleOfCurrentRegion?.() ?? 0);
    } else if (id === RANDOM_RULER || id === RANDOM_NOBLE || id === RANDOM_KNIGHT) {
      id = this.deps.courtOfCurrentRegion?.() ?? 0;
    }
    return this._faction(id);
  }

  getParentGroupFaction(faction) {
    let parent = faction ?? EMPTY_FACTION;
    while (parent.parent !== 0
      && parent.type !== FACTION_TYPE.Group
      && parent.type !== FACTION_TYPE.Province
      && parent.type !== FACTION_TYPE.Temple) {
      const next = this._faction(parent.parent);
      if (!next) break;
      parent = next;
    }
    return parent;
  }

  // The greetingIndex guard applies only to the reversed ally and enemy tests, as in classic.
  // The enemy arm decreases reputation by 20, where classic set it to 20.
  getGreetingIndex(reputation, npcGroupFaction) {
    let greetingIndex = 8;
    let rep = reputation;
    const npcF = npcGroupFaction ?? EMPTY_FACTION;
    const names = this.npcData;
    const npcName = shownName(npcF);
    for (const guild of (this.deps.guildMemberships?.() ?? [])) {
      const g = this._faction(guild.factionId) ?? EMPTY_FACTION;
      const gName = shownName(g);
      if (npcF.id === g.id) {
        names.npcFactionName = gName;
        names.pcFactionName = gName;
        return { greetingIndex: 0, reputation: rep };
      }
      if ((g.parent !== 0 && npcF.parent !== 0 && g.parent === npcF.parent
        || g.parent === npcF.id
        || npcF.parent === g.id)
        && greetingIndex > 1) {
        names.npcFactionName = npcName;
        names.pcFactionName = gName;
        greetingIndex = 1;
        rep += 15;
      }
      if (isAlly(g, npcF) || (isAlly(npcF, g) && greetingIndex > 2)) {
        names.npcFactionName = npcName;
        names.pcFactionName = gName;
        rep += 10;
        greetingIndex = 2;
      }
      if (isEnemy(g, npcF) || (isEnemy(npcF, g) && greetingIndex > 3)) {
        names.npcFactionName = npcName;
        names.pcFactionName = gName;
        rep -= 20;
        greetingIndex = 3;
      }
      const guildEnemies = [g.enemy1, g.enemy2, g.enemy3];
      const npcEnemies = [npcF.enemy1, npcF.enemy2, npcF.enemy3];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          if (guildEnemies[i] !== 0 && guildEnemies[i] === npcEnemies[j] && greetingIndex > 4) {
            names.npcFactionName = npcName;
            names.pcFactionName = gName;
            names.enemyFactionName = this._factionName(guildEnemies[i]);
            greetingIndex = 4;
            rep += 5;
          }
        }
      }
      const guildAllies = [g.ally1, g.ally2, g.ally3];
      const npcAllies = [npcF.ally1, npcF.ally2, npcF.ally3];
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          if (guildAllies[i] !== 0 && guildAllies[i] === npcAllies[j] && greetingIndex > 5) {
            names.npcFactionName = npcName;
            names.pcFactionName = gName;
            names.allyFactionName = this._factionName(guildAllies[i]);
            greetingIndex = 5;
            rep += 5;
          }
        }
      }
      for (let i = 0; i < 3; i++) {
        const enemy = this._faction(npcEnemies[i]);
        if (enemy && isAlly(g, enemy) && greetingIndex > 6) {
          names.npcFactionName = npcName;
          names.pcFactionName = gName;
          names.enemyFactionName = shownName(enemy);
          greetingIndex = 6;
          rep -= 5;
        }
      }
      for (let i = 0; i < 3; i++) {
        const ally = this._faction(npcAllies[i]);
        if (ally && isEnemy(g, ally) && greetingIndex > 7) {
          names.npcFactionName = npcName;
          names.pcFactionName = gName;
          names.allyFactionName = shownName(ally);
          greetingIndex = 7;
          rep -= 5;
        }
      }
    }
    return { greetingIndex, reputation: rep };
  }

  // At greeting index 8, faction rep 6 to 29 matches neither the warm nor the ordinary arm and falls through to the
  // plain reaction ladder.
  getNPCGreetingRecord() {
    const parentFactionData = this.getParentGroupFaction(this.npcData.factionData);
    if (parentFactionData.type !== FACTION_TYPE.Province) {
      const faction = this.npcData.factionData ?? EMPTY_FACTION;
      const walked = this.getGreetingIndex(faction.rep, parentFactionData);
      const greetingIndex = walked.greetingIndex;
      let reputation = walked.reputation;
      if (faction.sgroup < 5) reputation += this.deps.sgroupReputation?.(faction.sgroup) ?? 0;
      const reaction = randomRangeInclusive(0, 15) - 10;
      if (reputation >= reaction) {
        if (faction.rep >= 30 && greetingIndex !== 8) return GREETINGS[3 * greetingIndex];
        if (faction.rep <= 5 || greetingIndex !== 8) return GREETINGS[1 + 3 * greetingIndex];
      } else {
        this.alreadyRejectedOnce = true;
        return GREETINGS[2 + 3 * greetingIndex];
      }
    }
    if (this.reactionToPlayer >= MIN_VERY_LIKE_REACTION) return VERY_LIKE_GREETING;
    if (this.reactionToPlayer >= MIN_LIKE_REACTION) return LIKE_GREETING;
    if (this.reactionToPlayer >= MIN_NEUTRAL_REACTION) return NEUTRAL_GREETING;
    return DISLIKE_GREETING;
  }

  setTargetMobileNPC(targetMobileNPC, factionData) {
    this.sameTalkTargetAsBefore = false;
    if (targetMobileNPC === this.lastTargetMobileNPC) {
      this.sameTalkTargetAsBefore = true;
      return;
    }
    this.alreadyRejectedOnce = false;
    this.lastTargetMobileNPC = targetMobileNPC;
    this.nameNPC = targetMobileNPC?.nameNPC ?? '';
    this.npcData = newNPCData({
      socialGroup: SOCIAL_GROUP.Commoners,
      guildGroup: 0,
      factionData,
      race: targetMobileNPC?.race ?? '',
      isSpyMaster: false,
    });
    this.deps.onTargetChanged?.({
      kind: NPC_TYPE.Mobile, nameNPC: this.nameNPC,
      portrait: { archive: 'CommonFaces', record: targetMobileNPC?.personFaceRecordId ?? 0 },
    });
    this.deps.assembleTopicListPerson?.();
  }

  setTargetStaticNPC(targetNPC, factionData) {
    this.sameTalkTargetAsBefore = false;
    if (targetNPC === this.lastTargetStaticNPC) {
      this.sameTalkTargetAsBefore = true;
      return;
    }
    this.alreadyRejectedOnce = false;
    this.targetStaticNPC = targetNPC;
    this.lastTargetStaticNPC = targetNPC;
    this.nameNPC = targetNPC?.displayName ?? '';
    const f = factionData ?? EMPTY_FACTION;
    this.npcData = newNPCData({
      socialGroup: f.sgroup < 5 ? f.sgroup : SOCIAL_GROUP.Merchants,
      guildGroup: f.ggroup,
      factionData,
      race: targetNPC?.data?.race ?? '',
      isSpyMaster: false,
    });
    this.deps.onTargetChanged?.({ kind: NPC_TYPE.Static, nameNPC: this.nameNPC });
    this.deps.assembleTopicListPerson?.();
  }

  startNewConversation() {
    this.deps.resetQuestionSession?.();
    if (this.deps.needsTopicListRebuild?.() ?? false) {
      this.deps.assembleTopicLists?.();
      this.deps.clearTopicListRebuild?.();
    }
    this.deps.setupRumorMill?.();
  }

  talkToMobileNPC(targetNPC) {
    this.currentNPCType = NPC_TYPE.Mobile;
    const npcFactionId = this.deps.peopleOfCurrentRegion?.() ?? 0;
    const npcFactionData = this._faction(npcFactionId);
    this.reactionToPlayer = this.deps.reactionToPlayer?.(npcFactionData) ?? 0;
    this.sameTalkTargetAsBefore = false;
    this.setTargetMobileNPC(targetNPC, npcFactionData);
    // The one-answer counter resets after SetTargetNPC, so it lands on the surviving NPCData of a repeat click.
    this.npcData.numAnswersGivenTellMeAboutOrRumors = 0;
    return this.talkToNpc();
  }

  // The offer door is closed to child NPCs, and the parent walk stops on Group, Province, Temple, People, Courts,
  // and Individual.
  talkToStaticNPC(targetNPC, { menu = true, isSpyMaster = false } = {}) {
    let npcFactionData = this.getStaticNPCFactionData(
      targetNPC?.data?.factionID ?? 0, this.deps.buildingType?.() ?? null);
    const isChildNPC = targetNPC?.isChildNPC ?? false;
    const nameSeed = targetNPC?.data?.nameSeed ?? 0;
    if (!isChildNPC && this.isNpcOfferingQuest(nameSeed)) {
      const entry = this.npcsWithWork.get(nameSeed);
      return { kind: 'questOffer', npc: entry.npc, socialGroup: entry.socialGroup, menu };
    }
    if (!isChildNPC && this.isCastleNpcOfferingQuest(nameSeed)) {
      return {
        kind: 'questOffer', npc: targetNPC?.data ?? null,
        socialGroup: (npcFactionData ?? EMPTY_FACTION).sgroup, menu,
      };
    }
    this.currentNPCType = NPC_TYPE.Static;
    while (npcFactionData && npcFactionData.parent !== 0
      && npcFactionData.type !== FACTION_TYPE.Group
      && npcFactionData.type !== FACTION_TYPE.Province
      && npcFactionData.type !== FACTION_TYPE.Temple
      && npcFactionData.type !== FACTION_TYPE.People
      && npcFactionData.type !== FACTION_TYPE.Courts
      && npcFactionData.type !== FACTION_TYPE.Individual) {
      const next = this._faction(npcFactionData.parent);
      if (!next) break;
      npcFactionData = next;
    }
    this.reactionToPlayer = this.deps.reactionToPlayer?.(npcFactionData) ?? 0;
    this.sameTalkTargetAsBefore = false;
    this.setTargetStaticNPC(targetNPC, npcFactionData);
    this.npcData.numAnswersGivenTellMeAboutOrRumors = 0;
    this.npcData.isSpyMaster = isSpyMaster;
    this.npcData.allowGuildResponse = !(!menu && isSpyMaster);
    return this.talkToNpc();
  }

  // alreadyRejectedOnce is tested at the top and again after GetNPCGreetingRecord, which sets it. A rejection found
  // mid-greeting shows that record's raw tokens in a message box and the window never opens.
  talkToNpc() {
    const suppress = this.deps.suppressTalk?.();
    if (suppress) {
      this.deps.messageBox?.(suppress);
      return { kind: 'suppressed', message: suppress };
    }
    if (this.reactionToPlayer < REFUSE_TALK_REACTION || this.alreadyRejectedOnce) {
      this.deps.messageBox?.(NO_RESPONSE_TEXT_ID);
      return { kind: 'noResponse', textId: NO_RESPONSE_TEXT_ID };
    }
    this.npcGreetingText = this.getNPCQuestGreeting();
    if (!this.npcGreetingText) {
      const npcGreetingRecord = this.getNPCGreetingRecord();
      if (this.alreadyRejectedOnce) {
        const tokens = this.deps.randomTokens?.(npcGreetingRecord) ?? null;
        this.deps.messageBox?.(tokens);
        return { kind: 'rejected', record: npcGreetingRecord, tokens };
      }
      this.npcGreetingText = this.deps.expandRandomTextRecord?.(npcGreetingRecord) ?? '';
    }
    if (!this.sameTalkTargetAsBefore) this.deps.resetNPCKnowledge?.();
    this.deps.pushTalkWindow?.();
    this.deps.resetToneSession?.();
    this.toneReactionForTalkSession[0] = 0;
    this.toneReactionForTalkSession[1] = 0;
    this.toneReactionForTalkSession[2] = 0;
    return { kind: 'talk', greeting: this.npcGreetingText };
  }

  get workAvailable() { return this.npcsWithWork.size !== 0; }

  isNpcOfferingQuest(nameSeed) {
    return this.npcsWithWork.has(nameSeed)
      && !(this.deps.isLastNPCClickedAnActiveQuestor?.() ?? false);
  }

  // The pool is stamped only when all three guards pass, so an NPC clicked elsewhere can still be rolled later.
  isCastleNpcOfferingQuest(nameSeed) {
    if (!(this.deps.isPlayerInsideCastle?.() ?? false)
      || this.castleNPCsSpokenTo.has(nameSeed)
      || (this.deps.isLastNPCClickedAnActiveQuestor?.() ?? false)) {
      return false;
    }
    const rand = this._range(4);
    const result = rand === 0;
    this.castleNPCsSpokenTo.set(nameSeed, true);
    return result;
  }

  setRandomQuestor() {
    if (!this.workAvailable) return;
    const keys = [...this.npcsWithWork.keys()];
    this.selectedNpcWorkKey = keys[this._range(keys.length)];
  }

  getQuestorName() {
    const entry = this.npcsWithWork.get(this.selectedNpcWorkKey);
    if (!entry) return '';
    srand(entry.npc.nameSeed);
    return this.deps.fullName?.(entry.npc.nameBank, entry.npc.gender) ?? '';
  }

  getQuestorGender() { return this.npcsWithWork.get(this.selectedNpcWorkKey)?.npc?.gender ?? null; }
  getQuestorLocation() { return this.npcsWithWork.get(this.selectedNpcWorkKey)?.buildingName ?? ''; }

  removeNpcQuestor(nameSeed) { this.npcsWithWork.delete(nameSeed); this._holdSelection(); }

  // A stale questor selection takes the last questor the pool holds, and a selection the pool still holds is left
  // alone.
  _holdSelection() {
    if (this.npcsWithWork.size === 0 || this.npcsWithWork.has(this.selectedNpcWorkKey)) return;
    let last = this.selectedNpcWorkKey;
    for (const k of this.npcsWithWork.keys()) last = k;
    this.selectedNpcWorkKey = last;
  }

  buildQuestorPool(buildings = []) {
    const locationIndex = this.deps.currentLocationIndex?.() ?? 0;
    if (this.exteriorUsedForQuestors === locationIndex) return false;
    this.npcsWithWork.clear();
    const nameBank = this.deps.nameBankOfCurrentRegion?.() ?? 0;
    for (const building of buildings) {
      for (const npc of (building.npcs ?? [])) {
        const factionData = this.getStaticNPCFactionData(npc.factionID ?? 0, building.buildingType);
        const socialGroup = (factionData ?? EMPTY_FACTION).sgroup;
        if (socialGroup !== SOCIAL_GROUP.Merchants
          && socialGroup !== SOCIAL_GROUP.Commoners
          && socialGroup !== SOCIAL_GROUP.Nobility) continue;
        const randomChance = this._range(4);
        if (randomChance < 3) continue;
        if (npc.isChild) continue;
        if (this.npcsWithWork.has(npc.nameSeed)) continue;
        if (!building.isNamedBuilding) continue;
        this.npcsWithWork.set(npc.nameSeed, {
          npc: { ...npc, buildingKey: building.buildingKey, nameBank },
          socialGroup,
          buildingName: building.buildingName,
        });
        this.selectedNpcWorkKey = npc.nameSeed;
      }
      this.exteriorUsedForQuestors = locationIndex;
    }
    return true;
  }

  // The match is the questor's stored NPC data or, for an individual NPC, the faction ids. Tokens expand with
  // reveal true.
  getNPCQuestGreeting() {
    const guild = this.deps.guildOfBuildingFaction?.() ?? null;
    if (this.currentNPCType !== NPC_TYPE.Static) return '';
    const posts = this.deps.questorPostMessages?.() ?? new Map();
    for (const [questID, tokens] of posts) {
      const quest = this.deps.getQuest?.(questID) ?? null;
      if (!quest) continue;
      for (const person of (quest.resources?.values?.() ?? [])) {
        if (!person.isPerson) continue;
        const matches = (this.deps.isNPCDataEqual?.(person.questorData, this.lastTargetStaticNPC?.data) ?? false)
          || (person.isIndividualNPC && person.factionData?.id === (this.lastTargetStaticNPC?.data?.factionID ?? null));
        if (!person.isQuestor || !matches) continue;
        if (guild?.isMember?.()) quest.externalMCP = guild;
        // The post-quest tokens are passed uncloned with the default separator, so an altering macro freezes at its
        // first value.
        this.deps.expandQuestMessage?.(quest, tokens, true);
        return tokensToString(tokens);
      }
    }
    return '';
  }

  getSaveData() {
    return {
      npcsWithWork: [...this.npcsWithWork.entries()].map(([k, v]) => [k, { ...v, npc: { ...v.npc } }]),
      castleNPCsSpokenTo: [...this.castleNPCsSpokenTo.entries()],
    };
  }

  restoreSaveData(data) {
    const d = data ?? {};
    if (d.npcsWithWork != null) {
      this.npcsWithWork = new Map(d.npcsWithWork.map(([k, v]) => [k, { ...v, npc: { ...v.npc } }]));
    }
    if (d.castleNPCsSpokenTo != null) this.castleNPCsSpokenTo = new Map(d.castleNPCsSpokenTo);
    this._holdSelection();
  }

  onWorldChanged() {
    this.deps.raiseTopicListRebuild?.();
    this.deps.getBuildingList?.();
  }

  // Entering a dungeon interior forgets who has been spoken to, so each castle NPC gets a fresh 25% roll. It asks
  // for no rebuild.
  onEnterDungeonInterior() {
    this.castleNPCsSpokenTo.clear();
  }

  onStartGame() {
    this.deps.clearQuestInfo?.();
    this.deps.clearRumorMill?.();
  }
}

export const OOPS_PORTRAIT_RECORD = 410;
export function portraitIndexFromStaticNPCBillboard(data, { factionData = null, flatFaceIndex = null } = {}) {
  const f = factionData ?? EMPTY_FACTION;
  if (f.type === FACTION_TYPE.Individual) {
    return { archive: (f.face ?? 0) > 60 ? 'CommonFaces' : 'SpecialFaces', record: f.face ?? 0 };
  }
  let record = OOPS_PORTRAIT_RECORD;
  const flat = (data?.gender ?? 0) === GENDERS.Female ? (f.flat2 ?? 0) : (f.flat1 ?? 0);
  const fromFaction = flatFaceIndex?.(flatArchive(flat), flatRecord(flat)) ?? -1;
  if (fromFaction >= 0) record = fromFaction;
  const fromBillboard = flatFaceIndex?.(data?.billboardArchiveIndex ?? 0, data?.billboardRecordIndex ?? 0) ?? -1;
  if (fromBillboard >= 0) record = fromBillboard;
  return { archive: 'CommonFaces', record };
}
