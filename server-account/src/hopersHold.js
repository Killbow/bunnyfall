import { material } from '../../src/net/nodeLaw.js';
import { REWARDS } from '../../src/net/hopersHold.js';

export async function hopersHold({ db }, player, body) {
  const character = body?.character;
  if (!player?.id || typeof character !== 'string' || !character || character.length > 150) return { error: 'character' };
  if (body.action === 'give') {
    const { key, origin, qty, receipt } = body;
    const value = typeof key === 'string' && material(key)?.value;
    if (!Number.isSafeInteger(value) || value < 1 || !['own','bought','gold','loose'].includes(origin)
      || !Number.isInteger(qty) || qty < 1 || qty > 5000 || typeof receipt !== 'string' || !/^[a-z0-9-]{36}$/i.test(receipt)) return { error: 'bad-donation' };
    try {
      await db.prepare('INSERT INTO hold_donations VALUES (?,?,?,?,?,?,?) ON CONFLICT(player,receipt) DO NOTHING')
        .bind(player.id, receipt, character, key, origin, qty, value * qty).run();
    } catch (e) { if (String(e?.cause ?? e).includes('short-stores')) return { error: 'short-stores' }; throw e; }
  } else if (body.action === 'buy') {
    const reward = REWARDS.find(r => r.id === body.id);
    if (!reward) return { error: 'bad-reward' };
    const sale = await db.prepare(`UPDATE players SET hold_spent = hold_spent + ?2, hold_rewards = trim(hold_rewards || ' ' || ?3)
      WHERE id = ?1 AND hold_earned - hold_spent >= ?2 AND instr(' ' || hold_rewards || ' ', ' ' || ?3 || ' ') = 0`)
      .bind(player.id, reward.price, reward.id).run();
    if (!sale.meta.changes) return { error: 'owned-or-short' };
  } else if (body.action !== 'status') return { error: 'bad-action' };
  const [me, all, stores] = await db.batch([
    db.prepare('SELECT hold_earned - hold_spent AS balance, hold_rewards AS rewards FROM players WHERE id=?').bind(player.id),
    db.prepare('SELECT COALESCE(SUM(points),0) AS total, COALESCE(SUM(qty),0) AS units FROM hold_donations'),
    db.prepare('SELECT material, origin, qty FROM prof_stores WHERE player=? AND char_id=? AND qty>0 ORDER BY material, origin').bind(player.id,character),
  ]);
  return { balance: me.results[0].balance, owned: me.results[0].rewards.split(' '), total: all.results[0].total, units: all.results[0].units,
    stores: stores.results.flatMap(s => { const m = material(s.material); return m?.value > 0 ? [{ ...s, name: m.name ?? s.material, value: m.value }] : []; }) };
}
