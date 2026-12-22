import { getMessageResources, getMacro, MACRO_TYPES, expandQuestMessage } from '../systems/quest/questMacros.js';
import { SITE_TYPES } from '../systems/quest/place.js';
import { getSeed, setSeed } from '../formats/dfRandom.js';
import { REGION_NAMES, patchRegionIndex } from '../formats/mapsFile.js';
import { questRail, journalLines, questTitleOf, QUEST_URGENT_SECONDS } from './questRail.js';
import { localizedText, formatText, tryGetLocalizedText, TextCollections } from './textManager.js';

export function lastPlaceMentionedInMessage(message, roll = Math.random) {
  const resources = getMessageResources(message, roll);
  if (!resources || resources.length === 0) return null;
  let lastPlace = null;
  for (const resource of resources) if (resource?.isPlace) lastPlace = resource;
  return lastPlace;
}

const QUIET_ROLL = () => 0;

const _warned = new Set();
function warnOnce(key, text) {
  if (_warned.has(key)) return;
  _warned.add(key);
  console.warn(text);
}

export function quietTokens(message) {
  if (!message) return null;
  const quest = message.parentQuest ?? null;
  try {
    return quietly(quest, () => message.getTextTokens(-1, QUIET_ROLL, true, false));
  } catch (e) {
    warnOnce(`${quest?.uid}:${message.id}`, `[quest lens] message ${message.id} of ${quest?.questName ?? 'a quest'} does not expand (${e?.message ?? e}); it reads as nothing`);
    return null;
  }
}

function quietly(quest, fn) {
  const seed = getSeed();
  const kept = quest ? {
    resource: quest.lastResourceReferenced,
    place: quest.lastPlaceReferenced,
    logId: quest.currentLogMessageId,
    rolls: quest.rolls,
    hooks: quest.hooks,
  } : null;
  if (quest) {
    quest.rolls = QUIET_ROLL;
    // A letter signoff reveals names through the hooks with no reveal flag, so the read's hooks answer nothing.
    if (quest.hooks) quest.hooks = Object.create(quest.hooks, { addDialog: { value: () => {} }, dialogLink: { value: () => {} } });
  }
  // A quest letter's name draws its variant on Math.random, so the engine roll is quiet for the read too.
  const engineRoll = Math.random;
  Math.random = QUIET_ROLL;
  try {
    return fn();
  } finally {
    Math.random = engineRoll;
    setSeed(seed);
    if (quest) {
      quest.lastResourceReferenced = kept.resource;
      quest.lastPlaceReferenced = kept.place;
      quest.currentLogMessageId = kept.logId;
      quest.rolls = kept.rolls;
      quest.hooks = kept.hooks;
    }
  }
}

export function quietText(quest, text, key = null) {
  const own = key ? tryGetLocalizedText(TextCollections.TextQuests, `QL.${key}`) : undefined;
  const raw = typeof own === 'string' && own.trim() ? own : String(text ?? '');
  if (!quest) return raw;
  try {
    return quietly(quest, () => {
      const tokens = [{ text: raw, formatting: 'text' }];
      expandQuestMessage(quest, tokens, false);
      return String(tokens[0].text ?? raw).replace(/\s+/g, ' ').trim();
    });
  } catch (e) {
    const once = `${quest?.uid}:ql:${key ?? raw}`;
    if (!_warned.has(once)) { _warned.add(once); console.warn(`[quest lens] the line "${raw}" of ${quest?.questName ?? 'a quest'} does not expand (${e?.message ?? e}); it reads as written`); }
    return raw;
  }
}

export function quietLines(message) {
  const tokens = quietTokens(message);
  return tokens ? journalLines(tokens) : null;
}

const SITE_KIND = Object.freeze({ [SITE_TYPES.Town]: 'town', [SITE_TYPES.Dungeon]: 'dungeon', [SITE_TYPES.Building]: 'building' });

export function clocksNamed(message) {
  const named = new Set();
  if (typeof message?.getTextTokens !== 'function') return named;
  for (const token of message.getTextTokens(0, QUIET_ROLL, false)) {
    if (!token.text) continue;
    for (const word of token.text.split(' ')) {
      const macro = getMacro(word);
      if (macro.type === MACRO_TYPES.DetailsMacro && macro.symbol) named.add(macro.symbol);
    }
  }
  return named;
}

function saidOf(message, symbolName) {
  const said = new Set();
  if (!symbolName) return said;
  for (const token of message.getTextTokens(0, QUIET_ROLL, false)) {
    if (!token.text) continue;
    for (const word of token.text.split(' ')) {
      const macro = getMacro(word);
      if (macro.symbol === symbolName && macro.type >= MACRO_TYPES.NameMacro1 && macro.type <= MACRO_TYPES.NameMacro4) said.add(macro.type);
    }
  }
  return said;
}

