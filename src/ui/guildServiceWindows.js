import { nativeMetrics } from './nativePanel.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS, fitBoxRows } from './messageBox.js';
import { noticeFrame, noticeRelease } from './enhancedNotice.js';
import { ListPickerWindow, listPickerArtLoaded } from './listPicker.js';
import { wrapText } from './talkWindow.js';
import { InputMessageBoxWindow } from './inputMessageBox.js';
import {
  trainingOffer, trainingCost, canAffordTraining, tooSkilledToTrain, trainSkill, trainableSkills,
  donate, DONATION_DEFAULT, DONATION_MAX_CHARACTERS,
  cureDiseaseOffer, payForCure, cureForFree,
  expandGuildMacros, NOT_ENOUGH_GOLD_ID, TRAINING_TOO_SKILLED_ID,
} from '../guilds/guildServiceActions.js';
import { SKILL_NAMES, permanentSkillValue } from '../characters/skills.js';
import { trainingMax } from '../guilds/guildServices.js';
import { rrIntensiveCost, rrIntensiveOffered, RR_WEEK_BUTTON, RR_INTENSIVE_DAYS, RR_INTENSIVE_SKILL_POINTS, RR_TRAINING_LINES } from '../mods/rrRealism.js';
import { goldAmount, totalGoldAmount, deductGold } from '../justice/court.js';
import { isBanished, pardonPrice, grantPardon, penanceHelps, penancePrice, doPenance, banishmentLeft, banishmentDaysLeft } from '../justice/standing.js';
import { raceDisplayName, honorificOf } from '../talk/talkSession.js';
import { getDivineLocalized } from '../guilds/guildVariants.js';
import { localizedText, t } from './textManager.js';

export const DONATE_HOW_MUCH = 'Donate how much money : ';
export const DONATION_FIELD = Object.freeze({
  numeric: true, maxCharacters: DONATION_MAX_CHARACTERS, initial: DONATION_DEFAULT,
  get label() { return localizedText('serviceDonateHowMuch', DONATE_HOW_MUCH); },
});
export const FREE_HOLIDAY_CURING = "You are cured free from cost due to today's holiday.";
export const CURED_DISEASE = 'You are cured.';

