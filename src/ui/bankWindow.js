import { loadImg, nativeMetrics, drawImg, shadowText } from './nativePanel.js';
import { drawScreenDimBackdrop } from './chargenArt.js';
import { layoutMessageBox, drawMessageBox, messageBoxHit, MB_BUTTONS } from './messageBox.js';
import { noticeFrame, noticeRelease } from './enhancedNotice.js';
import { typedChar } from './input.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import {
  TRANSACTION_TYPE, TRANSACTION_RESULT,
  bankButtonEnabled, toggleTransactionInput, parseTransactionAmount,
  borrowDecision, buyHouseDecision, buyShipDecision, sellDecision,
  accountTotal, loanedTotal, loanDueDate, calculateMaxBankLoan,
  depositGold, withdrawGold, depositAllLetters, withdrawLetter,
  repayLoan, borrowLoan, shipSellPrice,
  empireRefusalLines, empireDefaultOwed, empireGarnishLines,
  goldRegion,
} from '../trade/banking.js';
import { REGION_NAMES } from '../formats/mapsFile.js';
import { expandMacroValues } from '../systems/quest/questMacros.js';
import { localizedText, getLocalizedRegionName } from './textManager.js';
import { noteFirstUse } from './tutorials.js';

export const BANK_PANEL_W = 225, BANK_PANEL_H = 181;
export const BANK_PANEL_X = Math.round((320 - BANK_PANEL_W) / 2);
export const BANK_PANEL_Y = Math.round((200 - BANK_PANEL_H) / 2);

export const BANK_LABELS = Object.freeze({
  account: [150, 14], inventory: [156, 24], loanDue: [96, 34], loanBy: [71, 44],
});

export const BANK_RECTS = Object.freeze({
  depositGold: [120, 58, 45, 8], withdrawGold: [172, 58, 45, 8],
  depositLetters: [120, 76, 45, 8], withdrawLetter: [172, 76, 45, 8],
  loanRepay: [120, 94, 45, 8], loanBorrow: [172, 94, 45, 8],
  buyHouse: [120, 112, 45, 8], sellHouse: [172, 112, 45, 8],
  buyShip: [120, 130, 45, 8], sellShip: [172, 130, 45, 8],
  exit: [92, 159, 40, 19],
  input: [113, 146, 103, 12],
});
export const AMOUNT_FIELD = Object.freeze({ numeric: true, maxCharacters: 9 });

const OPENS = Object.freeze({
  depositGold: TRANSACTION_TYPE.Depositing_gold,
  withdrawGold: TRANSACTION_TYPE.Withdrawing_gold,
  withdrawLetter: TRANSACTION_TYPE.Withdrawing_Letter,
  loanRepay: TRANSACTION_TYPE.Repaying_loan,
});

export const MARKS_ENTRY = 'marks';
export const MARKS_COUNTING = 'The Bank counts your Imperial Argents...';

export const CANNOT_CARRY_GOLD = 'You cannot carry that much gold.';

let _art = null;
export function _setBankArtForTests(art) { _art = art; }
export async function preloadBankArt(deps) {
  if (_art) return;
  try {
    _art = await loadImg(deps, 'BANK00I0.IMG');
  } catch { console.warn('[bank] BANK00I0 unavailable; the banking window stays closed'); }
}
export const bankArtLoaded = () => !!_art;

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx + BANK_PANEL_X && y >= ry + BANK_PANEL_Y
  && x < rx + BANK_PANEL_X + rw && y < ry + BANK_PANEL_Y + rh;

export class BankWindow {
  constructor(hooks) {
    noteFirstUse('bank');
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;
    this.transactionType = TRANSACTION_TYPE.None;
    this.value = '';
    this.box = null;
  }

  _close() { this.done = true; noticeRelease(this); this.hooks.onClose?.(); }
  get accounts() { return this.hooks.accounts(); }
  get region() { return this.hooks.regionIndex(); }

  enabled(button) {
    if (button === 'sellMarks') {
      const m = this.hooks.marks;
      return !!m && m.open() === true && (m.balance() ?? 0) > 0 && !m.pending() && this.transactionType === TRANSACTION_TYPE.None && !this.box;
    }
    return bankButtonEnabled(button, {
      transactionType: this.transactionType, accounts: this.accounts, regionIndex: this.region,
    });
  }

  _macros(amount) {
    return {
      a: String(amount),
      ml: () => String(calculateMaxBankLoan(this.hooks.level?.() ?? 1)),
      cn: this.hooks.cityName?.() ?? null,
      pcn: this.hooks.playerName?.() ?? null,
      reg: this._shownRegionName(),
    };
  }

  _shownRegionName() {
    if (!this.hooks.regionName) return null;
    const canonical = () => this.hooks.regionName() ?? null;
    const i = this.hooks.regionIndex?.();
    return Number.isInteger(i) ? getLocalizedRegionName(i, canonical) : canonical();
  }

