// @ts-check
// Players pay one boolean a frame: with no Staff Panel spoken on the page nothing below runs and Shift+M stays the
// automap's.
import { staffLineActs } from '../net/chatSafetyHost.js';
import { ID_RE } from '../net/identityToken.js';
import { HUB_FIND_Q_MAX } from '../net/hubShards.js';
import { POSE_FAN_MAX } from '../net/wire.js';
import { NAMEPLATE_DIST } from '../net/staffHook.js';
import { projectToScreen } from '../player/tapRay.js';
import { worldViewportRect } from '../ui/hudLarge.js';
import { multiply } from '../world/mat4.js';
import { STAFF_LINE, createStaffTags } from '../ui/staffTags.js';
import { MOBILE_TYPES } from '../characters/mobileTypes.js';
import { createStaffFlatMapHost } from './staffFlatMapHost.js';
import { t } from '../ui/textManager.js';

export const STAFF_TAGS_MAX = POSE_FAN_MAX;
export const STAFF_OW_TAGS_MAX = 256;
export const STAFF_TAGS_ASK_MS = 60_000;
export const STAFF_FIND_WAIT_MS = 5000;
// Equals FOE_SEA_TYPES (11, 41, 42) in server/src/staffFeeds.js; sea monsters get no owner line and no tag count.
export const STAFF_SEA_TYPES = new Set([MOBILE_TYPES.Slaughterfish, MOBILE_TYPES.Dreugh, MOBILE_TYPES.Lamia]);
/** @param {any} f */
const threatOf = (f) => !!f?.puppet && !f.dead && !STAFF_SEA_TYPES.has(f.mobileType);
export const STAFF_LINES_MAX = 200;
export const STAFF_CROWD_PX = 28;
export const STAFF_TAG_HEAD_M = 2.1;
const KNOWN_MAX = 256;

/** @param {unknown} key */
const markId = (key) => { const m = typeof key === 'string' ? /^(?:peer|trav):(.+)$/.exec(key) : null; return m ? m[1] : null; };
/** @param {any} d */
const concealedPose = (d) => ((d?.shown?.cv | 0) & 7) !== 0;
const TAG_CHAR_PX = 7, TAG_LINE_PX = 15, TAG_PAD_PX = 12, CROWD_WORDS_CHARS = 13;
/** @param {{ members: Array<{ name?: string, line?: string }> }} g */
function tagBox(g) {
  if (g.members.length > 1) return { w: TAG_CHAR_PX * (String(g.members.length).length + CROWD_WORDS_CHARS) + TAG_PAD_PX, h: TAG_LINE_PX + 6 };
  const m = g.members[0];
  return { w: TAG_CHAR_PX * Math.max(String(m.name ?? '').length, String(m.line ?? '').length) + TAG_PAD_PX, h: TAG_LINE_PX * (m.line ? 2 : 1) + 6 };
}
/**
 * @param {any} a
 * @param {any} b
 */
function touching(a, b) {
  const A = tagBox(a), B = tagBox(b);
  return Math.abs(a.x - b.x) * 2 < A.w + B.w && Math.abs((a.y - A.h / 2) - (b.y - B.h / 2)) * 2 < A.h + B.h;
}
/** @param {Array<{ p: { x: number, y: number }, m: { id: string } }>} tagged */
export function crowded(tagged) {
  /** @type {Array<{ key: string, x: number, y: number, members: any[] }>} */
  const groups = [];
  for (const { p, m } of tagged) {
    const g = groups.find((o) => Math.hypot(o.x - p.x, o.y - p.y) <= STAFF_CROWD_PX);
    if (g) g.members.push(m);
    else groups.push({ key: m.id, x: p.x, y: p.y, members: [m] });
  }
  for (let merged = true; merged;) {
    merged = false;
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        if (!touching(groups[i], groups[j])) continue;
        groups[i].members.push(...groups[j].members);
        groups.splice(j--, 1);
        merged = true;
      }
    }
  }
  for (const g of groups) if (g.members.length > 1) g.key = `crowd:${g.key}`;
  return groups;
}
/**
 * @param {{ level: string|null, why: string, watch: boolean }|null} flag
 * @param {number} monsters
 * @param {boolean} concealed
 */
