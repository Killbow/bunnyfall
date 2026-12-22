import { NAME_FULL_MAX, fittingName } from '../characters/names.js';
import { rollStats, rollSkills, STAT_KEYS_ORDER, statTotal, spellPoints, spellPointMultiplier, spendPoolLowest } from '../characters/chargen.js';
import { QUESTION_COUNT, NO_CLASS_INDEX, displayQuestion, pickQuestionIndices, answerWeightIndex, resolveClassIndex } from '../characters/classQuestions.js';

const QANIM_STUCK_MIN_MS = 2000;
const QANIM_STUCK_PAD_MS = 1000;
import { ADVANTAGE_KEYS, DISADVANTAGE_KEYS, ONLY_ONE_KEYS, MAX_ITEMS, secondaryListFor, advDisAdjustment, cannotAdd, totalAdjust, parseCareerData } from '../characters/specialAdvantages.js';
import { HP_MIN, HP_MAX, HP_DEFAULT, DIFFICULTY_MIN, DIFFICULTY_MAX, FREE_EDIT_MIN, FREE_EDIT_MAX, STAT_DEFAULT, difficultyPoints, availableSkills, buildCustomCareer, classAffinityIndex, repClick, repStep, repPointsToDistribute, HELP_TOPICS, parseCustomClassDoc } from '../characters/customClass.js';
import { damageModifier, maxEncumbrance, magicResist, toHitModifier, hitPointsModifier, healingRateModifier } from '../combat/formulas.js';
import { tagEffect, biographySkillBonuses, digestRepChanges } from '../characters/biography.js';
import { fullName, getNameBank, GENDERS } from '../characters/nameHelper.js';
import { srand } from '../formats/dfRandom.js';
import { buildBackstory, repBoxRows, bonusPointsRows } from './chargenArt.js';
import { necromancerCareer, necromancerDescription, NECROMANCER_NAME } from '../systems/necromancy/necroCareer.js';
import { EXTRA_RACE_TEMPLATES, PLAYABLE_RACE_TEMPLATES, RACE_TEMPLATES } from '../characters/races.js';
import { facesFor } from '../characters/roxArgonians.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { SKILL_NAMES } from '../characters/skills.js';
import { drawText, measureText } from './text.js';
import { nativeMetrics } from './nativePanel.js';
import { chargenArtLoaded, drawChargenNative, loadFaceSet, chargenHit, raceDescriptionLines, classDescriptionLines, textRecordLines, DOUBLE_CLICK_DELAY_MS, CLASS_LIST_ROWS, ADV_PICKER_ITEM_COUNT, PLAYER_REFLEXES, REFLEX_COUNT, QUESTION_ROW_H, QSCROLL_H, QSCROLL_TEXT_OFFSET, QSCROLL_FRAMES, PICK_SCROLL_RECT, startConstellationAnim, tickConstellationAnim, stopConstellationAnim } from './chargenArt.js';

import { MAX_STAT_VALUE } from '../characters/statMods.js';
import { hotkeyHit } from './dialogShortcuts.js';
import { VerticalScrollBar } from './verticalScrollBar.js';
import { localizedStrings, localizedText, processGrammar, GrammarManager, t } from './textManager.js';
import { raceDisplayName } from '../talk/talkSession.js';

export { MAX_STAT_VALUE };

export function statUp(working, pool) {
  if (working === MAX_STAT_VALUE || pool === 0) return { working, pool };
  return { working: working + 1, pool: pool - 1 };
}
export function statDown(working, rolled, pool) {
  if (working === rolled || working === 0) return { working, pool };
  return { working: working - 1, pool: pool + 1 };
}

export const allStatsMax = (stats) => STAT_KEYS_ORDER.every((k) => (stats?.[k] ?? 0) >= MAX_STAT_VALUE);
export function skillUp(working, pool) {
  if (pool === 0) return { working, pool };
  return { working: working + 1, pool: pool - 1 };
}
export function skillDown(working, rolled, pool) {
  if (working === rolled) return { working, pool };
  return { working: working - 1, pool: pool + 1 };
}

const STATES = ['race', 'gender', 'classMethod', 'classQuestions', 'class', 'customClass', 'bioMethod', 'biography', 'name', 'face', 'stats', 'skills', 'reflexes', 'summary', 'done'];

export const NAME_MAX_CHARACTERS = 31;

const CLASS_NAMES = localizedStrings({
  Mage: 'Mage', Spellsword: 'Spellsword', Battlemage: 'Battlemage', Sorcerer: 'Sorcerer', Healer: 'Healer',
  Nightblade: 'Nightblade', Bard: 'Bard', Burglar: 'Burglar', Rogue: 'Rogue', Acrobat: 'Acrobat', Thief: 'Thief',
  Assassin: 'Assassin', Monk: 'Monk', Archer: 'Archer', Ranger: 'Ranger', Barbarian: 'Barbarian', Warrior: 'Warrior',
  Knight: 'Knight',
});

export function handHeroGenderToGrammar(entity) {
  GrammarManager.grammarProcessor.setHeroGenderGetter(() => entity.gender);
}

export function freshCareer(career) {
  if (!career) return null;
  return {
    ...career,
    primarySkills: [...career.primarySkills],
    majorSkills: [...career.majorSkills],
    minorSkills: [...career.minorSkills],
  };
}

export class ChargenFlow {
  constructor(careers, rolls = Math.random) {
    this.careers = careers;
    this.rolls = rolls;
    this.state = 'race';
    this.name = '';
    this.gender = 'male';
    this.raceIndex = 0;
    this.extraRacesOpen = false;
    this.extraRaceCursor = 0;
    this.faceIndex = 0;
    this.lookRace = null;
    this.facePick = 0;
    this.classIndex = 0;
    this.classListIndex = 0;
    this.classScroll = 0;
    this.biogFor = null;
    this.biogQuestionIndex = 0;
    this.biographyEffects = [];
    this.reflexes = PLAYER_REFLEXES.Average;
    this.backStory = [];
    this.repChanges = null;
    this.biogRepBox = null;
    this.raceConfirm = null;
    this.classConfirm = null;
    this._lastClassClick = null;
    this.methodCursor = 0;
    this.bioMethodCursor = 0;
    this.custom = null;
    this.customCareer = null;
    this._questionCareer = null;
    this.customReps = null;
    this.isCustom = false;
    this.questionLibrary = null;
    this.classesData = null;
    this.qIndices = null;
    this.qAnswered = 0;
    this.qWeights = [0, 0, 0];
    this.qClassIndex = NO_CLASS_INDEX;
    this.qConfirm = null;
    this.qAnimIndex = -1;
    this.qAnimDeadline = 0;
    this.qAnimBudget = 0;
    this.qPaintBlues = null;
    this.constellationAnim = {
      start: startConstellationAnim, tick: tickConstellationAnim, stop: stopConstellationAnim,
    };
    this.qDisplay = null;
    this.qLabelY = QSCROLL_TEXT_OFFSET;
    this.qScrollFrame = 0;
    this.describeRace = (race) => raceDescriptionLines(race);
    this.describeClass = (i) => classDescriptionLines(i);
    this.describeText = (id) => textRecordLines(id);
    this.buildBackstory = (backstoryId, effects, ctx) => buildBackstory(backstoryId, effects, ctx);
    this.repBoxRows = (changed) => repBoxRows(changed);
    this.bonusPointsRows = () => bonusPointsRows();
    this.cursor = 0;
    this.statCursor = 0;
    this.skillCursor = 0;
    this.sumStatPool = 0;
    this.sumStatCursor = 0;
    this.skillSel = { primary: 0, major: 0, minor: 0 };
    this._rolled = null;
    this.seedRandom = () => Math.floor(Math.random() * 0x7fffffff);
    this._nameRaceId = null;
    this._nameGender = null;
    this.poolBox = null;
    this.skillsNeedReroll = false;
    this._savedRoll = null;
  }

