// The talk macro data source: the macro table, the talk context, and the expansion walk over talk records.
import { tokensToString } from './rumorMill.js';
import { QUESTION_TYPE } from './topicTree.js';
import { TALK_STRINGS } from './answerPipeline.js';
import { getMacroValue, macroTableCoverage, statsMacroSource } from '../systems/quest/questMacros.js';
import { GENDERS } from '../characters/nameHelper.js';

export const MACRO_SYMBOLS = Object.freeze((() => {
  const { handled, nulls } = macroTableCoverage();
  return [...handled, ...nulls];
})());

export const TALK_MACROS = Object.freeze([
  '%n', '%nam', '%bn',
  '%fn', '%fn2', '%mn', '%mn2',
  '%di', '%hnt', '%hnt2', '%oth',
  '%g', '%g1', '%G', '%G1', '%g2', '%G2', '%g3', '%G3', '%g4', '%G4',
  '%pqn', '%pqp',
]);

export const TALK_SOURCE_METHODS = Object.freeze([
  'name', 'femaleName', 'maleName', 'direction', 'dialogHint',
  'dialogHint2', 'oath', 'pronoun', 'pronoun2', 'pronoun3', 'pronoun4',
  'potentialQuestorName', 'potentialQuestorLocation',
]);

export const OATH_BASE_TEXT_ID = 201;

// The object holds exactly the 13 TALK_SOURCE_METHODS; a missing method is the classic [srcDataUnknown] answer.
export function talkMacroSource(ctx) {
  const text = (key) => ctx.localizedText?.(key) ?? TALK_STRINGS[key] ?? '';
  const item = () => ctx.pipeline?.currentQuestionListItem ?? null;
  const qt = () => item()?.questionType ?? null;
  const err = () => text('resolvingError');
  const female = () => ctx.questorGender?.() === GENDERS.Female;

  return {
    // greetingNameNPC is live for one expansion. When it is empty, %n falls back to a random full name.
    name() {
      const greeting = ctx.pipeline?.greetingNameNPC ?? '';
      if (greeting) return greeting;
      return ctx.randomFullName?.() ?? null;
    },

    femaleName() { return ctx.fullName?.('female') ?? null; },

    // MaleName adds 3547 to the DFRandom seed before drawing and subtracts it after.
    maleName() {
      ctx.bumpSeed?.(3547);
      const name = ctx.fullName?.('male') ?? null;
      ctx.bumpSeed?.(-3547);
      return name;
    },

    direction() {
      const t = qt();
      if (t === QUESTION_TYPE.LocalBuilding || t === QUESTION_TYPE.Person) {
        return ctx.pipeline.getKeySubjectLocationCompassDirection();
      }
      return err();
    },

    dialogHint() {
      const t = qt();
      if (t === QUESTION_TYPE.LocalBuilding) return ctx.pipeline.getKeySubjectBuildingHint();
      if (t === QUESTION_TYPE.Person) return ctx.pipeline.getKeySubjectPersonHint();
      if (t === QUESTION_TYPE.QuestLocation || t === QUESTION_TYPE.QuestPerson || t === QUESTION_TYPE.QuestItem) {
        return ctx.pipeline.getDialogHint(item());
      }
      if (t === QUESTION_TYPE.OrganizationInfo) return ctx.pipeline.getOrganizationInfo(item());
      return err();
    },
    dialogHint2() {
      const t = qt();
      if (t === QUESTION_TYPE.LocalBuilding) return ctx.pipeline.getKeySubjectBuildingHint();
      if (t === QUESTION_TYPE.Person) return ctx.pipeline.getKeySubjectPersonHint();
      if (t === QUESTION_TYPE.QuestLocation || t === QUESTION_TYPE.QuestPerson || t === QUESTION_TYPE.QuestItem) {
        return ctx.pipeline.getDialogHint2(item());
      }
      if (t === QUESTION_TYPE.OrganizationInfo) return ctx.pipeline.getOrganizationInfo(item());
      return err();
    },

    oath() {
      let race = ctx.session?.npcData?.race ?? null;
      if (!race) race = ctx.raceOfCurrentRegion?.() ?? null;
      const oathId = ctx.factionRaceId?.(race) ?? 0;
      return ctx.randomText?.(OATH_BASE_TEXT_ID + oathId) ?? null;
    },

    // The four pronouns use the potential questor's gender, and anything that is not Female is he.
    // Pronoun2self is not overridden, so %g2self answers [srcDataUnknown].
    pronoun() { return text(female() ? 'pronounShe' : 'pronounHe'); },
    pronoun2() { return text(female() ? 'pronounHer' : 'pronounHim'); },
    pronoun3() { return text(female() ? 'pronounHer2' : 'pronounHis'); },
    pronoun4() { return text(female() ? 'pronounHers' : 'pronounHis2'); },

    potentialQuestorName() { return ctx.session?.getQuestorName() ?? null; },
    potentialQuestorLocation() { return ctx.session?.getQuestorLocation() ?? null; },
  };
}