export function staffTagWords(flag, monsters, concealed) {
  return [flag?.level ? flag.why : '', flag?.watch ? 'WATCH' : '', monsters > 0 ? `${monsters} monster${monsters === 1 ? '' : 's'}` : '', concealed ? 'concealed' : '']
    .filter(Boolean).join(' · ');
}
const noAccount = (/** @type {string} */ name) => (name ? t('net.staffView.noAccount', 'Staff view: no account found for {name}, so they could not be followed.', { name })
  : t('net.staffView.noAccountAnon', 'Staff view: no account found for that player, so they could not be followed.'));

export const DISMISSED_FLAGS_MAX = 500;
const DISMISSED_KEY = 'dfo.staffDismissedFlags';
/** @param {{ level: string|null, why: string, watch: boolean }} f */
export const staffFlagKey = (f) => `${f.level ?? ''}|${f.watch ? 1 : 0}|${f.why ?? ''}`;
/**
 * @param {any} win
 * @returns {Map<string, string>}
 */
export function loadDismissedFlags(win) {
  /** @type {Map<string, string>} */
  const m = new Map();
  try {
    const o = JSON.parse(win?.localStorage?.getItem?.(DISMISSED_KEY) ?? 'null');
    if (Array.isArray(o)) for (const e of o.slice(-DISMISSED_FLAGS_MAX)) if (Array.isArray(e) && typeof e[0] === 'string' && ID_RE.test(e[0]) && typeof e[1] === 'string') m.set(e[0], e[1]);
  } catch { }
  return m;
}
/**
 * @param {any} win
 * @param {Map<string, string>} m
 */
export function saveDismissedFlags(win, m) {
  while (m.size > DISMISSED_FLAGS_MAX) m.delete(/** @type {string} */ (m.keys().next().value));
  try { win?.localStorage?.setItem?.(DISMISSED_KEY, JSON.stringify([...m])); } catch { }
}