  get career() { return this.customCareer ?? this._questionCareer ?? this.careers[this.classIndex]?.career ?? null; }
  get race() { return PLAYABLE_RACE_TEMPLATES[this.raceIndex]; }

  _enterStats(force = false) {
    if (!force && this.rolledStats && this._statsCareer === this.career) return;
    audio.playOneShot(SOUND.DiceRoll, 1);
    const { stats, bonusPool } = rollStats(this.career, this.rolls);
    this.rolledStats = { ...stats };
    this.stats = { ...stats };
    this.statPool = bonusPool;
    this._statsCareer = this.career;
    this.statCursor = 0;
  }

  _enterSkills(force = false) {
    if (!force && !this.skillsNeedReroll && this.rolledSkills) return;
    const first = !this.rolledSkills;
    const { skills, groupPools } = rollSkills(this.career, this.rolls);
    this.rolledSkills = [...skills];
    this.skills = [...skills];
    this.pools = { ...groupPools };
    if (first) { this.skillCursor = 0; this.skillSel = { primary: 0, major: 0, minor: 0 }; }
  }

  skillRows() {
    const c = this.career;
    return [
      ['primary', c.primarySkills],
      ['major', c.majorSkills],
      ['minor', c.minorSkills],
    ];
  }

  _skillAt(cursor) {
    let i = cursor;
    for (const [group, ids] of this.skillRows()) {
      if (i < ids.length) return { group, id: ids[i], indexInGroup: i };
      i -= ids.length;
    }
    return null;
  }

  derived() {
    if (!this.stats) return null;
    const st = this.stats;
    const sign = (n) => (n > 0 ? `+${n}` : String(n));
    const mult = spellPointMultiplier(this.career.abilityFlagsAndSpellPointsBitfield ?? 0x1000);
    return {
      damage: sign(damageModifier(st.strength)),
      encumbrance: String(maxEncumbrance(st.strength)),
      spellPoints: String(spellPoints(st.intelligence, mult)),
      magicResist: String(magicResist(st.willpower)),
      toHit: sign(toHitModifier(st.agility)),
      hitPoints: sign(hitPointsModifier(st.endurance)),
      healingRate: sign(healingRateModifier(st.endurance)),
    };
  }

  _scrollToClass(rows = CLASS_LIST_ROWS) {
    const n = this.classRowCount();
    const max = Math.max(0, n - rows);
    if (this.classListIndex < this.classScroll) this.classScroll = this.classListIndex;
    else if (this.classListIndex >= this.classScroll + rows) this.classScroll = this.classListIndex - rows + 1;
    this.classScroll = Math.max(0, Math.min(max, this.classScroll));
  }

  classRowCount() { return this.careers.length + 2; }
  isNecroRow(i) { return i === this.careers.length; }
  isCustomRow(i) { return i === this.careers.length + 1; }
  classRowName(i) {
    if (this.isNecroRow(i)) return NECROMANCER_NAME;
    const name = this.careers[i]?.name;
    if (name == null) return localizedText('Custom', 'Custom');
    return processGrammar(Object.hasOwn(CLASS_NAMES, name) ? CLASS_NAMES[name] : name);
  }

  _leaveClass() {
    this.skillsNeedReroll = true;
    if (this.biogFor?.(this.classIndex)?.questions?.length) this._enterBioMethod();
    else this._leaveBiography();
  }

  _enterClassMethod() {
    this.methodCursor = 0;
    this.state = 'classMethod';
  }

  _enterClassQuestions() {
    if (!this.questionLibrary?.length || !this.classesData) {
      console.warn('[chargen] TEXT.RSC 9000 / CLASSES.DAT unavailable; the questions path falls to the class list');
      this.state = 'class';
      return;
    }
    this.qIndices = pickQuestionIndices(this.questionLibrary.length, this.rolls);
    this.qAnswered = 0;
    this.qWeights = [0, 0, 0];
    this.qClassIndex = NO_CLASS_INDEX;
    this.qConfirm = null;
    this._stopQuestionAnim();
    this.qPaintBlues = null;
    this._displayClassQuestion();
    this.state = 'classQuestions';
  }

  _displayClassQuestion() {
    const q = displayQuestion(this.questionLibrary[this.qIndices[this.qAnswered]]);
    this.qDisplay = { ...q, lines: q.lines.map((line) => processGrammar(line)) };
    this.qLabelY = QSCROLL_TEXT_OFFSET;
    this.qScrollFrame = 0;
  }

  scrollQuestion(dir) {
    const labelH = (this.qDisplay?.lines.length ?? 0) * QUESTION_ROW_H;
    if (dir > 0 && this.qLabelY + labelH > QSCROLL_H - QSCROLL_TEXT_OFFSET) {
      this.qScrollFrame = (this.qScrollFrame + 1) % QSCROLL_FRAMES;
      this.qLabelY -= 1;
    } else if (dir < 0 && this.qLabelY < QSCROLL_TEXT_OFFSET) {
      this.qScrollFrame = this.qScrollFrame - 1 < 0 ? QSCROLL_FRAMES - 1 : this.qScrollFrame - 1;
      this.qLabelY += 1;
    }
  }

  scrollQuestionRow(dir) {
    for (let i = 0; i < QUESTION_ROW_H; i++) this.scrollQuestion(dir);
  }

  wheel(dir) {
    if (this.done || !dir) return;
    if (this.state === 'classQuestions' && !this.qConfirm) this.scrollQuestionRow(dir);
  }

  _stopQuestionAnim() {
    if (this.qAnimIndex >= 0) this.constellationAnim.stop();
    this.qAnimIndex = -1;
  }

  _celAnimEnd() {
    this._stopQuestionAnim();
    // The chart repaints here, at the animation end, never at the answer.
    this.qPaintBlues = this.constellationBlues();
    if (this.qAnswered === QUESTION_COUNT) this._endClassQuestions();
    else this._displayClassQuestion();
  }

  tick(dt) {
    if (this.qAnimIndex < 0) return;
    if (this.state !== 'classQuestions' || this.qConfirm) { this._stopQuestionAnim(); return; }
    if (!this.constellationAnim.tick(dt)) { this._celAnimEnd(); return; }
    this.qAnimBudget -= (dt > 0 ? dt : 0);
    if (this.qAnimBudget <= 0) {
      console.warn('[chargen] constellation animation overran its budget; releasing the screen');
      this._celAnimEnd();
    }
  }

  answerClassQuestion(choice) {
    if (this.state !== 'classQuestions' || this.qConfirm || this.qAnswered === QUESTION_COUNT) return false;
    if (this.qAnimIndex >= 0) {
      if (this._now() < this.qAnimDeadline) return false;
      console.warn('[chargen] constellation animation overran; releasing the questions screen');
      this._celAnimEnd();
      if (this.qConfirm || this.qAnswered === QUESTION_COUNT || this.state !== 'classQuestions') return false;
    }
    const weightIndex = answerWeightIndex(this.qIndices[this.qAnswered], choice);
    this.qWeights[weightIndex]++;
    if (this.qAnswered === QUESTION_COUNT - 1) {
      const idx = resolveClassIndex(this.classesData, this.qWeights);
      if (idx === null) {
        console.warn('[chargen] CLASSES.DAT results walk found no match', this.qWeights);
        this.qClassIndex = NO_CLASS_INDEX;
      } else this.qClassIndex = idx;
    }
    this.qAnswered++;
    const secs = this.constellationAnim.start(weightIndex);
    audio.playOneShot(SOUND.Ignite, 1);
    if (secs > 0) {
      this.qAnimIndex = weightIndex;
      const budgetMs = Math.max(QANIM_STUCK_MIN_MS, secs * 2000) + QANIM_STUCK_PAD_MS;
      this.qAnimDeadline = this._now() + budgetMs;
      this.qAnimBudget = budgetMs / 1000;
    } else {
      this._celAnimEnd();
    }
    return true;
  }

