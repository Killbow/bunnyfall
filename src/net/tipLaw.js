// @ts-check
// Bard tips (decision D-9): a real transfer. The tipper's purse pays at once (server-account/src/tavernTips.js) and the
// bard receives a letter in the mailbox carrying the gold, claimed into their own character, so the bard's record is
// never changed while they play. Each tip is settled once by its request id.

export const TIP_AMOUNTS = Object.freeze([5, 20, 50]);
/** The most tips one account sends in a day, so a mailbox cannot be flooded. */
export const TIP_DAY_MAX = 20;
export const TIP_RID_RE = /^[a-z0-9]{12,40}$/;

export const tipAmountOk = (/** @type {unknown} */ g) => typeof g === 'number' && TIP_AMOUNTS.includes(g);
export const mintTipRid = (rand = Math.random) => Array.from({ length: 24 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(rand() * 36)]).join('');
