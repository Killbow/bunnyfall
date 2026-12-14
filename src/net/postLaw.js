// @ts-check
export const POST_ID_RE = /^[A-Za-z0-9_-]{16,40}$/;
export const POST_BATCH_RE = /^[a-z0-9][a-z0-9-]{2,47}$/;
export const POST_SENDER = 'The Developers';
export const POST_BOX_MAX = 50;
export const POST_SUBJECT_MAX = 80;
export const POST_BODY_MAX = 1200;
export const POST_POLL_MS = 3 * 60 * 1000;

const text = (v, max) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null);

/**
 * @param {any} rec
 * @returns {{ name: string, rarity: string|null } | null}
 */
export function postItemHead(rec) {
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return null;
  const name = text(rec.name, 80);
  if (!name) return null;
  return { name, rarity: typeof rec.rarity === 'string' && /^[a-z]{1,16}$/.test(rec.rarity) ? rec.rarity : null };
}

/** @param {any} p */
export function postHead(p) {
  if (!p || typeof p !== 'object') return null;
  if (typeof p.id !== 'string' || !POST_ID_RE.test(p.id)) return null;
  const from = text(p.from, 40), subject = text(p.subject, POST_SUBJECT_MAX);
  if (!from || !subject || !Number.isSafeInteger(p.sentAt)) return null;
  const item = p.item == null ? null : postItemHead(p.item);
  if (p.item != null && !item) return null;
  // Gold rides a letter as a tip does (src/net/tipLaw.js); it is claimed with the letter, as an item is.
  const gold = Number.isSafeInteger(p.gold) && p.gold > 0 ? p.gold : 0;
  return { id: p.id, from, subject, sentAt: p.sentAt, read: p.read === true, item, gold, claimed: item || gold ? p.claimed === true : false };
}

export function postWhole(p) {
  const head = postHead(p);
  const body = text(p?.body, POST_BODY_MAX);
  return head && body ? { ...head, body, read: true } : null;
}

/** Whether a letter carries something to claim. @param {{ item: any, gold?: number }} h */
export const claimableOf = (h) => !!(h.item || h.gold);
export const unclaimedOf = (/** @type {Array<{ item: any, gold?: number, claimed: boolean }>} */ heads) => heads.filter((h) => claimableOf(h) && !h.claimed).length;