  _endClassQuestions() {
    this._stopQuestionAnim();
    if (this.qClassIndex === NO_CLASS_INDEX) { this.state = 'class'; return; }
    this.qConfirm = this.describeClass?.(this.qClassIndex) ?? null;
    if (!this.qConfirm) this._acceptQuestionClass();
  }

  _acceptQuestionClass() {
    this._stopQuestionAnim();
    this.qConfirm = null;
    this._adoptCareer(this.qClassIndex, freshCareer(this.careers[this.qClassIndex]?.career));
  }

  _cancelQuestionClass() {
    this._stopQuestionAnim();
    this.qConfirm = null;
    this.qClassIndex = NO_CLASS_INDEX;
    this.state = 'class';
  }

  _acceptStandardClass() {
    if (this.isNecroRow(this.classListIndex)) { this._acceptNecromancer(); return; }
    this._adoptCareer(this.classListIndex);
  }

  _acceptNecromancer() {
    this.isCustom = true;
    this.customCareer = necromancerCareer();
    this._questionCareer = null;
    const c = this.customCareer;
    this.classIndex = classAffinityIndex([...c.primarySkills, ...c.majorSkills, ...c.minorSkills], this.careers);
    this.customReps = [0, 0, 0, 0, 0];
    this._leaveClass();
  }

  _adoptCareer(classIndex, career = null) {
    this.classIndex = classIndex;
    this.customCareer = null;
    this._questionCareer = career;
    this._leaveClass();
  }

  _enterCustomClass() {
    this.custom = {
      className: '',
      hp: HP_DEFAULT,
      skills: Array(12).fill(null),
      stats: Object.fromEntries(STAT_KEYS_ORDER.map((k) => [k, STAT_DEFAULT])),
      statPool: 0,
      statCursor: 0,
      reps: { merchants: 0, peasants: 0, scholars: 0, nobility: 0, underworld: 0 },
      advantages: [],
      disadvantages: [],
      advantageAdjust: 0,
      disadvantageAdjust: 0,
      pickList: null,
      pickPrimary: null,
      sub: null,
      pickSlot: null,
      pickCursor: 0,
      pickScroll: 0,
      box: null,
    };
    this.state = 'customClass';
  }

  customDifficulty() {
    return difficultyPoints(this.custom?.hp ?? HP_DEFAULT,
      this.custom?.advantageAdjust ?? 0, this.custom?.disadvantageAdjust ?? 0);
  }

  customSpendStat(delta) {
    const c = this.custom;
    const key = STAT_KEYS_ORDER[c.statCursor];
    if (delta > 0 && c.stats[key] < FREE_EDIT_MAX) { c.stats[key]++; c.statPool--; }
    else if (delta < 0 && c.stats[key] > FREE_EDIT_MIN) { c.stats[key]--; c.statPool++; }
  }

  customResetBonusPool() {
    const c = this.custom;
    if (!c) return;
    c.statPool = 0;
    c.statCursor = 0;
  }

  customHp(delta) {
    const c = this.custom;
    c.hp = Math.max(HP_MIN, Math.min(HP_MAX, c.hp + delta));
  }

  customOpenSkillPick(slot) {
    const c = this.custom;
    c.sub = 'skillPick';
    c.pickSlot = slot;
    c.pickItems = availableSkills(c.skills);
    c.pickCursor = 0;
    c.pickScroll = 0;
  }

  customPickSkill(index) {
    const c = this.custom;
    const id = c.pickItems?.[index];
    if (id == null) return;
    c.skills[c.pickSlot] = id;
    c.sub = null;
  }

  customExit() {
    const c = this.custom;
    const box = (id) => { c.box = this.describeText?.(id) ?? [{ text: `TEXT.RSC ${id}`, center: true }]; };
    if (!c.className.length) { box(301); return; }
    if (c.skills.some((s) => s == null)) { box(300); return; }
    if (c.statPool !== 0) { box(302); return; }
    const dp = this.customDifficulty();
    if (dp < DIFFICULTY_MIN || dp > DIFFICULTY_MAX) { box(306); return; }
    this.customCareer = buildCustomCareer({ name: c.className, hp: c.hp, skills: c.skills, stats: c.stats, points: dp });
    parseCareerData(this.customCareer, [...c.advantages, ...c.disadvantages]);
    // The affinity lands on the document only, so the list keeps the Custom row selected.
    this.classIndex = classAffinityIndex(c.skills, this.careers);
    this.customReps = [c.reps.peasants, c.reps.merchants, c.reps.scholars, c.reps.nobility, c.reps.underworld];
    this._leaveClass();
  }

  _openSpecialAdv(which) {
    const c = this.custom;
    c.sub = which;
    c.pickList = null;
    c.pickPrimary = null;
    c.pickCursor = 0;
    c.pickScroll = 0;
  }

  _advList(which = this.custom.sub) { return which === 'advantage' ? this.custom.advantages : this.custom.disadvantages; }
  _advOther(which = this.custom.sub) { return which === 'advantage' ? this.custom.disadvantages : this.custom.advantages; }

  advAdd() {
    const c = this.custom;
    if (this._advList().length >= MAX_ITEMS) return;
    c.pickList = c.sub === 'advantage' ? ADVANTAGE_KEYS : DISADVANTAGE_KEYS;
    c.pickPrimary = null;
    c.pickCursor = 0;
    c.pickScroll = 0;
  }

  advPick(index) {
    const c = this.custom;
    const key = c.pickList?.[index];
    if (key == null) return;
    if (c.pickPrimary == null) {
      if (ONLY_ONE_KEYS.includes(key) && this._advList().some((s) => s.primary === key)) {
        c.pickList = null;
        return;
      }
      const secondary = secondaryListFor(key);
      if (!secondary) {
        const item = { primary: key, secondary: '', difficulty: advDisAdjustment(key, '') };
        c.pickList = null;
        if (cannotAdd(item, this._advList(), this._advOther())) return;
        this._advList().push(item);
        this._advUpdateAdjust();
        return;
      }
      c.pickPrimary = key;
      c.pickList = secondary;
      c.pickCursor = 0;
      c.pickScroll = 0;
      return;
    }
    const primary = c.pickPrimary;
    const item = { primary, secondary: key, difficulty: advDisAdjustment(primary, key) };
    c.pickList = null;
    c.pickPrimary = null;
    if (cannotAdd(item, this._advList(), this._advOther())) return;
    this._advList().push(item);
    this._advUpdateAdjust();
  }

  advCancelPick() {
    const c = this.custom;
    c.pickList = null;
    c.pickPrimary = null;
  }

  advRemove(index) {
    const c = this.custom;
    const list = this._advList();
    if (index < 0 || index >= list.length) return;
    list.splice(index, 1);
    this._advUpdateAdjust();
  }

  _advUpdateAdjust() {
    const c = this.custom;
    if (c.sub === 'advantage') c.advantageAdjust = totalAdjust(c.advantages);
    else c.disadvantageAdjust = totalAdjust(c.disadvantages);
  }

