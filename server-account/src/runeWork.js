// @ts-check
// Runecaster (Enchanting 100): a Masterwork its maker crafted as a Runecaster carries a pending rune (`z` -1) and mints
// as its first property until the maker picks one of three (src/net/productRecord.js RUNE_PICKS). The pick re-signs
// the record once; the piece then mints from the pick's seed (runeSeed) wherever it is minted again.
import { signingKey } from './signing.js';
import { profAsks, profShut } from './professions.js';
import { PROVENANCE_RE, MASTERWORK } from '../../src/net/recipeLaw.js';
import { mintProductRecord, readProductRecord, RUNE_PENDING, RUNE_PICKS } from '../../src/net/productRecord.js';

const FREE = `listed = 0
  AND NOT EXISTS (SELECT 1 FROM market_deliveries WHERE provenance = ?1 AND collected = 0)
  AND NOT EXISTS (SELECT 1 FROM home_decor WHERE json_extract(item, '$.pv') = ?1)`;

/** The character's own Masterworks still waiting for a pick, newest first. */
export async function runesPending(ctx, player, env, { character } = {}) {
  const refused = profAsks(player, { character, rid: null, needRid: false });
  if (refused) return refused;
  const { results = [] } = await ctx.db.prepare(`SELECT provenance, record FROM products
    WHERE owner = ?1 AND char_id = ?2 AND quality = ?3 AND listed = 0 ORDER BY made_at DESC LIMIT 200`)
    .bind(player.id, character, MASTERWORK).all();
  const pieces = results.filter((p) => { const c = readProductRecord(p.record); return c?.z === RUNE_PENDING && c.h === character; })
    .map((p) => ({ provenance: p.provenance, record: p.record }));
  return { ok: true, pieces };
}

export async function pickRune(ctx, player, env, { character, provenance, pick } = {}) {
  const { db, nowS, subtle } = ctx;
  const refused = profAsks(player, { character, rid: null, needRid: false });
  if (refused) return refused;
  if (typeof provenance !== 'string' || !PROVENANCE_RE.test(provenance)) return { error: 'bad-piece' };
  if (!Number.isInteger(pick) || pick < 0 || pick >= RUNE_PICKS) return { error: 'prof-rune' };
  const p = await db.prepare('SELECT owner, char_id, record FROM products WHERE provenance = ?1').bind(provenance).first();
  if (!p) return { error: 'prof-no-piece' };
  if (p.owner !== player.id || p.char_id !== character) return { error: 'prof-not-yours' };
  const c = readProductRecord(p.record);
  if (!c || c.h !== character || !Number.isInteger(c.z)) return { error: 'prof-rune' };
  // A pick asked again after its answer was lost is answered as it landed.
  if (c.z !== RUNE_PENDING) return c.z === pick ? { ok: true, repeat: true, provenance, pick, record: p.record } : { error: 'prof-rune-done' };
  const closed = profShut(player, env);
  if (closed) return closed;
  const record = await mintProductRecord({ p: c.p, s: c.s, h: c.h, r: c.r, q: c.q, m: c.m, c: c.c, a: c.a === 1, u: c.u ?? null, f: c.f ?? null,
    v: c.v ?? null, x: c.x ?? null, g: c.g ?? null, z: pick }, await signingKey(env, subtle), { subtle, nowS });
  // The swap lands only on the record that was read, so two picks at once leave one.
  const res = await db.prepare(`UPDATE products SET record = ?2 WHERE provenance = ?1 AND record = ?3 AND owner = ?4 AND ${FREE}`)
    .bind(provenance, record, p.record, player.id).run();
  if (Number(res?.meta?.changes ?? 0) === 1) return { ok: true, provenance, pick, record };
  const now = await db.prepare('SELECT owner, listed, record FROM products WHERE provenance = ?1').bind(provenance).first();
  const z = readProductRecord(now?.record)?.z;
  if (now && now.owner === player.id && z === pick) return { ok: true, repeat: true, provenance, pick, record: now.record };
  if (now && now.owner === player.id && z === RUNE_PENDING) return { error: 'prof-piece-busy' };
  return { error: z !== RUNE_PENDING ? 'prof-rune-done' : 'prof-not-yours' };
}
