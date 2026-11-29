// @ts-check
import { GUILD_FOUND_GOLD, guildGoldOk } from './guildLaw.js';
import { guildHallEntryOk } from './hallLaw.js';
import { heraldryOf } from './heraldryLaw.js';
import { mintMarksRid } from './marksBook.js';
import { walletReserve } from './realmGoldLaw.js';
import { lastOnlineText } from './social.js';
import { PLAY_GRACE_S } from './playClock.js';

export const GUILD_FRESH_MS = 30_000;

export function guildMemberOnline(m, nowMs) {
  if (!Number.isSafeInteger(m?.seenAt)) return null;
  return (m.you === true && m.hidden !== true) || nowMs - m.seenAt * 1000 <= PLAY_GRACE_S * 1000;
}

export function guildSeenText(m, nowMs) {
  const online = guildMemberOnline(m, nowMs);
  return online === null ? '' : lastOnlineText(online, m.seenAt * 1000, nowMs);
}

// Leaves out each member's seenAt, which moves with every play beat, so a stamp alone repaints nothing.
const pictureOf = (state, guild, invites) => JSON.stringify([state,
  Array.isArray(guild?.members) ? { ...guild, members: guild.members.map((m) => ({ ...m, seenAt: undefined })) } : guild, invites]);

// Answers that mean the request never landed. Any other error, such as offline or server, may have landed.
const REFUSED = new Set([
  'no-session', 'guilds-need-account', 'guild-character', 'bad-gold', 'guild-rank', 'guild-rate', 'no-guild',
  'guild-treasury-full', 'auth',
  'rate', 'body', 'too-large', 'method', 'not-found', 'no-database', 'no-player',
]);
export const guildRefused = (error) => REFUSED.has(error);

export const GUILD_DEPOSIT_UNSURE = 'No reply came back. Check the ledger before you deposit again: the gold may already be in the treasury.';

export function guildBadgeKey(guild) {
  if (!guild || typeof guild !== 'object') return '';
  const you = Array.isArray(guild.members) ? guild.members.find((m) => m?.you)?.member ?? '' : '';
  return `${guild.id ?? ''}|${guild.tag ?? ''}|${you}`;
}

export class GuildBook {
  /**
   * @param {object} opts
   * @param {any} opts.door
   * @param {() => (string|null)} opts.character
   * @param {() => ({ gold: () => number, pay: (n: number) => ((() => void) | void), credit: (n: number, o?: { letter?: boolean }) => void, paper?: (n: number) => boolean, region?: () => number })} opts.wallet
   * @param {() => number} [opts.now]
   * @param {((orders: { order?: string, outOrder?: string }) => void)|null} [opts.onOrders]
   * @param {any} [opts.marks]
   * @param {any} [opts.profStores]
   * @param {{ act: (o: any) => Promise<any>, abandon?: (why: string) => void } | null} [opts.realm]
   * @param {((mapId: number) => void)|null} [opts.onHall]
   * @param {(() => void)|null} [opts.onRank]
   * @param {{ items: () => any[], add: (rec: any) => void, changed: () => void, reach?: () => boolean, refuses?: (item: any) => string|null }|null} [opts.pack]
   */
  constructor({ door, character, wallet, now = () => Date.now(), onOrders = null, marks = null, profStores = null, realm = null, onHall = null, onRank = null, pack = null }) {
    this.door = door;
    this.pack = pack;
    /** @type {any} */
    this.vaultView = null;
    /** @type {string|null} */
    this.vaultError = null;
    this.vaultFor = null;
    this._vaultGen = 0;
    this.onHall = onHall;
    this.onRank = onRank;
    this._ranked = '';
    this.realm = realm;
    this.marks = marks;
    this.profStores = profStores;
    this.character = character;
    this.wallet = wallet;
    this.now = now;
    this.onOrders = onOrders;
    this._carried = undefined;
    this.state = 'unknown';
    /** @type {string|null} */ this.error = null;
    /** @type {any} */ this.guild = null;
    /** @type {any[]} */ this.invites = [];
    this.version = 0;
    this.at = 0;
    this.busy = false;
    /** @type {Promise<any>|null} */ this._looking = null;
    /** @type {{key: string, rid: string}|null} */ this._heraldryAsk = null;
  }

  _changed() { this.version++; }