  customImport(input) {
    const c = this.custom;
    if (!c) return { ok: false, error: t('chargen.class.openBuilder', 'Open the class builder first.') };
    const parsed = parseCustomClassDoc(input);
    if (!parsed.ok) return parsed;
    const v = parsed.value;
    c.className = v.name.slice(0, NAME_MAX_CHARACTERS);
    c.hp = v.hp;
    c.skills = [...v.skills];
    c.stats = { ...v.stats };
    c.statPool = STAT_DEFAULT * STAT_KEYS_ORDER.length - STAT_KEYS_ORDER.reduce((n, k) => n + c.stats[k], 0);
    c.statCursor = 0;
    c.reps = { ...v.reps };
    c.repPoints = repPointsToDistribute(c.reps);
    c.advantages = v.advantages.map((x) => ({ ...x }));
    c.disadvantages = v.disadvantages.map((x) => ({ ...x }));
    c.advantageAdjust = totalAdjust(c.advantages);
    c.disadvantageAdjust = totalAdjust(c.disadvantages);
    c.sub = null; c.pickList = null; c.pickPrimary = null; c.pickSlot = null; c.box = null;
    return { ok: true, skipped: parsed.skipped };
  }

  advExit() {
    const c = this.custom;
    c.sub = null;
    c.pickList = null;
    c.pickPrimary = null;
  }

  customRepExit() {
    const c = this.custom;
    if ((c.repPoints ?? 0) !== 0) { c.box = this.describeText?.(303) ?? [{ text: 'TEXT.RSC 303', center: true }]; return; }
    c.sub = null;
  }

  _pickCount() {
    const c = this.custom;
    if (!c) return 0;
    if (c.pickList) return c.pickList.length;
    if (c.sub === 'help') return HELP_TOPICS.length;
    return c.pickItems?.length ?? 0;
  }

  clickPickRow(idx, now) {
    const c = this.custom;
    if (!c) return false;
    const wasDouble = c._lastPickClick != null && (now - c._lastPickClick) < DOUBLE_CLICK_DELAY_MS;
    c.pickCursor = idx;
    this._scrollPick(this._pickCount());
    c._lastPickClick = now;
    if (!wasDouble) return true;
    c._lastPickClick = null;
    this.usePickRow(idx);
    return true;
  }

  usePickRow(idx) {
    const c = this.custom;
    if (c.pickList) this.advPick(idx);
    else if (c.sub === 'skillPick') this.customPickSkill(idx);
    else if (c.sub === 'help') {
      const t = HELP_TOPICS[idx];
      if (t) { c.sub = null; c.box = this.describeText?.(t[1]) ?? [{ text: `TEXT.RSC ${t[1]}`, center: true }]; }
    }
  }

  _pickRows() {
    return this.custom?.pickList ? ADV_PICKER_ITEM_COUNT : CLASS_LIST_ROWS;
  }

  _openPickList() {
    if (this.state === 'class') {
      if (this.classConfirm) return null;
      return {
        total: this.classRowCount(), rows: CLASS_LIST_ROWS,
        index: this.classScroll ?? 0,
        set: (v) => { this.classScroll = v; },
      };
    }
    const c = this.custom;
    if (this.state !== 'customClass' || !c || c.box) return null;
    const open = c.sub === 'skillPick' || c.sub === 'help'
      || ((c.sub === 'advantage' || c.sub === 'disadvantage') && !!c.pickList);
    if (!open) return null;
    return {
      total: this._pickCount(), rows: this._pickRows(),
      index: c.pickScroll ?? 0,
      set: (v) => { c.pickScroll = v; },
    };
  }

  syncPickBar() {
    const bar = (this.pickBar ??= new VerticalScrollBar({ rect: [...PICK_SCROLL_RECT] }));
    const p = this._openPickList();
    if (!p) { bar.draggingThumb = false; return null; }
    bar.totalUnits = p.total;
    bar.displayUnits = p.rows;
    if (bar.draggingThumb) p.set(bar.scrollIndex);
    else bar.setScrollIndexWithoutRaisingScrollEvent(p.index);
    return p;
  }

  pressPickBar(vx, vy) {
    const p = this.syncPickBar();
    if (!p) return false;
    this.pickBar.press(vx, vy);
    p.set(this.pickBar.scrollIndex);
    return true;
  }

  hover(vx, vy, e = null) {
    const p = this.syncPickBar();
    if (!p) return;
    // The hosts answer (-1, -1) for a pointer off the panel; that pair is not a position, so skip the frame.
    if (vy >= 0 && this.pickBar.update(!!(e?.buttons & 1), vy)) p.set(this.pickBar.scrollIndex);
  }

  releasePickBar() {
    if (this.pickBar) this.pickBar.draggingThumb = false;
  }

  _scrollPick(n = this.custom?.pickItems?.length ?? 0) {
    const c = this.custom;
    const rows = this._pickRows();
    const max = Math.max(0, n - rows);
    if (c.pickCursor < c.pickScroll) c.pickScroll = c.pickCursor;
    else if (c.pickCursor >= c.pickScroll + rows) c.pickScroll = c.pickCursor - rows + 1;
    c.pickScroll = Math.max(0, Math.min(max, c.pickScroll));
  }

  constellationBlues() { return this.qWeights.map((w) => 8 + 24 * w); }

  _enterBiography() {
    this._resetBiography();
    this.state = 'biography';
  }

  _resetBiography() {
    this.biogQuestionIndex = 0;
    this.cursor = 0;
    this.biographyEffects = [];
    this.backStory = [];
    this.repChanges = null;
    this.biogRepBox = null;
  }

  _enterBioMethod() {
    this.skillsNeedReroll = true;
    this.bioMethodCursor = 0;
    this.state = 'bioMethod';
  }

  _autoBiography() {
    const b = this.biogFor?.(this.classIndex);
    if (!b?.questions?.length) { this._leaveBiography(); return; }
    this._resetBiography();
    for (let i = 0; i < b.questions.length; i++) {
      const answers = b.questions[i].answers;
      const index = Math.floor(this.rolls() * answers.length);
      for (const e of answers[index].effects) this.biographyEffects.push(tagEffect(e, i));
    }
    this._finishBiography();
  }

  _finishBiography() {
    const b = this.biogFor(this.classIndex);
    this.backStory = this.buildBackstory?.(b.backstoryId, this.biographyEffects, {
      raceKey: this.race?.key ?? null,
      raceName: this.race?.name ?? null,
      seed: this.seedRandom(),
    }) ?? [];
    this.repChanges = digestRepChanges(this.biographyEffects);
    this.biogRepBox = this.repBoxRows?.(this.repChanges) ?? null;
    if (!this.biogRepBox?.length) this._leaveBiography();
  }

  _leaveBiography() { this._enterName(); }

  _enterName() {
    if (this._nameRaceId != null && this._nameRaceId !== this.race.id) this.name = '';
    if (this._nameGender != null && this._nameGender !== this.gender) this.name = '';
    this._nameRaceId = this.race.id;
    this._nameGender = this.gender;
    srand(this.seedRandom());
    this.state = 'name';
  }

  _enterFace() {
    this.facePick = 0;
    this.state = 'face';
  }

  _enterRace() {
    this.raceConfirm = null;
    this.state = 'race';
  }

  _enterBiographyBack() {
    if (!this.biogFor?.(this.classIndex)?.questions?.length) return;
    this._enterBioMethod();
  }

  skillBonuses() { return this.biographyEffects.length ? biographySkillBonuses(this.biographyEffects) : null; }

  biogQuestion() {
    const b = this.biogFor?.(this.classIndex);
    return b?.questions?.[this.biogQuestionIndex] ?? null;
  }

  answerBiography(answerIndex) {
    const q = this.biogQuestion();
    if (!q) return false;
    const a = q.answers[answerIndex];
    if (!a) return false;
    for (const e of a.effects) this.biographyEffects.push(tagEffect(e, this.biogQuestionIndex));
    const total = this.biogFor(this.classIndex).questions.length;
    if (this.biogQuestionIndex < total - 1) { this.biogQuestionIndex++; this.cursor = 0; }
    else this._finishBiography();
    return true;
  }

  spendStat(delta) {
    const key = STAT_KEYS_ORDER[this._statCursor()];
    const pool = this._statPool();
    const r = delta > 0
      ? statUp(this.stats[key], pool)
      : statDown(this.stats[key], this.rolledStats[key], pool);
    this.stats[key] = r.working;
    this._setStatPool(r.pool);
  }

