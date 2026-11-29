// The rumor mill: the classic rumor list, the questor post-quest dictionary, and the rumor and news lookups.

import { getInt } from '../platform/settings.js';
import { dice100 } from '../combat/formulas.js';
import { localizedText } from '../ui/textManager.js';

export const RUMOR_TYPE = Object.freeze({ CommonRumor: 0, QuestProgressRumor: 1, QuestRumorMill: 2 });

export const ALLOWED_BULLETIN_TEXT_IDS = Object.freeze([1475, 1476, 1477, 1478, 1479, 1482, 1483]);

export const OUT_OF_NEWS_RECORD_INDEX = 1457;

export const MAX_ANSWERS_TELL_ME_ABOUT_OR_RUMORS = 1;

// The TTL literal is 43140 classic minutes, a hair under 30 days, not 43200.
export const NON_QUEST_RUMOR_TTL_MINUTES = 43140;

export const DEFAULT_QUEST_RUMOR_WEIGHT = 50;

export const RESOLVING_ERROR = '...never mind...';
export const resolvingErrorText = () => localizedText('resolvingError', RESOLVING_ERROR);

export function tokensToString(tokens, addSpaceAtTokenEnd = true) {
  const separator = addSpaceAtTokenEnd ? ' ' : '';
  let out = '';
  for (const token of tokens ?? []) {
    out += (token.text != null && token.text !== '') ? token.text : separator;
  }
  return out;
}

export class RumorMill {
  constructor(deps = {}) {
    this.deps = deps;
    this.listRumorMill = [];
    this.dictQuestorPostQuestMessage = new Map();
    this.defaultSession = { numAnswersGivenTellMeAboutOrRumors: 0, isSpyMaster: false };
  }

  _rolls() { return this.deps.rolls ?? Math.random; }
  _now() { return this.deps.nowClassicMinutes?.() ?? 0; }
  _range(n) { return Math.floor(this._rolls()() * n); }

  // The token parse runs before the three skip gates, in the classic order.
  importClassicRumor(rumor, readTokens) {
    const tokens = readTokens(rumor.rumorText);
    if ((rumor.flags & 4) !== 0) return;
    if ((rumor.flags & 1) !== 0) return;
    if (rumor.npcID !== 0) return;
    this.listRumorMill.push({
      rumorType: RUMOR_TYPE.CommonRumor,
      listRumorVariants: [tokens],
      questID: 0,
      timeLimit: rumor.timeLimit,
      faction1: rumor.faction1,
      faction2: rumor.faction2,
      regionID: rumor.regionID,
      flags: rumor.flags,
      type: rumor.type,
      textID: 0,
    });
  }

  addNonQuestRumor(faction1, faction2, regionID, type, textId) {
    const tokens = this.deps.getRandomTokens?.(textId) ?? [];
    this.listRumorMill.push({
      rumorType: RUMOR_TYPE.CommonRumor,
      listRumorVariants: [tokens],
      questID: 0,
      timeLimit: this._now() + NON_QUEST_RUMOR_TTL_MINUTES,
      faction1, faction2, regionID, type,
      flags: this.getFlagsForNewRumor(type),
      textID: textId,
    });
  }

  getFlagsForNewRumor(type) {
    switch (type) {
      case 10: case 18: case 7: case 4: case 28: case 27: case 26:
        return 1;
      default:
        return 8;
    }
  }

  // The refresh cull removes every entry with timeLimit < now, quest entries' 0 included.
  refreshRumorMill() {
    const now = this._now();
    this.listRumorMill = this.listRumorMill.filter((x) => !(x.timeLimit < now));
  }

