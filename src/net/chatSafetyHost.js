// @ts-check
import { parseSkinCommand, pickSkinByName } from './skinCommands.js';
import { currentSkinLooks } from '../characters/skinLooks.js';
import { approvedSkins } from '../characters/customSkins.js';
import { hiddenSkins, skinHiddenFor, setSkinHidden } from '../characters/skinHide.js';
import { parseSafetyCommand, reportReasonLabel, orderKindOf, REPORT_REASONS, REPORT_LINES_MAX, untilText, modHelpLines } from './safety/safetyLaw.js';
import { CONDUCT_VERSION } from './safety/conduct.js';
import { PUBLIC_TABS } from './safety/chatStamp.js';
import { sanitizeName } from './wire.js';
import { ID_RE } from './identityToken.js';
import { parseChatLine, expandShortcodes } from './chatCommands.js';
import { safetyBlocks, safetyBlock, safetyUnblock, safetyReport, safetyConduct, modBan, modUnban, modStrikes, modCases, modCase, modDismiss, muteAccount, accountRefusalText, storedSession, serviceBase } from './accountClient.js';
import { muteNamed } from './moderation.js';
import { STAFF_TP_ERROR_TEXT } from './staffTeleport.js';
import { appStorage } from '../platform/appStorage.js';
import { createConductCard } from '../ui/conductCard.js';
import { createChatVoice } from './chatVoice.js';
import { registerOverlay } from '../ui/enhancedOverlays.js';
import { t, intlLocale } from '../ui/textManager.js';
import { isTouchDevice } from '../ui/touch.js';
import { createReach } from './reachHost.js';
import { REACH_PREF } from './reachLaw.js';
import { onPrefChange } from '../ui/uiPrefs.js';
import { rpStatusNow } from '../rp/rpProfileHost.js';

const SAID_KINDS = Object.freeze(['say', 'me', 'rp', 'channel', 'emote']);
const SLOWED_SAY_MS = 15_000;
export const SLOWED_KEEP_MS = 10_000;
export const BLOCKS_RETRY_MS = 5_000;
export const BLOCKS_RETRY_MAX_MS = 5 * 60_000;
export const BLOCKS_REREAD_MS = 30_000;