  // "Spend for me" (UX-05): the points left go one at a time to the lowest value, the rule level-ups use.
  spendForMe() {
    if (this.state === 'skills') {
      for (const [group, ids] of this.skillRows()) {
        spendPoolLowest(this.skills, ids, this.pools[group] ?? 0);
        this.pools[group] = 0;
      }
      return true;
    }
    if ((this.state !== 'stats' && this.state !== 'summary') || !this.stats) return false;
    spendPoolLowest(this.stats, STAT_KEYS_ORDER, this._statPool());
    this._setStatPool(0);
    return true;
  }

  get statTotalNow() { return statTotal(this.stats); }
  get statTotalFinal() { return statTotal(this.stats) + this._statPool(); }

  _statPool() { return this.state === 'summary' ? this.sumStatPool : this.statPool; }
  _setStatPool(v) { if (this.state === 'summary') this.sumStatPool = v; else this.statPool = v; }

  _statCursor() { return this.state === 'summary' ? this.sumStatCursor : this.statCursor; }
  _setStatCursor(v) { if (this.state === 'summary') this.sumStatCursor = v; else this.statCursor = v; }

  _syncSkillSel() {
    const at = this._skillAt(this.skillCursor);
    if (at) this.skillSel[at.group] = at.indexInGroup;
  }

  _skillInGroup(group) {
    for (const [g, ids] of this.skillRows()) {
      if (g === group) return ids[this.skillSel[group]] ?? null;
    }
    return null;
  }

  spendSkill(delta, group = null) {
    const at = group
      ? { group, id: this._skillInGroup(group) }
      : this._skillAt(this.skillCursor);
    if (!at?.id && at?.id !== 0) return;
    const r = delta > 0
      ? skillUp(this.skills[at.id], this.pools[at.group])
      : skillDown(this.skills[at.id], this.rolledSkills[at.id], this.pools[at.group]);
    this.skills[at.id] = r.working;
    this.pools[at.group] = r.pool;
  }

  _enterSummary() {
    this.sumStatCursor = 0;
    this.sumStatPool = 0;
    this.pools = { primary: 0, major: 0, minor: 0 };
    this.poolBox = null;
    this.sumName = this.name;
    this.sumReflexes = this.reflexes;
    this.state = 'summary';
  }

  confirmSummary() {
    if (this.sumStatPool > 0 || this.pools.primary > 0 || this.pools.major > 0 || this.pools.minor > 0) {
      this.poolBox = this.bonusPointsRows?.() ?? [''];
      return;
    }
    this.name = this.sumName;
    this.reflexes = this.sumReflexes;
    this.state = 'done';
  }

  restartSummary() {
    this.poolBox = null;
    this._enterRace();
  }

  reroll() {
    if (this.state === 'stats') this._enterStats(true);
  }

  saveRoll() {
    if (!this.rolledStats) return;
    this._savedRoll = { rolled: { ...this.rolledStats }, working: { ...this.stats }, pool: this.statPool };
  }

  loadRoll() {
    const r = this._savedRoll;
    if (!r) return;
    this.rolledStats = { ...r.rolled };
    this.stats = { ...r.working };
    this.statPool = r.pool;
    this.statCursor = 0;
  }

