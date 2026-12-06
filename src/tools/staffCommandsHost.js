// @ts-check
// Staff chat commands: /vanish, /spawn, /greed, and /quest (a quest file now, src/quests/staffQuest.js). The account
// service says who is staff; anyone else hears that the command is staff-only.
import { staffVanish, staffGreed, greedMine, greedClaim } from '../net/accountClient.js';
import { MOBILE_TYPES } from '../characters/mobileTypes.js';
import { SIFRIT_ID } from '../systems/sifrit/sifritLaw.js';
import { addGoldPieces } from '../items/inventory.js';
import { giveNyxCoins, nyxCoinsText } from '../world/wild/nyxShop.js';
import { createRide } from '../net/heartbeatRide.js';
import { staffStartQuest } from '../quests/staffQuest.js';
import { registry } from '../bestiary/registry.js';

export const SPAWN_MAX = 10;
export const GIFT_POLL_MS = 60_000;
const key = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const CLASSIC = /** @type {[string, number][]} */ (Object.entries(MOBILE_TYPES).filter(([n, id]) => id !== MOBILE_TYPES.None && !/invalid/i.test(n))).concat([['Sifrit', SIFRIT_ID]]);
// The bestiary kit's enemies that are switched on, by their names run together (MagebreakerSentinel).
const monsters = () => CLASSIC.concat(registry.all().filter((f) => registry.on(f)).map((f) => /** @type {[string, number]} */ ([f.name.replace(/[^A-Za-z0-9]/g, ''), f.id])));

export function monsterOf(raw) {
  const k = key(raw);
  if (!k) return null;
  const MONSTERS = monsters();
  if (/^\d+$/.test(k)) { const id = Number(k); return MONSTERS.find(([, v]) => v === id) ?? null; }
  const exact = MONSTERS.find(([n]) => key(n) === k);
  if (exact) return exact;
  const starts = MONSTERS.filter(([n]) => key(n).startsWith(k));
  return starts.length === 1 ? starts[0] : null;
}

