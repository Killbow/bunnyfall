// @ts-check
// The bestiary kit's hidden bosses on the account service: a kill receipt (z1, src/net/bestiary/bossReceipt.js) claimed
// by the account it names. One D1 batch decides the spoils, writes the claim, moves the character's last kill only
// when the kill rewards, and writes the boss's plaque on its first kill ever, so a replay or a second browser takes
// nothing more. Card: tools/codex/cards/bestiary-boss-receipts.md.

import { verifyBossReceipt } from '../../src/net/bestiary/bossReceipt.js';
import { registry } from '../../src/bestiary/registry.js';
import { TITLES } from '../../src/net/identityToken.js';

export const BOSS_LOCK_S = 7 * 24 * 3600;          // a character's kill rewards again once its last rewarded one is this old
/** A boss's own lock (its file's `rewards.againS`, the shadow hunts' 20 hours), else BOSS_LOCK_S. @param {string} slug */
export const bossLockOf = (slug) => { const a = registry.bySlug(slug)?.boss?.rewards?.againS; return Number.isInteger(a) && a > 0 ? a : BOSS_LOCK_S; };
export const BOSS_SPOILS = Object.freeze(['exclusive', 'ordinary', 'none']);
export const BOSS_PLAQUES_ASK_MAX = 16;
const SLUG_RE = /^[a-z][a-z0-9-]{1,47}$/;

/** The rewards a boss's file names for an exclusive kill. @param {string} slug */
const rewardsOf = (slug) => {
  const r = registry.bySlug(slug)?.boss?.rewards;
  return r ? { item: r.item, trophy: r.trophy, title: r.title } : {};
};

/** A boss's title key, when its file names one the title vocabulary knows, else ''. @param {string} slug */
const titleOf = (slug) => { const tt = registry.bySlug(slug)?.boss?.rewards?.title; return typeof tt === 'string' && TITLES.includes(tt) ? tt : ''; };

/** The boss titles an account holds, from its `boss_titles` column: only vocabulary titles a hidden boss grants.
 *  @param {unknown} column */
export function bossTitlesFor(column) {
  const granted = new Set(registry.all().map((f) => titleOf(f.slug)).filter(Boolean));
  return [...new Set(String(column ?? '').split(' ').filter((tt) => granted.has(tt)))];
}

/**
 * @param {{ db: any, nowS: number, subtle: SubtleCrypto }} ctx
 * @param {{ id: string, handle?: string|null }} player
 * @param {{ receipt: unknown }} body
 * @param {CryptoKey|null} publicKey
 */
export async function claimBoss({ db, nowS, subtle }, player, { receipt }, publicKey) {
  if (!publicKey) return { error: 'no-gate-key' };
  const v = await verifyBossReceipt(receipt, publicKey, { subtle, nowS });
  if (!v.ok) return { error: 'receipt', why: v.why };
  const c = v.claims;
  if (c.s !== player.id) return { error: 'not-yours' };
  if (!player.handle) return { ok: false, why: 'guest' };
  const res = await db.batch([
    // The spoils, read from the character's kills inside the batch: none before is exclusive, a week-old one ordinary.
    db.prepare(
      `INSERT OR IGNORE INTO boss_claims (boss, char_id, k, player, spoils, at)
       SELECT ?1, ?2, ?3, ?4, CASE WHEN bk.char_id IS NULL THEN 'exclusive' WHEN bk.last_at <= ?5 - ?6 THEN 'ordinary' ELSE 'none' END, ?5
       FROM (SELECT 1) LEFT JOIN boss_kills bk ON bk.char_id = ?2 AND bk.boss = ?1`,
    ).bind(c.b, c.c, c.k, player.id, nowS, bossLockOf(c.b)),
    // changes() counts the insert just above: only a claim that wrote its row moves the kill, and only a rewarded one.
    db.prepare(
      `INSERT INTO boss_kills (char_id, player, boss, first_at, last_at)
       SELECT ?1, ?2, ?3, ?4, ?4 WHERE changes() > 0
         AND (SELECT spoils FROM boss_claims WHERE boss = ?3 AND char_id = ?1 AND k = ?5) != 'none'
       ON CONFLICT (char_id, boss) DO UPDATE SET last_at = excluded.last_at`,
    ).bind(c.c, player.id, c.b, nowS, c.k),
    db.prepare('INSERT OR IGNORE INTO boss_plaques (boss, names, at) VALUES (?1, ?2, ?3)').bind(c.b, JSON.stringify(c.n), nowS),
    // The boss's title, on the account, once: only an exclusive claim adds it, and a title already held is not added again.
    db.prepare(
      `UPDATE players SET boss_titles = trim(boss_titles || ' ' || ?2)
       WHERE id = ?1 AND ?2 != '' AND (SELECT spoils FROM boss_claims WHERE boss = ?3 AND char_id = ?4 AND k = ?5) = 'exclusive'
         AND instr(' ' || boss_titles || ' ', ' ' || ?2 || ' ') = 0`,
    ).bind(player.id, titleOf(c.b), c.b, c.c, c.k),
    db.prepare('SELECT spoils FROM boss_claims WHERE boss = ?1 AND char_id = ?2 AND k = ?3').bind(c.b, c.c, c.k),
  ]);
  const spoils = String(res[4]?.results?.[0]?.spoils ?? 'none');
  const again = !(Number(res[0]?.meta?.changes ?? 0) > 0);
  return { ok: true, boss: c.b, first: spoils === 'exclusive', spoils, again, ...(spoils === 'exclusive' ? rewardsOf(c.b) : {}) };
}

/** The plaques of the bosses asked, in the order asked; a boss nobody has killed has none.
 *  @param {{ db: any }} ctx @param {{ bosses: unknown }} body */
export async function bossPlaques({ db }, { bosses }) {
  if (!Array.isArray(bosses) || bosses.length > BOSS_PLAQUES_ASK_MAX || !bosses.every((b) => typeof b === 'string' && SLUG_RE.test(b))) return { error: 'bosses' };
  const asked = [...new Set(bosses)];
  if (!asked.length) return { plaques: [] };
  const rows = await db.prepare(`SELECT boss, names, at FROM boss_plaques WHERE boss IN (${asked.map((_, i) => `?${i + 1}`).join(', ')})`).bind(...asked).all();
  const by = new Map((rows?.results ?? []).map((r) => [r.boss, r]));
  const plaques = [];
  for (const b of asked) {
    const r = by.get(b);
    if (!r) continue;
    let names = [];
    try { names = JSON.parse(r.names); } catch { names = []; }
    plaques.push({ boss: b, names: Array.isArray(names) ? names.filter((n) => typeof n === 'string') : [], at: Number(r.at) });
  }
  return { plaques };
}