  getValidRumors(readingSign = false) {
    const valid = [];
    for (const entry of this.listRumorMill) {
      // The bulletin filter matches entry.textID against the allowed ids and runs first, before any type check.
      if (readingSign && !ALLOWED_BULLETIN_TEXT_IDS.includes(entry.textID)) continue;
      if (entry.questID !== 0 && this.deps.questAway?.(entry.questID)) continue;
      if (entry.rumorType === RUMOR_TYPE.CommonRumor) {
        if (entry.regionID !== -1 && entry.regionID !== (this.deps.currentRegionIndex?.() ?? -1)) continue;
        // Sign rumors never speak, and spoken rumors never post.
        if (!readingSign && (entry.flags & 1) === 1) continue;
        if (readingSign && (entry.flags & 1) !== 1) continue;
        if (entry.faction1 !== 0 || entry.faction2 !== 0 || entry.type !== 100) {
          // A faction carrying flags & 1 suppresses its rumors 75% of the time.
          const f1 = entry.faction1 !== 0 ? this.deps.getFactionData?.(entry.faction1) : null;
          const f2 = entry.faction2 !== 0 ? this.deps.getFactionData?.(entry.faction2) : null;
          if (((f1 && (f1.flags & 1) === 1) || (f2 && (f2.flags & 1) === 1)) && dice100(75, this._rolls()())) continue;
        }
      }
      valid.push(entry);
    }
    return valid;
  }

  // The running weighted choice takes each entry with probability weight / (totalSoFar + weight).
  weightedRandomRumor(validRumors) {
    const questRumorWeight = this.deps.questRumorWeight ?? getInt('GUI', 'QuestRumorWeight', 1, 100);
    let totalWeight = 0;
    let selected = validRumors[0];
    for (const rumor of validRumors) {
      const weight = rumor.questID !== 0 ? questRumorWeight : 1;
      const r = this._range(totalWeight + weight);
      if (r >= totalWeight) selected = rumor;
      totalWeight += weight;
    }
    return selected;
  }

  _resolveRegionID(entry) {
    if (entry.regionID !== -1) return entry.regionID;
    const f1 = this.deps.getFactionData?.(entry.faction1);
    if (f1 && f1.region !== -1) return f1.region;
    const f2 = this.deps.getFactionData?.(entry.faction2);
    if (f2 && f2.region !== -1) return f2.region;
    return this.deps.currentRegionIndex?.() ?? -1;
  }

  _expandCommon(entry, tokens) {
    const ctx = { faction1: entry.faction1, faction2: entry.faction2, regionID: this._resolveRegionID(entry) };
    return this.deps.expandCommonTokens?.(tokens, ctx) ?? tokens;
  }

  // Without an npcSession argument a field here holds the counter, since a counter rebuilt per call would never
  // close the gate.
  getNewsOrRumors(npcSession = this.defaultSession) {
    if (npcSession.numAnswersGivenTellMeAboutOrRumors < MAX_ANSWERS_TELL_ME_ABOUT_OR_RUMORS
      || npcSession.isSpyMaster || (this.deps.npcsKnowEverything?.() ?? false)) {
      let news = this.deps.resolvingError?.() ?? resolvingErrorText();
      const validRumors = this.getValidRumors();
      if (validRumors.length === 0) return this.deps.expandRandomTextRecord?.(OUT_OF_NEWS_RECORD_INDEX) ?? '';
      const entry = this.weightedRandomRumor(validRumors);
      if (entry.rumorType === RUMOR_TYPE.CommonRumor) {
        if (entry.listRumorVariants != null) {
          const tokens = this._expandCommon(entry, entry.listRumorVariants[0]);
          news = tokensToString(tokens, false);
        }
      } else if (entry.rumorType === RUMOR_TYPE.QuestRumorMill || entry.rumorType === RUMOR_TYPE.QuestProgressRumor) {
        const variant = this._range(entry.listRumorVariants.length);
        news = this.deps.expandQuestTokens?.(entry.questID, entry.listRumorVariants[variant])
          ?? tokensToString(entry.listRumorVariants[variant]);
      }
      npcSession.numAnswersGivenTellMeAboutOrRumors++;
      return news;
    }
    return this.deps.expandRandomTextRecord?.(OUT_OF_NEWS_RECORD_INDEX) ?? '';
  }

  getNewsOrRumorsForBulletinBoard() {
    const validRumors = this.getValidRumors(true);
    if (validRumors.length === 0) return null;
    const validRumor = validRumors.find((x) => x.rumorType === RUMOR_TYPE.CommonRumor) ?? null;
    if (validRumor && validRumor.listRumorVariants != null) {
      return this._expandCommon(validRumor, validRumor.listRumorVariants[0]);
    }
    return null;
  }