export function entryTarget(message, where = {}) {
  if (typeof message?.getTextTokens !== 'function') return null;
  let place = lastPlaceMentionedInMessage(message, QUIET_ROLL);
  const moved = place ? null : movedSiteOf(message);
  if (moved) place = moved;
  const site = place?.siteDetails ?? null;
  if (!site?.locationName) return null;
  const said = saidOf(message, place.symbol?.name);
  const onMap = where.canFindPlace ? !!where.canFindPlace(site.regionName, site.locationName) : null;
  const hereByName = !!where.currentLocationName && site.locationName === where.currentLocationName();
  const here = hereByName && onMap !== false;
  const named = onMap === true || here || !!moved || said.has(MACRO_TYPES.NameMacro2) || said.has(MACRO_TYPES.NameMacro3);
  const regionIndex = patchRegionIndex(site.regionIndex ?? 0, site.regionName ?? '');
  return {
    symbol: place.symbol?.name ?? null,
    kind: named ? (SITE_KIND[site.siteType] ?? null) : null,
    locationName: named ? site.locationName : null,
    regionName: onMap === true || here || moved || said.has(MACRO_TYPES.NameMacro4) ? (REGION_NAMES[regionIndex] ?? site.regionName ?? null) : null,
    buildingName: said.has(MACRO_TYPES.NameMacro1) ? (site.buildingName ?? null) : null,
    building: said.has(MACRO_TYPES.NameMacro1) && site.siteType === SITE_TYPES.Building && site.buildingKey > 0
      ? { mapId: site.mapId ?? 0, buildingKey: site.buildingKey } : null,
    onMap,
    here,
    find: onMap === true && !hereByName ? { regionIndex: site.regionIndex ?? 0, regionName: site.regionName ?? '', locationName: site.locationName } : null,
    // The same place, kept while the player stands in it, so the compass can still lead to its entrance or building.
    place: onMap === true || here ? { regionIndex: site.regionIndex ?? 0, regionName: site.regionName ?? '', locationName: site.locationName } : null,
  };
}

function movedSiteOf(message) {
  let out = null;
  for (const r of getMessageResources(message, QUIET_ROLL) ?? []) {
    if (!r?.isPerson || !r.assignedPlaceSymbol) continue;
    const p = message.parentQuest?.getPlace?.(r.assignedPlaceSymbol);
    if (p?.siteDetails?.nearSite) out = p;
  }
  return out;
}

export const locationInRegionText = (locationName, regionName) =>
  formatText(localizedText('locationInRegionProvince', '{0} in {1} province'), locationName, regionName);

export const WHERE_TEXT = Object.freeze({
  somewhere: (regionName) => `Somewhere in ${regionName} province`,
  here: 'you are here',
  offMap: 'Not on your map yet. Ask around for directions.',
  show: 'Show on map',
  showLabel: (place) => `Show on map: ${place}`,
});

export function targetWords(target) {
  if (!target) return null;
  const place = target.locationName
    ? (target.regionName ? locationInRegionText(target.locationName, target.regionName) : target.locationName)
    : (target.regionName ? WHERE_TEXT.somewhere(target.regionName) : null);
  if (!place && !target.buildingName) return null;
  const where = [target.buildingName, place].filter(Boolean).join(', ');
  return {
    where: target.here ? `${where} (${WHERE_TEXT.here})` : where,
    note: target.locationName && target.onMap === false ? WHERE_TEXT.offMap : null,
    find: target.find ?? null,
    town: place,
  };
}

function entryKey(row, step, message) {
  return step ? `${row?.id}|${step.stepID}|${step.messageID}|${step.time}` : `${row?.id}|m${message?.id}`;
}

const newsKey = (id, e) => (e.stepID != null ? `${id}|${e.stepID}|${e.messageID}` : `${id}|m${e.messageID}`);

export const currentObjective = (ql) => {
  const open = (ql?.objectives ?? []).filter((o) => o.state === 'open');
  return (open.find((o) => !o.optional) ?? open[0])?.text ?? null;
};

export class QuestLens {
  constructor({ questLog = null } = {}) {
    this._questLog = questLog;
    this._text = new Map();
    this._named = new Map();
    this._namedBy = new Map();
    this._last = null;
    this._known = new Set();
  }

  reset() {
    this._last = null;
    this._known.clear();
    this._text.clear();
    this._named.clear();
    this._namedBy.clear();
  }