  _whole(error) {
    if (error === 'no-session' || error === 'auth') { this.state = 'signed-out'; this.guild = null; this.invites = []; this.error = error; this._changed(); return true; }
    if (error === 'guilds-need-account') { this.state = 'guest'; this.guild = null; this.invites = []; this.error = error; this._changed(); return true; }
    return false;
  }

  stale(nowMs = this.now()) { return !this._looking && (this.at === 0 || nowMs - this.at >= GUILD_FRESH_MS); }

  refresh() {
    if (this._looking) return this._looking;
    this._looking = this._refresh().finally(() => { this._looking = null; });
    return this._looking;
  }

  async _refresh() {
    this.at = this.now();
    const character = this.character?.() ?? null;
    if (!character) { this.state = 'error'; this.error = 'guild-character'; this._changed(); return { ok: false, error: 'guild-character' }; }
    const [mine, inv] = await Promise.all([this.door.mine(character), this.door.invites(), this.marks?.refresh().catch(() => null)]);
    this.at = this.now();
    for (const r of [mine, inv]) if (!r?.ok && this._whole(r?.error)) return { ok: false, error: r.error };
    if (!mine?.ok || !inv?.ok) {
      this.state = 'error'; this.error = (!mine?.ok ? mine?.error : inv?.error) ?? 'server'; this._changed();
      return { ok: false, error: this.error };
    }
    const was = pictureOf(this.state, this.guild, this.invites);
    this.guild = mine.data?.guild ?? null;
    this.invites = Array.isArray(inv.data?.invites) ? inv.data.invites : [];
    this.state = 'ready';
    this.error = null;
    if (pictureOf(this.state, this.guild, this.invites) !== was) this._changed();
    const key = guildBadgeKey(this.guild);
    if (key !== this._carried && typeof mine.data?.order === 'string') { this._carried = key; this._hand({ order: mine.data.order }); }
    const ranked = this.guild ? `${this.guild.id}|${this.guild.rank}|${this.guild.hall ? 1 : 0}` : '';
    const moved = ranked !== this._ranked;
    this._ranked = ranked;
    if (moved) { try { this.onRank?.(); } catch (e) { console.warn('[company] a rank moved, its town unread', e?.message ?? e); } }
    return { ok: true };
  }

  _hand(orders) {
    try { this.onOrders?.(orders); } catch (e) { console.warn('[company] carrying an order failed', e?.message ?? e); }
  }

  async _act(run) {
    const character = this.character?.() ?? null;
    if (!character) return { ok: false, error: 'guild-character' };
    this.busy = true; this._changed();
    try {
      const r = await run(character);
      if (!r?.ok) this._whole(r?.error);
      if (r?.ok && typeof r.data?.outOrder === 'string') this._hand({ outOrder: r.data.outOrder });
      return r?.ok ? { ok: true, data: r.data } : { ok: false, error: r?.error ?? 'server', ...(typeof r?.why === 'string' ? { why: r.why } : {}), ...(Number.isSafeInteger(r?.at) ? { at: r.at } : {}),
        ...(Array.isArray(r?.keeps) ? { keeps: [...r.keeps] } : {}) };
    } finally {
      this.busy = false;
      // A look already in flight read the guild before this act, so it is waited out and a fresh look follows.
      if (this._looking) await this._looking.catch(() => {});
      await this.refresh();
      this._changed();
    }
  }

  // The service founds first, then the purse pays; a founder who cannot pay disbands the guild just founded.
  async found(name, tag) {
    if (this.wallet().gold() < GUILD_FOUND_GOLD) return { ok: false, error: 'gold' };
    if (this.realm) {
      return this._act((character) => {
        const w = this.wallet();
        return this.realm.act({
          reserve: walletReserve(w, GUILD_FOUND_GOLD).reserve,
          call: (/** @type {any} */ at) => this.door.found({ character, name, tag, realm: at, region: w.region?.() ?? null }),
        });
      });
    }
    return this._act(async (character) => {
      const r = await this.door.found({ character, name, tag });
      if (!r?.ok) return r;
      const w = this.wallet();
      if (w.gold() < GUILD_FOUND_GOLD) {
        const gone = await this.door.disband(character);
        if (gone?.ok && typeof gone.data?.outOrder === 'string') this._hand({ outOrder: gone.data.outOrder });
        return { ok: false, error: 'gold' };
      }
      w.pay(GUILD_FOUND_GOLD);
      return r;
    });
  }

