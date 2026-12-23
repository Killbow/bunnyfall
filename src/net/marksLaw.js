// @ts-check
import { EG_PAY_MARKS } from './eliteGates/egPay.js';

export const MARKS_MAX = 10_000_000;
export const MARK_WORTH_GOLD = 10;

export const MARKS_FAUCETS = Object.freeze({
  gate: Object.freeze({ amount: 50 }),
  raid: Object.freeze({ amount: 30 }),
  writ: Object.freeze({ perDay: 3 }),
  deed: Object.freeze({ amount: 25, members: 3, tenureS: 7 * 86_400 }),
  motherlode: Object.freeze({ amount: 10 }),
  serpent: Object.freeze({ amount: 40, stood: 0.5 }),
  gather: Object.freeze({ chance: 0.1, amount: Object.freeze([2, 5]) }),
  find: Object.freeze({ chance: Object.freeze({ corpse: 0.05, pile: 0.12, search: 0.15 }), amount: Object.freeze([1, 4]) }),
  eg: Object.freeze({ amount: EG_PAY_MARKS }),
  star: Object.freeze({ amount: 30 }),
  craftWrit: Object.freeze({ perDay: 3 }),
});
export const MARKS_COMBAT = Object.freeze({ kinds: Object.freeze(['gate', 'raid', 'serpent', 'eg', 'star']) });
export const MARKS_BANK = Object.freeze({ goldPerMark: 8 });
export const MARKS_MOVE_MAX = 1_000_000;
export const MARKS_LEDGER_SHOWN = 50;
export const MARKS_REPORT_DAYS = 7;
export const MARKS_OPS_MAX = 120;
export const MARKS_OPS_WINDOW_S = 3600;

export const MARKS_KINDS = Object.freeze({
  'farm-order': 'mint',
  'farm-upgrade': 'burn',
  gate: 'mint',
  exchange: 'burn',
  'guild-deposit': 'move',
  'guild-withdraw': 'move',
  writ: 'mint',
  respec: 'burn',
  stock: 'burn',
  'market-fee': 'burn',
  'market-tax': 'burn',
  courier: 'burn',
  'market-sale': 'move',
  'order-escrow': 'move',
  'order-fill': 'move',
  'order-return': 'move',
  'bid-escrow': 'move',
  'bid-return': 'move',
  'auction-sale': 'move',
  'writ-escrow': 'move',
  'writ-pay': 'move',
  'writ-return': 'move',
  'commission-escrow': 'move',
  'commission-pay': 'move',
  'commission-return': 'move',
  tribute: 'burn',
  'seat-claim': 'burn',
  'seat-upkeep': 'burn',
  'seat-edict': 'burn',
  tithe: 'move',
  'bounty-escrow': 'move',
  bounty: 'move',
  'bounty-return': 'move',
  heraldry: 'burn',
  'sellsword-escrow': 'move',
  'sellsword-fee': 'move',
  'sellsword-return': 'move',
  'siege-honours': 'mint',
  conscription: 'move',
  'royal-escrow': 'move',
  'royal-prize': 'move',
  'royal-return': 'move',
  'fealty-tribute': 'move',
  'gate-incursion': 'mint',
  fort: 'burn',
  'seat-strike-refund': 'mint',
  raid: 'mint',
  'guild-deed': 'mint',
  'contract-escrow': 'move',
  'contract-pay': 'move',
  'contract-return': 'move',
  motherlode: 'mint',
  serpent: 'mint',
  gather: 'mint',
  find: 'mint',
  'patron-escrow': 'move',
  patron: 'burn',
  'patron-return': 'move',
  eg: 'mint',
  star: 'mint',
  firmament: 'burn',
  sevent: 'mint',
  'craft-writ': 'mint',
  daily: 'mint',
});

export const MARKS_SWITCH = Object.freeze(['off', 'dev', 'on']);
export const marksSwitchOf = (v) => (MARKS_SWITCH.includes(v) ? v : 'off');

export const utcDay = (nowS) => Math.floor(nowS / 86400);
export const marksAmountOk = (n, max = MARKS_MOVE_MAX) => Number.isSafeInteger(n) && n >= 1 && n <= max;
// The Bank exchange is one-way: no function or table here turns gold into Marks.
export const exchangeGold = (marks) => marks * MARKS_BANK.goldPerMark;
export const MARKS_RID_RE = /^[A-Za-z0-9_-]{8,40}$/;

export const marksText = (n) => `${Number(n).toLocaleString('en-US')} Imperial Argents`;

export const serpentStrikeOf = (earned) => (earned === 'stood' ? Math.floor(MARKS_FAUCETS.serpent.amount * MARKS_FAUCETS.serpent.stood) : MARKS_FAUCETS.serpent.amount);
/**
 * @param {readonly number[]} range
 * @param {number} roll
 */
const amountOf = (range, roll) => {
  const [lo, hi] = range;
  return lo + Math.max(0, Math.min(hi - lo, Math.floor(roll * (hi - lo + 1))));
};
export const gatherFindOf = (chanceRoll, amountRoll) => (chanceRoll < MARKS_FAUCETS.gather.chance ? amountOf(MARKS_FAUCETS.gather.amount, amountRoll) : 0);
export const FIND_KINDS = Object.freeze(['corpse', 'pile', 'search']);
export const findChanceOf = (kind) => (FIND_KINDS.includes(kind) ? MARKS_FAUCETS.find.chance[kind] : 0);
export const lootFindOf = (roll) => amountOf(MARKS_FAUCETS.find.amount, roll);