  addQuestRumorToRumorMill(questID, message) {
    if (message == null) throw new Error('AddQuestRumorToRumorMill(): Message cannot be null.');
    const listRumorVariants = [];
    for (let i = 0; i < message.variants.length; i++) {
      listRumorVariants.push(message.getTextTokensByVariant(i, false));
    }
    this.listRumorMill.push({
      rumorType: RUMOR_TYPE.QuestRumorMill, questID, listRumorVariants,
      timeLimit: 0, faction1: 0, faction2: 0, regionID: 0, flags: 0, type: 0, textID: 0,
    });
  }

  addQuestRumorTokensToRumorMill(questID, listTokens) {
    if (listTokens.length > 0) {
      this.listRumorMill.push({
        rumorType: RUMOR_TYPE.QuestRumorMill, questID, listRumorVariants: listTokens,
        timeLimit: 0, faction1: 0, faction2: 0, regionID: 0, flags: 0, type: 0, textID: 0,
      });
    }
  }

  addOrReplaceQuestProgressRumor(questID, message) {
    if (message == null) throw new Error('AddOrReplaceQuestProgressRumor(): Message cannot be null.');
    let i;
    for (i = 0; i < this.listRumorMill.length; i++) {
      if (this.listRumorMill[i].rumorType === RUMOR_TYPE.QuestProgressRumor && this.listRumorMill[i].questID === questID) break;
    }
    const listRumorVariants = [];
    for (let v = 0; v < message.variants.length; v++) {
      listRumorVariants.push(message.getTextTokensByVariant(v, false));
    }
    if (i >= this.listRumorMill.length) {
      this.listRumorMill.push({
        rumorType: RUMOR_TYPE.QuestProgressRumor, questID, listRumorVariants,
        timeLimit: 0, faction1: 0, faction2: 0, regionID: 0, flags: 0, type: 0, textID: 0,
      });
    } else {
      this.listRumorMill[i].listRumorVariants = listRumorVariants;
    }
  }

  removeQuestRumorsFromRumorMill(questID) {
    this.listRumorMill = this.listRumorMill.filter((e) => !(e.rumorType === RUMOR_TYPE.QuestRumorMill && e.questID === questID));
  }

  removeQuestProgressRumorsFromRumorMill(questID) {
    this.listRumorMill = this.listRumorMill.filter((e) => !(e.rumorType === RUMOR_TYPE.QuestProgressRumor && e.questID === questID));
  }

  // One slot per quest, and the last write wins.
  addQuestorPostQuestMessage(questID, message) {
    if (message == null) throw new Error('AddQuestorPostQuestMessage(): Message cannot be null.');
    this.dictQuestorPostQuestMessage.set(questID, message.getTextTokens(0, this._rolls(), false));
  }

  removeQuestorPostQuestMessage(questID) {
    this.dictQuestorPostQuestMessage.delete(questID);
  }

  getQuestorPostQuestMessage(questID) {
    return this.dictQuestorPostQuestMessage.get(questID) ?? null;
  }

  removeOrphanedQuestRumors(hasQuest) {
    for (let i = this.listRumorMill.length - 1; i >= 0; i--) {
      const entry = this.listRumorMill[i];
      if (entry.rumorType === RUMOR_TYPE.QuestRumorMill || entry.rumorType === RUMOR_TYPE.QuestProgressRumor) {
        if (!hasQuest(entry.questID)) {
          console.log(`Save data contains orphaned rumors for quest with id ${entry.questID}. Removing these rumors...`);
          this.listRumorMill.splice(i, 1);
        }
      }
    }
  }

  getSaveData() {
    return {
      listRumorMill: structuredClone(this.listRumorMill),
      dictQuestorPostQuestMessage: [...this.dictQuestorPostQuestMessage.entries()].map(([questID, tokens]) => ({ questID, tokens: structuredClone(tokens) })),
    };
  }

  restoreSaveData(data) {
    if (!data) return;
    this.listRumorMill = structuredClone(data.listRumorMill ?? []);
    this.dictQuestorPostQuestMessage = new Map((data.dictQuestorPostQuestMessage ?? []).map((r) => [r.questID, structuredClone(r.tokens)]));
  }
}