  _popup(result, amount = 0) {
    if (result === TRANSACTION_RESULT.NONE) return;
    const values = this._macros(amount);
    const rows = result === TRANSACTION_RESULT.TOO_HEAVY
      ? [{ text: localizedText('cannotCarryGold', CANNOT_CARRY_GOLD), center: true }]
      : (this.hooks.rows?.(result) ?? []).map((r) => (typeof r === 'string'
        ? expandMacroValues(r, values)
        : { ...r, text: expandMacroValues(r.text, values) }));
    const ASKS = {
      [TRANSACTION_RESULT.DEPOSIT_LOC]: () => this._garnished(() => depositAllLetters(this.accounts, this.region, this.hooks.player)),
      [TRANSACTION_RESULT.SELL_HOUSE_OFFER]: () => this.hooks.sellHouse?.(),
      [TRANSACTION_RESULT.SELL_SHIP_OFFER]: () => this.hooks.sellShip?.(),
    };
    const onYes = ASKS[result] ?? null;
    this.box = {
      rows: rows.length ? rows : [{ text: String(result), center: true }],
      buttons: onYes ? 'YesNo' : null,
      amount,
      onYes,
    };
  }

  _lines(lines) { this.box = { rows: lines.map((text) => ({ text, center: true })), buttons: null, amount: 0, onYes: null }; }

  _garnished(deposit) {
    const owed = empireDefaultOwed(this.accounts);
    const result = deposit();
    const taken = owed - empireDefaultOwed(this.accounts);
    if (taken > 0) this._lines(empireGarnishLines(taken));
    return result;
  }

  _openInput(type) {
    this.transactionType = toggleTransactionInput(this.transactionType, type);
    this.value = '';
  }

  _commit() {
    const amount = parseTransactionAmount(this.value);
    const type = this.transactionType;
    this._openInput(TRANSACTION_TYPE.None);
    if (amount == null) return;
    if (type === MARKS_ENTRY) { this._sellMarks(amount); return; }
    const a = this.accounts, r = this.region, p = this.hooks.player;
    let result = TRANSACTION_RESULT.NONE;
    switch (type) {
      case TRANSACTION_TYPE.Depositing_gold: result = this._garnished(() => depositGold(a, r, amount, p)); break;
      case TRANSACTION_TYPE.Withdrawing_gold: result = withdrawGold(a, r, amount, p); break;
      case TRANSACTION_TYPE.Withdrawing_Letter: result = withdrawLetter(a, r, amount, p); break;
      case TRANSACTION_TYPE.Repaying_loan: result = repayLoan(a, r, amount, p).result; break;
      case TRANSACTION_TYPE.Borrowing_loan:
        result = borrowLoan(a, r, amount, { level: this.hooks.level?.() ?? 1, nowMinutes: this.hooks.now?.() ?? 0 });
        break;
      default: return;
    }
    this._popup(result, amount);
  }

  _sellMarks(amount) {
    this.box = { rows: [{ text: MARKS_COUNTING, center: true }], buttons: null, amount: 0, onYes: null, waiting: true };
    const done = (r) => {
      if (this.done) return;
      this.box = { rows: [{ text: r?.text ?? MARKS_COUNTING, center: true }], buttons: null, amount: 0, onYes: null };
    };
    Promise.resolve(this.hooks.sellMarks?.(amount)).then(done, () => done(null));
  }

  _button(name) {
    if (!this.enabled(name)) return;
    audio.playOneShot(SOUND.ButtonClick, 1);
    if (name === 'sellMarks') { this.transactionType = MARKS_ENTRY; this.value = ''; return; }
    if (OPENS[name]) { this._openInput(OPENS[name]); return; }
    if (name === 'depositLetters') { this._popup(TRANSACTION_RESULT.DEPOSIT_LOC); return; }
    if (name === 'loanBorrow') {
      const d = borrowDecision(this.accounts, this.region);
      if (d.kind === 'refuse') {
        this._openInput(TRANSACTION_TYPE.None);
        if (d.empireRegion != null) this._lines(empireRefusalLines(d, (i) => REGION_NAMES[i] ?? ''));
        else this._popup(d.result);
        return;
      }
      this._openInput(d.transactionType);
      return;
    }
    if (name === 'buyHouse') {
      const online = this.hooks.onlineHomeLines?.() ?? null;
      if (online) { this.box = { rows: online.map((text) => ({ text, center: true })), buttons: null, amount: 0, onYes: null }; return; }
      const d = buyHouseDecision({ ownsHouse: this.hooks.ownsHouse?.(), housesForSale: this.hooks.housesForSale?.() ?? 0 });
      if (d.kind === 'refuse') { this._popup(d.result); return; }
      if (!this.hooks.openPurchase?.()) this._popup(TRANSACTION_RESULT.NO_HOUSES_FOR_SALE);
      return;
    }
    if (name === 'buyShip') {
      const d = buyShipDecision({ ownsShip: this.hooks.ownsShip?.(), isPortTown: this.hooks.isPortTown?.() });
      if (d.kind === 'refuse') { this._popup(d.result); return; }
      this.hooks.openShipPurchase?.();
      return;
    }
    if (name === 'sellHouse') {
      const crossed = this.hooks.crossedDeed?.('house');
      if (crossed) { this._lines(crossed); return; }
      const resolved = this.hooks.ownedHouseResolved?.() === true;
      const d = sellDecision('house', {
        owns: !!this.hooks.ownsHouse?.() && resolved,
        price: this.hooks.houseSellPrice?.() ?? 0,
      });
      if (d.kind === 'offer') this._popup(d.result, d.price);
      return;
    }
    if (name === 'sellShip') {
      const crossed = this.hooks.crossedDeed?.('ship');
      if (crossed) { this._lines(crossed); return; }
      const ship = this.hooks.ownedShip?.() ?? -1;
      const d = sellDecision('ship', { owns: ship >= 0, price: shipSellPrice(ship) });
      if (d.kind === 'offer') this._popup(d.result, d.price);
    }
  }

