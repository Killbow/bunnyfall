// @ts-check
// The relay's card, board, dice, and tune frames.
// OnlineSession._frame calls each through ONLINE_FRAME_HANDLERS, with the session as `this`.
import { validTune } from '../bardTune.js';
import { sanitizeName, subOf, CHAT_LINE_CHANNELS, validRoll, validHoldemOut, validIliacOut, validGambitOut } from '../wire.js';

export function holdemFrame(m, room, now, primary) {
  // CARDS5: THE RELAY'S CARD TABLE - the room's events and the table as it stands, my own hole cards, or my turn;
  // checked by the table's own law, from the room the player stands in only
  if (!validHoldemOut(m) || (!primary && m.cashout === undefined)) return;   // CARDS6: a cash-out from the room just left too - it is gold
  this._deliver('holdem', () => this.onHoldem?.({ ...m, at: now }));
}

export function iliacFrame(m, room, now, primary) {
  // CARDS10: THE RELAY'S ILIAC TABLE - the room's events and the table, my own view of the game, or a ranked game's
  // receipt (from the room just left too - it is a result on the board); checked by the table's own law
  if (!validIliacOut(m) || (!primary && m.receipt === undefined)) return;
  this._deliver('iliac', () => this.onIliac?.({ ...m, at: now }));
}

export function gambitFrame(m, room, now, primary) {
  // KG5: THE RELAY'S KING'S GAMBIT TABLE - the room's events and the table (the whole board: nothing of a dealt game
  // is hidden), or a refusal; checked by the table's own law, from the room the player stands in only - KG6: and a
  // rated game's receipt from the room just left too (it is a result on the board)
  if (!validGambitOut(m) || (!primary && m.receipt === undefined)) return;
  this._deliver('gambit', () => this.onGambit?.({ ...m, at: now }));
}

export function rollFrame(m, room, now) {
  // DICE1: A ROLL THE RELAY MADE - checked by the dice's own law (n dice, each 1..m, the total their sum plus k):
  // an honest relay rolled it, and a dishonest one's numbers that do not add up are no roll. Gated in on the
  // chat's own budgets, because the relay fans a roll through the chat's own fan (`_sayLine`).
  const roll = { n: m.n, m: m.m, k: m.k, dice: m.dice, total: m.total };
  if (typeof m.id !== 'string' || !validRoll(roll)) return;
  const ch = CHAT_LINE_CHANNELS.includes(m.ch) ? m.ch : null;
  if (!this._lineIn(room, ch, now)) return;
  this._deliver('roll', () => this.onRoll?.({ id: m.id, name: sanitizeName(m.name), at: Number.isFinite(m.at) ? m.at : now, mine: m.id === this.id, sub: subOf(m), ch, roll: { ...roll, dice: [...roll.dice] } }));
}

export function bardFrame(m) {
  // BARDS' COLLEGE: a tune from the building's room, read by the wire's own law before anyone hears a note of it
  const tune = validTune(m);
  if (typeof m.id !== 'string' || !tune || m.id === this.id) return;
  this._deliver('bard', () => this.onBard?.({ id: m.id, name: sanitizeName(m.name), tune }));
}