  // The purse pays first. Only the service's own refusal gives the gold back, since a lost answer may have landed.
  async deposit(gold) {
    if (!guildGoldOk(gold)) return { ok: false, error: 'bad-gold' };
    const w = this.wallet();
    if (w.gold() < gold) return { ok: false, error: 'gold' };
    if (this.realm) {
      return this._act((character) => this.realm.act({
        reserve: walletReserve(w, gold).reserve,
        call: (/** @type {any} */ at) => this.door.deposit(character, gold, at, w.region?.() ?? null),
      }));
    }
    return this._act(async (character) => {
      const paid = walletReserve(w, gold);
      paid.reserve();
      const r = await this.door.deposit(character, gold);
      if (r?.ok) return r;
      if (guildRefused(r?.error)) { paid.back(); return r; }
      return { ok: false, error: 'guild-unsure' };
    });
  }

  // The treasury gives first, then the purse takes it. A letter of credit is decided before the service is asked.
  async withdraw(gold) {
    if (!guildGoldOk(gold)) return { ok: false, error: 'bad-gold' };
    const letter = this.wallet().paper?.(gold) === true;
    const said = (/** @type {any} */ r) => (r.ok && letter ? { ...r, letter } : r);
    if (this.realm) {
      return said(await this._act((character) => this.realm.act({
        apply: () => this.wallet().credit(gold, { letter }),
        call: (/** @type {any} */ at) => this.door.withdraw(character, gold, at, letter),
      })));
    }
    return said(await this._act(async (character) => {
      const r = await this.door.withdraw(character, gold);
      if (r?.ok) this.wallet().credit(gold, { letter });
      return r;
    }));
  }

  moveMarks(marks, out = false) {
    if (!this.marks) return Promise.resolve({ ok: false, error: 'marks-closed' });
    return this._act(async (character) => {
      const r = await this.marks.moveGuild(character, marks, out);
      return r.ok ? { ok: true, data: r } : { ok: false, error: r.error };
    });
  }

  invite(handle) { return this._act((c) => this.door.invite(c, handle)); }
  answer(guild, accept) { return this._act((c) => this.door.answer({ character: c, guild, accept: accept === true })); }
  leave() { return this._act((c) => this.door.leave(c)); }
  remove(member) { return this._act((c) => this.door.remove(c, member)); }
  rank(member, rank) { return this._act((c) => this.door.rank(c, member, rank)); }
  renameRanks(names) { return this._act((c) => this.door.ranks(c, names)); }
  handOver(member) { return this._act((c) => this.door.handOver(c, member)); }
  disband() { return this._act((c) => this.door.disband(c)); }

  rename(name, tag) { return this._act((c) => this.door.rename(c, name ?? null, tag ?? null)); }

  async readVault() {
    const c = this.character?.() ?? null;
    if (!c) return { ok: false, error: 'guild-character' };
    const whose = `${c}|${this.guild?.id ?? ''}`;
    if (this.vaultFor !== whose) { this.vaultView = null; this.vaultError = null; this.vaultFor = whose; }
    const gen = ++this._vaultGen;
    const r = await this.door.vault(c);
    if (gen !== this._vaultGen) return r;
    if (whose !== `${this.character?.() ?? null}|${this.guild?.id ?? ''}`) return r;
    if (r?.ok) { this.vaultView = r.data?.vault ?? null; this.vaultError = null; } else { this.vaultView = null; this.vaultError = r?.error ?? 'server'; this._whole(r?.error); }
    this._changed();
    return r;
  }
  vaultNow() { return this.vaultFor === `${this.character?.() ?? null}|${this.guild?.id ?? ''}` ? this.vaultView : null; }