/** @param {{ io: () => any, relink: () => void, spawn: (mobileType: number) => any, entity: () => any, saved: () => void }} deps */
export function createStaffCommands({ io, relink, spawn, entity, saved }) {
  let lastPoll = 0, polling = false;
  let brought = null;
  const ride = createRide({ every: GIFT_POLL_MS, wanted: () => !!io(), accept: (r) => { brought = r; } });

  const words = {
    vanish: /^\/vanish\s*$/i,
    spawn: /^\/spawn(?:\s+(.+?))?\s*$/i,
    greed: /^\/greed(?:\s+(.*))?$/i,
    quest: /^\/quest(?:\s+(\S+))?(?:\s+(\S+))?\s*$/i,
  };

  async function questCmd(slug, stage, say) {
    const door = io();
    if (!door) { say('Sign in to use staff commands.'); return; }
    const st = await staffVanish(door);
    if (!st?.ok) { say(st?.error === 'staff-only' ? '/quest is for staff.' : 'The server could not be reached.'); return; }
    say(staffStartQuest(slug ?? '', stage ?? null));
  }

  async function vanish(say) {
    const door = io();
    if (!door) { say('Sign in to use staff commands.'); return; }
    const now = await staffVanish(door);
    if (!now?.ok) { say(now?.error === 'staff-only' ? '/vanish is for staff.' : 'The server could not be reached.'); return; }
    const r = await staffVanish(door, !now.data.vanished);
    if (!r?.ok) { say('The server could not be reached.'); return; }
    relink();
    say(r.data.vanished ? 'You vanish. Players and monsters no longer see you; everything else plays on as usual. /vanish again to come back.' : 'You are visible again.');
  }

  async function spawnCmd(arg, say) {
    const door = io();
    if (!door) { say('Sign in to use staff commands.'); return; }
    const m = /^(.*?)(?:\s+(\d+))?$/.exec(String(arg ?? '').trim());
    const name = m?.[1] ?? '', n = Math.max(1, Math.min(SPAWN_MAX, Number(m?.[2] ?? 1) || 1));
    const who = monsterOf(name);
    if (!name || !who) { say(`Usage: /spawn <monster> [1-${SPAWN_MAX}]. Monsters: ${monsters().map(([k]) => k).join(', ')}.`); return; }
    const st = await staffVanish(door);
    if (!st?.ok) { say(st?.error === 'staff-only' ? '/spawn is for staff.' : 'The server could not be reached.'); return; }
    let stood = 0;
    for (let i = 0; i < n; i++) { try { if (await spawn(who[1]) != null) stood++; } catch { } }
    say(stood ? `${stood} ${who[0]} stood near you.` : `No room to stand a ${who[0]} here.`);
  }

  async function greed(arg, say) {
    const door = io();
    if (!door) { say('Sign in to use staff commands.'); return; }
    const m = /^(.+?)\s+(\d+)(?:\s+(gold|nyx|coins?))?\s*$/i.exec(String(arg ?? '').trim());
    if (!m) { say('Usage: /greed <player> <amount> [gold|nyx]. "me" gives it to yourself.'); return; }
    const nyx = /^(nyx|coins?)$/i.test(m[3] ?? '');
    const n = Number(m[2]);
    const r = await staffGreed(door, { to: m[1], ...(nyx ? { nyx: n } : { gold: n }) });
    if (!r?.ok) {
      say(r?.error === 'staff-admin' ? '/greed is for Admins.' : r?.error === 'greed-no-player' ? `No player named ${m[1]}.` : r?.error === 'greed-amount' ? 'Give between 1 and 1,000,000 gold, or 1 and 1,000 Dusk Tokens.' : 'The server could not be reached.');
      return;
    }
    say(`${nyx ? nyxCoinsText(n) : `${n.toLocaleString('en-US')} gold`} on its way to ${r.data.to}. Their game takes it within a minute while they play.`);
    lastPoll = 0;
  }

  async function takeGifts(say, mine = null) {
    const door = io();
    if (!door || polling) return;
    polling = true;
    try {
      const r = mine ?? await greedMine(door);
      for (const g of r?.ok ? r.data.gifts ?? [] : []) {
        const c = await greedClaim(door, g.id);
        if (!c?.ok) continue;
        const ent = entity();
        if (!ent) continue;
        if (c.data.gold > 0) addGoldPieces(ent, c.data.gold);
        if (c.data.nyx > 0) giveNyxCoins((ent.items ??= []), c.data.nyx);
        const bits = [c.data.gold > 0 ? `${c.data.gold.toLocaleString('en-US')} gold` : null, c.data.nyx > 0 ? nyxCoinsText(c.data.nyx) : null].filter(Boolean);
        say(`${c.data.from} gave you ${bits.join(' and ')}.`);
        saved();
      }
    } finally { polling = false; }
  }

  // The staff page's Bestiary (src/tools/staff/pages/bestiary.js) asks for a spawn through the dock (ui/staffDock.js
  // re-posts the panel's message on this window, tagged _fromPanel); the line it would say goes back the same way.
  const win = globalThis.window;
  win?.addEventListener?.('message', (/** @type {MessageEvent} */ e) => {
    const m = /** @type {any} */ (e?.data);
    if (e.source !== win || e.origin !== win.location.origin || m?.dfoStaff !== 'spawn' || m._fromPanel !== true || typeof m.name !== 'string') return;
    void spawnCmd(m.name.slice(0, 64), (/** @type {string} */ line) => win.postMessage({ dfoStaff: 'spawned', line }, win.location.origin));
  });

  return {
    command(text, say) {
      const s = String(text ?? '').trim();
      if (words.vanish.test(s)) { void vanish(say); return true; }
      const sp = words.spawn.exec(s);
      if (sp) { void spawnCmd(sp[1], say); return true; }
      const gr = words.greed.exec(s);
      if (gr) { void greed(gr[1], say); return true; }
      const qu = words.quest.exec(s);
      if (qu) { void questCmd(qu[1], qu[2], say); return true; }
      return false;
    },
    heartbeatPart: () => ride.attach(),
    tick(nowMs, say) {
      if (brought) { const mine = brought; brought = null; void takeGifts(say, mine).catch(() => {}); }
      if (ride.active() && lastPoll !== 0) return;
      if (nowMs - lastPoll < GIFT_POLL_MS) return;
      lastPoll = nowMs;
      ride.asked();
      void takeGifts(say).catch(() => {});
    },
  };
}
