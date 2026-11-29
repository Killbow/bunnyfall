import { statUp, statDown, allStatsMax } from './chargen.js';
import { codeMeans } from './inputActions.js';
import { bindings } from './input.js';
import { carriedWeight } from '../items/inventory.js';
import { totalGoldAmount } from '../justice/court.js';
import { entityMaxEncumbrance, handToHandMinDamage, handToHandMaxDamage } from '../combat/formulas.js';
import { STAT_KEYS_ORDER } from '../characters/chargen.js';
import { statDescriptionRows } from '../talk/talkMacros.js';
import { SKILLS, SKILL_NAMES, skillValue, skillValueText, getSkillRecentlyIncreased, resetSkillsRecentlyRaised } from '../characters/skills.js';
import { applyLevelUp, bonusPoolFor, LEVELUP_SKILL_SUM_PER_LEVEL } from '../characters/advancement.js';
import { refreshOnlineLayer } from '../characters/renownLayer.js';
import { usesVirtueLeveling, levelBarProgress, LEVELUP_TOTAL } from '../characters/oblivionLeveling.js';
import { LEVEL_CAP, atLevelCap, releaseCapLatch } from '../characters/levelCap.js';
import { ActionTextBox } from './actionText.js';
import { OGHMA_BONUS_POOL } from '../items/artifactEffects.js';
import { drawText, measureText } from './text.js';
import { loadImg, nativeMetrics, drawImg, drawRect, shadowText } from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { drawPaperDoll, refreshPaperDoll, PAPERDOLL_ORIGIN } from './paperDoll.js';
import { maxFatigue, liveStat, FATIGUE_MULTIPLIER } from '../characters/statMods.js';
import { templateByIndex } from '../items/itemTemplates.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { bankingStatusRows } from '../trade/banking.js';
import { ownTimeLeftShort } from '../world/worldTick.js';
import { REGION_NAMES } from '../formats/mapsFile.js';
import { InputMessageBoxWindow } from './inputMessageBox.js';
import { enterNewNameLabel } from './itemMakerWindow.js';
import { localizedText, formatText, processGrammar, t } from './textManager.js';
import { healthStatusRows } from './healthStatus.js';
import { affiliations } from '../guilds/affiliations.js';
import { firstHotkey } from './dialogShortcuts.js';
import { YesNoBoxWindow } from './yesNoBox.js';
import { masterSkillsActive, masterSkillsSwitchable, masterSkillsBlockReason, masterSkillsStatusText, setMasterSkills, MASTER_SKILLS_OFFER_ROWS, MASTER_SKILLS_INFO_ROWS, MASTERY_GROUP_NAMES, masterySlots, masteryCandidates, masteryChoiceRows, masterSkill, isMasteredSkill, careerGroupOf } from '../characters/masterSkills.js';
import { pathOf, pathChoices, pathChoiceRows, pathAboutRows, choosePath, pathPossible } from '../characters/arcanePaths.js';
import { martialPathOf, martialChoices, martialChoiceRows, martialAboutRows, chooseMartialPath, martialPossible } from '../characters/martialPaths.js';
import { computeEntityMods } from '../characters/entityMods.js';
import { liveRaceTemplate, liveRaceName } from '../afflictions/vampirism.js';
const loanDueShort = (due) => { const s = ownTimeLeftShort(due); return s == null ? null : s === 'now' ? t('charsheet.dueNow', 'due now') : t('charsheet.dueIn', 'in {s}', { s }); };

let _art = null;
let _spinnerArt = null;
export async function preloadCharSheetArt(deps) {
  if (!_spinnerArt) {
    try { _spinnerArt = await loadImg(deps, 'CHAR02I1.IMG'); }
    catch { _spinnerArt = null; }
  }
  if (_art) return;
  try { _art = await loadImg(deps, 'INFO00I0.IMG'); }
  catch { console.warn('[charsheet] INFO00I0.IMG unavailable; the text sheet stands in'); }
}
export const charSheetArtLoaded = () => !!_art;

export { carriedWeight };