  async vaultPut(item, count = null) {
    if (!this.realm || !this.pack) return { ok: false, error: 'realm-only' };
    const items = this.pack.items();
    const pick = items.indexOf(item);
    const stack = Number.isSafeInteger(item?.stackCount) && item.stackCount >= 1 ? item.stackCount : 1;
    const n = count == null ? stack : count;
    if (this.pack.refuses?.(item)) return { ok: false, error: 'vault-goods' };
    if (pick < 0) return { ok: false, error: 'vault-goods' };
    if (!Number.isSafeInteger(n) || n < 1 || n > stack) return { ok: false, error: 'bad-vault-count' };
    const offer = JSON.parse(JSON.stringify(item));
    const r = await this._act((character) => this.realm.act({
      reserve: () => {
        const list = this.pack.items();
        const whole = n === (Number.isSafeInteger(item.stackCount) && item.stackCount >= 1 ? item.stackCount : 1);
        const at = list.indexOf(item);
        if (whole) { if (at >= 0) list.splice(at, 1); } else item.stackCount -= n;
        this.pack.changed();
        return () => { if (whole) { if (!list.includes(item)) list.splice(Math.min(at, list.length), 0, item); } else item.stackCount += n; this.pack.changed(); };
      },
      call: (/** @type {any} */ at) => this.door.vaultPut({ character, realm: at, pick, item: offer, count: n }),
    }));
    if (r?.ok) await this.readVault().catch(() => {});
    return r;
  }

  async vaultTake(slot, count = null) {
    if (!this.realm || !this.pack) return { ok: false, error: 'realm-only' };
    const seen = this.vaultNow()?.items?.find((x) => x.slot === slot) ?? null;
    if (!seen) return { ok: false, error: 'guild-vault-empty' };
    const r = await this._act((character) => this.realm.act({
      // The answer carries the piece, so the pack takes it only when the service replies.
      needsAnswer: true,
      apply: (/** @type {any} */ a) => {
        const rec = a?.data?.item;
        let held = false;
        if (rec && typeof rec === 'object') {
          try { this.pack.add(rec); this.pack.changed(); held = true; } catch (e) { console.warn('[company] a vault piece would not go in the pack', e?.message ?? e); }
        }
        if (!held) this.realm.abandon?.('unknown');
      },
      call: (/** @type {any} */ at) => this.door.vaultTake({ character, realm: at, slot, count, at: seen.at }),
    }));
    await this.readVault().catch(() => {});
    return r;
  }

  vaultGrant(member, level, limit = null) { return this._act((c) => this.door.vaultGrant(c, member, level, limit)); }

  async buyHall({ mapId, buildingKey, region, price, layout = null }) {
    return this._hallTold(mapId, await this._act((c) => this.door.hallBuy({ character: c, mapId, buildingKey, region, price, layout })));
  }
  async sellHall({ mapId = null, buildingKey = null } = {}) {
    const at = Number.isSafeInteger(mapId) && Number.isSafeInteger(buildingKey) ? { mapId, buildingKey } : null;
    const town = at ? at.mapId : this.guild?.hall?.mapId ?? null;
    return this._hallTold(town, await this._act((c) => (at ? this.door.hallSell(c, at) : this.door.hallSell(c))));
  }
  async setHallEntry(entry) {
    if (!guildHallEntryOk(entry)) return { ok: false, error: 'bad-entry' };
    return this._hallTold(this.guild?.hall?.mapId ?? null, await this._act((c) => this.door.hallEntry(c, entry)));
  }
  _hallTold(mapId, r) {
    if (r?.ok && Number.isSafeInteger(mapId)) { try { this.onHall?.(mapId); } catch (e) { console.warn('[company] telling the hall\'s town failed', e?.message ?? e); } }
    return r;
  }
  setHeraldry(raw) {
    const h = heraldryOf(raw);
    if (!h) return Promise.resolve({ ok: false, error: 'bad-heraldry' });
    const key = JSON.stringify(h);
    if (this._heraldryAsk?.key !== key) this._heraldryAsk = { key, rid: mintMarksRid() };
    const { rid } = this._heraldryAsk;
    const mapId = this.guild?.hall?.mapId ?? null;
    return this._act(async (c) => {
      const r = await this.door.heraldry(c, h, rid);
      if ((r?.ok || guildRefused(r?.error) || HERALDRY_REFUSED.has(r?.error)) && this._heraldryAsk?.rid === rid) this._heraldryAsk = null;
      return r;
    }).then((r) => this._hallTold(mapId, r));
  }
}

const HERALDRY_REFUSED = new Set(['bad-heraldry', 'heraldry-same', 'heraldry-moved', 'heraldry-drakes', 'marks-closed', 'marks-rid']);
