// @ts-check
// BUNNYFALL: Company callings (src/net/callingLaw.js). A Company's calling is found by its tag. This module serves the
// calling's shared state: the Chronicle (the chapter the Company reached, the facts its choices recorded, who finished
// each chapter first) and the House of Spiders' web of threads, which visitors to the hall see on its Loom.
import { guildActorOf } from './guilds.js';
import { webOf } from './companyWeb.js';
import { callingWorkView, callingAct } from './callingWork.js';
import {
  callingOfTag, callingPublic, chronicleOf, chronicleChapter, chapterFacts, callingPieceOf, CHRONICLE_LOG_SHOWN, FACT_RE,
} from '../../src/net/callingLaw.js';
import { GUILD_TAG_RE } from '../../src/net/guildLaw.js';

const factsOf = (raw) => {
  try {
    const o = JSON.parse(String(raw ?? '{}'));
    return Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => FACT_RE.test(k) && typeof v === 'string'));
  } catch { return {}; }
};

async function chronicleRead(db, guildId) {
  const [row, log] = await Promise.all([
    db.prepare('SELECT chapter, facts FROM company_chronicle WHERE guild_id = ?').bind(guildId).first(),
    db.prepare('SELECT chapter, name, at FROM company_chronicle_log WHERE guild_id = ? ORDER BY chapter DESC LIMIT ?').bind(guildId, CHRONICLE_LOG_SHOWN).all(),
  ]);
  return {
    chapter: Number(row?.chapter ?? 0),
    facts: factsOf(row?.facts),
    log: (log?.results ?? []).map((l) => ({ chapter: Number(l.chapter), name: String(l.name), at: Number(l.at) })),
  };
}

/** A member's view of their Company's calling. @param {{ db: any, nowS: number }} ctx */
export async function callingRead({ db, nowS }, player, { character } = {}) {
  const a = await guildActorOf(db, player, character);
  if ('error' in a) return a;
  const g = await db.prepare('SELECT id, tag FROM guilds WHERE id = ?').bind(a.me.guild_id).first();
  const calling = callingOfTag(g?.tag);
  if (!g || !calling) return { ok: true, calling: null };
  return {
    ok: true, tag: g.tag, calling: callingPublic(calling),
    chronicle: { ...(await chronicleRead(db, g.id)), chapters: chronicleOf(g.tag).map((c) => ({ n: c.n, slug: c.slug, title: c.title })) },
    ...(calling.web ? { web: await webOf(db, g.id, nowS) } : {}),
    work: await callingWorkView(db, g.id, g.tag, nowS),
  };
}

/**
 * A member finished a Chronicle chapter. The first to finish the Company's next chapter advances it and records the
 * chapter's facts; anyone finishing a chapter the Company already passed is answered with the Company's state.
 * @param {{ db: any, nowS: number }} ctx
 */
export async function callingChapter({ db, nowS }, player, { character, chapter, facts = null, name = null } = {}) {
  const a = await guildActorOf(db, player, character);
  if ('error' in a) return a;
  const n = Number(chapter);
  const g = await db.prepare('SELECT id, tag FROM guilds WHERE id = ?').bind(a.me.guild_id).first();
  const ch = g ? chronicleChapter(g.tag, n) : null;
  if (!g || !callingOfTag(g.tag) || !ch) return { error: 'calling-chapter' };
  const kept = chapterFacts(ch, facts);
  const who = typeof name === 'string' && /^[\x20-\x7e]{1,40}$/.test(name.trim()) ? name.trim() : String(a.me.name ?? 'A member');
  // One write decides it: the chapter moves only from n - 1 to n, so two members finishing together advance it once.
  await db.prepare('INSERT OR IGNORE INTO company_chronicle (guild_id, chapter, facts, updated_at) VALUES (?1, 0, \'{}\', ?2)').bind(g.id, nowS).run();
  const moved = await db.prepare(`UPDATE company_chronicle SET chapter = ?2, facts = json_patch(facts, ?3), updated_at = ?4
    WHERE guild_id = ?1 AND chapter = ?2 - 1`).bind(g.id, n, JSON.stringify(kept), nowS).run();
  const first = !!moved?.meta?.changes;
  if (first) {
    await db.prepare('INSERT OR IGNORE INTO company_chronicle_log (guild_id, chapter, name, facts, at) VALUES (?, ?, ?, ?, ?)')
      .bind(g.id, n, who, JSON.stringify(kept), nowS).run();
  }
  return { ok: true, first, chronicle: await chronicleRead(db, g.id) };
}

/**
 * What a hall's visitors see of its calling: open to anyone who walks in, member or not.
 * @param {{ db: any, nowS: number }} ctx
 */
export async function callingHall({ db, nowS }, _player, { tag } = {}) {
  if (typeof tag !== 'string' || !GUILD_TAG_RE.test(tag)) return { error: 'calling-tag' };
  const calling = callingOfTag(tag);
  if (!calling) return { ok: true, calling: null };
  const g = await db.prepare('SELECT g.id, h.map_id FROM guilds g LEFT JOIN homes h ON h.guild_id = g.id WHERE g.tag = ?').bind(tag).first();
  if (!g) return { ok: true, calling: callingPublic(calling) };
  return {
    ok: true, calling: callingPublic(calling), hallMap: g.map_id == null ? null : Number(g.map_id),
    ...(calling.web ? { web: await webOf(db, g.id, nowS) } : {}), work: await callingWorkView(db, g.id, tag, nowS),
  };
}

export { callingAct };
export const CALLING_ROUTES = Object.freeze(['/v1/calling', '/v1/calling/chapter', '/v1/calling/hall', '/v1/calling/act']);

/**
 * A calling piece (src/net/callingLaw.js CALLING_PIECES) stands only in its own Company's hall, free and plain, one of
 * each. Every other piece passes untouched.
 * @param {any} db @param {any} piece @param {{ mapId: number, buildingKey: number, yard?: boolean, seat?: boolean }} where
 */
export async function callingDecorAllowed(db, piece, { mapId, buildingKey, yard = false, seat = false }) {
  const c = callingPieceOf(piece);
  if (!c) return true;
  if (yard || seat || piece.item || piece.station || piece.storage || (piece.paid ?? 0) !== 0) return false;
  const hall = await db.prepare(`SELECT g.tag FROM homes h JOIN guilds g ON g.id = h.guild_id WHERE h.map_id = ? AND h.building_key = ?`).bind(mapId, buildingKey).first();
  if (hall?.tag !== c.tag) return false;
  const twin = await db.prepare('SELECT 1 FROM home_decor WHERE map_id = ? AND building_key = ? AND model = ?').bind(mapId, buildingKey, c.model).first();
  return !twin;
}