export const PICK_UNSHOWN = 'unshown';
const graceNow = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export class ServiceFlowWindow {
  constructor(boxes = [], { onClose = null, graceMs = 0 } = {}) {
    this.boxes = [...boxes];
    this.onClose = onClose;
    this.graceMs = Math.max(0, Number(graceMs) || 0);
    this._shownAt = graceNow();
    this.done = false;
    this.isChoiceWindow = true;
    this._input = null;
    this._picker = null;
    this._syncPicker();
    this._syncValue();
  }

  get value() { return this._input?.value ?? ''; }
  set value(v) { if (this._input) this._input.value = String(v ?? ''); }

  get top() { return this.boxes.length ? this.boxes[0] : null; }

  _syncValue() {
    const t = this.top;
    this._input = t?.field ? new InputMessageBoxWindow({
      lines: t.rows,
      label: t.field.label ?? '',
      value: t.field.initial ?? '',
      maxCharacters: t.field.maxCharacters ?? 8,
      numeric: !!t.field.numeric,
      onSubmit: (v) => this._advance(t.onInput?.(v) ?? null),
      onCancel: () => this._advance(),
    }) : null;
  }

  _syncPicker() {
    const t = this.top;
    if (t?.picker && !this._picker) {
      this._picker = new ListPickerWindow({
        items: t.picker,
        onPick: (i, label) => this._advance(t.onPick?.(i, label) ?? null),
        onCancel: () => this._advance(t.onCancel?.() ?? null),
      });
    } else if (!t?.picker) this._picker = null;
  }

  _advance(next = null) {
    this._shownAt = graceNow();
    this.boxes.shift();
    if (next?.length) this.boxes.unshift(...next);
    this._picker = null;
    this._syncPicker();
    this._syncValue();
    if (!this.boxes.length) this._close();
  }

  _close() { this.done = true; noticeRelease(this); this.onClose?.(); }

  push(boxes) {
    const front = (boxes ?? []).filter((b) => !b?.behind);
    if (front.length) { this.boxes.unshift(...front); this._shownAt = graceNow(); }
    for (const b of boxes ?? []) if (b?.behind) this.boxes.push(b);
    this._syncPicker();
    this._syncValue();
  }

  input(code, e = null) {
    const t = this.top;
    if (!t) { this._close(); return; }
    if (t.picker) { this._picker?.input(code); if (this._picker?.done) this._syncPicker(); return; }
    if (t.field) { this._input?.input(code, e); return; }
    if (t.buttons === 'YesNo') {
      if (code === 'KeyY') this._advance(t.onYes?.() ?? null);
      else if (code === 'Escape' && t.onEscape) this._advance(t.onEscape() ?? null);
      else if (code === 'KeyN' || code === 'Escape') this._advance(t.onNo?.() ?? null);
      return;
    }
    if (t.buttonsMulti) {
      if (code === 'KeyY' && t.buttonsMulti.includes(MB_BUTTONS.Yes)) this._advance(t.onButton?.(MB_BUTTONS.Yes) ?? null);
      else if (code === 'KeyN' && t.buttonsMulti.includes(MB_BUTTONS.No)) this._advance(t.onButton?.(MB_BUTTONS.No) ?? null);
      return;
    }
    if (this._inGrace()) return;
    this._advance(t.onClick?.() ?? null);
  }

  _inGrace() { return this.graceMs > 0 && graceNow() - this._shownAt < this.graceMs; }

  hover(vx, vy, e = null) { if (this.top?.picker) this._picker?.hover(vx, vy, e); }

  release() { this._picker?.release(); }

  click(vx, vy) {
    const t = this.top;
    if (!t) { this._close(); return true; }
    if (t.picker) { this._picker?.click(vx, vy, this._font); if (this._picker?.done) this._syncPicker(); return true; }
    if (t.buttons === 'YesNo') {
      const hit = this._box ? messageBoxHit(this._box, vx, vy) : null;
      if (hit === MB_BUTTONS.Yes) this._advance(t.onYes?.() ?? null);
      else if (hit === MB_BUTTONS.No) this._advance(t.onNo?.() ?? null);
      return true;
    }
    if (t.buttonsMulti) {
      const hit = this._box ? messageBoxHit(this._box, vx, vy) : null;
      if (hit != null && t.buttonsMulti.includes(hit)) this._advance(t.onButton?.(hit) ?? null);
      return true;
    }
    if (t.field) { this._input?.click(); return true; }
    if (this._inGrace()) return true;
    this._advance(t.onClick?.() ?? null);
    return true;
  }

  draw(renderer, canvas, font) {
    this._font = font;
    const t = this.top;
    if (!t) { this._close(); return; }
    if (t.picker) {
      noticeRelease(this);
      if (!listPickerArtLoaded()) { this._advance(t.onCancel?.(PICK_UNSHOWN) ?? null); return; }
      this._picker?.draw(renderer, canvas, font);
      return;
    }
    if (t.field) { this._box = null; noticeRelease(this); this._input?.draw(renderer, canvas, font); return; }
    const m = nativeMetrics(canvas);
    const buttons = t.buttons === 'YesNo' ? [MB_BUTTONS.Yes, MB_BUTTONS.No] : (t.buttonsMulti ?? []);
    if (noticeFrame(this, buttons.length ? null : t.rows)) { this._box = null; return; }
    this._box = layoutMessageBox(font, fitBoxRows(font, t.rows), buttons);
    drawMessageBox(renderer, m, font, this._box);
  }
}

export const macroRows = (rows, id, ctx) => (rows(id) ?? [])
  .map((r) => ({ ...r, text: expandGuildMacros(r.text, ctx) }));

const line = (text) => [{ text, center: true }];

const identity = (entity, { shopName = null, cityName = null } = {}) => ({
  race: raceDisplayName(entity?.race),
  honorific: honorificOf(entity?.gender),
  shopName, cityName,
});

// Daggerfall Unity names the price before the skill list; the price now depends on the skill, so the list comes
// first and the offer, with its price, follows the pick.
export function buildTrainingFlow(entity, guild, membership, deps) {
  const { rows, now, applyTraining, onClose, guildTitle = '', shopName = null, cityName = null, priceFactor = 1 } = deps;
  const offer = trainingOffer(entity, guild, membership, now());
  const baseCtx = { gold: goldAmount(entity), guildTitle, playerName: entity.name ?? '', ...identity(entity, { shopName, cityName }) };
  if (offer.kind === 'tooSoon') {
    return new ServiceFlowWindow([{ rows: macroRows(rows, offer.textId, baseCtx) }], { onClose });
  }
  const skills = trainableSkills(guild);
  return new ServiceFlowWindow([{
    picker: skills.map((s) => SKILL_NAMES[s] ?? String(s)),
    onPick: (i) => {
      const skill = skills[i];
      if (tooSkilledToTrain(entity, guild, skill, membership)) {
        return [{ rows: macroRows(rows, TRAINING_TOO_SKILLED_ID, baseCtx) }];
      }
      const cost = trainingCost(entity, membership, skill, priceFactor);
      const ctx = { ...baseCtx, amount: cost };
      const skillName = SKILL_NAMES[skill] ?? String(skill);
      const offerRows = macroRows(rows, offer.textId, ctx).map((r, k) => (k === 0 ? { ...r, text: spliceSkillName(r.text, skillName) } : r));
      return [{
        rows: offerRows,
        buttons: 'YesNo',
        onYes: () => {
          if (!canAffordTraining(entity, membership, skill, priceFactor)) return [{ rows: macroRows(rows, NOT_ENOUGH_GOLD_ID, ctx) }];
          const result = trainSkill(entity, skill, now());
          applyTraining?.(result, cost);
          return [{ rows: macroRows(rows, result.textId, ctx) }];
        },
      }];
    },
  }], { onClose });
}

