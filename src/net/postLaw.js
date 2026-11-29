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
  return { id: p.id, from, subject, sentAt: p.sentAt, read: p.read === true, item, claimed: item ? p.claimed === true : false };
}

export function postWhole(p) {
  const head = postHead(p);
  const body = text(p?.body, POST_BODY_MAX);
  return head && body ? { ...head, body, read: true } : null;
}

export const unclaimedOf = (/** @type {Array<{ item: any, claimed: boolean }>} */ heads) => heads.filter((h) => h.item && !h.claimed).length;