export class LevelUpScreen {
  constructor(entity, rolls = Math.random, { fanfare = true } = {}) {
    // A caller that already played the level-up sound passes fanfare false, so the sound plays once.
    if (fanfare) audio.playOneShot(SOUND.LevelUp, 1);
    this.entity = entity;
    this.oghma = !!entity.oghmaLevelUp;
    this.pool = this.oghma ? OGHMA_BONUS_POOL : bonusPoolFor(entity, rolls);
    this._rolledPool = this.pool;
    this.base = { ...entity.stats };
    this.working = { ...entity.stats };
    this.cursor = 0;
    this.done = false;
    this._rolls = rolls;
  }

  allMax() { return allStatsMax(this.working); }

  input(action) {
    const key = STAT_KEYS_ORDER[this.cursor];
    if (action === 'up') this.cursor = (this.cursor + 7) % 8;
    else if (action === 'down') this.cursor = (this.cursor + 1) % 8;
    else if (action === 'plus') { audio.playOneShot(SOUND.ButtonClick, 1); const r = statUp(this.working[key], this.pool); this.working[key] = r.working; this.pool = r.pool; }
    else if (action === 'minus' || action === 'char:-') { audio.playOneShot(SOUND.ButtonClick, 1); const r = statDown(this.working[key], this.base[key], this.pool); this.working[key] = r.working; this.pool = r.pool; }
    else if (action === 'confirm' && (this.pool === 0 || this.allMax())) {
      applyLevelUp(this.entity, (stats) => Object.assign(stats, this.working), this._rolls, this._rolledPool);
      this.done = true;
    }
  }

  draw(renderer, canvas, font, s) {
    const W = canvas.width, H = canvas.height;
    renderer.drawScreenQuad(null, { x: 0, y: 0, w: W, h: H }, undefined, [0.04, 0.03, 0.02, 0.92]);
    const gold = [0.85, 0.72, 0.35, 1], white = [0.9, 0.9, 0.85, 1], hot = [1, 0.95, 0.6, 1], dim = [0.5, 0.5, 0.45, 1];
    const t = `LEVEL ${this.entity.pendingLevel ?? this.entity.level}!  POOL: ${this.pool}`;
    drawText(renderer, font, t, (W - measureText(font.fnt, t) * s) / 2, 24 * s, s, gold);
    STAT_KEYS_ORDER.forEach((k, i) => drawText(renderer, font,
      `${i === this.cursor ? '> ' : '  '}${k.slice(0, 3).toUpperCase()}  ${this.working[k]}`,
      40 * s, (56 + i * 12) * s, s, i === this.cursor ? hot : white));
    drawText(renderer, font, this.allMax() ? 'every attribute is at its maximum   ENTER to continue'
      : '+/- assign   ENTER when pool 0', 40 * s, (56 + 10 * 12) * s, s, dim);
  }
}

export const CHARSHEET_RECTS = Object.freeze({
  name: [4, 3, 132, 8],
  level: [4, 33, 132, 8],
  gold: [4, 43, 132, 8],
  health: [4, 63, 128, 8],
  affiliations: [3, 84, 130, 8],
  primarySkills: [11, 106, 115, 8],
  majorSkills: [11, 116, 115, 8],
  minorSkills: [11, 126, 115, 8],
  miscSkills: [11, 136, 115, 8],
  inventory: [3, 151, 65, 12],
  spellbook: [69, 151, 65, 12],
  logbook: [3, 165, 65, 12],
  history: [69, 165, 65, 12],
  exit: [50, 179, 39, 19],
});
const inRect = ([rx, ry, rw, rh], x, y) => x >= rx && y >= ry && x < rx + rw && y < ry + rh;

export const STATS_ROLLOUT_SELECT = Object.freeze({ x: 141, y: 6, w: 28, h: 20, step: 24 });
export const STATS_ROLLOUT_SPINNER = Object.freeze({ x: 176, y: 6, w: 15, h: 20, step: 24 });
export const STAT_MODIFIED_COLOR = Object.freeze([0, 1, 0, 1]);
const ROLLOUT_ACTIONS = Object.freeze({
  up: 'up', ArrowUp: 'up', down: 'down', ArrowDown: 'down',
  plus: 'plus', Equal: 'plus', NumpadAdd: 'plus',
  minus: 'minus', Minus: 'minus', NumpadSubtract: 'minus',
});

export const statDescriptionTextId = (i) => (i >= 0 && i < STAT_KEYS_ORDER.length ? i : -1);