  rereadText() { this._text.clear(); }

  look(where = {}) {
    const log = this._questLog?.() ?? { active: [], ended: [] };
    const read = new Set();
    const rail = questRail({ active: log.active ?? [], finished: [] }, (message, step, row) => {
      const key = entryKey(row, step, message);
      read.add(key);
      if (!this._text.has(key)) this._text.set(key, quietLines(message));
      if (!this._named.has(key)) this._named.set(key, clocksNamed(message));
      return this._text.get(key);
    });
    for (const key of this._text.keys()) if (!read.has(key)) { this._text.delete(key); this._named.delete(key); }

    const walk = new Map((log.active ?? []).map((a) => [String(a.id), a]));
    const quests = rail.active.map((r) => {
      const entries = r.written.map((e, i) => ({
        key: entryKey(r, e.step, e.message),
        stepID: e.step?.stepID ?? null,
        messageID: e.step?.messageID ?? e.message?.id ?? null,
        time: e.step?.time ?? null,
        lines: e.lines,
        target: i === r.written.length - 1 ? entryTarget(e.message, where) : null,
      }));
      const latest = entries[entries.length - 1];
      const named = this._namedBy.get(r.id) ?? new Set();
      for (const e of entries) for (const c of this._named.get(e.key) ?? []) named.add(c);
      this._namedBy.set(r.id, named);
      let clockSeconds = null;
      for (const c of walk.get(String(r.id))?.clocks ?? []) {
        if (named.has(c.name) && Number.isFinite(c.seconds)) clockSeconds = clockSeconds == null ? c.seconds : Math.min(clockSeconds, c.seconds);
      }
      return {
        key: r.key,
        id: r.id,
        name: r.name,
        title: questTitleOf(r.name),
        questName: r.questName,
        main: r.main,
        clockSeconds,
        urgent: clockSeconds != null && clockSeconds < QUEST_URGENT_SECONDS,
        entries,
        latest,
        updatedAt: latest.time,
        target: latest.target,
        words: targetWords(latest.target),
        objective: currentObjective(walk.get(String(r.id))?.ql),
        objectivesDone: (walk.get(String(r.id))?.ql?.objectives ?? []).filter((o) => o.state === 'done').map((o) => ({ id: o.id, text: o.text })),
      };
    });

    const events = this._last ? this._diff(quests, log.ended ?? []) : [];
    for (const q of quests) this._known.add(q.id);
    const away = new Set((log.shelved ?? []).map((q) => q.id));
    const live = new Set(quests.map((q) => q.id));
    for (const id of this._namedBy.keys()) if (!live.has(id) && !away.has(id)) this._namedBy.delete(id);
    const last = new Map(quests.map((q) => [q.id, { title: q.title, main: q.main, clockSeconds: q.clockSeconds, newsKeys: q.entries.map((e) => newsKey(q.id, e)), done: q.objectivesDone.map((o) => o.id) }]));
    for (const [id, was] of this._last ?? []) if (away.has(id) && !last.has(id)) last.set(id, was);
    this._last = last;
    return { quests, events };
  }

  _diff(quests, ended) {
    const events = [];
    const now = new Set();
    for (const q of quests) {
      now.add(q.id);
      const was = this._last.get(q.id);
      const base = { id: q.id, title: q.title, main: q.main };
      // A quest shown before is not started again when it returns after a look with no entries.
      if (!was && !this._known.has(q.id)) {
        events.push({ type: 'started', ...base });
        continue;
      }
      const had = new Set(was?.newsKeys ?? []);
      const fresh = q.entries.filter((e) => !had.has(newsKey(q.id, e))).map((e) => e.key);
      if (fresh.length) events.push({ type: 'updated', ...base, entries: fresh });
      const doneNow = q.objectivesDone.filter((o) => !(was?.done ?? []).includes(o.id));
      if (was && doneNow.length) events.push({ type: 'objective', ...base, text: doneNow[doneNow.length - 1].text });
      if (was?.clockSeconds != null && was.clockSeconds >= QUEST_URGENT_SECONDS && q.urgent) {
        events.push({ type: 'urgent', ...base, clockSeconds: q.clockSeconds });
      }
    }
    const verdicts = new Map(ended.map((e) => [e.id, e]));
    for (const [id, was] of this._last) {
      if (now.has(id)) continue;
      const verdict = verdicts.get(id);
      if (!verdict) continue;
      events.push({ type: verdict.success ? 'completed' : 'ended', id, title: was.title, main: was.main });
      this._known.delete(id);
    }
    return events;
  }
}
