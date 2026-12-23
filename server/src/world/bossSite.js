// The relay's part of the bestiary kit's hidden bosses: one woken boss per site, in the room its site stands in (a
// dungeon's room, or the cell room over a wild site). A `bw` asks for the boss's state (w 0), wakes it (w 1: refused
// as `awake`, `off` or `far`) or names the boss's foe once its owner stood it (w 2). While it is awake the room
// tallies each fighter's damage on it (the hit funnel, room/foes.js) and healing (ally casts, frames/cast.js), only
// while the fighter stands in the arena. On the owner's kill (`bk`) it mints a z1 receipt for each credited character
// (fighters, and their party members in the arena), sends each its own (keeping it for a fighter who left), and puts
// the boss back to sleep. Woken bosses and rests live in storage (BOSS_MEM_KEY), since a hibernation empties memory.
// Card: tools/codex/cards/bestiary-boss-receipts.md.
import { registry } from '../../../src/bestiary/registry.js';
import { ARENA_FLOOR_M, NATIVE_PER_M } from '../../../src/bestiary/arena.js';
import { mintBossReceipt, readBossReceipt, BOSS_RECEIPT_TTL_S, BOSS_RECEIPT_NAMES_MAX, BOSS_RECEIPT_NAME_MAX } from '../../../src/net/bestiary/bossReceipt.js';
import { validBossOut } from '../../../src/net/bestiary/bossWire.js';
import { bossRoomOk } from '../../../src/net/bestiary/bossRoom.js';
import { bossSiteNow } from '../../../src/bestiary/roams.js';
import { bossRelayGate } from '../relay.js';

export { bossRoomOk };

export const BOSS_AWAKE_MAX_MS = 45 * 60 * 1000;   // a boss nobody killed falls back asleep after this
export const BOSS_FAR_SLACK_M = 2;                 // a waker this far past the arena's edge is still at it
export const BOSS_FIGHTERS_MAX = 32;
export const BOSS_HIT_MAX = 100_000;               // one blow counts at most this much
export const BOSS_RC_PREFIX = 'bossrc:';           // receipts kept for an account that was not in the room
export const BOSS_RC_KEEP = 8;
export const BOSS_HEAL_EFFECT = 10;                // a spell's Heal effect (magic/spellEffects.js)
export const BOSS_ROAM_REST_MS = 30 * 60 * 1000;   // a roaming boss (a shadow hunter) sleeps this long after its kill (placeholder)
export const BOSS_MEM_KEY = 'bossmem';             // the woken bosses and the rests, kept through a hibernation

/** Metres from the arena's centre to a pose, in the room's frame (a dungeon's metres, a cell's native units); Infinity
 *  off its floor. @param {any} file @param {number[]|null} c a dungeon arena's centre @param {any} pose
 *  @param {any} [site] the site the fight stands at (a roaming boss's day's spot, kept from its wake) */
export function bossPoseDistance(file, c, pose, site = file.boss.site) {
  if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z)) return Infinity;
  if (site.dungeon) {
    if (!c) return Infinity;
    if (Number.isFinite(pose.y) && Math.abs(pose.y - c[1]) > ARENA_FLOOR_M + 1) return Infinity;
    return Math.hypot(pose.x - c[0], pose.z - c[2]);
  }
  return Math.hypot(pose.x - site.wild.at[0], pose.z - site.wild.at[1]) / NATIVE_PER_M;
}

/** The character a receipt credits: the realm character, or the account. @param {any} a */
export const bossCharOf = (a) => (typeof a?.ci === 'string' ? a.ci : `a:${a?.sub}`);

/**
 * Who a kill credits: every fighter who dealt or healed in the arena, the owner, and their party members standing in
 * it now. @param {any} rec @param {Array<any>} here the room's attachments @param {(a: any) => boolean} inside
 * @returns {Array<{ sub: string, ci: string|null, name: string, id: string|null }>}
 */
export function bossCredited(rec, here, inside) {
  const out = new Map();
  for (const f of rec.fighters.values()) if (f.sub && (f.dealt > 0 || f.healed > 0 || f.owner)) out.set(bossCharOf(f), f);
  const parties = new Set([...out.values()].map((f) => f.pi).filter(Boolean));
  for (const a of here) if (a?.sub && a.pi && parties.has(a.pi) && inside(a) && !out.has(bossCharOf(a))) out.set(bossCharOf(a), { sub: a.sub, ci: a.ci ?? null, name: a.name, pi: a.pi, id: a.id });
  return [...out.values()].map((f) => ({ sub: f.sub, ci: f.ci ?? null, name: String(f.name ?? '?').slice(0, BOSS_RECEIPT_NAME_MAX) || '?', id: f.id ?? null }));
}

