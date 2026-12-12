// @ts-check
import { lodgeBountyGold, lodgeBountyPaid } from './bunnyServices.js';
import {
  BOUNTY_VENDOR, bountyDay, bountySites, boardPostings, postingFromId, parseBountyId, postingState,
  bountyDungeons, newBountyLedger, readBountyLedger, takeBounty, dropBounty, payBounty, lapseBounties, pruneBountyLedger,
  bountyPoseField, bountyPackOwner, bountyHuntKey, bountyTierFits, bountyMinutesLeft, rewardStory, BOUNTY_REWARD_TITLE, BOUNTY_ACTIVE_MAX,
  MINUTES_PER_DAY, bountyIdAtLevel, bountyPartyKills, bountyClearPays, restampNeverLapsed, bountyHeldDungeonAt, bountyShards,
} from './bountyBoard.js';
import { mintBountyItem, bountyItemName, bountyRewardRows } from './bountyReward.js';
import { registerModSaveData } from '../saves/modSaveData.js';
import { addGoldPieces, addItem } from '../items/inventory.js';
import { welkyndShards } from '../worldEvents/gateSpoils.js';
import { BOUNTY_RING_R } from '../ui/bountyMapMark.js';
import { setBountyJournal, BOUNTY_QUEST_PREFIX } from './bountyJournal.js';
import { rewardContract } from '../justice/standing.js';
import { PROVINCIAL_BOUNTY_REP, rewardProvincialReputation } from './provincialRepute.js';
import { sharedClockOn } from '../world/worldTick.js';
import { festivalBountyPaid } from '../systems/festival/festivalClient.js';
import { createHuntersMark } from './huntersMark.js';

export const BOUNTY_TICK_S = 0.5;
export const BOUNTY_RETRY_S = 4;
export const BOUNTY_SPLIT_MIN = 6;
export function bountyGroups(p) {
  if (!p || p.kind === 'dungeon' || p.count < BOUNTY_SPLIT_MIN) return [p?.count ?? 0];
  const first = Math.ceil(p.count / 2);
  return [first, p.count - first];
}
export const bountyStage = (p, killed) => { const g = bountyGroups(p); return g.length > 1 && killed >= g[0] ? 1 : 0; };
const FAR_RECHECK_S = 1.5;

const SHARE_MAX_AGE_DAYS = 1;

export const BOUNTY_REFUSALS = Object.freeze({
  held: 'You have already taken this bounty.',
  paid: 'You have already claimed this bounty today.',
  full: `You can hold no more than ${BOUNTY_ACTIVE_MAX} bounties at once.`,
  bad: 'That notice is too faded to read.',
  party: 'Your party has already claimed this bounty today.',
});