const NAMED = Object.freeze({
  block: {
    many: (count, name) => t('net.safety.manyBlock', '{count} players are called {name}. Nobody was blocked. Click the name on one of their chat lines to block that player.', { count, name }),
    none: (name) => t('net.safety.noneBlock', 'Nobody called {name} is here or said anything in your chat. Nobody was blocked.', { name }),
  },
  skin: {
    many: (count, name) => t('net.safety.manySkin', '{count} players are called {name}. Click the name on one of their chat lines to hide that player\'s skin.', { count, name }),
    none: (name) => t('net.safety.noneSkin', 'Nobody called {name} is here or said anything in your chat.', { name }),
  },
  report: {
    many: (count, name) => t('net.safety.manyReport', '{count} players are called {name}. Nothing was reported. Click the name on one of their chat lines to report that player.', { count, name }),
    none: (name) => t('net.safety.noneReport', 'Nobody called {name} said anything in your chat. Nothing was reported.', { name }),
  },
  mod: {
    many: (count, name) => t('net.safety.manyMod', '{count} players are called {name}. Nothing was done. Use the account id instead: #id (/cases shows it).', { count, name }),
    none: () => '',
  },
});
const actText = (/** @type {any} */ h) => {
  const until = untilText(Number(h?.until) || 0);
  switch (h?.kind) {
    case 'mute': return t('net.safety.actMute', 'muted {until}', { until });
    case 'unmute': return t('net.safety.actUnmute', 'unmuted');
    case 'ban': return t('net.safety.actBan', 'banned {until}', { until });
    case 'unban': return t('net.safety.actUnban', 'unbanned');
    case 'dismiss': return t('net.safety.actDismiss', 'case dismissed');
    default: return String(h?.kind ?? '');
  }
};
/** @param {number} s */
const dayText = (s) => new Date(s * 1000).toLocaleDateString(intlLocale());
/** @param {number} ms */
const momentText = (ms) => new Date(ms).toLocaleString(intlLocale(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const reasonsText = (/** @type {unknown} */ reasons) => {
  const said = (Array.isArray(reasons) ? reasons : []).map((x) => reportReasonLabel(String(x)));
  return said.length ? said.join(', ') : '-';
};

/** @param {unknown} glyphs
 * @returns {string[]} */
export function staffLineActs(glyphs) {
  const g = Array.isArray(glyphs) ? glyphs : [];
  const admin = g.includes('dev'), fang = g.includes('shadowfang');
  if (!admin && !fang && !g.includes('mod')) return [];
  return ['follow', ...(admin || fang ? ['tp'] : []), 'message', 'mute', ...(admin ? ['freeze'] : []), 'ban', 'notes', 'watch'];
}
export const STAFF_MUTE_MINUTES = Object.freeze([30, 60, 24 * 60, 7 * 24 * 60]);
export const STAFF_BAN_DAYS = Object.freeze([1, 7, 30, 0]);
const STAFF_SEEN = Object.freeze(['tp', 'message', 'mute', 'freeze', 'ban']);
const STAFF_LABEL = Object.freeze({
  follow: () => t('net.staffMenu.follow', 'Follow'), tp: () => t('net.staffMenu.tp', 'TP'), message: () => t('net.staffMenu.message', 'Message on screen'),
  mute: () => t('net.staffMenu.mute', 'Mute…'), freeze: () => t('net.staffMenu.freeze', 'Freeze'), ban: () => t('net.staffMenu.ban', 'Ban…'),
  notes: () => t('net.staffMenu.notes', 'Notes'), watch: () => t('net.staffMenu.watch', 'Watch'),
});
/** @param {number} min */
const spanText = (min) => (min === 0 ? t('net.staffMenu.forGood', 'For good')
  : min % 1440 === 0 ? t('net.staffMenu.days', '{n, plural, one {# day} other {# days}}', { n: min / 1440 })
    : min % 60 === 0 ? t('net.staffMenu.hours', '{n, plural, one {# hour} other {# hours}}', { n: min / 60 })
      : t('net.staffMenu.minutes', '{n} min', { n: min }));

/** @param {object} o
 * @param {() => any} o.log
 * @param {() => any[]} o.links
 * @param {() => any} [o.social]
 * @param {() => any} [o.minter]
 * @param {() => any} [o.panel]
 * @param {() => unknown} [o.glyphs]
 * @param {() => ((sub: string) => unknown) | null} [o.follow]
 * @param {((id: string) => void) | null} [o.teleport]
 * @param {boolean} [o.touch]
 * @param {Document} [o.doc]
 * @param {any} [o.win]
 * @param {(close: () => void) => () => void} [o.register]
 * @param {(u: string, i: any) => Promise<Response>} [o.fetch]
 * @param {any} [o.storage]
 * @param {() => number} [o.now]
 * @param {(fn: () => void, ms: number) => any} [o.setTimer]
 * @param {(h: any) => void} [o.clearTimer] */
export function createChatSafetyHost({ log, links, social = () => null, minter = () => null, panel = () => null, glyphs = () => [], follow = () => null, teleport = null, touch = isTouchDevice(), doc = globalThis.document, win = globalThis, register = registerOverlay,
  fetch = (u, i) => globalThis.fetch(u, i), storage = null, now = () => Date.now(), setTimer = (fn, ms) => setTimeout(fn, ms), clearTimer = (h) => clearTimeout(h) }) {
  /** @type {Map<string, string>} */
  const blocked = new Map();
  const shownAs = new Map();
  let agreed = null;
  let agreedHere = false;
  let card = null;
  let slowedSaid = 0;
  let lastPublic = null;
  let bannedUntil = 0;
  let banSaid = '';
  const extra = new Set();
  let reading = null, readAt = -Infinity, readFails = 0, retry = null;
  const store = () => storage ?? appStorage();
  const io = () => { const s = storedSession(store()); return s ? { fetch, base: serviceBase(store()), secret: s.secret } : null; };
  const say = (tabId, text) => log()?.push(tabId ?? log()?.active, { text, system: true });
  const sayActive = (text) => say(log()?.active, text);
  const hears = (sub) => (sub ? !blocked.has(sub) : blocked.size === 0);
  // RP2: the one answer for every request (net/reachLaw.js): the block list, the player's choices, Busy and AFK.
  const desk = createReach({ hears, friends: () => social()?.friends, status: () => rpStatusNow(), say: (text) => sayActive(text) });
  onPrefChange((k) => { if (k === REACH_PREF) social()?.refilter?.(); });
  const allLinks = () => {
    for (const l of extra) if (!l?.barred && !l?.room && l?.status !== 'connecting') extra.delete(l);
    return [...new Set([...links(), ...extra])];
  };
  const carry = (order) => {
    const kind = orderKindOf(order);
    if (!kind) return 0;
    if (kind === 'staffcut') try { minter()?.forget?.(); } catch { }
    let n = 0;
    for (const l of allLinks()) if (kind === 'mute' ? l?.sendMuteOrder?.(order) : l?.sendBanOrder?.(order)) n++;
    return n;
  };
  const adoptList = (list) => {
    const was = new Set(blocked.keys());
    blocked.clear();
    for (const b of Array.isArray(list) ? list : []) if (typeof b?.sub === 'string') blocked.set(b.sub, String(b.name ?? ''));
    for (const sub of blocked.keys()) if (!was.has(sub)) log()?.forgetSpeaker?.(sub);
    for (const sub of [...shownAs.keys()]) if (!blocked.has(sub)) shownAs.delete(sub);
    social()?.refilter?.();
  };
  const blockedLabel = (sub) => {
    const handle = blocked.get(sub) ?? '', shown = shownAs.get(sub) ?? '';
    return shown && handle && sanitizeName(shown).toLowerCase() !== sanitizeName(handle).toLowerCase() ? `${handle} (${shown})` : (handle || shown);
  };

  /** @param {string} name
   * @param {'block'|'report'|'mod'|'skin'} op */
  const accountOf = (name, op) => {
    const want = sanitizeName(name).toLowerCase();
    /** @type {Map<string, string>} */
    const found = new Map();
    let unaccounted = false;
    for (const l of allLinks()) {
      for (const p of l?.peers?.values?.() ?? []) {
        if (sanitizeName(p?.name ?? '').toLowerCase() !== want) continue;
        if (typeof p.sub === 'string' && p.sub) found.set(p.sub, String(p.name)); else unaccounted = true;
      }
    }
    for (const tab of log()?.tabs ?? []) for (const l of tab.messages) if (l.sub && !l.mine && !l.system && !found.has(l.sub) && sanitizeName(l.name).toLowerCase() === want) found.set(l.sub, String(l.name));
    if (found.size === 1) { const [[sub, shown]] = [...found]; return { sub, name: shown }; }
    if (found.size > 1) return { error: NAMED[op].many(found.size, name), why: 'many' };
    if (unaccounted) return { error: t('net.safety.unaccounted', '{name}\'s account is not available yet. Try again in a moment.', { name }), why: 'unaccounted' };
    return { error: NAMED[op].none(name), why: 'none' };
  };

  /** /skin: pick a paperdoll look by hand, hand it back to the rules, or list approved skins.
   * @param {string} tabId
   * @param {any} cmd */
  const wearCommand = (tabId, cmd) => {
    const looks = currentSkinLooks();
    if (!looks) { say(tabId, t('net.skin.needWorld', 'Sign in and enter the world to change your paperdoll.')); return; }
    const approved = approvedSkins();
    if (cmd.op === 'mine') {
      say(tabId, approved.length ? t('net.skin.mine', 'Your skins: {names}.', { names: approved.map((k) => k.name).join(', ') }) : t('net.skin.mineNone', 'You have no approved skins yet.'));
    } else if (cmd.op === 'off') {
      looks.pickByHand(null);
      say(tabId, t('net.skin.off', 'Back to the usual paperdoll.'));
    } else if (cmd.op === 'auto') {
      looks.followRules();
      say(tabId, t('net.skin.auto', 'Your paperdoll follows your rules again.'));
    } else {
      const hit = pickSkinByName(cmd.name, approved);
      if ('error' in hit) { say(tabId, hit.error === 'many' ? t('net.skin.many', 'More than one skin starts with "{name}". Type more of the name.', { name: cmd.name }) : t('net.skin.none', 'No skin of yours is called "{name}".', { name: cmd.name })); return; }
      looks.pickByHand(hit.id);
      say(tabId, t('net.skin.wear', 'You wear {name}.', { name: approved.find((k) => k.id === hit.id)?.name ?? cmd.name }));
    }
  };

  /** @param {string} tabId
   * @param {any} cmd */
  const skinCommand = (tabId, cmd) => {
    if ('error' in cmd) { say(tabId, cmd.error); return; }
    if (cmd.op === 'wear' || cmd.op === 'off' || cmd.op === 'auto' || cmd.op === 'mine') { wearCommand(tabId, cmd); return; }
    if (cmd.op === 'list') {
      const names = hiddenSkins().map(([sub, n]) => n || sub);
      say(tabId, names.length ? t('net.safety.skinList', 'Skins hidden: {names}', { names: names.join(', ') }) : t('net.safety.skinNone', 'You have not hidden anyone\'s skin.'));
      return;
    }
    const want = sanitizeName(cmd.name).toLowerCase();
    if (cmd.op === 'show') {
      const hit = hiddenSkins().find(([, n]) => sanitizeName(n).toLowerCase() === want);
      const who = hit ? { sub: hit[0], name: hit[1] } : accountOf(cmd.name, 'skin');
      if ('error' in who || !skinHiddenFor(who.sub)) { say(tabId, t('net.safety.skinNotHidden', 'You have not hidden {name}\'s skin. Use /hiddenskins to list hidden skins.', { name: cmd.name })); return; }
      setSkinHidden(who.sub, false);
      say(tabId, t('net.safety.skinShown', 'You will see {name}\'s skin again.', { name: who.name || cmd.name }));
      return;
    }
    const who = accountOf(cmd.name, 'skin');
    if ('error' in who) { say(tabId, who.error); return; }
    setSkinHidden(who.sub, true, who.name);
    say(tabId, t('net.safety.skinHidden', '{name}\'s skin is hidden. Type /showskin {name} to show it again.', { name: who.name }));
  };

  const block = async (sub, name) => {
    const a = io();
    if (!a) { sayActive(accountRefusalText('auth')); return; }
    const r = await safetyBlock(a, sub);
    if (!r.ok) { sayActive(accountRefusalText(r.error)); return; }
    shownAs.set(sub, name);
    adoptList(r.data?.blocks);
    const account = blocked.get(sub) ?? '';
    sayActive(account && sanitizeName(account).toLowerCase() !== sanitizeName(name).toLowerCase()
      ? t('net.safety.blockedAs', 'You blocked {name} (account {account}). You will not see their messages, invites, or requests. Type /unblock {name} to unblock them.', { name, account })
      : t('net.safety.blocked', 'You blocked {name}. You will not see their messages, invites, or requests. Type /unblock {name} to unblock them.', { name }));
  };
  const unblock = async (sub, name) => {
    const a = io();
    if (!a) { sayActive(accountRefusalText('auth')); return; }
    const r = await safetyUnblock(a, sub);
    if (!r.ok) { sayActive(accountRefusalText(r.error)); return; }
    adoptList(r.data?.blocks);
    sayActive(t('net.safety.unblocked', 'You unblocked {name}.', { name }));
  };
  const report = async (sub, name, reason, lines, note = '') => {
    const heard = () => (log()?.tabs ?? []).some((tab) => tab.messages.some((l) => l.sub === sub && l.sg));
    if (!lines.length) { sayActive(accountRefusalText(heard() ? 'report-stale' : 'report-no-line')); return; }
    const a = io();
    if (!a) { sayActive(accountRefusalText('auth')); return; }
    const r = await safetyReport(a, { target: sub, reason, note, lines });
    if (!r.ok) { sayActive(accountRefusalText(r.error)); return; }
    if (r.data?.order) carry(r.data.order);
    sayActive(r.data?.repeat
      ? t('net.safety.reportedAgain', 'You already reported {name}. Their newest lines were added for the moderators.', { name })
      : t('net.safety.reported', 'Reported {name}. The moderators will see it. /block {name} hides them from you now.', { name }));
  };

  const readBlocks = () => {
    if (reading) return reading;
    const a = io();
    if (!a) return Promise.resolve(false);
    if (retry != null) { clearTimer(retry); retry = null; }
    reading = (async () => {
      let r;
      try { r = await safetyBlocks(a); } catch { r = { ok: false, error: 'offline' }; }
      reading = null;
      if (r.ok) { adoptList(r.data?.blocks); readAt = now(); readFails = 0; return true; }
      if (r.error === 'auth' || r.error === 'banned') return false;
      readFails++;
      retry = setTimer(() => { retry = null; void readBlocks(); }, Math.min(BLOCKS_RETRY_MAX_MS, BLOCKS_RETRY_MS * 2 ** (readFails - 1)));
      return false;
    })();
    return reading;
  };

  const banned = (until) => {
    if (until === 0) {
      bannedUntil = 0;
      for (const l of allLinks()) l?.unbar?.();
      if (banSaid !== 'lifted') { banSaid = 'lifted'; sayActive(t('net.safety.unbannedSelf', 'Your ban was lifted.')); }
      return;
    }
    if (!(until > now() / 1000)) return;
    bannedUntil = until;
    try { minter()?.forget?.(); } catch { }
    for (const l of allLinks()) { if (typeof l?.bar === 'function') l.bar(); else l?.leave?.(); }
    if (banSaid !== `until:${until}`) { banSaid = `until:${until}`; sayActive(t('net.safety.bannedSelf', 'This account is banned {until}. You have been disconnected from the online world.', { until: untilText(until) })); }
  };

  const wire = (link) => {
    if (!link) return;
    link.hears = hears;
    link.reach = desk.reach;
    link.mayChat = mayChat;
    link.onLaw = ({ order }) => carry(order);
    link.onLease = (l) => { for (const x of allLinks()) x?.sendLease?.(l); };
    link.onBanned = ({ until }) => banned(until);
    link.onWelcomed = () => {
      if (reading || now() - readAt < BLOCKS_REREAD_MS) return;
      void readBlocks();
    };
    link.onSlowed = ({ ms }) => {
      const at = now();
      if (lastPublic && at - lastPublic.at <= SLOWED_KEEP_MS && panel()?.restore?.(lastPublic.text) === true) lastPublic = null;
      if (at - slowedSaid < SLOWED_SAY_MS) return;
      slowedSaid = at;
      sayActive(t('net.safety.slowed', 'New players can send one line every few seconds in public channels. Try again in {s} s.', { s: Math.ceil(ms / 1000) }));
    };
    if (bannedUntil && typeof link.bar === 'function') link.bar();
  };

  const showCard = (tabId) => {
    if (!card) card = createConductCard({ agree: () => { void host.agree(tabId); }, later: () => {}, touch, doc, win, register });
    card.show();
  };
  const heldForCode = (tabId, text) => {
    const said = parseChatLine(expandShortcodes(text));
    if (!SAID_KINDS.includes(said.kind)) return false;
    showCard(tabId);
    return true;
  };
  const mayChat = () => {
    if (agreed !== false) return true;
    showCard(null);
    return false;
  };
  const notePublic = (tabId, text) => { lastPublic = PUBLIC_TABS.includes(tabId) ? { text, at: now() } : lastPublic; };
  const modTarget = (name) => {
    const typed = String(name ?? '').trim();
    if (typed.startsWith('#') && ID_RE.test(typed.slice(1))) return { target: typed.slice(1) };
    const named = accountOf(typed, 'mod');
    if (!('error' in named)) return { target: named.sub };
    return named.why === 'many' ? { error: named.error } : { name: typed };
  };

  const staff = () => staffLineActs(glyphs()).length > 0;
  const post = (act, sub, name) => {
    const origin = win?.location?.origin;
    if (typeof origin !== 'string' || !origin || origin === 'null' || typeof win.postMessage !== 'function') return false;
    win.postMessage({ dfoStaff: 'act', act, sub, name }, origin);
    return true;
  };
  const hand = (act, sub, name) => {
    if (!post(act, sub, name)) return;
    sayActive(t('net.staffMenu.handed', 'Staff Panel: {act} {name}. Nothing will open unless the Staff Panel extension is installed.', { act: STAFF_LABEL[act](), name }));
  };
  const muteFor = async (sub, name, minutes) => {
    const a = io();
    const mute = (s, m) => (a ? muteAccount(a, s, m) : Promise.resolve({ ok: false, error: 'auth' }));
    sayActive(await muteNamed({ sub, name }, minutes, { links: allLinks(), mute, refusal: accountRefusalText }).catch(() => accountRefusalText('server')));
  };
  const banLevel = (sub, name, days) => {
    const cmd = `/ban #${sub} ${days || 'perm'}: `;
    return [
      { label: days ? t('net.staffMenu.banConfirm', 'Confirm: ban {name} for {span}', { name, span: spanText(days * 1440) }) : t('net.staffMenu.banConfirmForGood', 'Confirm: ban {name} for good', { name }),
        title: t('net.staffMenu.seen', 'The player can see this.'), run: () => { void host.command(log()?.active, { op: 'ban', name: `#${sub}`, days }); } },
      { label: t('net.staffMenu.banWhy', 'Ban with a reason (typed in chat)'), run: () => {
        const p = panel();
        if (p?.restore?.(cmd) === true) p.input?.focus?.();
        else sayActive(t('net.staffMenu.banType', 'Type {cmd} and the reason, then press Enter.', { cmd: cmd.trim() }));
      } },
    ];
  };
  const tpTo = (line) => {
    for (const l of allLinks()) { const p = l?.peers?.get?.(line.id); if (typeof p?.sub === 'string' && p.sub !== line.sub) { sayActive(STAFF_TP_ERROR_TEXT.offline); return; } }
    teleport?.(line.id);
  };
  const staffRows = (line, name, f = follow(), card = true) => {
    const sub = line.sub;
    if (!ID_RE.test(sub)) return [];
    return staffLineActs(glyphs()).map((act) => {
      const row = { label: STAFF_LABEL[act](), title: STAFF_SEEN.includes(act) ? t('net.staffMenu.seen', 'The player can see this.') : t('net.staffMenu.unseen', 'The player does not see this.'), ...(act === 'follow' ? {} : { group: 'staff' }) };
      if (act === 'follow') return typeof f === 'function' ? { ...row, run: () => { void Promise.resolve().then(() => f(sub)).then((ok) => { if (ok !== false && card) post('follow', sub, name); if (ok === false) sayActive(t('net.staffMenu.handed', 'Staff Panel: {act} {name}. Nothing will open unless the Staff Panel extension is installed.', { act: row.label, name })); }).catch((e) => sayActive(String(e?.message ?? e))); } } : null;
      if (act === 'tp') return typeof teleport === 'function' && typeof line.id === 'string' && line.id ? { ...row, run: () => tpTo(line) } : null;
      if (act === 'mute') return { ...row, menu: STAFF_MUTE_MINUTES.map((m) => ({ label: spanText(m), title: row.title, run: () => { void muteFor(sub, name, m); } })) };
      if (act === 'ban') return { ...row, menu: STAFF_BAN_DAYS.map((d) => ({ label: spanText(d * 1440), title: row.title, menu: banLevel(sub, name, d) })) };
      return { ...row, run: () => hand(act, sub, name) };
    }).filter(Boolean);
  };

  const host = {
    hears,
    reach: desk.reach,
    reachCheck: desk.check,
    voice: createChatVoice({ glyphs, say, win }),
    async start() {
      const l = log();
      if (l) l.hears = hears;
      for (const link of allLinks()) wire(link);
      await readBlocks();
    },
    adoptLink(link) {
      if (!link) return link;
      for (const x of links()) link.leaseFrom?.(x);
      extra.add(link);
      wire(link);
      return link;
    },
    adoptSocial() { const s = social(); if (s) { s.hears = hears; s.reach = desk.reach; } },
    adopt(issued) {
      host.voice.adopt(issued);
      if (!issued || typeof issued.conduct !== 'boolean') return;
      if (agreedHere && !issued.conduct) return;
      agreed = issued.conduct;
    },
    /** @param {{ id: string, sub: string, name: string }} p
     * @param {(sub: string) => any} [onFollow] */
    playerActions(p, onFollow) {
      if (!staff() || !p) return [];
      return staffRows({ id: p.id, sub: p.sub }, String(p.name ?? ''), onFollow ?? follow(), !onFollow);
    },
    /** @param {unknown} id */
    rosterActions(id) {
      if (typeof id !== 'string' || !id) return [];
      for (const l of allLinks()) {
        const p = l?.peers?.get?.(id) ?? l?.hubOnline?.get?.(id) ?? l?.guildOnline?.get?.(id) ?? l?.hubFound?.l?.find?.((/** @type {any} */ q) => q?.id === id);
        if (p && ID_RE.test(p.sub)) return host.playerActions({ id, sub: p.sub, name: String(p.name ?? '') });
      }
      return [];
    },
    lineActions(line) {
      if (!line?.sub || line.mine || line.system) return [];
      const name = String(line.name ?? '');
      /** @type {any[]} */
      const rows = staff() ? [] : REPORT_REASONS.map((reason) => ({
        label: t('net.safety.reportAs', 'Report: {reason}', { reason: reportReasonLabel(reason) }),
        group: 'report',
        run: () => { void report(line.sub, name, reason, log()?.reportLines?.(line.sub, { seq: line.seq }) ?? []); },
      }));
      rows.push(...staffRows(line, name));
      rows.push(skinHiddenFor(line.sub)
        ? { label: t('net.safety.skinShowLabel', 'Show skin'), run: () => { setSkinHidden(line.sub, false); } }
        : { label: t('net.safety.skinHideLabel', 'Hide skin'), run: () => { setSkinHidden(line.sub, true, name); } });
      rows.push(blocked.has(line.sub)
        ? { label: t('net.safety.unblockLabel', 'Unblock'), run: () => { void unblock(line.sub, name); } }
        : { label: t('net.safety.blockLabel', 'Block'), run: () => { void block(line.sub, name); } });
      return rows;
    },
    /** @param {string} tabId
     * @param {string} text */
    onSend(tabId, text) {
      const skin = parseSkinCommand(text);
      if (skin) { skinCommand(tabId, skin); return true; }
      const cmd = parseSafetyCommand(text);
      if (cmd) { void host.command(tabId, cmd); return true; }
      notePublic(tabId, text);
      if (agreed !== false) return null;
      return heldForCode(tabId, text) ? false : null;
    },
    async agree(tabId) {
      const a = io();
      if (!a) { say(tabId, accountRefusalText('auth')); return; }
      const r = await safetyConduct(a, CONDUCT_VERSION);
      if (!r.ok) { say(tabId, accountRefusalText(r.error)); return; }
      agreed = true;
      agreedHere = true;
      say(tabId, t('net.safety.agreed', 'Thank you. Press Enter to send your message.'));
    },
    /** @param {string} tabId
     * @param {any} cmd */
    async command(tabId, cmd) {
      if ('error' in cmd) { say(tabId, cmd.error); return; }
      if (cmd.op === 'conduct') { showCard(tabId); return; }
      if (cmd.op === 'blocked') {
        const names = [...blocked.keys()].map(blockedLabel).filter(Boolean);
        say(tabId, names.length ? t('net.safety.blockedList', 'Blocked: {names}', { names: names.join(', ') }) : t('net.safety.blockedNone', 'You have not blocked anyone.'));
        return;
      }
      if (cmd.op === 'modhelp') { for (const line of modHelpLines()) say(tabId, line); return; }
      if (cmd.op === 'unblock') {
        const want = sanitizeName(cmd.name).toLowerCase();
        let sub = [...blocked.keys()].find((s) => sanitizeName(blocked.get(s) ?? '').toLowerCase() === want || sanitizeName(shownAs.get(s) ?? '').toLowerCase() === want) ?? null;
        if (!sub) { const who = accountOf(cmd.name, 'block'); if (!('error' in who) && blocked.has(who.sub)) sub = who.sub; }
        if (!sub) { say(tabId, t('net.safety.notBlocked', 'You have not blocked anyone called {name}. Use /blocked to list blocked players.', { name: cmd.name })); return; }
        await unblock(sub, cmd.name.trim());
        return;
      }
      if (cmd.op === 'block' || cmd.op === 'report') {
        const who = accountOf(cmd.name, cmd.op);
        if ('error' in who) { say(tabId, who.error); return; }
        if (cmd.op === 'block') await block(who.sub, who.name);
        else await report(who.sub, who.name, cmd.reason, log()?.reportLines?.(who.sub, { max: REPORT_LINES_MAX }) ?? [], cmd.note ?? '');
        return;
      }
      const a = io();
      if (!a) { say(tabId, accountRefusalText('auth')); return; }
      if (cmd.op === 'cases') { await listCases(tabId, a); return; }
      const target = modTarget(cmd.name);
      if ('error' in target) { say(tabId, target.error); return; }
      const r = cmd.op === 'ban' ? await modBan(a, target, cmd.days, cmd.reason ?? '') : cmd.op === 'unban' ? await modUnban(a, target)
        : cmd.op === 'case' ? await modCase(a, target) : cmd.op === 'dismiss' ? await modDismiss(a, target) : await modStrikes(a, target);
      if (!r.ok) {
        say(tabId, cmd.op === 'ban' && r.error === 'protected' ? t('net.safety.protectedBan', 'Moderators cannot be banned.') : accountRefusalText(r.error));
        return;
      }
      const d = r.data ?? {};
      if (d.order) carry(d.order);
      if (cmd.op === 'ban') say(tabId, t('net.safety.didBan', '{name} is banned {until}.', { name: d.name, until: untilText(d.until) }));
      else if (cmd.op === 'unban') say(tabId, t('net.safety.didUnban', '{name} is unbanned.', { name: d.name }));
      else if (cmd.op === 'case') showCase(tabId, d.case);
      else if (cmd.op === 'dismiss') {
        say(tabId, `${t('net.safety.dismissed', 'The case on {name} is dismissed.', { name: d.name })}${d.order ? ` ${t('net.safety.dismissedUnmuted', 'The automatic mute it caused is lifted.')}` : ''}`);
      } else showStrikes(tabId, d);
    },
  };

  function showStrikes(tabId, d) {
    say(tabId, t('net.safety.strikes', '{name}: {strikes, plural, one {# strike} other {# strikes}} in 90 days. Next: {next}.', {
      name: d.name, strikes: d.strikes, next: d.next === 'ban' ? t('net.safety.nextBan', 'a ban') : t('net.safety.nextMute', 'a {minutes}-minute mute', { minutes: d.next }),
    }));
    const bannedNow = Number(d.bannedUntil) > 0, mutedNow = Number(d.mutedUntil) > 0;
    if (bannedNow) {
      say(tabId, typeof d.banReason === 'string' && d.banReason
        ? t('net.safety.standingBannedWhy', 'Now: banned {until}. Reason: {reason}', { until: untilText(d.bannedUntil), reason: d.banReason })
        : t('net.safety.standingBanned', 'Now: banned {until}.', { until: untilText(d.bannedUntil) }));
    }
    if (mutedNow) say(tabId, t('net.safety.standingMuted', 'Now: muted {until}.', { until: untilText(d.mutedUntil) }));
    if (!bannedNow && !mutedNow) say(tabId, t('net.safety.standingNone', 'Now: neither muted nor banned.'));
    for (const h of (Array.isArray(d.history) ? d.history : []).slice(0, 5)) {
      const row = h.by ? t('net.safety.historyBy', '- {date}: {act}, by {by}', { date: dayText(h.at), act: actText(h), by: h.by }) : t('net.safety.history', '- {date}: {act}', { date: dayText(h.at), act: actText(h) });
      say(tabId, `${row}${h.reason ? ` - ${h.reason}` : ''}${h.voided ? ` ${t('net.safety.voided', '(voided)')}` : ''}`);
    }
  }
  async function listCases(tabId, a) {
    const r = await modCases(a);
    if (!r.ok) { say(tabId, accountRefusalText(r.error)); return; }
    const cases = Array.isArray(r.data?.cases) ? r.data.cases : [];
    if (!cases.length) { say(tabId, t('net.safety.casesNone', 'There are no open cases.')); return; }
    say(tabId, t('net.safety.casesHead', '{count, plural, one {# open case} other {# open cases}}, the most credible first:', { count: cases.length }));
    for (const c of cases) {
      const row = t('net.safety.caseRow', '{name} (#{account}): {reports, plural, one {# report} other {# reports}}, {credible} credible. {reasons}.', { name: c.name, account: c.target, reports: Number(c.reports) || 0, credible: Number(c.credible) || 0, reasons: reasonsText(c.reasons) });
      say(tabId, `${row}${c.auto ? ` ${t('net.safety.caseAuto', 'Muted automatically.')}` : ''}`);
    }
  }
  function showCase(tabId, c) {
    if (!c || typeof c !== 'object') return;
    say(tabId, t('net.safety.caseHead', 'The case on {name} (#{account}): {reports, plural, one {# report} other {# reports}}, {credible} credible. Why: {reasons}.', { name: c.name, account: c.target, reports: Number(c.reports) || 0, credible: Number(c.credible) || 0, reasons: reasonsText(c.reasons) }));
    for (const note of Array.isArray(c.notes) ? c.notes : []) say(tabId, t('net.safety.caseNote', 'Note: {note}', { note: String(note) }));
    if (c.auto) say(tabId, t('net.safety.caseAuto', 'Muted automatically.'));
    const lines = Array.isArray(c.lines) ? c.lines : [];
    if (!lines.length) { say(tabId, t('net.safety.caseNoLines', 'No chat messages are saved for this case.')); return; }
    for (const l of lines) {
      const mark = l.sub === c.target ? '>' : '-';
      say(tabId, `${mark} ${momentText(l.at)} ${l.name}: ${l.text}`);
    }
  }
  return host;
}