/** @param {{ follow: any, glyphs: () => unknown, links: () => any, book: any, foes: any, overworld: () => void, up: () => boolean, canvas: any, say: (t: string) => void, politicAt?: ((x: number, y: number) => number) | null, acts?: ((p: { id: string, sub: string, name: string }, onFollow: (sub: string) => void) => any[]) | null, win?: any, doc?: any, now?: () => number, makeTags?: typeof createStaffTags }} deps */
export function createStaffViewHost({ follow, glyphs, links, book, foes, overworld, up, canvas, say, acts = null, politicAt = null, win = globalThis.window, doc = globalThis.document, now = () => Date.now(), makeTags = createStaffTags }) {
  let layer = /** @type {ReturnType<typeof createStaffTags>|null} */ (null);
  let wasOn = false, askedAt = -Infinity;
  /** @type {{ id: string, name: string, q: string, hub: any, was: any, at: number }|null} */
  let finding = null;
  /** @type {Map<string, string>} */
  const known = new Map();
  /** @type {Array<{ id: string, at: number[], name: string, line: string, level: string, kind: number|null }>} */
  let owTags = [];
  const on = () => !!follow.panel() && staffLineActs(glyphs()).length > 0;
  const admin = () => { const g = glyphs(); return Array.isArray(g) && g.includes('dev'); };
  const source = () => /** @type {any[]} */ (follow.locked() ? follow.peers() : follow.main()?.drawable?.() ?? []);
  /** @returns {Map<string, any>} */
  const travellers = () => { const by = new Map(); for (const t of book?.live?.(Date.now()) ?? []) if (t?.id) by.set(t.id, t); return by; };
  const ask = () => { askedAt = now(); follow.askTags(); };
  const okSub = (/** @type {unknown} */ s) => (typeof s === 'string' && ID_RE.test(s) ? s : null);
  /**
   * @param {string} id
   * @param {any} d
   * @param {Map<string, any>} tv
   */
  function subOf(id, d, tv) {
    const own = okSub(d?.sub);
    if (own) return own;
    for (const l of links()?.values?.() ?? []) {
      const s = okSub(l?.peers?.get?.(id)?.sub) ?? okSub(l?.hubOnline?.get?.(id)?.sub);
      if (s) return s;
    }
    return okSub(tv.get(id)?.sub) ?? known.get(id) ?? null;
  }
  function chosen(/** @type {string} */ id, /** @type {string} */ sub, /** @type {string} */ name, /** @type {{ x: number, y: number } | null} */ where = null) {
    const hint = groundOf(id);
    const rows = [...(acts?.({ id, sub, name }, (/** @type {string} */ s) => { go(s, name, s === sub ? hint : null); }) ?? []), ...(acts ? dismissRow(sub) : [])];
    if (rows.length && layer) layer.menu(name || sub, rows, ...(where ? [where] : []));
    else go(sub, name, hint);
  }
  /** @param {string} id */
  function groundOf(id) {
    if (follow.locked()) return null;
    const m = follow.main?.();
    if (typeof m?.room !== 'string' || !(m.drawable?.() ?? []).some((/** @type {any} */ p) => p?.id === id)) return null;
    return { room: m.room, id, ly: m.layer ?? 0 };
  }
  function go(/** @type {string} */ sub, /** @type {string} */ name, /** @type {any} */ hint = null) {
    if (!follow.follow(sub, hint)) return;
    const origin = win?.location?.origin;
    if (typeof origin !== 'string' || !origin || origin === 'null' || typeof win.postMessage !== 'function') return;
    win.postMessage({ dfoStaff: 'act', act: 'follow', sub, name: (name || sub).slice(0, 64) }, origin);
  }
  function answered() {
    const f = finding?.hub?.hubFound;
    if (!f || String(f.q ?? '').toLowerCase() !== finding.q) return false;
    // The hub row is matched by socket id, never by name, so a shared name cannot pick the wrong account.
    const row = (Array.isArray(f.l) ? f.l : []).find((r) => r?.id === finding.id);
    const sub = okSub(row?.sub);
    if (!sub && f === finding.was) return false;
    const { id, name } = finding;
    finding = null;
    if (!sub) { say(noAccount(name)); return true; }
    if (known.size >= KNOWN_MAX) known.clear();
    known.set(id, sub);
    chosen(id, sub, name);
    return true;
  }
  function search(/** @type {string} */ id, /** @type {string} */ name) {
    const hub = links()?.get?.('world'), q = name.trim().slice(0, HUB_FIND_Q_MAX).trim();
    if (!q || typeof hub?.askFind !== 'function') return false;
    finding = { id, name, q: q.toLowerCase(), hub, was: hub.hubFound ?? null, at: now() };
    if (!answered()) hub.askFind(q);
    return true;
  }
  /** @param {string} id */
  function pick(id) {
    const d = source().find((p) => p?.id === id) ?? null;
    const tv = travellers();
    const name = String(d?.name || tv.get(id)?.name || '');
    const sub = subOf(id, d, tv);
    if (sub) { chosen(id, sub, name); return; }
    if (!search(id, name)) say(noAccount(name));
  }
  function monstersBy() {
    /** @type {Map<string, number>} */
    const by = new Map();
    for (const f of foes?.foes ?? []) if (threatOf(f)) by.set(f.puppet, (by.get(f.puppet) ?? 0) + 1);
    return by;
  }
  let flat = /** @type {ReturnType<typeof createStaffFlatMapHost>|null} */ (null);
  const flatMap = () => {
    if (flat || !follow.map || typeof politicAt !== 'function') return flat;
    flat = createStaffFlatMapHost({
      map: follow.map, politicAt, pixel: () => follow.pixel?.() ?? null, flagOf, words: (f) => staffTagWords(f, 0, false), doc,
      choose: (id, sub, name, where) => { const s = okSub(sub) ?? subOf(id, null, travellers()); if (s) chosen(id, s, name, where); else if (!search(id, name)) say(noAccount(name)); },
    });
    return flat;
  };
  const dismissed = loadDismissedFlags(win);
  const esp = () => follow.tags()?.esp !== false;
  const monsterLines = () => admin() && follow.tags()?.lines !== false;
  const flagOf = (/** @type {string|null} */ sub) => {
    const f = sub ? follow.tags()?.flags?.get(sub) ?? null : null;
    return f && dismissed.get(/** @type {string} */ (sub)) === staffFlagKey(f) ? null : f;
  };
  /** @param {string} sub */
  const dismissRow = (sub) => {
    const f = flagOf(sub);
    return f ? [{ label: t('net.staffView.dismissFlag', 'Dismiss flag'), run: () => { dismissed.delete(sub); dismissed.set(sub, staffFlagKey(f)); saveDismissedFlags(win, dismissed); } }] : [];
  };
  /** @param {any} flag */
  const lineOf = (flag) => (flag?.level ? STAFF_LINE.review : null);
  /**
   * @param {number[][]} segs
   * @param {Array<{ at: number[], kind: number|null }>} who
   * @param {(p: number[]) => any} at
   * @param {number} w
   * @param {number} h
   */
  function flagLines(segs, who, at, w, h) {
    for (const { at: q, kind } of who) {
      if (segs.length >= STAFF_LINES_MAX) break;
      if (kind === null) continue;
      const p = at(q);
      if (p.front) segs.push([w / 2, h / 2, p.x, p.y, kind]);
    }
  }
  return {
    /**
     * @param {any} proj
     * @param {any} view
     * @param {number[]} eye
     * @param {boolean} [covered]
     */
    frame(proj, view, eye, covered = false) {
      if (!on()) { if (wasOn) { wasOn = false; layer?.hide(); if (flat?.isOpen()) flat.toggle(); } return; }
      flat?.frame();
      if (!wasOn) { wasOn = true; ask(); } else if (now() - askedAt >= STAFF_TAGS_ASK_MS) ask();
      if (finding && !answered() && now() - finding.at >= STAFF_FIND_WAIT_MS) { const { name } = finding; finding = null; say(noAccount(name)); }
      layer ??= makeTags({ doc, onPick: pick });
      const w = canvas?.clientWidth ?? 0, h = canvas?.clientHeight ?? 0;
      if (covered || !proj || !view || !eye || !(w > 0) || !(h > 0)) { layer.hide(); return; }
      const rect = worldViewportRect(w, h), pv = multiply(proj, view);
      const at = (/** @type {number[]} */ p) => projectToScreen(p, w, h, proj, view, rect, false, pv);
      const peers = source();
      if (up()) {
        const ow = [];
        for (const m of owTags) { const p = at(m.at); if (p.front) ow.push({ m, p, r: Math.hypot(m.at[0] - eye[0], m.at[1] - eye[1], m.at[2] - eye[2]) }); }
        ow.sort((a, b) => a.r - b.r || (a.m.id < b.m.id ? -1 : a.m.id > b.m.id ? 1 : 0));
        layer.render(crowded(ow.slice(0, STAFF_OW_TAGS_MAX)), Math.max(0, ow.length - STAFF_OW_TAGS_MAX));
        const segs = [];
        if (monsterLines()) {
          const owners = new Map();
          for (const d of peers) if (d?.shown) owners.set(d.id, d);
          for (const f of foes?.foes ?? []) {
            if (segs.length >= STAFF_LINES_MAX) break;
            const o = threatOf(f) && f.ai?.feet ? owners.get(f.puppet) : null;
            const q = o ? follow.toScene(o.shown) : null;
            if (!q) continue;
            const a = at(f.ai.feet), b = at(q);
            if (a.front && b.front) segs.push([a.x, a.y, b.x, b.y]);
          }
        }
        flagLines(segs, owTags.map((m) => ({ at: m.at, kind: m.kind })), at, w, h);
        layer.strokes(segs, w, h);
        return;
      }
      if (!esp()) { layer.render([], 0); layer.strokes([], w, h); return; }
      const dist = follow.tags()?.dist ?? NAMEPLATE_DIST;
      const tv = travellers(), mons = admin() ? monstersBy() : null;
      const near = [], flagged = [];
      for (const d of peers) {
        if (!d?.shown || typeof d.id !== 'string') continue;
        const f = follow.toScene(d.shown);
        if (!f) continue;
        const head = [f[0], f[1] + STAFF_TAG_HEAD_M, f[2]];
        const kind = lineOf(flagOf(subOf(d.id, d, tv)));
        if (kind !== null) flagged.push({ at: head, kind });
        const r = Math.hypot(head[0] - eye[0], head[1] - eye[1], head[2] - eye[2]);
        if (r <= dist) near.push({ d, head, r });
      }
      near.sort((a, b) => a.r - b.r || (a.d.id < b.d.id ? -1 : a.d.id > b.d.id ? 1 : 0));
      const segs = /** @type {number[][]} */ ([]);
      flagLines(segs, flagged, at, w, h);
      layer.strokes(segs, w, h);
      const tagged = [];
      for (const { d, head } of near.slice(0, STAFF_TAGS_MAX)) {
        const p = at(head);
        if (!p.front || p.depth < 1) continue;
        const flag = flagOf(subOf(d.id, d, tv));
        tagged.push({ p, m: { id: d.id, name: String(d.name ?? ''), line: staffTagWords(flag, mons?.get(d.id) ?? 0, concealedPose(d)), level: flag?.level ?? '' } });
      }
      layer.render(crowded(tagged), Math.max(0, near.length - STAFF_TAGS_MAX));
    },
    /** @param {any[]} list */
    marks(list) {
      if (!on() || !esp()) { owTags = []; return list; }
      const peers = source(), tv = travellers(), mons = admin() ? monstersBy() : null;
      const byId = new Map();
      for (const d of peers) if (d?.id) byId.set(d.id, d);
      const seen = new Set(), out = [];
      owTags = [];
      for (const m of list ?? []) {
        const id = markId(m?.key);
        if (id == null) { out.push(m); continue; }
        if (seen.has(id) || !Array.isArray(m.at)) continue;
        seen.add(id);
        const d = byId.get(id) ?? null, t = tv.get(id) ?? null;
        const flag = flagOf(subOf(id, d, tv));
        owTags.push({ id, at: m.at, name: String(d?.name ?? t?.name ?? m.label ?? ''), line: staffTagWords(flag, mons?.get(id) ?? 0, concealedPose(d) || /^stranger\b/.test(m.kind ?? '')), level: flag?.level ?? '', kind: lineOf(flag) });
      }
      for (const d of peers) {
        if (!d?.shown || typeof d.id !== 'string' || seen.has(d.id)) continue;
        const f = follow.toScene(d.shown);
        if (!f) continue;
        const flag = flagOf(subOf(d.id, d, tv));
        owTags.push({ id: d.id, at: [f[0], f[1] + STAFF_TAG_HEAD_M, f[2]], name: String(d.name ?? ''), line: staffTagWords(flag, mons?.get(d.id) ?? 0, concealedPose(d)), level: flag?.level ?? '', kind: lineOf(flag) });
      }
      return out;
    },
    /** @param {unknown} key */
    mark(key) {
      const id = markId(key);
      if (id == null || !on()) return false;
      pick(id);
      return true;
    },
    // Shift+M is not an InputManager action: a default combo would make Shift a combo modifier for every player.
    /** @param {any} e */
    key(e) {
      if (e?.code === 'KeyN' && e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && e.isTrusted === true && on() && flatMap()) {
        if (!e.repeat) { flat?.toggle(); ask(); }
        return true;
      }
      if (e?.code !== 'KeyM' || !e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.isTrusted !== true || !on()) return false;
      if (!up() && follow.mode() !== 'exterior') return false;
      if (!e.repeat) { overworld(); ask(); }
      return true;
    },
  };
}