/** @param {{ now: () => number, level: () => number, entity: () => any, townName: (px:number, py:number) => string, regionAt?: (px:number, py:number) => number, siteOk: (x:number, y:number) => boolean, dungeonAt?: (x:number, y:number) => (string|null), graveyardAt?: (x:number, y:number) => (string|null), playerPixel: () => ({x:number, y:number} | null), dungeonPixel?: () => ({x:number, y:number} | null), canStand: () => boolean, canStandDungeon?: () => boolean, standPack: (o:{id:string, mobileType:number, count:number, stage:number, farm:boolean, target?:{px:number, py:number}, farmKey?:string, huntKey?:string}) => ({ foes: Promise<any[]>, dx:number, dz:number } | { far:true, dx:number, dz:number } | null), standDungeonPack?: (o:{id:string, mobileType:number, count:number}) => ({ foes: Promise<any[]>, dx:number, dz:number } | null), foePool?: () => any[], say: (line:string) => void, showNotice: (n:any) => boolean, openBoardWindow: (deps:any) => void, social?: () => ({ acct:string|null, inParty:boolean, mates:Array<{acct:string, name:string, p:any, online?:boolean}> } | null), posePixel?: () => ({x:number, y:number} | null), rolls?: () => number, hunt?: { door: any, storage?: any, character: () => (string|null), saved?: () => void } | null, }} deps */
export function createBountyHost(deps) {
  const rolls = deps.rolls ?? Math.random;
  let ledger = newBountyLedger();
  let paidIds = new Map();
  const packs = new Map();
  const notices = [];
  const sitesCache = new Map();
  let clock = 0, acc = 0;
  let boardView = null;
  const toldOwner = new Set();
  const clues = new Map();
  const tierRefused = new Set();
  const orphans = new Map();

  const sitesFor = (px, py) => {
    const k = `${px},${py}`;
    let s = sitesCache.get(k);
    if (!s) sitesCache.set(k, s = bountySites(px, py, deps.siteOk));
    return s;
  };
  const dungeonsCache = new Map();
  const dungeonsFor = (px, py) => {
    const k = `${px},${py}`;
    let d = dungeonsCache.get(k);
    if (!d) dungeonsCache.set(k, d = bountyDungeons(px, py, deps.dungeonAt, deps.graveyardAt));
    return d;
  };
  const postingOf = (id) => {
    const b = parseBountyId(id);
    if (!b) return null;
    return postingFromId(id, { name: deps.townName(b.px, b.py), sites: sitesFor(b.px, b.py), dungeons: dungeonsFor(b.px, b.py) });
  };
  const social = () => { try { return deps.social?.() ?? null; } catch { return null; } };
  const repaint = () => { try { boardView?.repaint?.(); } catch { } };
  const hunt = createHuntersMark({ ...deps, sitesFor, repaint, notice: (n) => notices.push(n) });

  const reset = (rec) => {
    ledger = readBountyLedger(rec);
    paidIds = new Map();
    for (const id of Array.isArray(rec?.paidIds) ? rec.paidIds : []) {
      const b = parseBountyId(id);
      if (b && ledger.paid.includes(b.slotKey)) paidIds.set(b.slotKey, id);
    }
    // A pack whose bounty the load still holds stays: a same-dungeon load restores its beasts,
    // so spawning another pack would double the hunt.
    for (const k of [...packs.keys()]) if (k.startsWith('retry:') || !ledger.held.some((h) => h.id === k)) packs.delete(k);
    orphans.clear();
    notices.length = 0;
    clues.clear(); toldOwner.clear(); tierRefused.clear();
  };
  registerModSaveData(BOUNTY_VENDOR, {
    newSaveData: () => newBountyLedger(),
    getSaveData: () => ({ ...ledger, paidIds: [...paidIds.values()] }),
    restoreSaveData: (rec) => reset(rec),
  });

  setBountyJournal({
    abandon: (id) => (hunt.isMark(id) ? hunt.drop(id) : drop(id)).ok,
    share: (id) => share(id).ok,
    canShare: (id) => !!social()?.inParty && ledger.held.some((h) => h.id === id && !h.shared),
  });
  const line = (text) => ({ formatting: 'text', text });
  function questLogEntries() {
    const now = deps.now();
    return ledger.held.map((h) => {
      const p = postingOf(h.id);
      if (!p) return null;
      const where = p.kind === 'dungeon' && !p.graveyard
        ? `Where: ${p.place}, ${p.dir} of ${p.town.name}. Marked on your map with a black circle.`
        : `Where: ${p.far} ${p.dir} of ${p.town.name}. Marked on your map with a black circle.`;
      const lines = [p.tierLabel, p.story, '', `Slain: ${h.killed} of ${p.count} ${p.foes}.`, where, `Reward: ${p.gold} gold pieces, ${p.shards ?? bountyShards(p.level)} Welkynd Shards and a piece of kit.`];
      const groups = bountyGroups(p);
      const stage = bountyStage(p, h.killed);
      if (groups.length > 1) {
        lines.push(stage === 0
          ? `They move in two groups: ${groups[0]} first, then ${groups[1]} more.`
          : `The first group is dead. ${p.count - h.killed} ${p.foes} fled. Follow their trail.`);
      }
      const clue = clues.get(`${h.id}:${stage}`);
      if (clue) lines.push(clue);
      if (h.from) lines.push(`Shared with you by ${h.from}.`);
      return {
        id: `${BOUNTY_QUEST_PREFIX}${h.id}`, name: `Bounty: ${p.title}`, questName: 'BOUNTY', bounty: true,
        clockSeconds: bountyMinutesLeft(h, now) * 60,
        messages: [lines.map(line)],
      };
    }).filter(Boolean);
  }

  const matesOnBoard = () => {
    const out = new Map();
    const s = social();
    if (!s?.inParty) return out;
    for (const m of s.mates ?? []) {
      for (const r of Array.isArray(m?.p?.bq) ? m.p.bq : []) {
        if (r.c) continue;
        const b = parseBountyId(r.i);
        if (!b || !bountyTierFits(r.i, deps.level())) continue;
        const list = out.get(b.slotKey) ?? [];
        list.push({ id: r.i, name: String(m.name ?? 'A companion') });
        out.set(b.slotKey, list);
      }
    }
    return out;
  };

  function boardRows(town) {
    const now = deps.now();
    const day = bountyDay(now);
    const posts = boardPostings({ day, px: town.px, py: town.py, name: town.name, level: deps.level(), sites: sitesFor(town.px, town.py), dungeons: dungeonsFor(town.px, town.py) });
    const mates = matesOnBoard();
    return posts.map((p) => {
      const held = ledger.held.find((h) => parseBountyId(h.id)?.slotKey === p.slotKey) ?? null;
      const joined = mates.get(p.slotKey) ?? [];
      const shown = held ? (postingOf(held.id) ?? p) : (joined.length ? (postingOf(joined[0].id) ?? p) : p);
      return {
        posting: shown,
        state: postingState(ledger, p),
        mates: joined.map((j) => j.name),
        held: held ? { killed: held.killed, left: bountyMinutesLeft(held, now), shared: !!held.shared } : null,
      };
    });
  }

  const heldRows = () => {
    const now = deps.now();
    return ledger.held.map((h) => ({ id: h.id, posting: postingOf(h.id), killed: h.killed, left: bountyMinutesLeft(h, now), shared: !!h.shared, from: h.from ?? null }))
      .filter((r) => r.posting);
  };

  const mateCleared = (huntKey) => {
    const s = social();
    if (!s?.inParty) return null;
    for (const m of s.mates ?? []) for (const r of Array.isArray(m?.p?.bq) ? m.p.bq : []) if (r.c && bountyHuntKey(r.i) === huntKey) return r;
    return null;
  };
  const mine = (id) => { const lv = deps.level(); return bountyTierFits(id, lv) ? (bountyIdAtLevel(id, lv) ?? id) : id; };
  const adopt = (slotKey, id) => {
    const o = orphans.get(slotKey);
    orphans.delete(slotKey);
    if (!o?.foes) return;
    const pool = deps.foePool?.() ?? null;
    const alive = o.foes.filter((f) => !f._bountyCounted && !f.dead && (!pool || pool.includes(f)));
    if (!alive.length) return;
    for (const f of o.foes) f.bountyId = id;
    packs.set(id, o);
  };
  function take(given) {
    const id = mine(given);
    if (mateCleared(bountyHuntKey(id))) return { ok: false, text: BOUNTY_REFUSALS.party };
    const done = takeBounty(ledger, id, deps.now());
    if (!done.ok) return { ok: false, text: BOUNTY_REFUSALS[done.reason] ?? BOUNTY_REFUSALS.bad };
    const b = parseBountyId(id);
    if (b) adopt(b.slotKey, id);
    const p = postingOf(id);
    if (p) deps.say(`Bounty taken: ${p.title}. It is marked on your map.`);
    repaint();
    return { ok: true };
  }
  function drop(id) {
    const p = postingOf(id);
    if (!dropBounty(ledger, id)) return { ok: false };
    const pack = packs.get(id);
    packs.delete(id);
    if (pack && p) orphans.set(p.slotKey, pack);
    if (p) deps.say(`You gave up the bounty on the ${p.foes}.`);
    repaint();
    return { ok: true };
  }
  function share(id) {
    const row = ledger.held.find((h) => h.id === id);
    const s = social();
    if (!row || !s?.inParty) return { ok: false };
    row.shared = true;
    const p = postingOf(id);
    if (p) deps.say(`You shared the bounty on the ${p.foes} with your party.`);
    const shut = [];
    for (const m of s.mates ?? []) {
      const lv = m?.p?.lv;
      if (!Number.isSafeInteger(lv) || bountyTierFits(id, lv)) continue;
      shut.push({ name: String(m.name ?? 'A companion'), lv, low: lv < (parseBountyId(id)?.level ?? lv) });
    }
    for (const m of shut) deps.say(`${m.name} (level ${m.lv}) is too ${m.low ? 'low' : 'high'} level to take this bounty, but can still help you hunt.`);
    repaint();
    return { ok: true, shut };
  }

  function openBoard(town) {
    if (!town || !Number.isFinite(town.px) || !Number.isFinite(town.py)) return false;
    const t = { px: town.px, py: town.py, name: town.name || deps.townName(town.px, town.py) || 'Town' };
    deps.openBoardWindow({
      town: t,
      rows: () => boardRows(t),
      held: () => heldRows(),
      now: () => deps.now(),
      nextDayIn: () => MINUTES_PER_DAY - (deps.now() % MINUTES_PER_DAY),
      inParty: () => !!social()?.inParty,
      take, drop, share,
      hunt: () => ({ rank: hunt.boardRank(t), mark: hunt.boardMark(t), takeMark: (id) => hunt.take(id), dropMark: (id) => hunt.drop(id) }),
      attach: (view) => { boardView = view; },
      detach: () => { boardView = null; },
    });
    return true;
  }

  function pay(id, { byMate = null } = {}) {
    const posting = postingOf(id);
    const row = payBounty(ledger, id, deps.now());
    if (!row || !posting) return false;
    paidIds.set(posting.slotKey, id);
    packs.delete(id);
    const entity = deps.entity();
    const item = mintBountyItem(posting.level, { rolls });
    const gold = lodgeBountyGold(posting.gold);
    addGoldPieces(entity, gold);
    lodgeBountyPaid(entity);
    const shards = posting.shards ?? bountyShards(posting.level);
    if (Array.isArray(entity?.items)) { addItem(entity.items, item); addItem(entity.items, welkyndShards(shards)); }
    const region = deps.regionAt?.(posting.town.px, posting.town.py);
    if (Number.isInteger(region) && region >= 0 && entity) rewardContract(entity, region);
    rewardProvincialReputation(entity, region, PROVINCIAL_BOUNTY_REP, deps.say);
    const reward = bountyRewardRows(gold, item, shards);
    notices.push({
      title: BOUNTY_REWARD_TITLE,
      heading: posting.title,
      story: rewardStory({ town: posting.town.name, gold, itemName: bountyItemName(item) }, Math.floor(rolls() * 1e9)),
      byMate,
      reward,
    });
    deps.say(`Bounty fulfilled: ${posting.title}. +${gold} gold, ${shards} Welkynd Shards, ${reward.item}.`);
    festivalBountyPaid();
    hunt.cleared(id, Number.isInteger(region) ? region : null);
    repaint();
    return true;
  }

  function partyTick(now) {
    const s = social();
    if (!s?.inParty) return;
    const today = bountyDay(now);
    for (const m of s.mates ?? []) {
      for (const r of Array.isArray(m?.p?.bq) ? m.p.bq : []) {
        const b = parseBountyId(r.i);
        if (!b) continue;
        const hunt = bountyHuntKey(r.i);
        const held = ledger.held.find((h) => bountyHuntKey(h.id) === hunt);
        // A mate's clear pays whoever held that hunt before the clear.
        if (r.c) {
          if (held && bountyClearPays(r, held.takenAt)) pay(held.id, { byMate: String(m.name ?? 'A companion') });
          continue;
        }
        if (!r.s || today - b.day > SHARE_MAX_AGE_DAYS) continue;
        if (ledger.held.some((h) => parseBountyId(h.id)?.slotKey === b.slotKey)) continue;
        if (!bountyTierFits(r.i, deps.level())) {
          if (!tierRefused.has(r.i)) {
            tierRefused.add(r.i);
            const p = postingOf(r.i);
            if (p) deps.say(`${m.name ?? 'A companion'} shared a bounty meant for ${b.level > deps.level() ? 'stronger' : 'weaker'} hunters (${p.title}). You cannot take it, but you can help them hunt.`);
          }
          continue;
        }
        if (ledger.paid.includes(b.slotKey) || ledger.dropped.includes(b.slotKey) || ledger.held.length >= BOUNTY_ACTIVE_MAX) continue;
        if (mateCleared(hunt)) continue;
        const id = mine(r.i);
        const done = takeBounty(ledger, id, now, { shared: true, from: String(m.name ?? '') });
        const p = done.ok ? postingOf(id) : null;
        if (p) { deps.say(`${m.name ?? 'A companion'} shared a bounty with you: ${p.title}. It is marked on your map.`); repaint(); }
      }
    }
    for (const h of ledger.held) {
      const p = postingOf(h.id);
      const k = Math.min(p?.count ?? 0, bountyPartyKills(s.mates, bountyHuntKey(h.id)));
      if (k > h.killed) { h.killed = k; repaint(); }
    }
  }

  const killedOf = (f) => !!f?.dead && (!!f.corpse || (Number(f.entity?.health) || 0) <= 0);

  function packTick(now) {
    const outside = deps.playerPixel();
    const below = deps.dungeonPixel?.() ?? null;
    const s = social();
    for (const row of [...ledger.held]) {
      const p = postingOf(row.id);
      if (!p) continue;
      let pack = packs.get(row.id);
      if (pack?.foes) {
        for (const f of pack.foes) {
          if (f._bountyCounted || !killedOf(f)) continue;
          f._bountyCounted = true;
          const before = bountyStage(p, row.killed);
          row.killed = Math.min(p.count, row.killed + 1);
          if (before === 0 && bountyStage(p, row.killed) === 1 && row.killed < p.count) {
            deps.say(`The first group is dead, but ${p.count - row.killed} ${p.foes} got away. Look for their trail.`);
          }
          repaint();
        }
        if (row.killed >= p.count) { pay(row.id); continue; }
        const pool = deps.foePool?.() ?? null;
        if (pack.foes.every((f) => f._bountyCounted || f.dead || (pool && !pool.includes(f)))) { packs.delete(row.id); pack = null; }
      }
      if (pack) continue;
      const underground = p.kind === 'dungeon' && !p.graveyard;
      const here = underground ? below : outside;
      if (!here || here.x !== p.target.px || here.y !== p.target.py) continue;
      if (underground ? !(deps.canStandDungeon?.() ?? false) : !deps.canStand()) continue;
      // Underground, the party pose's pixel decides the pack owner, because that is what mates' poses carry.
      // It is never the dungeon's map-table pixel.
      const pose = deps.posePixel?.() ?? null;
      const owner = bountyPackOwner(s?.inParty ? s.acct : null, s?.inParty ? s.mates : [], bountyHuntKey(row.id), pose ? { px: pose.x, py: pose.y } : p.target, underground ? 1 : 0);
      if (owner && s?.acct && owner !== s.acct) {
        if (!toldOwner.has(row.id)) { toldOwner.add(row.id); deps.say(`Your party is already on the trail of the ${p.foes} here.`); }
        continue;
      }
      const retry = packs.get(`retry:${row.id}`);
      if (retry && retry.at > clock) continue;
      const groups = bountyGroups(p);
      const stage = bountyStage(p, row.killed);
      const remaining = Math.max(1, stage === 0 ? groups[0] - row.killed : p.count - row.killed);
      const stood = underground
        ? (deps.standDungeonPack?.({ id: row.id, mobileType: p.mobileType, count: remaining }) ?? null)
        : deps.standPack({ id: row.id, mobileType: p.mobileType, count: remaining, stage, farm: !!p.farm && stage === 0, target: p.target, farmKey: p.slotKey, huntKey: bountyHuntKey(row.id) });
      if (!stood) { packs.set(`retry:${row.id}`, { at: clock + BOUNTY_RETRY_S }); continue; }
      if ('far' in stood) {
        const key = `${row.id}:${stage}`;
        if (!clues.has(key)) {
          const m = Math.max(10, Math.round(Math.hypot(stood.dx, stood.dz) / 10) * 10);
          const way = compass8(stood.dx, stood.dz);
          const words = stage === 1
            ? `You find tracks leading away from the bodies: the rest of the ${p.foes} fled ${m} meters to the ${way}.`
            : `The farmstead lies ${m} meters to the ${way}.`;
          clues.set(key, words);
          deps.say(words);
          repaint();
        }
        packs.set(`retry:${row.id}`, { at: clock + FAR_RECHECK_S });
        continue;
      }
      packs.delete(`retry:${row.id}`);
      const entry = { foes: /** @type {any[]|null} */ (null) };
      packs.set(row.id, entry);
      const metres = Math.round(Math.hypot(stood.dx, stood.dz));
      deps.say(underground
        ? `You hear ${p.foes} somewhere deeper in ${p.place}: ${remaining} of them, about ${metres} meters away.`
        : `You spot ${remaining} ${p.foes}, ${metres} meters to the ${compass8(stood.dx, stood.dz)}!`);
      Promise.resolve(stood.foes).then((foes) => {
        const list = (foes ?? []).filter(Boolean);
        if (packs.get(row.id) !== entry) return;
        if (!list.length) { packs.delete(row.id); packs.set(`retry:${row.id}`, { at: clock + BOUNTY_RETRY_S }); return; }
        for (const f of list) f.bountyId = row.id;
        entry.foes = list;
      }).catch(() => { if (packs.get(row.id) === entry) packs.delete(row.id); });
    }
  }

  function tick(dt) {
    clock += dt;
    acc += dt;
    if (acc < BOUNTY_TICK_S) { showNextNotice(); return; }
    acc = 0;
    const now = deps.now();
    // Held rows from a never-lapse ledger carry no time, so each restarts from now, once.
    if (sharedClockOn()) restampNeverLapsed(ledger, now);
    // A bounty taken later than now came from another clock, so it restarts from now.
    for (const h of ledger.held) if (h.takenAt > now) h.takenAt = now;
    for (const gone of lapseBounties(ledger, now)) {
      const p = postingOf(gone.id);
      packs.delete(gone.id);
      if (p) deps.say(`The bounty on the ${p.foes} has lapsed.`);
      repaint();
    }
    const today = bountyDay(now);
    pruneBountyLedger(ledger, today);
    for (const [k, id] of paidIds) if (!ledger.paid.includes(k)) paidIds.delete(k);
    partyTick(now);
    packTick(now);
    hunt.tick(BOUNTY_TICK_S);
    showNextNotice();
  }

  function showNextNotice() {
    if (!notices.length) return;
    if (deps.showNotice(notices[0])) notices.shift();
  }

  return {
    openBoard, tick, take, drop, share,
    mapMarks: () => [...hunt.mapMarks(), ...ledger.held.map((h) => {
      const p = postingOf(h.id);
      return p ? { cx: p.target.px + 0.5, cy: p.target.py + 0.5, r: BOUNTY_RING_R, label: p.place ? `${p.foes} - ${p.place}` : p.foes, id: h.id,
        place: p.kind === 'dungeon', farmKey: p.farm ? p.slotKey : null } : null;
    }).filter(Boolean)],
    questLogEntries: () => [...hunt.questLogEntries(), ...questLogEntries()],
    farmsWanted: () => {
      const ids = new Set(ledger.held.map((h) => h.id));
      const s = social();
      if (s?.inParty) for (const m of s.mates ?? []) for (const r of Array.isArray(m?.p?.bq) ? m.p.bq : []) if (!r.c && parseBountyId(r.i)) ids.add(r.i);
      const out = new Map();
      for (const p of [...ids].map((id) => postingOf(id))) if (p?.farm && !out.has(p.slotKey)) out.set(p.slotKey, { id: p.slotKey, px: p.target.px, py: p.target.py });
      return [...out.values()];
    },
    poseField: () => bountyPoseField(ledger, paidIds, { standing: (id) => packs.has(id) }),
    held: () => heldRows(),
    heldDungeonAt: (x, y) => bountyHeldDungeonAt(ledger, postingOf, x, y),
    pendingNotices: () => notices.length,
    requeue: (n) => { if (n && !notices.includes(n)) notices.unshift(n); },
    _ledger: () => ledger,
    _packs: () => packs,
    _reset: reset,
    hunt,
  };
}

export function compass8(dx, dz) {
  if (!dx && !dz) return 'north';
  const a = (Math.atan2(dz, dx) * 180) / Math.PI;
  const words = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
  return words[((Math.round(a / 45) % 8) + 8) % 8];
}