export const MUST_DISTRIBUTE_BONUS_POINTS = 'You must distribute all bonus points.';
export const mustDistributeBonusPointsText = () => localizedText('mustDistributeBonusPoints', MUST_DISTRIBUTE_BONUS_POINTS);
export const SKILL_HIGHLIGHT_COLOR = Object.freeze([219 / 255, 130 / 255, 40 / 255, 1]);

export const NAV_BUTTONS = Object.freeze(['inventory', 'spellbook', 'logbook', 'history']);

export const NO_AFFILIATIONS_TEXT_ID = 19;

export function levelProgressPercent(entity) {
  if (atLevelCap(entity)) return 100;
  if (usesVirtueLeveling(entity)) return Math.trunc((levelBarProgress(entity) * 100) / LEVELUP_TOTAL);
  const current = Math.fround(((entity?.currentLevelUpSkillSum ?? 0)
    - (entity?.startingLevelUpSkillSum ?? 0) + 28) / LEVELUP_SKILL_SUM_PER_LEVEL);
  return Math.trunc((current % 1) * 100);
}

export function affiliationRows(entity, rows = null) {
  const noAffiliations = () => rows?.(NO_AFFILIATIONS_TEXT_ID) ?? [{ text: t('charsheet.noAffiliations', 'You have no affiliations.'), center: true }];
  const book = affiliations(entity);
  if (!book.length) return noAffiliations();
  return [
    { cells: [{ text: localizedText('affiliation', 'Affiliation'), x: 0 }, { text: localizedText('rank', 'Rank'), x: 125 }], highlight: true },
    ...book.map((a) => ({ cells: [{ text: a.affiliation, x: 0 }, { text: formatText(localizedText('affiliationFormatString', '{0} (rep:{1})'), a.title, a.rep), x: 125 }] })),
  ];
}

const MODAL_HOTKEYS = Object.freeze(['CharacterSheetName', 'CharacterSheetLevel', 'CharacterSheetHealth', 'CharacterSheetAffiliations']);

export const STAT_DRAINED_COLOR = Object.freeze([190 / 255, 85 / 255, 24 / 255, 1]);
export const STAT_INCREASED_COLOR = Object.freeze([178 / 255, 207 / 255, 255 / 255, 1]);

export const SKILL_DIALOG_HIGHLIGHT_COLOR = STAT_INCREASED_COLOR;

const NO_WINDOW_HERE = Object.freeze({
  inventory: 'Your pack is out of reach here.',
  spellbook: 'Your spellbook is out of reach here.',
  logbook: 'Your logbook is out of reach here.',
  history: 'Your history is out of reach here.',
});

export class CharSheet {
  constructor(entity, hooks = {}, rolls = Math.random) {
    this.entity = entity; this.done = false; this.page = 0;
    this.hooks = hooks;
    this.child = null;
    this.notice = null;
    this.isChoiceWindow = true;
    this.leveling = false;
    this.oghma = false;
    this.pool = 0;
    this.base = null;
    this.working = null;
    this.cursor = 0;
    this._rolls = rolls;
    this._mountStatsRollout(rolls);
    refreshPaperDoll(entity);
  }

  dispose() {
    const c = this.child;
    this.child = null;
    try { c?.dispose?.(); } catch { }
  }

  _mountStatsRollout(rolls) {
    const e = this.entity;
    releaseCapLatch(e);
    if (!e?.readyToLevelUp) return;
    // A virtue-leveling character is leveled by VirtueLevelUpScreen, so mounting here would consume the level.
    if (!e.oghmaLevelUp && usesVirtueLeveling(e)) return;
    this.leveling = true;
    audio.playOneShot(SOUND.LevelUp, 1);
    this.oghma = !!e.oghmaLevelUp;
    this.pool = this.oghma ? OGHMA_BONUS_POOL : bonusPoolFor(e, rolls);
    this.base = { ...e.stats };
    this.working = { ...e.stats };
    this.cursor = 0;
    // The distribute hook is empty because the working stats are written home at close, not at mount.
    applyLevelUp(e, () => {}, rolls, this.pool);
  }

  _workingAllMax() {
    return allStatsMax(this.working);
  }

  _checkIfDoneLeveling() {
    if (this.leveling) {
      if (this.pool > 0 && !this._workingAllMax()) {
        this.child = new ActionTextBox([mustDistributeBonusPointsText()]);
        return false;
      }
      this.leveling = false;
      Object.assign(this.entity.stats, this.working);
      refreshOnlineLayer(this.entity, { keepHealth: true });
      return true;
    }
    if (this.entity) resetSkillsRecentlyRaised(this.entity);
    return true;
  }