// Roleplay & Realism's refined training. Its variable price scaled the old level-based price by skill; the price
// is now set by the skill itself, so that scaling is gone.
export function buildRefinedTrainingFlow(entity, guild, membership, deps) {
  const { rows, now, applyTraining, applyIntensive = null, onClose, guildTitle = '', shopName = null, cityName = null,
    intensive = false, level = entity.level ?? 1, priceFactor = 1 } = deps;
  const offer = trainingOffer(entity, guild, membership, now());
  const baseCtx = { gold: goldAmount(entity), guildTitle, playerName: entity.name ?? '', ...identity(entity, { shopName, cityName }) };
  if (offer.kind === 'tooSoon') {
    return new ServiceFlowWindow([{ rows: macroRows(rows, offer.textId, baseCtx) }], { onClose });
  }
  const skills = trainableSkills(guild);
  return new ServiceFlowWindow([{
    picker: skills.map((s) => SKILL_NAMES[s] ?? String(s)),
    onPick: (i) => {
      const skill = skills[i];
      if (tooSkilledToTrain(entity, guild, skill, membership)) {
        return [{ rows: macroRows(rows, TRAINING_TOO_SKILLED_ID, baseCtx) }];
      }
      const skillValue = permanentSkillValue(entity, skill);
      const max = trainingMax(membership);
      const trainingCostHere = trainingCost(entity, membership, skill, priceFactor);
      const intensiveCost = rrIntensiveCost(trainingCostHere, level);
      const skillName = SKILL_NAMES[skill] ?? String(skill);
      const ctx = { ...baseCtx, amount: trainingCostHere };
      const pay = (cost, train) => {
        if (totalGoldAmount(entity) < cost) return [{ rows: macroRows(rows, NOT_ENOUGH_GOLD_ID, ctx) }];
        return train();
      };
      const trainOnce = (cost) => {
        const result = trainSkill(entity, skill, now());
        applyTraining?.(result, cost);
        return [{ rows: macroRows(rows, result.textId, ctx) }];
      };
      const trainIntense = () => {
        applyIntensive?.(skill, RR_INTENSIVE_DAYS, RR_INTENSIVE_SKILL_POINTS);
        const result = trainSkill(entity, skill, now());
        applyTraining?.(result, intensiveCost);
        const L = RR_TRAINING_LINES;
        return [{ rows: [{ text: L.trainingSkillIntense1, center: true }, { text: L.trainingSkillIntense2.replace('{0}', skillName), center: true }, { text: L.trainingSkillIntense3, center: true }] }, { rows: macroRows(rows, result.textId, ctx) }];
      };
      if (rrIntensiveOffered(intensive, skillValue, max)) {
        const L = RR_TRAINING_LINES;
        const lines = [
          { text: expandGuildMacros(L.trainingSkill1.replace('{0}', skillName), ctx), center: true }, { text: '', center: true },
          { text: L.trainingSkill2, center: true }, { text: L.trainingSkill3.replace('{0}', String(intensiveCost)), center: true }, { text: '', center: true },
          { text: L.trainingSkill4.replace('{0}', skillName), center: true },
        ];
        return [{ rows: lines, buttonsMulti: [MB_BUTTONS.Yes, RR_WEEK_BUTTON, MB_BUTTONS.No], onButton: (n) => (n === MB_BUTTONS.Yes ? pay(trainingCostHere, () => trainOnce(trainingCostHere)) : n === RR_WEEK_BUTTON ? pay(intensiveCost, trainIntense) : null) }];
      }
      const offerRows = macroRows(rows, offer.textId, ctx).map((r, k) => (k === 0 ? { ...r, text: spliceSkillName(r.text, skillName) } : r));
      return [{ rows: offerRows, buttons: 'YesNo', onYes: () => pay(trainingCostHere, () => trainOnce(trainingCostHere)) }];
    },
  }], { onClose });
}
export function spliceSkillName(text, skillName) {
  const pos = (text ?? '').indexOf(' ');
  if (pos < 0) return text;
  return `${text.slice(0, pos)} ${skillName}${text.slice(pos)}`;
}