export class BossPart {
  _bossMem() { return (this._bosses ??= new Map()); }
  /** The woken bosses and the rests, read back once after a hibernation emptied the object's memory. */
  async _bossLoad() {
    if (this._bosses !== undefined) return;
    const kept = await this.state.storage.get(BOSS_MEM_KEY);
    if (this._bosses !== undefined) return;   // another frame read them meanwhile
    const woke = Array.isArray(kept?.woke) ? kept.woke : [];
    this._bosses = new Map(woke.map((r) => [r.slug, { ...r, fighters: new Map((r.fighters ?? []).map((f) => [f.id, f])) }]));
    this._bossRest = new Map(Array.isArray(kept?.rest) ? kept.rest : []);
  }
  /** Writes the woken bosses and the rests still running; nothing left removes the key. */
  _bossSave() {
    const now = Date.now();
    const woke = [...this._bossMem().values()].map((r) => ({ ...r, fighters: [...r.fighters.values()] }));
    const rest = [...(this._bossRest ?? new Map())].filter(([, until]) => until > now);
    const kept = woke.length || rest.length ? this.state.storage.put(BOSS_MEM_KEY, { woke, rest }) : this.state.storage.delete(BOSS_MEM_KEY);
    void Promise.resolve(kept).catch((e) => console.warn('[boss] keep failed', e?.message ?? e));
  }
  _bossSend(ws, word) {
    const w = validBossOut(word);
    if (w) this._send(ws, JSON.stringify(w));
  }
  _bossFan(word) { for (const [ws, b] of this._all()) if (b.id) this._bossSend(ws, word); }
  _bossSock(id) { for (const [ws, b] of this._all()) if (b.id === id) return [ws, b]; return null; }
  _bossFighter(rec, a) {
    let f = rec.fighters.get(a.id);
    if (!f && rec.fighters.size < BOSS_FIGHTERS_MAX) rec.fighters.set(a.id, f = { id: a.id, sub: a.sub ?? null, ci: a.ci ?? null, name: a.name, pi: a.pi ?? null, dealt: 0, healed: 0, owner: false });
    return f ?? null;
  }
  /** The boss of a slug, put back to sleep when its owner left the room or its time ran out. */
  _bossAwake(slug, now) {
    const rec = this._bossMem().get(slug);
    if (!rec) return null;
    if (now - rec.at > BOSS_AWAKE_MAX_MS || !this._bossSock(rec.owner)) { this._bossMem().delete(slug); this._bossSave(); this._bossFan({ t: 'bw', s: slug, why: 'asleep' }); return null; }
    return rec;
  }
  async _bwFrame(ws, a, m) {
    const now = Date.now();
    if (!a?.id || !this._spend(ws, now, bossRelayGate, 'bossBucket', 'bossDrops', 'too many boss frames')) return;
    await this._bossLoad();
    const file = registry.bySlug(m.s);
    if (!registry.bossOn(file) || !bossRoomOk(file, a.key)) { this._bossSend(ws, { t: 'bw', s: m.s, why: 'off' }); return; }
    const rec = this._bossAwake(m.s, now);
    if (m.w === 0) {
      this._bossSend(ws, rec ? { t: 'bw', s: m.s, why: 'awake', owner: rec.owner, ag: now - rec.at } : { t: 'bw', s: m.s, why: 'asleep' });
      if (a.sub) await this._bossHandKept(ws, a.sub);
      return;
    }
    if (m.w === 2) { if (rec && rec.owner === a.id) { rec.seq = m.i; this._bossSave(); } return; }
    if (rec) { this._bossSend(ws, { t: 'bw', s: m.s, why: 'awake', owner: rec.owner, ag: now - rec.at }); return; }
    if (now < (this._bossRest?.get(m.s) ?? 0)) { this._bossSend(ws, { t: 'bw', s: m.s, why: 'asleep' }); return; }   // a roaming boss rests after its kill
    const c = file.boss.site.dungeon ? (m.c ?? null) : null;
    const site = bossSiteNow(file, now);
    if (bossPoseDistance(file, c, a.pose, site) > file.boss.arena.r + BOSS_FAR_SLACK_M) { this._bossSend(ws, { t: 'bw', s: m.s, why: 'far' }); return; }
    const woke = { slug: m.s, owner: a.id, at: now, c, site, seq: null, fighters: new Map() };
    const own = this._bossFighter(woke, a);
    if (own) own.owner = true;
    this._bossMem().set(m.s, woke);
    this._bossSave();
    this._bossFan({ t: 'bw', s: m.s, ok: true, owner: a.id, ag: 0 });
  }
  /** A blow the room forwards to `owner`: counted on its boss when the striker stands in the arena. */
  _bossHit(a, data, owner) {
    if (this._bosses === undefined) { void this._bossLoad().then(() => this._bossHit(a, data, owner)); return; }
    const mem = this._bosses;
    if (!mem?.size || !a?.id || !data) return;
    for (const rec of mem.values()) {
      if (rec.owner !== owner || rec.seq == null || data.i !== rec.seq) continue;
      const file = registry.bySlug(rec.slug);
      if (!file || bossPoseDistance(file, rec.c, a.pose, rec.site) > file.boss.arena.r) continue;
      const f = this._bossFighter(rec, a), d = Number(data.dmg);
      if (f && d > 0) { f.dealt += Math.min(BOSS_HIT_MAX, d); this._bossSave(); }
    }
  }
  /** An ally cast: a heal from inside an awake boss's arena counts as fighting it. */
  _bossCast(a, data) {
    if (this._bosses === undefined) { void this._bossLoad().then(() => this._bossCast(a, data)); return; }
    const mem = this._bosses;
    if (!mem?.size || !a?.id || !data?.spell?.effects?.some?.((e) => e?.type === BOSS_HEAL_EFFECT)) return;
    for (const rec of mem.values()) {
      const file = registry.bySlug(rec.slug);
      if (!file || bossPoseDistance(file, rec.c, a.pose, rec.site) > file.boss.arena.r) continue;
      const f = this._bossFighter(rec, a);
      if (f) { f.healed++; this._bossSave(); }
    }
  }
  async _bkFrame(ws, a, m) {
    const now = Date.now();
    if (!a?.id || !this._spend(ws, now, bossRelayGate, 'bossBucket', 'bossDrops', 'too many boss frames')) return;
    await this._bossLoad();
    const rec = this._bossAwake(m.s, now);
    if (!rec || rec.owner !== a.id) return;
    this._bossMem().delete(m.s);
    const file = registry.bySlug(m.s);
    if (file?.boss?.roams) (this._bossRest ??= new Map()).set(m.s, now + BOSS_ROAM_REST_MS);
    this._bossSave();
    const here = [...this._all()].map(([, b]) => b).filter((b) => b?.id);
    const credited = bossCredited(rec, here, (b) => bossPoseDistance(file, rec.c, b.pose, rec.site) <= file.boss.arena.r);
    const names = credited.map((f) => f.name).slice(0, BOSS_RECEIPT_NAMES_MAX);
    const key = await this._receiptKeyOf(), nowS = Math.floor(now / 1000);
    for (const f of credited) {
      let rc;
      try { rc = await mintBossReceipt({ b: m.s, c: f.ci ?? `a:${f.sub}`, s: f.sub, k: rec.at, n: names, exp: nowS + BOSS_RECEIPT_TTL_S }, key, { subtle: crypto.subtle, nowS }); }
      catch (e) { console.warn('[boss] receipt refused', e?.message ?? e); continue; }
      const sock = (f.id && this._bossSock(f.id)) || [...this._all()].find(([, b]) => b?.sub === f.sub) || null;
      if (sock) this._bossSend(sock[0], { t: 'bk', s: m.s, rc });
      else await this._bossKeep(f.sub, rc);
    }
    this._bossFan({ t: 'bw', s: m.s, why: 'asleep' });
  }
  /** A receipt for an account not in the room now, handed at its next look here. */
  async _bossKeep(sub, rc) {
    const k = `${BOSS_RC_PREFIX}${sub}`;
    const kept = (await this.state.storage.get(k)) ?? [];
    await this.state.storage.put(k, [...(Array.isArray(kept) ? kept : []), rc].slice(-BOSS_RC_KEEP));
  }
  async _bossHandKept(ws, sub) {
    const k = `${BOSS_RC_PREFIX}${sub}`;
    const kept = await this.state.storage.get(k);
    if (!Array.isArray(kept) || !kept.length) return;
    await this.state.storage.delete(k);
    for (const rc of kept) { const c = readBossReceipt(rc); if (c) this._bossSend(ws, { t: 'bk', s: c.b, rc }); }
  }
}