  input(action, e = null) {
    const s = this.state;
    if (s === 'name') {
      if (action.startsWith('char:') && this.name.length < NAME_FULL_MAX) this.name += action.slice(5);
      else if (action === 'backspace') this.name = this.name.slice(0, -1);
      else if (action === 'confirm' && this.name.length) this._enterFace();
      else if (action === 'back') this._enterBiographyBack();
      return;
    }
    if (s === 'race') {
      if (this.raceConfirm) {
        // This box has no default button, so Return is inert here and only Y and N act.
        if (hotkeyHit('Yes', action, e)) { audio.playOneShot(SOUND.ButtonClick, 1); this.applyHit({ confirmRace: true }); }
        else if (hotkeyHit('No', action, e)) { audio.playOneShot(SOUND.ButtonClick, 1); this.raceConfirm = null; }
        else if (action === 'back') { audio.playOneShot(SOUND.ButtonClick, 1); this.raceConfirm = null; }
        return;
      }
      if (this.extraRacesOpen) {
        const count = EXTRA_RACE_TEMPLATES.length;
        if (action === 'up') this.extraRaceCursor = (this.extraRaceCursor + count - 1) % count;
        else if (action === 'down') this.extraRaceCursor = (this.extraRaceCursor + 1) % count;
        else if (action === 'confirm') this.applyHit({ setRace: EXTRA_RACE_TEMPLATES[this.extraRaceCursor].key });
        else if (action === 'back' || action.toLowerCase() === 'char:x') this.applyHit({ extraRaces: false });
        return;
      }
      if (action.toLowerCase() === 'char:x') this.applyHit({ extraRaces: true });
      else if (action === 'up' || action === 'down') {
        const count = RACE_TEMPLATES.length;
        const direction = action === 'up' ? -1 : 1;
        const cursor = this.raceIndex < count ? this.raceIndex : direction === 1 ? -1 : 0;
        this.raceIndex = (cursor + count + direction) % count;
      }
      else if (action === 'confirm') {
        this._playRaceClip();
        const rows = this.describeRace?.(this.race) ?? null;
        if (rows?.length) this.raceConfirm = rows;
        else this.state = 'gender';
      } else if (action === 'back') {
        this.cancelled = true;
        return;
      }
      return;
    }
    if (s === 'gender') {
      if (hotkeyHit('Male', action, e)) { audio.playOneShot(SOUND.ButtonClick, 1); this.applyHit({ setGender: 'male' }); }
      else if (hotkeyHit('Female', action, e)) { audio.playOneShot(SOUND.ButtonClick, 1); this.applyHit({ setGender: 'female' }); }
      else if (action === 'up' || action === 'down') this.gender = this.gender === 'male' ? 'female' : 'male';
      // Return takes the gender the arrows point at; without it the cursor could never be chosen from the keyboard.
      else if (action === 'confirm') { audio.playOneShot(SOUND.ButtonClick, 1); this.applyHit({ setGender: this.gender }); }
      else if (action === 'back') this.state = 'race';
      return;
    }
    if (s === 'classMethod') {
      if (action === 'up' || action === 'down') this.methodCursor = this.methodCursor === 0 ? 1 : 0;
      else if (action === 'confirm') {
        if (this.methodCursor === 1) this._enterClassQuestions();
        else this.state = 'class';
      } else if (action === 'back') this.state = 'class';
      return;
    }
    if (s === 'classQuestions') {
      if (this.qConfirm) {
        if (hotkeyHit('Yes', action, e)) { audio.playOneShot(SOUND.ButtonClick, 1); this._acceptQuestionClass(); }
        // Return clicks this box's default button, which is No; Y and N are tested first so the letter wins.
        else if (hotkeyHit('No', action, e) || action === 'confirm') { audio.playOneShot(SOUND.ButtonClick, 1); this._cancelQuestionClass(); }
        else if (action === 'back') { audio.playOneShot(SOUND.ButtonClick, 1); this._cancelQuestionClass(); }
        return;
      }
      if (action === 'char:a' || action === 'char:A') this.answerClassQuestion(0);
      else if (action === 'char:b' || action === 'char:B') this.answerClassQuestion(1);
      else if (action === 'char:c' || action === 'char:C') this.answerClassQuestion(2);
      else if (action === 'down') this.scrollQuestionRow(1);
      else if (action === 'up') this.scrollQuestionRow(-1);
      else if (action === 'back') { this._stopQuestionAnim(); this.state = 'class'; }
      return;
    }
    if (s === 'face') {
      if (action === 'up') this.facePick = (this.facePick + facesFor(this.race?.key) - 1) % facesFor(this.race?.key);
      else if (action === 'down') this.facePick = (this.facePick + 1) % facesFor(this.race?.key);
      else if (action === 'confirm') { this.faceIndex = this.facePick; this.state = 'stats'; this._enterStats(); }
      else if (action === 'back') this._enterName();
      return;
    }
    if (s === 'class') {
      if (this.classConfirm) {
        if (hotkeyHit('Yes', action, e)) { audio.playOneShot(SOUND.ButtonClick, 1); if (this.classCalm) audio.playOneShot(SOUND.SelectClassDrums, 1); this.classConfirm = null; this._acceptStandardClass(); }
        else if (hotkeyHit('No', action, e)) { audio.playOneShot(SOUND.ButtonClick, 1); this.classConfirm = null; }
        else if (action === 'back') { audio.playOneShot(SOUND.ButtonClick, 1); this.classConfirm = null; }
        return;
      }
      if (action === 'up') { this.classListIndex = Math.max(0, this.classListIndex - 1); this._scrollToClass(); }
      else if (action === 'down') { this.classListIndex = Math.min(this.classRowCount() - 1, this.classListIndex + 1); this._scrollToClass(); }
      else if (action === 'confirm') this.useClass();
      else if (action === 'back') this._enterRace();
      return;
    }
    if (s === 'customClass') {
      const c = this.custom;
      if (c.box) { c.box = null; return; }
      if (c.sub === 'skillPick') {
        const n = c.pickItems.length;
        if (action === 'up') { c.pickCursor = Math.max(0, c.pickCursor - 1); this._scrollPick(); }
        else if (action === 'down') { c.pickCursor = Math.min(n - 1, c.pickCursor + 1); this._scrollPick(); }
        else if (action === 'confirm') this.usePickRow(c.pickCursor);
        else if (action === 'back') c.sub = null;
        return;
      }
      if (c.sub === 'help') {
        const n = HELP_TOPICS.length;
        if (action === 'up') { c.pickCursor = Math.max(0, c.pickCursor - 1); this._scrollPick(n); }
        else if (action === 'down') { c.pickCursor = Math.min(n - 1, c.pickCursor + 1); this._scrollPick(n); }
        else if (action === 'confirm') this.usePickRow(c.pickCursor);
        else if (action === 'back') c.sub = null;
        return;
      }
      if (c.sub === 'advantage' || c.sub === 'disadvantage') {
        if (c.pickList) {
          const n = this._pickCount();
          if (action === 'up') { c.pickCursor = Math.max(0, c.pickCursor - 1); this._scrollPick(n); }
          else if (action === 'down') { c.pickCursor = Math.min(n - 1, c.pickCursor + 1); this._scrollPick(n); }
          else if (action === 'confirm') this.usePickRow(c.pickCursor);
          else if (action === 'back') this.advCancelPick();
          return;
        }
        if (action === 'confirm') this.advAdd();
        else if (action === 'back') this.advExit();
        return;
      }
      if (c.sub === 'rep') {
        if (action === 'confirm') this.customRepExit();
        else if (action === 'back') { c.box = null; c.sub = null; }
        return;
      }
      // The hotkey runs before the name box takes the key, so Ctrl-U resets the pool instead of typing a u.
      if (hotkeyHit('ResetBonusPool', action, e)) {
        audio.playOneShot(SOUND.ButtonClick, 1);
        this.customResetBonusPool();
        return;
      }
      if (action.startsWith('char:') && c.className.length < NAME_MAX_CHARACTERS) c.className += action.slice(5);
      else if (action === 'backspace') c.className = c.className.slice(0, -1);
      else if (action === 'up') c.statCursor = (c.statCursor + 7) % 8;
      else if (action === 'down') c.statCursor = (c.statCursor + 1) % 8;
      else if (action === 'confirm') this.customExit();
      else if (action === 'back') this.state = 'class';
      return;
    }
    if (s === 'bioMethod') {
      if (this.biogRepBox) { this.biogRepBox = null; this._leaveBiography(); return; }
      if (action === 'up' || action === 'down') this.bioMethodCursor = this.bioMethodCursor === 0 ? 1 : 0;
      else if (action === 'confirm') {
        if (this.bioMethodCursor === 1) this._enterBiography();
        else this._autoBiography();
      }
      else if (action === 'back') this.state = 'class';
      return;
    }
    if (s === 'biography') {
      const q = this.biogQuestion();
      if (!q && !this.biogRepBox) { this._leaveBiography(); return; }
      if (this.biogRepBox) { this.biogRepBox = null; this._leaveBiography(); return; }
      if (action === 'up') this.cursor = (this.cursor + q.answers.length - 1) % q.answers.length;
      else if (action === 'down') this.cursor = (this.cursor + 1) % q.answers.length;
      else if (action === 'confirm') this.answerBiography(this.cursor);
      else if (action === 'back') this._enterBioMethod();
      return;
    }
    if (s === 'stats') {
      if (this.poolBox) { this.poolBox = null; return; }
      if (action === 'up') this.statCursor = (this.statCursor + 7) % 8;
      else if (action === 'down') this.statCursor = (this.statCursor + 1) % 8;
      else if (action === 'plus') this.spendStat(1);
      else if (action === 'minus' || action === 'char:-') this.spendStat(-1);
      else if (action === 'reroll' || action === 'char:r' || action === 'char:R') this.reroll();
      else if (action === 'confirm') {
        if (this.statPool > 0) this.poolBox = bonusPointsRows?.() ?? [''];
        else { this.state = 'skills'; this._enterSkills(); }
      } else if (action === 'back') this._enterFace();
      return;
    }
    if (s === 'reflexes') {
      if (action === 'up') this.reflexes = Math.max(0, this.reflexes - 1);
      else if (action === 'down') this.reflexes = Math.min(REFLEX_COUNT - 1, this.reflexes + 1);
      else if (action === 'confirm') this._enterSummary();
      else if (action === 'back') this.state = 'skills';
      return;
    }
    if (s === 'summary') {
      if (this.poolBox) { this.poolBox = null; return; }
      if (action.startsWith('char:') && this.sumName.length < NAME_FULL_MAX) this.sumName += action.slice(5);
      else if (action === 'backspace') this.sumName = this.sumName.slice(0, -1);
      else if (action === 'confirm') this.confirmSummary();
      else if (action === 'back') { this.state = 'reflexes'; }
      return;
    }
    if (s === 'skills') {
      if (this.poolBox) { this.poolBox = null; return; }
      const total = this.skillRows().reduce((a, [, ids]) => a + ids.length, 0);
      if (action === 'up') { this.skillCursor = (this.skillCursor + total - 1) % total; this._syncSkillSel(); }
      else if (action === 'down') { this.skillCursor = (this.skillCursor + 1) % total; this._syncSkillSel(); }
      else if (action === 'plus') this.spendSkill(1);
      else if (action === 'minus' || action === 'char:-') this.spendSkill(-1);
      else if (action === 'confirm') {
        if (this.pools.primary > 0 || this.pools.major > 0 || this.pools.minor > 0) this.poolBox = bonusPointsRows?.() ?? [''];
        else { this.skillsNeedReroll = false; this.state = 'reflexes'; }
      } else if (action === 'back') this.state = 'stats';
      return;
    }
  }

  clickNative(vx, vy, now = null) {
    if (!chargenArtLoaded()) return false;
    const hit = chargenHit(this, vx, vy);
    if (hit?.setClass != null) return this.clickClassRow(hit.setClass, now ?? this._now());
    return this.applyHit(hit);
  }

  _now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