  _stepChild() {
    if (this.child?.done) this.child = null;
    return !!this.child;
  }

  _open(which) {
    this.notice = null;
    const w = this.hooks[which]?.();
    if (!w) { this.notice = NO_WINDOW_HERE[which]; return false; }
    this.child = w;
    return true;
  }

  _showName() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.child = new InputMessageBoxWindow({
      label: enterNewNameLabel(),
      value: this.entity?.name ?? '',
      onSubmit: (input) => { if (input.length > 0 && this.entity) this.entity.name = input; },
    });
  }

  _showLevel() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.child = new ActionTextBox([atLevelCap(this.entity) ? t('charsheet.levelCap', 'You have reached the maximum level of {level, number}.', { level: LEVEL_CAP })
      : formatText(localizedText('levelProgress', 'Progress made to the next level: {0}%'), levelProgressPercent(this.entity))]);
  }

  _showHealth() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    const rows = this.hooks.rows ? healthStatusRows(this.entity, this.hooks.rows) : [{ text: t('charsheet.healthy', 'You are healthy.'), center: true }];
    this.child = new ActionTextBox(rows);
  }

  _showAffiliations() {
    audio.playOneShot(SOUND.ButtonClick, 1);
    this.child = new ActionTextBox(affiliationRows(this.entity, this.hooks.rows));
  }

  tick(dt) { if (this.child) { this.child.tick?.(dt); this._stepChild(); } }
  wheel(dir) { if (this.child) { this.child.wheel?.(dir); this._stepChild(); return true; } return false; }

  // Hosts test for hover on the overlay, so the sheet forwards it or a pushed child never sees hover.
  hover(vx, vy, e = null) {
    if (!this.child) return false;
    this.child.hover?.(vx, vy, e);
    this._stepChild();
    return true;
  }

  input(action, e = null) {
    if (this.child) { this.child.input?.(action, e); this._stepChild(); return; }
    this.notice = null; this.noticeOk = false;
    const modal = firstHotkey(MODAL_HOTKEYS, action, e);
    if (modal === 'CharacterSheetName') { this._showName(); return; }
    if (modal === 'CharacterSheetLevel') { this._showLevel(); return; }
    if (modal === 'CharacterSheetHealth') { this._showHealth(); return; }
    if (modal === 'CharacterSheetAffiliations') { this._showAffiliations(); return; }
    if (this.leveling) {
      const spin = ROLLOUT_ACTIONS[action];
      const key = STAT_KEYS_ORDER[this.cursor];
      if (spin === 'up') { this.cursor = (this.cursor + 7) % 8; return; }
      if (spin === 'down') { this.cursor = (this.cursor + 1) % 8; return; }
      if (spin === 'plus') { const r = statUp(this.working[key], this.pool); this.working[key] = r.working; this.pool = r.pool; return; }
      if (spin === 'minus') { const r = statDown(this.working[key], this.base[key], this.pool); this.working[key] = r.working; this.pool = r.pool; return; }
    }
    const pages = { 1: 1, 2: 2, 3: 3, 4: 4, Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4 };
    const p = pages[action];
    if (p) { this.page = this.page === p ? 0 : p; return; }
    if (this.page && (action === 'KeyM' || action === 'm')) { this._masterSkillsPrompt(); return; }
    if (this.page && this._pathRow && (action === 'KeyS' || action === 's')) { this._pathPrompt(); return; }
    if (this.page && this._martialRow && (action === 'KeyW' || action === 'w')) { this._martialPrompt(); return; }
    if (this.page && (action === 'back' || action === 'Escape')) { this.page = 0; return; }
    const bound = (a) => codeMeans(bindings(), action, a);
    if (bound('Inventory') && this.hooks?.inventory) {
      if (!this._checkIfDoneLeveling()) return;
      this.done = true;
      this.hooks.inventory();
      return;
    }
    if (action === 'confirm' || action === 'back' || action === 'sheet'
      || action === 'Enter' || action === 'Escape' || bound('CharacterSheet') || action === 'KeyE') {
      if (this._checkIfDoneLeveling()) this.done = true;
    }
  }

  click(vx, vy) {
    if (this.child) {
      if (this.child.clickNative) this.child.clickNative(vx, vy);
      else this.child.click?.(vx, vy);
      this._stepChild();
      return true;
    }
    if (this.page && this._masterRow && inRect(this._masterRow, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._masterSkillsPrompt(); return true; }
    if (this.page && this._pathRow && inRect(this._pathRow, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._pathPrompt(); return true; }
    if (this.page && this._martialRow && inRect(this._martialRow, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._martialPrompt(); return true; }
    // The skills plate closes on any click and consumes it, so the click never reaches the stat rects below.
    if (this.page) { this.page = 0; return true; }
    const R = CHARSHEET_RECTS;
    if (this.leveling) {
      const sp = STATS_ROLLOUT_SPINNER, se = STATS_ROLLOUT_SELECT;
      const spY = sp.y + sp.step * this.cursor;
      if (inRect([sp.x, spY, sp.w, 7], vx, vy)) { this.input('plus'); return true; }
      if (inRect([sp.x, spY + 13, sp.w, 7], vx, vy)) { this.input('minus'); return true; }
      for (let i = 0; i < STAT_KEYS_ORDER.length; i++) {
        if (inRect([se.x, se.y + se.step * i, se.w, se.h], vx, vy)) { this.cursor = i; return true; }
      }
    }
    {
      const se = STATS_ROLLOUT_SELECT;
      for (let i = 0; i < STAT_KEYS_ORDER.length; i++) {
        if (!inRect([se.x, se.y + se.step * i, se.w, se.h], vx, vy)) continue;
        audio.playOneShot(SOUND.ButtonClick, 1);
        // The macro pass runs here, not in the shared rows hook, so each stat description shows live values.
        const rows = statDescriptionRows(this.hooks.rows?.(statDescriptionTextId(i)) ?? [], this.entity);
        if (rows.length) this.child = new ActionTextBox(rows);
        return true;
      }
    }
    if (inRect(R.gold, vx, vy)) {
      audio.playOneShot(SOUND.ButtonClick, 1);
      this.child = new ActionTextBox(
        bankingStatusRows(this.entity?.bankAccounts, { regionName: (i) => REGION_NAMES[i] ?? '', dueText: loanDueShort }),
        { highlightColor: STAT_DRAINED_COLOR },
      );
      return true;
    }
    if (inRect(R.exit, vx, vy)) {
      audio.playOneShot(SOUND.ButtonClick, 1);
      if (this._checkIfDoneLeveling()) this.done = true;
      return true;
    }
    const skills = [R.primarySkills, R.majorSkills, R.minorSkills, R.miscSkills];
    for (let i = 0; i < skills.length; i++) {
      if (inRect(skills[i], vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this.input(i + 1); return true; }
    }
    for (const which of NAV_BUTTONS) {
      if (inRect(R[which], vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._open(which); return true; }
    }
    if (inRect(R.name, vx, vy)) { this._showName(); return true; }
    if (inRect(R.level, vx, vy)) { this._showLevel(); return true; }
    if (inRect(R.health, vx, vy)) { this._showHealth(); return true; }
    if (inRect(R.affiliations, vx, vy)) { this._showAffiliations(); return true; }
    if (Object.values(R).some((r) => inRect(r, vx, vy))) {
      audio.playOneShot(SOUND.ButtonClick, 1);
      return true;
    }
    return false;
  }

  draw(renderer, canvas, font, s) {
    if (this.child) return this.child.draw(renderer, canvas, font, s);
    if (!_art) return this._drawFallback(renderer, canvas, font, s);
    const e = this.entity;
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    drawImg(renderer, _art, m, 0, 0);
    const label = (text, x, y, opts) => shadowText(renderer, font, String(text), m, x, y, opts);
    if (this.notice) label(this.notice, 8, 190, { color: this.noticeOk ? [0.9, 0.9, 0.85, 1] : [1, 0.5, 0.4, 1] });
    label(e.name ?? '', 41, 4);
    label(processGrammar(liveRaceName(e) || 'Breton'), 41, 14);
    label(e.career?.name ?? '', 46, 24);
    label(e.level ?? 1, 45, 34);
    label(totalGoldAmount(e), 39, 44);
    label(`${Math.trunc((e.fatigue ?? maxFatigue(e)) / FATIGUE_MULTIPLIER)}/${Math.trunc(maxFatigue(e) / FATIGUE_MULTIPLIER)}`, 57, 54);
    label(`${e.health}/${e.maxHealth}`, 52, 64);
    label(`${Math.trunc(carriedWeight(e))}/${entityMaxEncumbrance(e)}`, 90, 74);
    STAT_KEYS_ORDER.forEach((k, i) => {
      if (this.leveling) {
        label(this.working[k], 141, 17 + i * 24, { align: 'center', w: 28, color: this.working[k] !== this.base[k] ? STAT_MODIFIED_COLOR : undefined });
        return;
      }
      const live = liveStat(e, k);
      const permanent = e.stats?.[k] ?? 0;
      const color = live < permanent ? STAT_DRAINED_COLOR
        : live > permanent ? STAT_INCREASED_COLOR : undefined;
      label(live, 141, 17 + i * 24, { align: 'center', w: 28, color });
    });
    if (this.leveling) this._drawSpinner(renderer, font, m);
    drawPaperDoll(renderer, m, e, PAPERDOLL_ORIGIN[0], PAPERDOLL_ORIGIN[1]);
    if (this.page) this._drawSkillPage(renderer, font, m);
    return undefined;
  }

  _drawSpinner(renderer, font, m) {
    const sp = STATS_ROLLOUT_SPINNER;
    const y = sp.y + sp.step * this.cursor;
    if (_spinnerArt) drawImg(renderer, _spinnerArt, m, sp.x, y);
    else drawRect(renderer, m, sp.x, y, sp.w, sp.h, [0.12, 0.10, 0.07, 0.9]);
    shadowText(renderer, font, String(this.pool), m, sp.x, y + 7, { align: 'center', w: sp.w });
  }

  _drawSkillPage(renderer, font, m) {
    const e = this.entity;
    const names = ['Primary', 'Major', 'Minor', 'Miscellaneous'];
    const career = [e.career?.primarySkills ?? [], e.career?.majorSkills ?? [], e.career?.minorSkills ?? []];
    const inCareer = new Set(career.flat());
    const ids = this.page <= 3 ? career[this.page - 1]
      : Object.keys(SKILL_NAMES).map(Number).filter((id) => !inCareer.has(id));
    const twoColumn = this.page === 4;
    const showHth = ids.includes(SKILLS.HandToHand);
    const lines = (twoColumn ? Math.ceil(ids.length / 2) : ids.length) + (showHth ? 1 : 0);
    const guide = typeof this.hooks?.growth === 'function' && !this.leveling;
    const pathText = pathOf(e) && masterSkillsActive(e) ? t('schools.sheet.chosen', '{name}  (S)', { name: pathOf(e).name })
      : masterSkillsActive(e) && pathChoices(e).length ? t('schools.sheet.choose', 'Specialise  (S)')
        : guide && pathPossible(e) ? t('schools.sheet.guide', 'Arcane paths  (S)') : null;
    const martialText = martialPathOf(e) && masterSkillsActive(e) ? t('martial.sheet.chosen', '{name}  (W)', { name: martialPathOf(e).name })
      : masterSkillsActive(e) && martialChoices(e).length ? t('martial.sheet.choose', 'Martial specialization  (W)')
        : guide && martialPossible(e) ? t('martial.sheet.guide', 'Martial paths  (W)') : null;
    const h = (lines + 1 + (pathText ? 1 : 0) + (martialText ? 1 : 0)) * 9 + 14;
    const w = twoColumn ? 246 : 130;
    const x = twoColumn ? Math.floor((320 - w) / 2) : 8;
    const y = twoColumn ? Math.floor((200 - h) / 2) : Math.min(100, 198 - h);
    drawRect(renderer, m, x, y, w, h, [0.05, 0.05, 0.09, 0.95]);
    shadowText(renderer, font, `${names[this.page - 1]} skills`, m, x + 4, y + 3);
    ids.forEach((id, i) =>
      shadowText(renderer, font, `${SKILL_NAMES[id]} ${skillValueText(e, id)}%`,
        m, x + 4 + (twoColumn && i % 2 ? 136 : 0), y + 13 + (twoColumn ? Math.floor(i / 2) : i) * 9,
        { color: getSkillRecentlyIncreased(e, id) ? SKILL_DIALOG_HIGHLIGHT_COLOR : isMasteredSkill(e, id) ? [0.95, 0.84, 0.48, 1] : [0.9, 0.9, 0.85, 1] }));
    if (showHth) {
      const v = skillValue(e, SKILLS.HandToHand);
      shadowText(renderer, font,
        formatText(localizedText('hthDamageFormatString', '{0} dmg: {1}-{2}'), SKILL_NAMES[SKILLS.HandToHand], handToHandMinDamage(v), handToHandMaxDamage(v)),
        m, x + 4, y + 13 + (lines - 1) * 9, { color: [0.9, 0.9, 0.85, 1] });
    }
    const my = y + 13 + lines * 9;
    const grp = ['primary', 'major', 'minor'][this.page - 1] ?? null;
    const slots = grp && masterSkillsActive(e) ? masterySlots(e, grp) : null;
    shadowText(renderer, font, slots ? `Mastered ${slots.used}/${slots.max}  (M)` : `${masterSkillsStatusText(e)}  (M)`, m, x + 4, my, { color: [0.86, 0.73, 0.35, 1] });
    this._masterRow = [x, my - 1, w, 9];
    this._pathRow = null;
    if (pathText) {
      shadowText(renderer, font, pathText, m, x + 4, my + 9, { color: [0.86, 0.73, 0.35, 1] });
      this._pathRow = [x, my + 8, w, 9];
    }
    this._martialRow = null;
    if (martialText) {
      const ry = my + (pathText ? 18 : 9);
      shadowText(renderer, font, martialText, m, x + 4, ry, { color: [0.86, 0.73, 0.35, 1] });
      this._martialRow = [x, ry - 1, w, 9];
    }
  }

  _growth(at) {
    const w = typeof this.hooks?.growth === 'function' && !this.leveling ? this.hooks.growth(at) : null;
    if (!w) return false;
    this.child = w;
    return true;
  }

  _martialPrompt() {
    if (this._growth('specs:martial')) return;
    const e = this.entity;
    const chosen = martialPathOf(e);
    if (chosen) { this.page = 0; this.child = new YesNoBoxWindow({ okOnly: true, rows: [...martialAboutRows(chosen), '', t('martial.sheet.key', 'Use your Weapon Technique key while holding one of its weapons. A weapon with its own technique uses that instead.')] }); return; }
    const pool = martialChoices(e);
    if (!pool.length) return;
    // The page stays open behind a choosing box so pressing W after No reaches the next path.
    const p = pool[(this._martialPick = ((this._martialPick ?? -1) + 1)) % pool.length];
    const more = pool.length > 1 ? ['', t('martial.sheet.next', '{n, plural, one {# martial specialization is open. Choose No, then press W to see the next.} other {# martial specializations are open. Choose No, then press W to see the next.}}', { n: pool.length })] : [];
    this.child = new YesNoBoxWindow({
      rows: [...martialChoiceRows(e, p.id, { others: false }), ...more],
      onYes: () => { const r = chooseMartialPath(e, p.id); if (r.ok) computeEntityMods(e); this.notice = r.text; this.noticeOk = r.ok; },
    });
  }

  _pathPrompt() {
    if (this._growth('specs:arcane')) return;
    const e = this.entity;
    const chosen = pathOf(e);
    if (chosen) { this.page = 0; this.child = new YesNoBoxWindow({ okOnly: true, rows: [...pathAboutRows(chosen), '', t('schools.sheet.sold', 'Its signature spell is sold to you at the Mages Guild.')] }); return; }
    const pool = pathChoices(e);
    if (!pool.length) return;
    const p = pool[(this._pathPick = ((this._pathPick ?? -1) + 1)) % pool.length];
    const more = pool.length > 1 ? ['', t('schools.sheet.next', '{n, plural, one {# specialization is open. Choose No, then press S to see the next.} other {# specializations are open. Choose No, then press S to see the next.}}', { n: pool.length })] : [];
    this.child = new YesNoBoxWindow({
      rows: [...pathChoiceRows(e, p.id, { others: false }), ...more],
      onYes: () => { const r = choosePath(e, p.id); if (r.ok) computeEntityMods(e); this.notice = r.text; this.noticeOk = r.ok; },
    });
  }

  _masterSkillsPrompt() {
    const e = this.entity;
    const grp = ['primary', 'major', 'minor'][this.page - 1] ?? null;
    if (grp && masterSkillsActive(e)) {
      const pool = masteryCandidates(e).filter((id) => careerGroupOf(e, id) === grp);
      if (!pool.length) {
        this.page = 0;
        const sl = masterySlots(e, grp);
        this.child = new YesNoBoxWindow({ okOnly: true, rows: [
          t('charsheet.masteredCount', '{group} skills: {used} of {max} mastered.', { group: MASTERY_GROUP_NAMES[grp], used: sl.used, max: sl.max }), '',
          t('charsheet.masterOnce', 'A skill can be mastered once it reaches 100.'), t('charsheet.masterClimb', 'A mastered skill can climb past 100,'), t('charsheet.masterCap', 'up to 200. This cannot be undone.')] });
        return;
      }
      const id = pool[(this._masteryPick = ((this._masteryPick ?? -1) + 1)) % pool.length];
      const more = pool.length > 1 ? ['', t('charsheet.skillsReady', '{n} skills are ready. Choose No, then press M to see the next.', { n: pool.length })] : [];
      this.child = new YesNoBoxWindow({
        rows: [...masteryChoiceRows(e, id, SKILL_NAMES), ...more],
        onYes: () => { const r = masterSkill(e, id, SKILL_NAMES); this.notice = r.text; this.noticeOk = r.ok; },
      });
      return;
    }
    if (!masterSkillsSwitchable(e)) {
      this.page = 0;
      this.child = new YesNoBoxWindow({ rows: MASTER_SKILLS_INFO_ROWS.slice(1), okOnly: true });
      return;
    }
    const reason = masterSkillsBlockReason(e);
    if (reason) { this.notice = reason; this.noticeOk = false; return; }
    const on = masterSkillsActive(e);
    const rows = on
      ? [t('charsheet.masterOffAsk', 'Turn off Master Skills?'), '', t('charsheet.masterOff1', 'Skills above 100 will read as 100'), t('charsheet.masterOff2', 'until you turn it back on.'), t('charsheet.masterOff3', 'Your progress is kept.'), t('charsheet.masterOff4', 'Dungeons return to normal.')]
      : MASTER_SKILLS_OFFER_ROWS.slice(1);
    const answer = (yes) => () => {
      if (!yes) return;
      const r = setMasterSkills(e, !on);
      this.notice = r.text; this.noticeOk = r.ok;
    };
    this.page = 0;
    this.child = new YesNoBoxWindow({ rows, onYes: answer(true), onNo: answer(false) });
  }

  _drawFallback(renderer, canvas, font, s) {
    const e = this.entity, W = canvas.width, H = canvas.height;
    renderer.drawScreenQuad(null, { x: 0, y: 0, w: W, h: H }, undefined, [0.04, 0.03, 0.02, 0.92]);
    const gold = [0.85, 0.72, 0.35, 1], white = [0.9, 0.9, 0.85, 1], dim = [0.6, 0.6, 0.55, 1];
    drawText(renderer, font, `${e.name ?? '?'}  ${e.career?.name ?? ''}  LVL ${e.level}`, 20 * s, 16 * s, s, gold);
    drawText(renderer, font, `HP ${e.health}/${e.maxHealth}   MP ${e.magicka}/${e.maxMagicka}`, 20 * s, 30 * s, s, white);
    if (this.leveling) {
      drawText(renderer, font, `POOL: ${this.pool}   +/- assign`, 20 * s, 40 * s, s, gold);
      STAT_KEYS_ORDER.forEach((k, i) => drawText(renderer, font,
        `${i === this.cursor ? '>' : ' '} ${k.slice(0, 3).toUpperCase()} ${this.working[k]}`,
        20 * s, (48 + i * 10) * s, s, this.working[k] !== this.base[k] ? STAT_MODIFIED_COLOR : white));
    } else {
      STAT_KEYS_ORDER.forEach((k, i) => drawText(renderer, font,
        `${k.slice(0, 3).toUpperCase()} ${e.stats[k]}`, 20 * s, (48 + i * 10) * s, s, white));
    }
    const groups = [['P', e.career?.primarySkills ?? []], ['M', e.career?.majorSkills ?? []], ['m', e.career?.minorSkills ?? []]];
    let row = 0;
    for (const [tag, ids] of groups) {
      for (const id of ids) {
        drawText(renderer, font, `${tag} ${SKILL_NAMES[id]} ${e.skills?.[id] ?? ''}`, 100 * s, (48 + row * 10) * s, s, dim);
        row++;
      }
    }
  }
}