export function buildDonationFlow(entity, store, divineFactionId, deps) {
  const { rows, onClose, rolls = Math.random, godName = '', shopName = null, cityName = null } = deps;
  const donation = {
    rows: [],
    field: DONATION_FIELD,
    onInput: (text) => {
      const amount = /^[0-9]+$/.test(text) ? Number(text) : null;
      if (amount === null) return null;
      const r = donate(entity, store, divineFactionId, amount, rolls);
      if (r.kind === 'invalid') return null;
      const ctx = { amount, gold: goldAmount(entity), god: getDivineLocalized(godName), playerName: entity.name ?? '', ...identity(entity, { shopName, cityName }) };
      return [{ rows: macroRows(rows, r.textId, ctx) }];
    },
  };
  return new ServiceFlowWindow(standingOffers(entity, deps, [donation]), { onClose });
}

function standingOffers(entity, deps, tail) {
  const { regionIndex = null, regionName = t('guild.service.thisRegion', 'this region'), ownNow = () => 0, worldNow = ownNow, worldWords = () => null } = deps;
  if (regionIndex == null) return tail;
  const offers = [];
  const now = worldNow();
  if (isBanished(entity, regionIndex, now)) {
    const price = pardonPrice(entity, regionIndex);
    const left = banishmentLeft(entity, regionIndex, now);
    const days = banishmentDaysLeft(entity, regionIndex, now);
    const real = Number.isFinite(left) ? worldWords(left) : null;
    offers.push({
      price,
      rows: [...line(Number.isFinite(left) ? `You are banished from ${regionName} for ${days} more day${days === 1 ? '' : 's'}.` : `You are banished from ${regionName}.`),
        ...(real ? line(`(${real})`) : []),
        ...line(`For ${price} gold the temple will plead for your pardon. Will you pay?`)],
      grant: () => { grantPardon(entity, regionIndex, ownNow()); return line(`You are pardoned. You may walk the streets of ${regionName} again.`); },
    });
  }
  if (penanceHelps(entity, regionIndex)) {
    const price = penancePrice(entity, regionIndex);
    offers.push({
      price,
      rows: [...line(`Your name stands ill with the law of ${regionName}.`),
        ...line(`For ${price} gold the temple will do penance on your behalf. Will you pay?`)],
      grant: () => { const points = doPenance(entity, regionIndex); return line(`Your penance is accepted (+${points}).`); },
    });
  }
  const ask = (i, after) => {
    const o = offers[i];
    if (!o) return after;
    return [{
      rows: o.rows,
      buttons: 'YesNo',
      onYes: () => {
        if (totalGoldAmount(entity) < o.price) return [{ rows: line(t('guild.service.noGold', 'You do not have enough gold.')) }, ...ask(i + 1, [])];
        deductGold(entity, o.price);
        return [{ rows: o.grant() }];
      },
      onNo: () => ask(i + 1, after),
    }];
  };
  return ask(0, tail);
}

export function buildCureDiseaseFlow(entity, guild, membership, deps) {
  const { rows, onClose, quality = 0, regionIndex = 0, now, godName = '', priceAdjustment = 1000, shopName = null, cityName = null } = deps;
  const offer = cureDiseaseOffer(entity, guild, membership, {
    quality, regionIndex, nowClassicMinutes: now(), priceAdjustment,
  });
  const ctxFor = (amount) => ({ amount, gold: goldAmount(entity), god: getDivineLocalized(godName), playerName: entity.name ?? '', ...identity(entity, { shopName, cityName }) });

  if (offer.kind === 'freeHoliday') {
    cureForFree(entity);
    return new ServiceFlowWindow([{ rows: line(localizedText('freeHolidayCuring', FREE_HOLIDAY_CURING)) }], { onClose });
  }
  if (offer.kind === 'noDisease') {
    return new ServiceFlowWindow([{ rows: macroRows(rows, offer.textId, ctxFor(0)) }], { onClose });
  }
  return new ServiceFlowWindow([{
    rows: macroRows(rows, offer.textId, ctxFor(offer.cost)),
    buttons: 'YesNo',
    onYes: () => {
      const r = payForCure(entity, offer.cost);
      return r.kind === 'cured'
        ? [{ rows: line(localizedText('curedDisease', CURED_DISEASE)) }]
        : [{ rows: macroRows(rows, r.textId, ctxFor(offer.cost)) }];
    },
  }], { onClose });
}

export const wrapRows = (font, rowsIn, width = 260) => (rowsIn ?? [])
  .flatMap((r) => wrapText(font.fnt, r.text, width).map((text) => ({ ...r, text })));