  clickClassRow(idx, now) {
    const wasDouble = this._lastClassClick != null && (now - this._lastClassClick) < DOUBLE_CLICK_DELAY_MS
      && (!this.classCalm || idx === this._lastClassRow);
    this._selectClassRow(idx);
    this._lastClassClick = now;
    this._lastClassRow = idx;
    if (wasDouble) { this._lastClassClick = null; this.useClass(); }
    return true;
  }

  _selectClassRow(idx) {
    if (this.classConfirm && idx !== this.classListIndex) this.classConfirm = null;
    this.classListIndex = idx;
  }

  useClass() {
    if (this.isCustomRow(this.classListIndex)) {
      this.isCustom = true;
      this._enterCustomClass();
      return;
    }
    if (!this.classCalm) audio.playOneShot(SOUND.SelectClassDrums, 1);
    this.classConfirm = this.isNecroRow(this.classListIndex) ? necromancerDescription() : this.describeClass?.(this.classListIndex) ?? null;
    if (!this.classConfirm) this._acceptStandardClass();
  }

  _playRaceClip() {
    if (this.race.clipId != null) audio.playOneShotId(this.race.clipId, 1);
  }

  applyHit(hit) {
    if (!hit) return false;
    if (typeof hit === 'string') { this.input(hit); return true; }
    if (hit.extraRaces != null && this.state === 'race' && !this.raceConfirm) {
      this.extraRacesOpen = hit.extraRaces;
      return true;
    }
    if (hit.setRace != null) {
      const index = PLAYABLE_RACE_TEMPLATES.findIndex(r => r.key === hit.setRace);
      if (index < 0) return false;
      this.raceIndex = index;
      this.extraRacesOpen = index >= RACE_TEMPLATES.length;
      if (this.extraRacesOpen) this.extraRaceCursor = index - RACE_TEMPLATES.length;
      this._playRaceClip();
      this.raceConfirm = this.race.description ? [this.race.description] : hit.describe?.length ? hit.describe : null;
      return true;
    }
    if (hit.confirmRace) { this.raceConfirm = null; this.extraRacesOpen = false; this.state = 'gender'; return true; }
    if (hit.cancelRace) { this.raceConfirm = null; return true; }
    if (hit.setGender != null) {
      this.gender = hit.setGender;
      const picked = hit.setGender;
      GrammarManager.grammarProcessor.setHeroGenderGetter(() => picked);
      this._enterClassMethod();
      return true;
    }
    if (hit.saveRoll) { this.saveRoll(); return true; }
    if (hit.loadRoll) { this.loadRoll(); return true; }
    if (hit.setStatCursor != null) { this._setStatCursor(hit.setStatCursor); return true; }
    if (hit.setSkillCursor != null) { this.skillCursor = hit.setSkillCursor; this._syncSkillSel(); return true; }
    if (hit.setClass != null) { this._selectClassRow(hit.setClass); return true; }
    if (hit.confirmClass) { if (this.classCalm) audio.playOneShot(SOUND.SelectClassDrums, 1); this.classConfirm = null; this._acceptStandardClass(); return true; }
    if (hit.cancelClass) { this.classConfirm = null; return true; }
    if (hit.classMethod != null) {
      if (hit.classMethod === 'questions') this._enterClassQuestions();
      else this.state = 'class';
      return true;
    }
    if (hit.answerClass != null) return this.answerClassQuestion(hit.answerClass);
    if (hit.qScroll != null) { this.scrollQuestionRow(hit.qScroll); return true; }
    if (hit.confirmQClass) { this._acceptQuestionClass(); return true; }
    if (hit.cancelQClass) { this._cancelQuestionClass(); return true; }
    if (hit.customSkill != null || hit.customHp != null || hit.customHelp
      || hit.customAdvantage || hit.customDisadvantage || hit.advAdd || hit.advExit
      || hit.advRemove != null || hit.customRep || hit.customExit || hit.repExit
      || hit.customStatCursor != null || hit.customStatStep != null) {
      audio.playOneShot(SOUND.ButtonClick, 1);
    }
    if (hit.customSkill != null) { this.customOpenSkillPick(hit.customSkill); return true; }
    if (hit.customHp != null) { this.customHp(hit.customHp); return true; }
    if (hit.customHelp) {
      const c = this.custom;
      c.sub = 'help'; c.pickCursor = 0; c.pickScroll = 0;
      return true;
    }
    if (hit.customAdvantage) { this._openSpecialAdv('advantage'); return true; }
    if (hit.customDisadvantage) { this._openSpecialAdv('disadvantage'); return true; }
    if (hit.advAdd) { this.advAdd(); return true; }
    if (hit.advExit) { this.advExit(); return true; }
    if (hit.advRemove != null) { this.advRemove(hit.advRemove); return true; }
    if (hit.customRep) {
      this.custom.sub = 'rep';
      this.custom.repPoints = 0;
      return true;
    }
    if (hit.customExit) { this.customExit(); return true; }
    if (hit.pickBar) return this.pressPickBar(hit.pickBar[0], hit.pickBar[1]);
    if (hit.pickRow != null) return this.clickPickRow(hit.pickRow, hit.now ?? this._now());
    if (hit.pickStep != null) {
      const c = this.custom;
      const n = this._pickCount();
      c.pickCursor = Math.max(0, Math.min(n - 1, c.pickCursor + hit.pickStep));
      this._scrollPick(n);
      return true;
    }
    if (hit.repClick) {
      const r = repClick(hit.repClick[0], hit.repClick[1]);
      if (r) {
        this.custom.reps[r.group] = r.value;
        this.custom.repPoints = repPointsToDistribute(this.custom.reps);
      }
      return true;
    }
    if (hit.repStep) {
      const v = repStep(this.custom.reps, hit.repStep.group, hit.repStep.dir);
      if (v !== null) {
        this.custom.reps[hit.repStep.group] = v;
        this.custom.repPoints = repPointsToDistribute(this.custom.reps);
      }
      return true;
    }
    if (hit.repExit) { this.customRepExit(); return true; }
    if (hit.customStatCursor != null) { this.custom.statCursor = hit.customStatCursor; return true; }
    if (hit.customStatStep != null) { this.customSpendStat(hit.customStatStep); return true; }
    if (hit.customBox) { this.custom.box = null; return true; }
    if (hit.bioMethod != null) {
      if (hit.bioMethod === 'questions') this._enterBiography();
      else this._autoBiography();
      return true;
    }
    if (hit.answerBiography != null) return this.answerBiography(hit.answerBiography);
    if (hit.setReflexes != null) {
      if (this.state === 'summary') this.sumReflexes = hit.setReflexes;
      else this.reflexes = hit.setReflexes;
      return true;
    }
    if (hit.restart) { this.restartSummary(); return true; }
    if (hit.statStep != null) { this.spendStat(hit.statStep); return true; }
    if (hit.skillStep != null) { this.spendSkill(hit.skillStep, hit.group ?? null); return true; }
    if (hit.faceStep != null) {
      if (this.state === 'face') this.facePick = (this.facePick + facesFor(this.race?.key) + hit.faceStep) % facesFor(this.race?.key);
      else this.faceIndex = (this.faceIndex + facesFor(this.race?.key) + hit.faceStep) % facesFor(this.race?.key);
      return true;
    }
    if (hit.randomName) {
      const bank = getNameBank(this.race.key), gender = this.gender === 'female' ? GENDERS.Female : GENDERS.Male;
      this.name = fittingName(() => fullName(bank, gender));
      return true;
    }
    return false;
  }

  get done() { return this.state === 'done'; }
  result() {
    return { name: this.name, gender: this.gender, race: this.race.key, raceId: this.race.id, faceIndex: this.faceIndex, lookRace: this.race.key === 'Redguard' ? this.lookRace : null, careerIndex: this.classIndex, career: this.career, stats: this.stats, skills: this.skills, biographyEffects: this.biographyEffects, reflexes: this.reflexes, backStory: this.backStory,
      isCustom: this.isCustom, customReps: this.customReps,
      factionDict: this.factionDict };
  }