export function talkMacroHooks(ctx) {
  const base = ctx?.hooks ?? {};
  const p = ctx?.pipeline ?? null;
  if (!p) return base;
  return {
    ...base,
    world: {
      ...(base.world ?? {}),
      talkKeySubjectType: () => p.currentKeySubjectType,
      talkKeySubject: () => p.currentKeySubject,
      talkWorkString: () => p.getWorkString(),
      talkCurrentQuestionListItem: () => p.currentQuestionListItem ?? null,
      talkMarkLocationOnMap: () => p.markLocationOnMap,
      markKeySubjectLocationOnMap: () => p.markKeySubjectLocationOnMap(),
      talkLocationOfRegionalBuilding: () => p.locationOfRegionalBuilding,
      talkHonoric: () => p.getHonoric(ctx.playerGender?.() ?? base.playerGender?.() ?? ''),
      talkPCGreetingOrFollowUpText: () => p.getPCGreetingOrFollowUpText(
        ctx.toneIndex?.() ?? 1,
        ctx.session?.reactionToPlayer ?? 0,
        ctx.session?.nameNPC ?? '',
      ),
    },
  };
}

export function statDescriptionRows(rows, entity) {
  if (!entity || !rows?.length) return rows ?? [];
  const mcp = { source: statsMacroSource(entity) };
  const hooks = { playerEntity: () => entity };
  const handlers = {};
  for (const symbol of MACRO_SYMBOLS) handlers[symbol] = () => getMacroValue(symbol, mcp, hooks);
  const tokens = rows.map((r) => ({ text: typeof r === 'string' ? r : String(r?.text ?? '') }));
  expandTalkMacros(tokens, handlers);
  return rows.map((r, i) => (typeof r === 'string' ? tokens[i].text : { ...r, text: tokens[i].text }));
}

export function talkMacroHandlers(ctx, mcp = { source: talkMacroSource(ctx) }) {
  const hooks = talkMacroHooks(ctx);
  const table = {};
  for (const symbol of MACRO_SYMBOLS) table[symbol] = () => getMacroValue(symbol, mcp, hooks);
  return table;
}

export function expandMessageBoxTokens(tokens, ctx) {
  const copy = (tokens ?? []).map((t) => ({ ...t }));
  expandTalkMacros(copy, talkMacroHandlers(ctx, null));
  for (const tk of copy) if (typeof tk.text === 'string') tk.text = speakable(tk.text);
  return copy;
}

export const MACRO_TERMINATORS = Object.freeze([
  ' ', '%', '.', ',', "'", '?', '!', '/', '(', ')', '{', '}', '[', ']', '"', ';', ':', '|',
]);

// A macro named twice in a record evaluates once per call, so %fn names the same person twice.
// `|` ends a macro and is swallowed, so `%di|ern` becomes "southern".
export function expandTalkMacros(tokens, handlers) {
  const cache = new Map();
  const valueOf = (name) => {
    if (cache.has(name)) return cache.get(name);
    const v = name in handlers ? String(handlers[name]() ?? '') : `${name}[undefined]`;
    cache.set(name, v);
    return v;
  };
  for (const token of tokens ?? []) {
    const text = token?.text;
    if (typeof text !== 'string' || text.indexOf('%') < 0) continue;
    let out = '';
    let currentPos = 0;
    let macroPos;
    while ((macroPos = text.indexOf('%', currentPos)) >= 0) {
      let endPos = macroPos + 1;
      while (endPos < text.length && !MACRO_TERMINATORS.includes(text[endPos])) endPos++;
      out += text.slice(currentPos, macroPos);
      out += valueOf(text.slice(macroPos, endPos));
      currentPos = endPos;
      if (currentPos < text.length && text[currentPos] === '|') currentPos++;
    }
    out += text.slice(currentPos);
    token.text = out;
  }
  return tokens;
}

export function expandRandomTextRecord(recordIndex, ctx) {
  const tokens = (ctx.randomTokens?.(recordIndex) ?? []).map((t) => ({ ...t }));
  expandTalkMacros(tokens, talkMacroHandlers(ctx));
  return speakable(tokensToString(tokens, false));
}

// An `[undefined]` sentinel is dropped from spoken text only, with the surrounding whitespace collapsed.
// The other sentinels speak, and unknownTalkMacros() records each unknown symbol once.
const UNKNOWN_MACRO = /(\s*)(%[^[\s]*)\[undefined\](\s*)/g;
const seenUnknownMacros = new Set();
export function unknownTalkMacros() { return [...seenUnknownMacros]; }
export function resetUnknownTalkMacros() { seenUnknownMacros.clear(); }
export function speakable(text) {
  if (typeof text !== 'string' || !text.includes('[undefined]')) return text;
  return text.replace(UNKNOWN_MACRO, (_, pre, symbol, post) => {
    if (!seenUnknownMacros.has(symbol)) {
      seenUnknownMacros.add(symbol);
      console.warn(`talk: ${symbol} is a classic macro Daggerfall Unity never implemented (MacroHelper.cs has no row) - rendering nothing`);
    }
    return pre && post ? ' ' : '';
  });
}