  _dismissBox(button = null) {
    if (this.box?.waiting) return;
    const b = this.box;
    this.box = null;
    if (b?.buttons === 'YesNo' && button === MB_BUTTONS.Yes) b.onYes?.();
  }

  input(code, e = null) {
    if (this.box) {
      if (this.box.buttons === 'YesNo') {
        if (code === 'KeyY') this._dismissBox(MB_BUTTONS.Yes);
        else if (code === 'KeyN' || code === 'Escape') this._dismissBox(MB_BUTTONS.No);
      } else this._dismissBox();
      return;
    }
    if (code === 'Enter') { if (this.transactionType !== TRANSACTION_TYPE.None) this._commit(); return; }
    // Escape closes the bank even mid-amount while the exit button does nothing, as in Daggerfall Unity.
    if (code === 'Escape' || (code === 'KeyE' && this.transactionType === TRANSACTION_TYPE.None)) { this._close(); return; }
    if (this.transactionType !== TRANSACTION_TYPE.None) {
      if (code === 'backspace' || code === 'Backspace') { this.value = this.value.slice(0, -1); return; }
      const ch = typedChar(code, e);
      if (ch && /^[0-9]$/.test(ch) && this.value.length < AMOUNT_FIELD.maxCharacters) this.value += ch;
      return;
    }
  }

  click(vx, vy) {
    if (this.box) {
      if (this.box.buttons === 'YesNo') {
        const hit = this._boxLayout ? messageBoxHit(this._boxLayout, vx, vy) : null;
        if (hit !== null) this._dismissBox(hit);
      } else this._dismissBox();
      return true;
    }
    if (inRect(BANK_RECTS.exit, vx, vy)) {
      audio.playOneShot(SOUND.ButtonClick, 1);
      if (this.transactionType === TRANSACTION_TYPE.None) this._close();
      return true;
    }
    for (const name of Object.keys(OPENS).concat([
      'depositLetters', 'loanBorrow', 'buyHouse', 'sellHouse', 'buyShip', 'sellShip',
    ])) {
      if (inRect(BANK_RECTS[name], vx, vy)) { this._button(name); return true; }
    }
    return inRect([0, 0, BANK_PANEL_W, BANK_PANEL_H], vx, vy);
  }

  labels() {
    const a = this.accounts, r = this.region;
    const wagon = this.hooks.wagonGold?.() ?? 0;
    const purse = this.hooks.player.totalGold?.() ?? this.hooks.player.gold();
    return {
      account: String(accountTotal(a, goldRegion(a, r))),
      inventory: wagon > 0 ? `${purse} (+${wagon})` : String(purse),
      loanDue: String(loanedTotal(a, r)),
      loanBy: this.hooks.dueDateText?.(loanDueDate(a, r), { short: true }) ?? '',
      loanByFull: this.hooks.dueDateText?.(loanDueDate(a, r)) ?? '',
    };
  }

  draw(renderer, canvas, font) {
    if (!_art) { this._close(); return; }
    const m = nativeMetrics(canvas);
    drawScreenDimBackdrop(renderer, canvas);
    drawImg(renderer, _art, m, BANK_PANEL_X, BANK_PANEL_Y);
    const L = this.labels();
    for (const [key, [x, y]] of Object.entries(BANK_LABELS)) {
      shadowText(renderer, font, L[key], m, BANK_PANEL_X + x, BANK_PANEL_Y + y);
    }
    if (this.transactionType !== TRANSACTION_TYPE.None) {
      const [ix, iy] = BANK_RECTS.input;
      shadowText(renderer, font, `${this.value}_`, m, BANK_PANEL_X + ix + 2, BANK_PANEL_Y + iy + 2);
    }
    if (noticeFrame(this, this.box && this.box.buttons !== 'YesNo' ? this.box.rows : null)) { this._boxLayout = null; return; }
    if (this.box) {
      const buttons = this.box.buttons === 'YesNo' ? [MB_BUTTONS.Yes, MB_BUTTONS.No] : [];
      this._boxLayout = layoutMessageBox(font, this.box.rows, buttons);
      drawMessageBox(renderer, m, font, this._boxLayout);
    } else this._boxLayout = null;
  }
}