  draw(renderer, canvas, font, scale) {
    if (chargenArtLoaded()) {
      const m = nativeMetrics(canvas);
      if (this.state === 'face') loadFaceSet(this.race.key, this.gender);
      if (drawChargenNative(renderer, m, font, this)) return;
    }
    const s = scale, W = canvas.width, H = canvas.height;
    renderer.drawScreenQuad(null, { x: 0, y: 0, w: W, h: H }, undefined, [0.04, 0.03, 0.02, 0.92]);
    const gold = [0.85, 0.72, 0.35, 1], white = [0.9, 0.9, 0.85, 1], dim = [0.5, 0.5, 0.45, 1], hot = [1, 0.95, 0.6, 1];
    const title = (t) => drawText(renderer, font, t, (W - measureText(font.fnt, t) * s) / 2, 24 * s, s, gold);
    const line = (t, row, color) => drawText(renderer, font, t, 40 * s, (56 + row * 12) * s, s, color);
    if (this.state === 'name') {
      title(t('chargen.draw.name', 'WHAT IS YOUR NAME?'));
      line(this.name + '_', 1, white);
      line(t('chargen.draw.nameHint', 'type your name, ENTER to continue'), 3, dim);
    } else if (this.state === 'gender') {
      title('GENDER');
      line((this.gender === 'male' ? '> ' : '  ') + 'Male', 1, this.gender === 'male' ? hot : white);
      line((this.gender === 'female' ? '> ' : '  ') + 'Female', 2, this.gender === 'female' ? hot : white);
      line(t('chargen.draw.genderHint', 'M male, F female'), 4, dim);
    } else if (this.state === 'race') {
      title(t('chargen.draw.race', 'CHOOSE YOUR RACE'));
      const choices = this.extraRacesOpen ? EXTRA_RACE_TEMPLATES : RACE_TEMPLATES;
      const cursor = this.extraRacesOpen ? this.extraRaceCursor : this.raceIndex;
      choices.forEach((r, i) => line((i === cursor ? '> ' : '  ') + r.name, i, i === cursor ? hot : white));
      line(this.extraRacesOpen ? t('chargen.draw.raceBack', 'Esc: return to the map') : t('chargen.draw.raceExtra', 'X: Extra Races'), choices.length, white);
    } else if (this.state === 'face') {
      title(t('chargen.draw.face', 'CHOOSE YOUR FACE'));
      line(`${raceDisplayName(this.race.key)} ${this.gender}`, 0, white);
      line(`face ${this.facePick + 1} of ${facesFor(this.race?.key)}`, 2, hot);
      line(t('chargen.draw.faceHint', 'up/down to cycle, ENTER to continue'), 4, dim);
      line(t('chargen.draw.faceArt', '(the portrait shows once the art loads)'), 6, dim);
    } else if (this.state === 'class') {
      title(t('chargen.draw.class', 'CHOOSE YOUR CLASS'));
      for (let i = 0; i < this.classRowCount(); i++) {
        line((i === this.classListIndex ? '> ' : '  ') + this.classRowName(i), i, i === this.classListIndex ? hot : white);
      }
    } else if (this.state === 'classMethod') {
      title(t('chargen.draw.classMethod', 'CHOOSE YOUR CLASS METHOD'));
      line(t('chargen.draw.methodList', '{mark}Select from a list', { mark: this.methodCursor === 0 ? '> ' : '  ' }), 1, this.methodCursor === 0 ? hot : white);
      line(t('chargen.draw.methodAsk', '{mark}Answer questions', { mark: this.methodCursor === 1 ? '> ' : '  ' }), 2, this.methodCursor === 1 ? hot : white);
    } else if (this.state === 'customClass' && this.custom) {
      const c = this.custom;
      title(t('chargen.draw.custom', 'CUSTOM CLASS'));
      if (c.box) c.box.slice(0, 10).forEach((r, i) => line(r.text ?? r, i, white));
      else if (c.sub === 'skillPick') {
        c.pickItems.slice(c.pickScroll, c.pickScroll + 12).forEach((id, i) => {
          const at = c.pickScroll + i;
          line((at === c.pickCursor ? '> ' : '  ') + SKILL_NAMES[id], i, at === c.pickCursor ? hot : white);
        });
      } else if (c.sub === 'help') {
        HELP_TOPICS.forEach(([label], i) => line((i === c.pickCursor ? '> ' : '  ') + label, i, i === c.pickCursor ? hot : white));
      } else if (c.sub === 'rep') {
        Object.entries(c.reps).forEach(([g, v], i) => line(`${g}: ${v}`, i, white));
        line(`to distribute: ${-Object.values(c.reps).reduce((a, b) => a + b, 0)}`, 6, dim);
      } else {
        line(`Name: ${c.className}_`, 0, white);
        line(`HP/level: ${c.hp}  difficulty: ${this.customDifficulty()}`, 1, white);
        line(`Skills set: ${c.skills.filter((v) => v != null).length}/12`, 2, white);
        line(`Stat pool: ${c.statPool}`, 3, white);
        line(t('chargen.draw.customHint', 'ENTER when done, ESC to cancel'), 5, dim);
      }
    } else if (this.state === 'bioMethod') {
      title(t('chargen.draw.bioMethod', 'CHOOSE YOUR HISTORY METHOD'));
      if (this.biogRepBox) {
        this.biogRepBox.slice(0, 10).forEach((r, i) => line(r.text ?? r, i, white));
        line(t('chargen.draw.anyKey', 'any key to continue'), 11, dim);
      } else {
        line(t('chargen.draw.bioGenerate', '{mark}Have your history generated', { mark: this.bioMethodCursor === 0 ? '> ' : '  ' }), 1, this.bioMethodCursor === 0 ? hot : white);
        line(t('chargen.draw.methodAsk', '{mark}Answer questions', { mark: this.bioMethodCursor === 1 ? '> ' : '  ' }), 2, this.bioMethodCursor === 1 ? hot : white);
      }
    } else if (this.state === 'classQuestions') {
      title(`QUESTION ${Math.min(this.qAnswered + 1, 10)} OF 10`);
      if (this.qConfirm) {
        this.qConfirm.slice(0, 12).forEach((r, i) => line(r.text ?? r, i, white));
        line(t('chargen.draw.yesNo', 'Y yes, N no'), 13, dim);
      } else if (this.qDisplay) {
        this.qDisplay.lines.slice(0, 14).forEach((t, i) => line(t.trim(), i, white));
        line(t('chargen.draw.answerHint', 'A / B / C to answer'), 15, dim);
      }
    } else if (this.state === 'stats') {
      title(`DISTRIBUTE  POOL: ${this.statPool}`);
      STAT_KEYS_ORDER.forEach((k, i) => line(
        `${i === this.statCursor ? '> ' : '  '}${k.slice(0, 3).toUpperCase()}  ${this.stats[k]}`,
        i, i === this.statCursor ? hot : white));
      line(t('chargen.draw.statsHint', '+/- assign   R reroll   ENTER when pool is 0'), 10, dim);
    } else if (this.state === 'skills') {
      title(`SKILLS  P:${this.pools.primary} M:${this.pools.major} m:${this.pools.minor}`);
      let row = 0, idx = 0;
      for (const [group, ids] of this.skillRows()) {
        for (const id of ids) {
          line(`${idx === this.skillCursor ? '> ' : '  '}${SKILL_NAMES[id]}  ${this.skills[id]}`, row, idx === this.skillCursor ? hot : white);
          row++; idx++;
        }
        row++;
      }
      line(t('chargen.draw.skillsHint', '+/- assign   ENTER when pools are 0'), row, dim);
    }
  }
}
