// @ts-check
// A saved act holds its request id until the service answers, so asking again never makes a second act.
// Saved acts belong to their account and character, and a carried harvest is minted into the bag or pack once.
import { metalUpgradeCost } from './upgradeLaw.js';
import { HARVEST_LATE_S, HIGH_HIDES_PER_DAY, WITHDRAW_MAX, smeltRecipe, trackOf, craftLimitOf, specTrialShown, workEmbers } from './professionLaw.js';
import { CARRIED_MAX, DEPOSIT_MAX, LOOSE_ORIGIN, carriedUsable, carriedWorkable, carriedTotal, clampCarried } from './bagLaw.js';
import { recipeById, recipeInputs, recipeOpen, counterMade } from './recipeLaw.js';
import { potionById, brewSpends } from './alchemyLaw.js';
import { chainPlan, chainNeeded, storesRoom } from './chainLaw.js';
import { temperableRecipe, temperCost } from './temperLaw.js';
import { MASTER_CATALYSTS, masterDayOf } from './masterLaw.js';
import { pixelKey, parseNodeKey } from './nodeLaw.js';
import { accountRefusalText } from './accountClient.js';
import { ASK_AGAIN_NOW, jittered } from './backoff.js';
import { t } from '../ui/textManager.js';
import { noteAct } from '../systems/questlines/qlActs.js';
import { turnedDayOf } from './dayTurn.js';
import { PREPARES } from './provision/provisionLaw.js';
import { planOf, inputsOf, FOCUS_TRACKS, FOCUS_HALF_RANK } from './craft/craftLaw.js';
import { noticeFills } from '../trade/commissionFillNotice.js';

export const PROF_KEPT_KEY = 'prof1.kept';
export const PROF_QUEUE_MS = HARVEST_LATE_S * 1000;
export const PROF_TRIES = 3;
export const PROF_RETRY_MS = Object.freeze([400, 1500]);
export const PROF_PUMP_MS = Object.freeze([2_000, 5_000, 15_000, 30_000]);
export const PUMP_IDLE_MAX_MS = 1_000;
export const PROF_WRITS_CACHE_MS = 60_000;
export const PROF_PIXELS_MAX = 25;
export const PROF_DUNGEONS_MAX = 4;
export const PROF_REFRESH_BACKOFF_MS = 30_000;
export const PROF_STATE_READS = 3;
export const PROF_CLOSED_RECHECK_MS = 300_000;
const RETRY = Object.freeze(['offline', 'server', 'rate', 'maintenance']);
const WAIT = Object.freeze(['no-session', 'auth', 'elsewhere']);
const SHUT = Object.freeze(['prof-closed', 'prof-need-account']);
const keptAnswer = (r) => RETRY.includes(r?.error) || WAIT.includes(r?.error);
export const SEAT_REFUSALS = Object.freeze(['progress-seat', 'trade-held']);
export const PROF_SEAT_RETRY_MS = 5 * 60_000;

export function mintProfRid(rand = (b) => globalThis.crypto.getRandomValues(b)) {
  const b = new Uint8Array(15);
  rand(b);
  return `p${[...b].map((x) => (x % 36).toString(36)).join('')}`;
}
const dayOf = (ms) => Math.floor(ms / 86_400_000);

/**
 * @param {{
 *   door: ReturnType<typeof import('./accountClient.js').accountProf>,
 *   storage?: { getItem: (k: string) => (string|null), setItem: (k: string, v: string) => void }|null,
 *   character?: () => (string|null),
 *   now?: () => number,
 *   rid?: () => string,
 *   sleep?: (ms: number) => Promise<void>,
 * }} deps
 */
/** @typedef {{ held: (key: string) => number, heldAll?: (key: string) => number, room: (key: string) => number, mint: (key: string, n: number) => { bag: number, pack: number, left: number }, take: (key: string, n: number, stamp?: string|null, order?: string|null, counter?: boolean) => { taken: number, back: () => void }, give?: (key: string, n: number) => { bag: number, pack: number, over: number }, stamped?: (id: string) => boolean, unstamp?: (id: string) => void, stamps?: () => { id: string, material: string, qty: number, order?: string }[], flush?: () => (boolean|Promise<boolean>), embers?: { held: () => number, take: (n: number) => { taken: number, back: () => void } } }} CarryHands */
export function createProfBook({ door, storage = null, character = () => null, now = () => Date.now(), rid = () => mintProfRid(), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), carry = /** @type {CarryHands|null} */ (null), turnMs = 0 }) {
  const heldDay = () => turnedDayOf(now(), turnMs);
  const state = {
    open: /** @type {boolean|null} */ (null),
    day: /** @type {number|null} */ (null),
    character: /** @type {string|null} */ (null),
    account: /** @type {string|null} */ (null),
    readAt: -Infinity,
    tracks: new Map(),
    today: /** @type {Record<string, number>} */ ({}),
    taken: new Set(),
    stores: new Map(),
    carried: new Map(),
    silver: new Map(),
    writs: { today: 0, max: 3 },
    workSift: /** @type {any} */ (null),
    caps: /** @type {any} */ (null),
    made: /** @type {{ crafts: Set<string>, works: Set<string>, brews: Set<string> }|null} */ (null),
    master: /** @type {{ made: boolean|null, last: any }} */ ({ made: null, last: null }),
    focus: /** @type {{ crafts: string[], cost: number }} */ ({ crafts: [], cost: 100 }),
    craftwork: /** @type {string[]} */ ([]),
    prov: /** @type {null|{ learnt: Set<string>, book: any[] }} */ (null),
    marks: /** @type {number|null} */ (null),
    hunt: { hides: 0, high: 0 },
    hauls: 0,
    reread: false,
    closed: new Map(),
  };
  const account = () => { try { return door.account?.() ?? null; } catch { return null; } };
  const clampedCarried = (m) => { const c = state.carried.get(m) ?? { own: 0, bought: 0 }; return carry ? clampCarried(c, carry.held(m)) : c; };
  /** @param {string} m */
  const heldAll = (m) => (carry ? (carry.heldAll?.(m) ?? carry.held(m)) : 0);
  const slot = () => `${account() ?? ''}|${character() ?? ''}`;

  let _memory = null;
  let _wrote = 0;
  const parseKept = (raw) => {
    try {
      const v = JSON.parse(raw ?? 'null');
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch { return {}; }
  };
  const table = () => {
    if (_memory) return _memory;
    try { return parseKept(storage?.getItem?.(PROF_KEPT_KEY)); } catch { return {}; }
  };
  const writeTable = (t) => {
    try { storage?.setItem?.(PROF_KEPT_KEY, JSON.stringify(t)); _memory = null; } catch { _memory = t; }
    _wrote += 1;
  };
  let _peek = { raw: /** @type {string|null|undefined} */ (undefined), table: /** @type {any} */ ({}) };
  const peekTable = () => {
    if (_memory) return _memory;
    let raw;
    try { raw = storage?.getItem?.(PROF_KEPT_KEY) ?? 'null'; } catch { return {}; }
    if (raw !== _peek.raw) _peek = { raw, table: parseKept(raw) };
    return _peek.table;
  };
  const peekHarvests = (key = slot()) => { const h = peekTable()[key]?.harvests; return Array.isArray(h) ? h : []; };
  let _counting = { key: '', wrote: -1, at: -Infinity, set: /** @type {Set<string>} */ (new Set()) };
  const countingSet = () => {
    const key = slot(), t = now();
    if (_counting.key !== key || _counting.wrote !== _wrote || !(t >= _counting.at && t - _counting.at < PUMP_IDLE_MAX_MS)) {
      _counting = { key, wrote: _wrote, at: t, set: new Set(peekHarvests(key).map((h) => `${h.node}|${h.kind}`)) };
    }
    return _counting.set;
  };
  const keptOf = (key = slot()) => {
    const k = table()[key];
    return {
      harvests: Array.isArray(k?.harvests) ? k.harvests : [], withdrawals: Array.isArray(k?.withdrawals) ? k.withdrawals : [],
      crafts: Array.isArray(k?.crafts) ? k.crafts : [],
      deposits: Array.isArray(k?.deposits) ? k.deposits : [],
    };
  };
  const writeKept = (kept, key = slot()) => {
    const t = { ...table() };
    if (kept.harvests.length || kept.withdrawals.length || kept.crafts?.length || kept.deposits?.length) t[key] = kept; else delete t[key];
    writeTable(t);
  };

  async function ask(fn, key = slot()) {
    let r = null;
    for (let i = 0; i < PROF_TRIES; i++) {
      if (i > 0) await sleep(jittered(PROF_RETRY_MS[Math.min(i - 1, PROF_RETRY_MS.length - 1)]));
      if (key !== slot()) return { ok: false, error: 'elsewhere', elsewhere: true };
      try { r = await fn(); } catch { r = { ok: false, error: 'offline' }; }
      if (r?.ok || !ASK_AGAIN_NOW.includes(r?.error)) return r;
    }
    return r;
  }
  const shutBy = (r) => { if (SHUT.includes(r?.error)) { state.open = false; state.account = account(); } };

  let stateGen = 0;
  /** @type {((profession: string, rank: number) => void)|null} */
  let halfRankHeard = null;
  const applyTrack = (t) => {
    if (!t || typeof t.profession !== 'string') return;
    const was = state.tracks.get(t.profession)?.rank;
    stateGen++;
    state.tracks.set(t.profession, t);
    if (was < FOCUS_HALF_RANK && t.rank >= FOCUS_HALF_RANK && FOCUS_TRACKS.includes(t.profession) && !state.focus.crafts.includes(t.profession)) halfRankHeard?.(t.profession, t.rank);
  };
  const applyStore = (s) => {
    if (!s || typeof s.material !== 'string') return;
    stateGen++;
    if (Number.isSafeInteger(s.silver)) { if (s.silver > 0) state.silver.set(s.material, s.silver); else state.silver.delete(s.material); }
    const gold = s.gold | 0, loose = s[LOOSE_ORIGIN] | 0;
    if ((s.own | 0) + (s.bought | 0) + gold + loose > 0) {
      state.stores.set(s.material, { material: s.material, own: s.own | 0, bought: s.bought | 0, ...(gold > 0 ? { gold } : {}), ...(loose > 0 ? { [LOOSE_ORIGIN]: loose } : {}) });
    } else state.stores.delete(s.material);
  };
  const applyCarried = (c) => {
    if (!c || typeof c.material !== 'string') return;
    stateGen++;
    const gold = c.gold | 0;
    if ((c.own | 0) + (c.bought | 0) + gold > 0) state.carried.set(c.material, { material: c.material, own: c.own | 0, bought: c.bought | 0, ...(gold > 0 ? { gold } : {}) });
    else state.carried.delete(c.material);
  };
  function apply(data) {
    const was = state.character;
    state.open = true;
    state.reread = false;
    state.account = account();
    state.day = Number.isSafeInteger(data?.day) ? data.day : dayOf(now());
    state.character = data?.character ?? character();
    state.tracks = new Map();
    for (const t of data?.tracks ?? []) applyTrack(t);
    state.today = data?.today && typeof data.today === 'object' ? { ...data.today } : {};
    state.taken = new Set(Array.isArray(data?.taken) ? data.taken : []);
    state.stores = new Map();
    for (const s of data?.stores ?? []) applyStore(s);
    state.carried = new Map();
    for (const c of data?.carried ?? []) applyCarried(c);
    state.silver = new Map(Object.entries(data?.silver && typeof data.silver === 'object' ? data.silver : {}).filter(([, n]) => Number.isSafeInteger(n) && n > 0));
    if (data?.writs) state.writs = { today: data.writs.today | 0, max: data.writs.max | 0 };
    state.caps = data?.caps ?? null;
    applyHunt(data?.hunt);
    applyHauls(data?.hauls);
    state.made = madeOf(data?.made);
    state.master = { made: typeof data?.master?.made === 'boolean' ? data.master.made : null, last: was === state.character ? state.master.last : null };
    applyFocus(data?.focus);
    state.craftwork = Array.isArray(data?.craftwork) ? data.craftwork.filter((x) => typeof x === 'string') : [];
  }
  function applyFocus(f) { state.focus = { crafts: Array.isArray(f?.crafts) ? f.crafts.filter((x) => typeof x === 'string') : [], cost: Number.isSafeInteger(f?.cost) ? f.cost : 100 }; }
  function madeOf(m) {
    if (!m || typeof m !== 'object') return null;
    const ids = (/** @type {unknown} */ l) => new Set(Array.isArray(l) ? l.filter((x) => typeof x === 'string') : []);
    return { crafts: ids(m.crafts), works: ids(m.works), brews: ids(m.brews) };
  }
  const noteMade = (/** @type {'crafts'|'works'|'brews'} */ kind, /** @type {string} */ id) => { if (state.made && typeof id === 'string') { stateGen++; state.made[kind].add(id); } };
  function applyHauls(n) { if (Number.isSafeInteger(n) && n >= 0) { stateGen++; state.hauls = n; } }
  function applyHunt(h) {
    if (h && typeof h === 'object') { stateGen++; state.hunt = { hides: Math.max(0, h.hides | 0), high: Math.max(0, h.high | 0) }; }
  }

  const pixels = new Map();
  const dungeons = new Map();
  let _pixelsBusy = null;
  function staleGround(node) {
    const n = parseNodeKey(node);
    const g = !n || n.kind === 'body' ? null : n.kind === 'dvein' ? dungeons.get(n.dungeon) : pixels.get(pixelKey(n.x, n.y));
    if (g) g.stale = true;
  }
  const writCache = new Map();
  let writGen = 0;
  const ids = new Map();
  const idFor = (key, maxAgeMs = Infinity) => {
    let v = ids.get(key);
    // A saved id past its age bound is dropped, so a later act of the same shape never gets an old repeat.
    if (v && !v.promise && now() - v.at > maxAgeMs) v = null;
    if (!v) ids.set(key, v = { id: rid(), promise: null, at: now() });
    return v;
  };
  let _refresh = null;
  let _lastRead = { at: -Infinity, key: '', r: null };
  let _pump = null;
  let _pumpIdle = { key: '', wrote: -1, until: -Infinity };
  const sending = new Set();
  let _withdrawBusy = null;
  let _craftBusy = null;
  let _depositBusy = false;
  const depositBacks = new Map();
  const tracked = () => typeof carry?.stamped === 'function';
  const strayStamps = (key = slot()) => {
    if (!tracked() || typeof carry?.stamps !== 'function') return [];
    const live = new Set(keptOf(key).deposits.map((d) => d.id));
    return carry.stamps().filter((t) => t && typeof t.id === 'string' && !live.has(t.id) && !depositBacks.has(t.id));
  };
  const depositsOut = (key = slot()) => [...keptOf(key).deposits, ...strayStamps(key)];
  const heldNow = (m, self = null, counter = false) => {
    const held = (carry ? (counter ? heldAll(m) : carry.held(m)) : 0) + depositsOut().reduce((n, d) => n + (d.material === m ? d.qty | 0 : 0), 0);
    const k = keptOf();
    const pending = k.harvests.some((h) => h.carry === true && h.rid !== self) || k.withdrawals.some((w) => w.carry === true && w.rid !== self && w.material === m);
    return pending ? Math.max(held, seenNow(m)) : held;
  };
  const seenNow = (m) => carriedTotal(state.carried.get(m));

  const book = {
    state,
    async refresh({ force = false } = {}) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const key = `${account() ?? ''}|${c}`;
      if (_refresh?.key === key) return _refresh.promise;
      if (!force && _lastRead.key === key && !_lastRead.r?.ok && now() - _lastRead.at < PROF_REFRESH_BACKOFF_MS) return _lastRead.r;
      const read = { key, promise: null };
      _refresh = read;
      read.promise = (async () => {
        let r = null;
        for (let i = 0; i < PROF_STATE_READS; i++) {
          const gen = stateGen;
          r = await ask(() => door.state(c), key);
          if (key !== slot()) return { ok: false, error: 'elsewhere', elsewhere: true };
          if (!r?.ok || gen === stateGen) break;
        }
        if (r?.ok) apply(r.data);
        else shutBy(r);
        state.readAt = now();
        _lastRead = { at: state.readAt, key, r };
        return r;
      })().finally(() => { if (_refresh === read) _refresh = null; });
      return read.promise;
    },
    stale() {
      if (state.open === false) return account() !== state.account || now() - state.readAt >= PROF_CLOSED_RECHECK_MS;
      if (state.character !== character() || state.account !== account()) return true;
      if (state.reread && now() - state.readAt >= PROF_REFRESH_BACKOFF_MS) return true;
      return state.day < heldDay() && now() - state.readAt >= PROF_REFRESH_BACKOFF_MS;
    },
    closed(key) { return state.closed.get(key) === dayOf(now()); },
    focus() { return { crafts: [...state.focus.crafts], cost: state.focus.cost }; },
    isFocus(profession) { return state.focus.crafts.includes(trackOf(profession)); },
    onHalfRank(fn) { halfRankHeard = typeof fn === 'function' ? fn : null; },
    provState() { return state.prov; },
    async provRefresh() {
      const c = character();
      if (!c || !account()) return { ok: false, error: 'no-session' };
      const origin = slot();
      const r = await ask(() => door.provState(c), origin);
      if (origin !== slot()) return { ...r, elsewhere: true };
      if (r?.ok) { state.prov = { learnt: new Set(r.data?.learnt ?? []), book: r.data?.book ?? [] }; applyTrack(r.data?.track); }
      return r;
    },
    async provMake(body, mint) {
      if (_craftBusy) return { ok: false, error: 'prof-busy' };
      const c = character();
      if (!c || !account()) return { ok: false, error: 'no-session' };
      _craftBusy = (async () => {
        const inputs = [...(body?.keys ?? []), ...(body?.base ? [body.base] : [])].map((key) => ({ key, n: 1 }));
        const ready = await book.ensureInStores(inputs, { work: true });
        if (!ready.ok) return { ok: false, error: ready.error ?? 'materials-short', material: ready.material };
        const origin = slot();
        const r = await ask(() => door.provMake(c, body, rid()), origin);
        if (origin !== slot()) return { ...r, elsewhere: true };
        if (r?.ok) {
          for (const s of r.data?.stores ?? []) applyStore(s);
          applyTrack(r.data?.track);
          await book.provRefresh().catch(() => null);
          try { mint?.({ ...r.data, potion: 'provision' }); } catch { }
        } else shutBy(r);
        return r;
      })().finally(() => { _craftBusy = null; });
      return _craftBusy;
    },
    async provPrepare(prep, count = 1) {
      const c = character();
      if (!c || !account()) return { ok: false, error: 'no-session' };
      const p = PREPARES.find((x) => x.id === prep);
      if (p) {
        const ready = await book.ensureInStores(p.inputs.map((i) => ({ key: i.key, n: i.n * Math.max(1, count | 0) })), { work: true });
        if (!ready.ok) return { ok: false, error: ready.error ?? 'materials-short', material: ready.material };
      }
      const origin = slot();
      const r = await ask(() => door.provPrepare(c, prep, count, rid()), origin);
      if (origin !== slot()) return { ...r, elsewhere: true };
      if (r?.ok) for (const s of r.data?.stores ?? []) applyStore(s); else shutBy(r);
      return r;
    },
    isCraftwork(profession) { return state.craftwork.includes(trackOf(profession)); },
    async enterCraftwork(profession) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const origin = slot();
      const r = await ask(() => door.craftwork(c, trackOf(profession), rid()), origin);
      if (origin !== slot()) return { ...r, elsewhere: true };
      if (r?.ok) { if (Array.isArray(r.data?.craftwork)) state.craftwork = r.data.craftwork; applyTrack(r.data?.track); } else shutBy(r);
      return r;
    },
    async chooseFocus(crafts) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const origin = slot();
      const id = rid();
      const r = await ask(() => door.focus(c, crafts, id), origin);
      if (origin !== slot()) return { ...r, elsewhere: true };
      if (r?.ok) applyFocus(r.data?.focus); else shutBy(r);
      return r;
    },
    track(profession) {
      const p = trackOf(profession);
      const t = state.tracks.get(p);
      if (!t) return { profession: p, xp: 0, rank: 0, specs: { 50: null, 100: null }, respec: null };
      // A respec whose week is out is applied here once on the shared clock, so the book matches the service.
      const r = t.respec;
      if (r && (r.rank === 50 || r.rank === 100) && Number.isFinite(r.at) && now() >= r.at * 1000) {
        const due = { ...t, specs: { ...t.specs, [r.rank]: r.to }, respec: null };
        state.tracks.set(p, due);
        return due;
      }
      return t;
    },
    limit(profession) { return craftLimitOf(state.tracks.values(), profession); },
    store(material) { return state.stores.get(material) ?? { material, own: 0, bought: 0 }; },
    held(material) { return this.storesHeld(material) + this.carriedUsable(material); },
    walled(material) {
      const s = this.store(material);
      return (s.gold | 0) + (s[LOOSE_ORIGIN] | 0) + (carry ? Math.max(0, heldAll(material) - this.carriedUsable(material)) : 0);
    },
    workable(material) { return this.storesWorkable(material) + this.carriedWorkable(material); },
    storesHeld(material) { const s = this.store(material); return s.own + s.bought; },
    storesWorkable(material) { const s = this.store(material); return s.own + s.bought + (s[LOOSE_ORIGIN] | 0); },
    carrying() { return !!carry; },
    embers() { return carry?.embers ? carry.embers.held() : null; },
    carried(material) { return state.carried.get(material) ?? { material, own: 0, bought: 0 }; },
    carriedUsable(material) { return carry ? carriedUsable(this.carried(material), carry.held(material)) : 0; },
    carriedWorkable(material) { return carry ? carriedWorkable(this.carried(material), heldAll(material)) : 0; },
    silver(material) { return state.silver.get(material) ?? 0; },
    carryFull(material) { return !carry || carry.room(material) < 1 || carriedTotal(clampedCarried(material)) >= CARRIED_MAX; },
    applyStore(s) { if (state.open === true && state.character === character()) applyStore(s); },
    applyCarried(c) { if (state.open === true && state.character === character()) applyCarried(c); },

    pixel(x, y) { const p = pixels.get(pixelKey(x, y)); return p && p.day >= heldDay() ? p : null; },
    pixelWanted(x, y) { const p = this.pixel(x, y); return !p || p.stale === true; },
    async askPixels(list) {
      if (_pixelsBusy || state.open === false) return [];
      const c = character();
      const day = dayOf(now());
      const owner = slot();
      const held = heldDay();
      const want = (list ?? []).filter(([x, y]) => { const p = pixels.get(pixelKey(x, y)); return !(p && p.day >= held) || p.stale === true; }).slice(0, PROF_PIXELS_MAX);
      if (!c || !want.length) return [];
      _pixelsBusy = (async () => {
        const r = await ask(() => door.pixels(c, want));
        if (owner !== slot()) return [];
        if (!r?.ok) { shutBy(r); return []; }
        const changed = [];
        for (const p of r.data?.pixels ?? []) {
          const k = pixelKey(p.x, p.y);
          const before = pixels.get(k);
          pixels.set(k, { day, state: p.state, climate: p.climate ?? null, region: p.region ?? null });
          if (!before || before.day !== day || before.state !== p.state) changed.push(p);
        }
        return changed;
      })().finally(() => { _pixelsBusy = null; });
      return _pixelsBusy;
    },

    dungeon(id) { const d = dungeons.get(id); return d && d.day >= heldDay() ? d : null; },
    dungeonWanted(id) { const d = this.dungeon(id); return !d || d.stale === true; },
    async askDungeon(id) {
      if (_pixelsBusy || state.open === false || !this.dungeonWanted(id)) return false;
      const c = character();
      if (!c) return false;
      const day = dayOf(now());
      const owner = slot();
      _pixelsBusy = (async () => {
        const r = await ask(() => door.pixels(c, [], [id]));
        if (owner !== slot()) return [];
        if (!r?.ok) { shutBy(r); return []; }
        const d = (r.data?.dungeons ?? []).find((x) => x.id === id);
        const before = dungeons.get(id);
        dungeons.set(id, { day, state: d?.state ?? 'none', climate: d?.climate ?? null, region: d?.region ?? null });
        return !before || before.day !== day || before.state !== (d?.state ?? 'none') ? [id] : [];
      })().finally(() => { _pixelsBusy = null; });
      return (await _pixelsBusy).length > 0;
    },

    taken(node, kind) { return state.taken.has(`${node}|${kind}`); },
    counting(node, kind) { return countingSet().has(`${node}|${kind}`); },
    gone(node, kind) { return this.taken(node, kind) || this.counting(node, kind); },
    async harvest(req) {
      const key = slot();
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const { material: named = null, ...ask0 } = req ?? {};
      const h = { ...ask0, character: c, rid: rid(), queuedAt: now(), tries: 0, nextAt: 0,
        ...(carry ? { carry: true, ...(typeof named === 'string' ? { material: named } : {}) } : {}) };
      const kept = keptOf(key);
      kept.harvests.push(h);
      writeKept(kept, key);
      return send(h, key);
    },
    get pendingHarvests() { return keptOf().harvests.length; },
    /** @param {(h: any, r: any, rankBefore?: number) => void} [onAnswer] */
    pump(onAnswer = () => {}) {
      if (_pump) return _pump;
      const key = slot();
      if (_pumpIdle.key === key && _pumpIdle.wrote === _wrote && now() < _pumpIdle.until) return null;
      const all = peekHarvests(key);
      const due = all.filter((h) => (h.nextAt ?? 0) <= now() && !sending.has(h.rid));
      if (!due.length) {
        const next = Math.min(...all.filter((h) => !sending.has(h.rid)).map((h) => h.nextAt ?? 0));
        _pumpIdle = { key, wrote: _wrote, until: Math.min(now() + PUMP_IDLE_MAX_MS, next) };
        return null;
      }
      _pump = (async () => {
        for (const h of due) {
          const lapsed = now() - h.queuedAt > PROF_QUEUE_MS || dayOf(h.at * 1000) !== dayOf(now());
          // Read the rank before the answer: send applies the new track first, so a later read sees no rise.
          const ranks = new Map([...state.tracks].map(([p, t]) => [p, t.rank]));
          if (lapsed) {
            // A landed carried harvest whose answer was lost is asked again, never let go,
            // because only its answer mints the items.
            if (h.carry === true) {
              const r = await send(h, key);
              if (r.ok && !r.elsewhere) { onAnswer(h, r, ranks.get(r?.data?.track?.profession) ?? 0); continue; }
              if (r.kept || r.elsewhere || r.error === 'elsewhere') continue;
              onAnswer(h, { ok: false, error: 'lapsed' }); continue;
            }
            drop(h.rid, key); onAnswer(h, { ok: false, error: 'lapsed' }); continue;
          }
          const r = await send(h, key);
          if (!r.kept && !r.elsewhere) onAnswer(h, r, ranks.get(r?.data?.track?.profession) ?? 0);
        }
      })().finally(() => { _pump = null; });
      return _pump;
    },

    /** @returns {Promise<{ ok: boolean, text: string, kept?: boolean, busy?: boolean }>} */
    async withdraw(material, qty, mint) {
      if (_withdrawBusy) return { ok: false, busy: true, text: t('prof.page.stores.withdrawBusy', 'Your previous withdrawal is still being processed.') };
      const key = slot();
      const c = character();
      if (!c || !account()) return { ok: false, text: accountRefusalText('no-session') };
      _withdrawBusy = (async () => {
        const w = { rid: rid(), material, qty, character: c, ...(carry ? { carry: true } : {}) };
        const kept = keptOf(key);
        kept.withdrawals.push(w);
        writeKept(kept, key);
        return settleOne(w, key, mint);
      })().finally(() => { _withdrawBusy = null; });
      return _withdrawBusy;
    },
    async settle(mint, mintPieces = null) {
      if (_withdrawBusy) return [];
      const key = slot();
      const out = [];
      await settleDeposits();
      _withdrawBusy = (async () => {
        for (const w of keptOf(key).withdrawals) out.push(await settleOne(w, key, mint));
        return out;
      })().finally(() => { _withdrawBusy = null; });
      await _withdrawBusy;
      if (mintPieces && !_craftBusy && keptOf(key).crafts.length) {
        _craftBusy = (async () => {
          const done = [];
          for (const w of keptOf(key).crafts) done.push(await craftOne(w, key, mintPieces));
          return done;
        })().finally(() => { _craftBusy = null; });
        out.push(...await _craftBusy);
      }
      return out;
    },
    get pendingWithdrawals() { return keptOf().withdrawals.length; },

    /** @returns {Promise<{ ok: boolean, data?: any, error?: string, kept?: boolean }>} */
    async deposit(material, qty, { order = 'all', counter = false } = {}) {
      return (await this.depositMany([{ material, qty, order, counter }]))[0];
    },
    /** @param {{ material: string, qty: number, order?: string, counter?: boolean }[]} list
     * @returns {Promise<{ ok: boolean, data?: any, error?: string, kept?: boolean }[]>} */
    async depositMany(list) {
      const asks = Array.isArray(list) ? list : [];
      const each = (error) => asks.map(() => ({ ok: false, error }));
      if (!carry) return each('bad-held');
      const c = character();
      if (!c || !account()) return each('no-session');
      const qtyOk = (qty) => Number.isSafeInteger(qty) && qty >= 1 && qty <= DEPOSIT_MAX;
      if (_depositBusy) return asks.map((a) => ({ ok: false, error: qtyOk(a?.qty) ? 'deposit-busy' : 'bad-qty' }));
      _depositBusy = true;
      try {
        const key = slot();
        const kept = keptOf(key);
        /** @type {{ id?: string, error?: string, character?: string, material?: string, qty?: number, order?: string, counter?: boolean }[]} */
        const ds = asks.map(({ material, qty, order = 'all', counter = false } = /** @type {any} */ ({})) => {
          if (!qtyOk(qty)) return { error: 'bad-qty' };
          const id = rid();
          const own = counter === true && order === 'work';
          // The take is stamped into the save under the deposit id,
          // so a refusal gives back exactly what left the pack.
          const took = carry.take(material, qty, id, order, own);
          if (took.taken < qty) { took.back(); return { error: 'carried-short' }; }
          depositBacks.set(id, took.back);
          const d = { id, character: c, material, qty, order, ...(own ? { counter: true } : {}) };
          kept.deposits.push(d);
          return d;
        });
        const live = ds.filter((d) => d.id);
        if (!live.length) return ds.map((d) => ({ ok: false, error: d.error }));
        writeKept(kept, key);
        if (tracked() && typeof carry.flush === 'function') {
          let saved = false;
          try { saved = (await carry.flush()) === true; } catch { saved = false; }
          if (!saved) {
            const k0 = keptOf(key);
            k0.deposits = k0.deposits.filter((x) => !live.some((d) => d.id === x.id));
            writeKept(k0, key);
            for (const d of [...live].reverse()) {
              const undo = depositBacks.get(d.id);
              depositBacks.delete(d.id);
              try { undo?.(); } catch (e) { console.warn('[prof] a deposit would not give back', e); }
              carry.unstamp?.(d.id);
            }
            return ds.map((d) => ({ ok: false, error: d.id ? 'deposit-unsaved' : d.error }));
          }
        }
        const out = [];
        let silent = false;
        for (const d of ds) {
          if (!d.id) out.push({ ok: false, error: d.error });
          else if (silent) out.push({ ok: false, error: 'deposit-kept', kept: true });
          else {
            const r = await askDeposit(d, key, { saved: true });
            if (r?.kept === true) silent = true;
            out.push(r);
          }
        }
        return out;
      } finally { _depositBusy = false; }
    },
    get pendingDeposits() { return depositsOut().length; },
    /** @param {{ key: string, n: number }[]|null|undefined} inputs
     * @param {{ work?: boolean }} [opts] */
    async ensureInStores(inputs, { work = false } = {}) {
      if (!carry || !Array.isArray(inputs)) return { ok: true, moved: 0 };
      const need = new Map();
      for (const i of inputs) if (i && typeof i.key === 'string' && i.n > 0) need.set(i.key, (need.get(i.key) ?? 0) + i.n);
      const inStores = (k) => (work === true ? this.storesWorkable(k) : this.storesHeld(k));
      for (const [k] of need) {
        if (depositsOut().some((d) => d.material === k) && inStores(k) < need.get(k)) return { ok: false, error: 'deposit-kept', material: k };
      }
      // Every shortfall is checked before any item moves, so a craft that cannot be covered moves nothing.
      const carriedFor = (k) => (work === true ? this.carriedWorkable(k) : this.carriedUsable(k));
      for (const [k, n] of need) if (n - inStores(k) > carriedFor(k)) return { ok: false, error: 'materials-short', material: k };
      const plan = [];
      for (const [k, n] of need) {
        for (let left = n - inStores(k); left > 0; left -= DEPOSIT_MAX) plan.push({ material: k, qty: Math.min(left, DEPOSIT_MAX), order: work === true ? 'work' : 'spend', counter: work === true });
      }
      const answers = plan.length ? await this.depositMany(plan) : [];
      let moved = 0;
      for (const [i, r] of answers.entries()) if (r?.ok) moved += plan[i].qty;
      const i = answers.findIndex((r) => !r?.ok);
      if (i < 0) return { ok: true, moved };
      const r = answers[i];
      return { ok: false, error: r?.kept === true ? 'deposit-kept' : (r?.error ?? 'offline'), material: plan[i].material, kept: r?.kept === true, moved };
    },

    /** @returns {Promise<{ ok: boolean, data?: any, error?: string, kept?: boolean, elsewhere?: boolean, refined?: { id: string, count: number, xp: number, made: number }[] }>} */
    async craft(recipe, { clean = false, name = null, heartwood = false, fee = 0, dye = null, seat = null, cracked = false, chain = true, master = null, form = null, picks = null, look = null, inspired = 0 } = {}, mint) {
      if (_craftBusy) return { ok: false, error: 'prof-busy' };
      const key = slot();
      const c = character();
      if (!c || !account()) return { ok: false, error: 'no-session' };
      _craftBusy = (async () => {
        const r0 = recipeById(recipe);
        const plan = form ? planOf(form, picks) : null;
        if (form && (!plan?.ok || plan.legacy?.id !== recipe)) return { ok: false, error: /** @type {any} */ (plan)?.error ?? 'craft-recipe' };
        const inputs = plan ? inputsOf(/** @type {any} */ (plan), { joiner: book.track(r0.profession ?? 'smithing').specs?.[50] === 'joiner', cracked: cracked === true }) : !r0 ? [] : Array.isArray(master) ? recipeInputs(r0)
          : recipeInputs(r0, { heartwood: heartwood === true, joiner: book.track(r0.profession ?? 'smithing').specs?.[50] === 'joiner', cracked: cracked === true });
        /** @type {{ id: string, count: number, xp: number, made: number }[]} */
        const refined = [];
        const t0 = r0 ? book.track(r0.profession ?? 'smithing') : null;
        if (r0 && chain !== false && recipeOpen(r0, t0?.rank ?? 0, t0?.specs) && chainNeeded(inputs, (k) => book.workable(k))) {
          const plan = chainPlan(inputs, (k) => book.workable(k), { track: (p) => book.track(p), room: (k) => storesRoom(book.store(k)) });
          if (plan.ok) for (const w of plan.works) {
            const s = await book.smelt(w.id, w.count, { stay: true });
            if (!s?.ok) {
              if (s?.error === 'stores-short' || s?.error === 'stores-gold' || s?.error === 'stores-full') state.reread = true;
              return { ok: false, error: s?.error ?? 'offline', material: s?.material, moved: s?.moved ?? 0, refined, stopped: w.id, ...(s?.elsewhere ? { elsewhere: true } : {}) };
            }
            refined.push({ id: w.id, count: w.count, xp: Number(s.data?.xp) || 0, made: (Number(s.data?.own) || 0) + (Number(s.data?.bought) || 0) + (Number(s.data?.loose) || 0) });
          }
        }
        const ready = r0 ? await book.ensureInStores(inputs, { work: true }) : { ok: true };
        if (!ready.ok) return { ok: false, error: ready.error ?? 'materials-short', material: ready.material, moved: ready.moved ?? 0, ...(refined.length ? { refined } : {}) };
        const lines = Array.isArray(master) ? master.filter((x) => typeof x === 'string') : null;
        const share = (/** @type {{ key: string }} */ k) => inputs.filter((i) => i.key === k.key).reduce((n, i) => n + i.n, 0);
        const cats = lines ? await book.ensureInStores(MASTER_CATALYSTS.map((k) => ({ key: k.key, n: k.n }))) : { ok: true };
        const both = lines && cats.ok ? await book.ensureInStores(MASTER_CATALYSTS.filter((k) => share(k) > 0).map((k) => ({ key: k.key, n: k.n + share(k) })), { work: true }) : { ok: true };
        const fell = !cats.ok ? cats : both;
        if (!fell.ok) return { ok: false, error: fell.error ?? 'materials-short', material: fell.material, moved: (ready.moved ?? 0) + (cats.moved ?? 0) + (both.moved ?? 0), ...(refined.length ? { refined } : {}) };
        const w = { rid: rid(), recipe, clean: clean === true, name: typeof name === 'string' ? name : null, character: c, heartwood: heartwood === true,
          ...(lines ? { master: lines } : {}),
          fee: Number.isSafeInteger(fee) && fee > 0 ? fee : 0, ...(Number.isInteger(dye) ? { dye } : {}),
          ...(Number.isSafeInteger(seat) && seat >= 0 ? { seat } : {}),
          ...(plan ? { form, picks: /** @type {any} */ (plan).picks, ...(Number.isInteger(look) ? { look } : {}), ...(Number.isSafeInteger(inspired) && inspired > 0 ? { inspired } : {}) } : {}),
          ...(cracked === true ? { cracked: true } : {}) };
        const kept = keptOf(key);
        kept.crafts.push(w);
        writeKept(kept, key);
        const res = await craftOne(w, key, mint);
        return refined.length ? { ...res, refined } : res;
      })().finally(() => { _craftBusy = null; });
      return _craftBusy;
    },
    get pendingCrafts() { return keptOf().crafts.length; },
    /** @returns {Promise<{ ok: boolean, data?: any, error?: string, kept?: boolean, elsewhere?: boolean }>} */
    async brew(potion, keys, { fee = 0, seat = null } = {}, mint) {
      if (_craftBusy) return { ok: false, error: 'prof-busy' };
      const key = slot();
      const c = character();
      if (!c || !account()) return { ok: false, error: 'no-session' };
      _craftBusy = (async () => {
        const ready = await book.ensureInStores(brewSpends(potionById(potion), keys), { work: true });
        if (!ready.ok) return { ok: false, error: ready.error ?? 'materials-short', material: ready.material, moved: ready.moved ?? 0 };
        const w = { rid: rid(), brew: true, recipe: potion, keys: Array.isArray(keys) ? [...keys] : [], character: c,
          fee: Number.isSafeInteger(fee) && fee > 0 ? fee : 0, ...(Number.isSafeInteger(seat) && seat > -1 ? { seat } : {}) };
        const kept = keptOf(key);
        kept.crafts.push(w);
        writeKept(kept, key);
        return craftOne(w, key, mint);
      })().finally(() => { _craftBusy = null; });
      return _craftBusy;
    },
    async disenchant(provenance, realm = null) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const origin = slot();
      const key = `disenchant|${origin}|${provenance}`;
      const m = idFor(key, PROF_QUEUE_MS);
      if (m.promise) return m.promise;
      m.promise = (async () => {
        const once = () => origin === slot()
          ? door.disenchant(c, provenance, m.id, realm)
          : Promise.resolve({ ok: false, error: 'elsewhere', elsewhere: true });
        const r = realm ? await Promise.resolve().then(once).catch(() => ({ ok: false, error: 'offline' })) : await ask(once);
        m.promise = null;
        if (!keptAnswer(r) && r?.error !== 'elsewhere') ids.delete(key);
        if (origin !== slot()) return { ...r, elsewhere: true };
        if (r?.ok) { applyStore(r.data?.store); applyTrack(r.data?.track); } else shutBy(r);
        return r;
      })();
      return m.promise;
    },
    async salvage(pieces, { commit = null, realm = null, picks = null } = {}) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const origin = slot();
      const key = `salvage|${origin}|${JSON.stringify(pieces)}|${(commit ?? []).join(',')}`;
      const m = idFor(key, PROF_QUEUE_MS);
      if (m.promise) return m.promise;
      m.promise = (async () => {
        const once = () => origin === slot() ? door.salvage(c, pieces, m.id, commit, realm, picks) : Promise.resolve({ ok: false, error: 'elsewhere', elsewhere: true });
        const r = realm ? await Promise.resolve().then(once).catch(() => ({ ok: false, error: 'offline' })) : await ask(() => door.salvage(c, pieces, m.id, commit), origin);
        m.promise = null;
        if (!keptAnswer(r) && r?.error !== 'elsewhere') ids.delete(key);
        if (origin !== slot()) return { ...r, elsewhere: true };
        if (r?.ok) { for (const s of r.data?.stores ?? []) applyStore(s); for (const t of r.data?.tracks ?? []) applyTrack(t); } else shutBy(r);
        return r;
      })();
      return m.promise;
    },
    async upgrade(recipe, itemKey) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const origin = slot();
      const key = `upgrade|${origin}|${recipe}|${itemKey ?? ''}`;
      const m = idFor(key, PROF_QUEUE_MS);
      if (m.promise) return m.promise;
      m.promise = (async () => {
        const next = recipeById(recipe);
        const ready = next ? await book.ensureInStores([metalUpgradeCost(next)], { work: true }) : { ok: true };
        if (!ready.ok) { m.promise = null; ids.delete(key); return { ok: false, error: ready.error ?? 'materials-short', material: ready.material, moved: ready.moved ?? 0 }; }
        const r = await ask(() => door.upgrade(c, recipe, m.id), origin);
        m.promise = null;
        if (!keptAnswer(r) && r?.error !== 'elsewhere') ids.delete(key);
        if (origin !== slot()) return { ...r, elsewhere: true };
        if (r?.ok) { for (const s of r.data?.stores ?? []) applyStore(s); applyTrack(r.data?.track); } else shutBy(r);
        return r;
      })();
      return m.promise;
    },
    async temper(recipe, quality, provenance = null) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const origin = slot();
      const key = `temper|${origin}|${recipe}|${quality}|${provenance ?? ''}`;
      const m = idFor(key, PROF_QUEUE_MS);
      if (m.promise) return m.promise;
      m.promise = (async () => {
        const r0 = recipeById(recipe);
        const ready = temperableRecipe(r0) ? await book.ensureInStores([temperCost(r0, quality)], { work: true }) : { ok: true };
        if (!ready.ok) { m.promise = null; ids.delete(key); return { ok: false, error: ready.error ?? 'materials-short', material: ready.material, moved: ready.moved ?? 0 }; }
        const r = await ask(() => door.temper(c, recipe, quality, provenance, m.id), origin);
        m.promise = null;
        if (!keptAnswer(r) && r?.error !== 'elsewhere') ids.delete(key);
        if (origin !== slot()) return { ...r, elsewhere: true };
        if (r?.ok) { for (const s of r.data?.stores ?? []) applyStore(s); applyTrack(r.data?.track); } else shutBy(r);
        return r;
      })();
      return m.promise;
    },
    // Runecaster (Enchanting 100): the character's Masterworks waiting for a rune, and the pick of one.
    async runes() {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const origin = slot();
      const r = await ask(() => door.runes(c), origin);
      if (!r?.ok) shutBy(r);
      return r;
    },
    async rune(provenance, pick) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const origin = slot();
      const r = await ask(() => door.rune(c, provenance, pick), origin);
      if (origin !== slot()) return { ...r, elsewhere: true };
      if (!r?.ok) shutBy(r);
      return r;
    },
    // Soulbinder (Enchanting 100): the account service's stamp for a soul bound to the piece with this uid.
    async soulbind(uid, soul) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const origin = slot();
      const r = await ask(() => door.soulbind(c, uid, soul), origin);
      if (origin !== slot()) return { ...r, elsewhere: true };
      if (!r?.ok) shutBy(r);
      return r;
    },
    async reforge(tier, selection) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const origin = slot();
      const key = `reforge|${origin}|${tier}|${selection}`;
      const m = idFor(key, PROF_QUEUE_MS);
      if (m.promise) return m.promise;
      m.promise = (async () => {
        const r = await ask(() => door.reforge(c, tier, m.id), origin);
        m.promise = null;
        if (!keptAnswer(r) && r?.error !== 'elsewhere') ids.delete(key);
        if (origin !== slot()) return { ...r, elsewhere: true };
        if (r?.ok) { applyStore(r.data?.store); applyTrack(r.data?.track); } else shutBy(r);
        return r;
      })();
      return m.promise;
    },
    async stock(material, qty) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const owner = slot();
      const key = `stock|${owner}|${material}|${qty}`;
      const m = idFor(key, PROF_QUEUE_MS);
      if (m.promise) return m.promise;
      m.promise = (async () => {
        const r = await ask(() => door.stock(c, material, qty, m.id));
        m.promise = null;
        if (!keptAnswer(r)) ids.delete(key);
        if (owner !== slot()) return { ok: false, error: 'elsewhere', elsewhere: true };
        if (r?.ok) { applyStore(r.data?.store); if (Number.isSafeInteger(r.data?.balance)) state.marks = r.data.balance; } else shutBy(r);
        return r;
      })();
      return m.promise;
    },

    forgetWrits() { writCache.clear(); writGen++; },
    async writs(region, { force = false, climate = null } = {}) {
      const c = character();
      const owner = slot();
      const wk = `${owner}|${region}`;
      const hit = writCache.get(wk);
      if (!force && hit && now() - hit.at < PROF_WRITS_CACHE_MS) return { data: hit.data, error: hit.error, stale: false };
      const g = writGen;
      const r = c ? await ask(() => door.writs(c, region, climate)) : { ok: false, error: 'prof-character' };
      if (owner !== slot()) return { data: null, error: 'elsewhere', stale: true };
      if (g !== writGen) return book.writs(region, { force: true, climate });
      if (r?.ok) {
        writCache.set(wk, { at: now(), data: r.data, error: null });
        if (r.data?.today) state.writs = { today: r.data.today.filled | 0, max: r.data.today.max | 0 };
        return { data: r.data, error: null, stale: false };
      }
      shutBy(r);
      if (hit?.data) return { data: hit.data, error: r?.error ?? 'offline', stale: true };
      writCache.set(wk, { at: now() - PROF_WRITS_CACHE_MS + PROF_REFRESH_BACKOFF_MS, data: null, error: r?.error ?? 'offline' });
      return { data: null, error: r?.error ?? 'offline', stale: false };
    },
    async deliver(writId, region, card = null) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const owner = slot();
      const key = `deliver|${owner}|${writId}`;
      const m = idFor(key);
      if (m.promise) return m.promise;
      m.promise = (async () => {
        const asked = writCache.get(`${slot()}|${region}`)?.data?.writs?.find((x) => x.id === writId)
          ?? (card && typeof card.material === 'string' && Number.isSafeInteger(card.qty) && card.qty > 0 ? card : null);
        const ready = asked ? await book.ensureInStores([{ key: asked.material, n: asked.qty }]) : { ok: true };
        if (!ready.ok) { m.promise = null; return { ok: false, error: ready.error ?? 'materials-short', moved: ready.moved ?? 0 }; }
        const r = await ask(() => door.deliver(c, writId, m.id));
        m.promise = null;
        if (!keptAnswer(r)) ids.delete(key);
        if (owner !== slot()) return { ok: false, error: 'elsewhere', elsewhere: true };
        if (r?.ok) {
          applyStore(r.data?.store);
          applyTrack(r.data?.track);
          if (r.data?.today) state.writs = { today: r.data.today.filled | 0, max: r.data.today.max | 0 };
          const hit = writCache.get(`${slot()}|${region}`);
          if (hit?.data) hit.data = { ...hit.data, writs: hit.data.writs.map((w) => (w.id === writId ? { ...w, state: 'mine' } : w)), today: r.data?.today ?? hit.data.today };
        } else {
          shutBy(r);
          if (r?.error === 'writ-taken') writCache.delete(`${slot()}|${region}`);
        }
        return r;
      })();
      const p = m.promise;
      p.catch(() => { if (m.promise === p) m.promise = null; });
      return p;
    },

    async craftDeliver(writId, pieces = null, realm = null) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const origin = slot();
      const key = `craft|${origin}|${writId}`;
      const m = idFor(key, PROF_QUEUE_MS);
      if (m.promise) return m.promise;
      m.promise = (async () => {
        const once = () => (origin === slot() ? door.craftWrit(c, writId, m.id, realm, pieces) : Promise.resolve({ ok: false, error: 'elsewhere', elsewhere: true }));
        const r = await Promise.resolve().then(once).catch(() => ({ ok: false, error: 'offline' }));
        m.promise = null;
        if (!keptAnswer(r) && r?.error !== 'elsewhere') ids.delete(key);
        if (origin !== slot()) return { ...r, elsewhere: true };
        if (r?.ok) {
          applyTrack(r.data?.track);
          for (const [wk, hit] of writCache) {
            if (!wk.startsWith(`${slot()}|`) || !hit?.data?.crafts) continue;
            hit.data = { ...hit.data, crafts: { writs: hit.data.crafts.writs.map((w) => (w.id === writId ? { ...w, state: 'mine' } : w)), today: r.data?.today ?? hit.data.crafts.today } };
          }
          writGen++;
        } else {
          shutBy(r);
          if (r?.error === 'seq') { state.reread = true; writGen++; }
        }
        return r;
      })();
      const asking = m.promise;
      asking.catch(() => { if (m.promise === asking) m.promise = null; });
      return asking;
    },

    async smelt(recipe, count, { clean = false, stay = false } = {}) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const owner = slot();
      const key = `${stay === true ? 'chain' : 'smelt'}|${owner}|${recipe}|${count}`;
      const m = idFor(key, PROF_QUEUE_MS);
      if (m.promise) return m.promise;
      m.promise = (async () => {
        const work = smeltRecipe(recipe);
        const embers = workEmbers(work, count), pack = carry?.embers ?? null;
        if (embers > 0 && pack && pack.held() < embers) { m.promise = null; return { ok: false, error: 'embers', need: embers, have: pack.held() }; }
        const ready = work ? await book.ensureInStores(work.inputs.map((i) => ({ key: i.key, n: i.n * count })), { work: true }) : { ok: true };
        if (!ready.ok) { m.promise = null; return { ok: false, error: ready.error ?? 'materials-short', material: ready.material, moved: ready.moved ?? 0 }; }
        // Embers leave the pack before the ask and return on a refusal or a lost answer.
        const took = embers > 0 && pack ? pack.take(embers) : null;
        if (took && took.taken < embers) { took.back(); m.promise = null; return { ok: false, error: 'embers', need: embers, have: pack?.held() ?? 0 }; }
        const r = await ask(() => door.smelt(c, recipe, count, m.id, clean === true));
        if (!r?.ok) took?.back();
        m.promise = null;
        if (!keptAnswer(r)) ids.delete(key);
        if (owner !== slot()) return { ok: false, error: 'elsewhere', elsewhere: true };
        if (r?.ok) { for (const s of r.data?.stores ?? []) applyStore(s); applyTrack(r.data?.track); noteMade('works', recipe); } else shutBy(r);
        if (r?.ok && carry && work && stay !== true) r.data.put = await carryOut(work.out, (Number(r.data.own) || 0) + (Number(r.data.bought) || 0) + (Number(r.data.loose) || 0));
        return r;
      })();
      const p = m.promise;
      p.catch(() => { if (m.promise === p) m.promise = null; });
      return p;
    },

    async choose(profession, rank, spec, shown = {}) {
      const c = character();
      if (!c) return { ok: false, error: 'prof-character' };
      const tr = this.track(profession);
      const from = tr.specs?.[rank] ?? null;
      const trial = !!from && (typeof shown?.trial === 'boolean' ? shown.trial : specTrialShown(tr, rank, now() / 1000));
      profession = trackOf(profession);
      const owner = slot();
      const key = `spec|${owner}|${profession}|${rank}|${spec}|${from ?? ''}|${trial ? 't' : ''}`;
      const m = idFor(key, PROF_QUEUE_MS);
      if (m.promise) return m.promise;
      m.promise = (async () => {
        const r = await ask(() => door.spec(c, profession, rank, spec, from, m.id, trial));
        m.promise = null;
        if (!keptAnswer(r)) ids.delete(key);
        if (owner !== slot()) return { ok: false, error: 'elsewhere', elsewhere: true };
        if (r?.ok) {
          applyTrack(r.data?.track);
          for (const k of [...ids.keys()]) if (k !== key && k.startsWith(`spec|${owner}|${profession}|${rank}|`)) ids.delete(k);
        } else {
          shutBy(r);
          if (r?.error === 'prof-spec-stale' || r?.error === 'prof-spec-taken' || r?.error === 'prof-trial-over') await book.refresh({ force: true });
        }
        return r;
      })();
      return m.promise;
    },
  };

  async function send(h, key) {
    if (key !== slot()) return { ok: false, error: 'elsewhere', kept: true };
    const body = {
      character: h.character, node: h.node, kind: h.kind, climate: h.climate, region: h.region, act: h.act, at: h.at, rid: h.rid,
      ...(h.foe === undefined ? {} : { foe: h.foe }),
      ...(typeof h.watch === 'string' ? { watch: h.watch } : {}),
      ...(h.carry === true ? { carry: true, ...heldBody(h) } : {}),
      ...(h.territory === true ? { territory: true } : {}),
      ...(typeof h.pal === 'string' ? { pal: h.pal, palLv: h.palLv } : {}),   // BUNNYFALL: a critter friend's help (world/critters/pals.js)
    };
    let r;
    sending.add(h.rid);
    try { r = await door.harvest(body); } catch { r = { ok: false, error: 'offline' }; } finally { sending.delete(h.rid); }
    const here = key === slot();
    if (r?.ok && !here && h.carry === true) return { ok: false, error: 'elsewhere', kept: true, elsewhere: true };
    if (r?.ok && !here) { drop(h.rid, key); return { ok: true, data: r.data, elsewhere: true }; }
    if (r?.ok) {
      // The saved act is read and removed in one turn before any item is made, so a second tab never mints it.
      const had = keptOf(key).harvests.some((x) => x.rid === h.rid);
      drop(h.rid, key);
      if (r.data?.carry === true) {
        applyCarried(r.data.carried); applyCarried(r.data.gemCarried); applyCarried(r.data.extraCarried);
        if (had && carry) r.data.put = mintHarvest(r.data);
      }
      state.taken.add(`${h.node}|${h.kind}`);
      staleGround(h.node);
      applyStore(r.data?.store);
      applyStore(r.data?.gemStore);
      applyStore(r.data?.extraStore);
      applyHunt(r.data?.hunt);
      applyHauls(r.data?.hauls);
      applyTrack(r.data?.track);
      if (r.data?.track && Number.isSafeInteger(r.data?.today)) state.today = { ...state.today, [r.data.track.profession]: r.data.today };
      return { ok: true, data: r.data };
    }
    const seatHeld = h.carry === true && SEAT_REFUSALS.includes(r?.error) && (h.tries | 0) > 0;
    if (keptAnswer(r) || r?.error === 'prof-rate' || r?.error === 'progress-play' || seatHeld) {
      const kept = keptOf(key);
      const k = kept.harvests.find((x) => x.rid === h.rid);
      if (k) { k.tries = (k.tries | 0) + 1; k.nextAt = now() + (seatHeld ? PROF_SEAT_RETRY_MS : PROF_PUMP_MS[Math.min(k.tries - 1, PROF_PUMP_MS.length - 1)]); writeKept(kept, key); }
      return { ok: false, error: r?.error ?? 'offline', kept: true };
    }
    drop(h.rid, key);
    if (!here) return { ok: false, error: r?.error ?? 'server', elsewhere: true };
    shutBy(r);
    if (r?.error === 'node-taken') state.taken.add(`${h.node}|${h.kind}`);
    if (r?.error === 'stores-full' || r?.error === 'carried-full') state.reread = true;
    if (r?.error === 'prof-deep-cap') state.closed.set('deep', dayOf(now()));
    staleGround(h.node);
    if (r?.error === 'prof-hunt-high') state.hunt = { ...(state.hunt ?? { hides: 0, high: 0 }), high: Math.max(state.hunt?.high ?? 0, state.caps?.highHides ?? HIGH_HIDES_PER_DAY) };
    return { ok: false, error: r?.error ?? 'server' };
  }
  function heldBody(h) {
    if (!carry || typeof h.material !== 'string') return Number.isSafeInteger(h.held) ? { held: h.held } : {};
    return { held: heldNow(h.material, h.rid), heldKey: h.material, seen: seenNow(h.material) };
  }
  function mintHarvest(d) {
    const out = { bag: 0, pack: 0, over: 0, left: 0, lost: /** @type {{ key: string, n: number }[]} */ ([]) };
    const add = (k, n) => {
      if (typeof k !== 'string' || !(n > 0)) return;
      /** @type {{ bag: number, pack: number, over?: number, left?: number }|null} */
      let got = null;
      try { got = (typeof carry?.give === 'function' ? carry.give(k, n) : carry?.mint(k, n)) ?? null; } catch (e) { console.warn('[prof] a harvest would not mint', e); }
      const left = got ? Math.max(0, n - (got.bag | 0) - (got.pack | 0) - (got.over | 0)) : n;
      if (got) { out.bag += got.bag | 0; out.pack += got.pack | 0; out.over += got.over | 0; }
      if (left > 0) { out.left += left; out.lost.push({ key: k, n: left }); }
    };
    add(d.material, Number(d.qty) || 0);
    if (d.gem) add(d.gem, 1);
    if (d.extra) add(d.extra, Number(d.extraQty) || 1);
    return out;
  }
  function drop(id, key) {
    const kept = keptOf(key);
    kept.harvests = kept.harvests.filter((x) => x.rid !== id);
    writeKept(kept, key);
  }
  async function craftOne(w, key, mint) {
    const r = await ask(() => (w.brew === true
      ? door.brew(w.character, w.recipe, w.keys, w.rid, Number.isSafeInteger(w.seat) ? w.seat : null)
      : typeof w.form === 'string' ? door.make(w.character, w.form, w.picks, w.clean, w.name, w.rid, Number.isInteger(w.dye) ? w.dye : null, Number.isSafeInteger(w.seat) ? w.seat : null, w.cracked === true, Number.isInteger(w.look) ? w.look : null, Number.isSafeInteger(w.inspired) ? w.inspired : 0)
      : Array.isArray(w.master) ? door.master(w.character, w.recipe, w.master, w.name, w.rid, Number.isInteger(w.dye) ? w.dye : null)
      : door.craft(w.character, w.recipe, w.clean, w.name, w.rid, w.heartwood === true, Number.isInteger(w.dye) ? w.dye : null, Number.isSafeInteger(w.seat) ? w.seat : null, w.cracked === true)), key);
    if (key !== slot()) return { ok: false, error: 'elsewhere', kept: true };
    const kept = keptOf(key);
    if (r?.ok) {
      const had = kept.crafts.some((x) => x.rid === w.rid);
      kept.crafts = kept.crafts.filter((x) => x.rid !== w.rid);
      // The saved craft is let go before its pieces are made, so a mint that throws never mints a second time.
      writeKept(kept, key);
      for (const st of r.data?.stores ?? []) applyStore(st);
      applyTrack(r.data?.track);
      noticeFills(r.data?.fills);   // RP17: the commissions this piece fills
      if (w.brew === true) noteMade('brews', w.recipe);
      else if (Array.isArray(w.master)) state.master = { made: state.master.made === true || Number(r.data?.day) === masterDayOf(now() / 1000), last: r.data };
      else if (!counterMade(recipeById(w.recipe)) || r.data?.firstPaid === true) noteMade('crafts', w.recipe);
      const made = w.brew === true ? null : recipeById(w.recipe);
      if (w.brew === true || made?.kind === 'dish' || made?.product === 'kit') { writCache.clear(); writGen++; }
      if (!had) return { ok: true, data: r.data, elsewhere: true };
      try { mint(r.data, w); } catch (e) { console.warn('[prof] a craft would not mint', e); }
      if (w.brew !== true && recipeById(w.recipe)?.kind !== 'dish') noteAct('piece-crafted');
      return { ok: true, data: r.data };
    }
    if (keptAnswer(r)) return { ok: false, error: r?.error ?? 'offline', kept: true };
    kept.crafts = kept.crafts.filter((x) => x.rid !== w.rid);
    writeKept(kept, key);
    if (r?.error === 'prof-master-day') state.master = { ...state.master, made: true };
    shutBy(r);
    return { ok: false, error: r?.error ?? 'server' };
  }
  async function carryOut(material, n) {
    /** @type {{ bag: number, pack: number, stored: number, coming: number, why: string|null, text?: string }} */
    const out = { bag: 0, pack: 0, stored: n, coming: 0, why: null };
    let left = n;
    while (left > 0) {
      const fit = Math.min(left, Math.max(0, carry?.room(material) ?? 0), WITHDRAW_MAX);
      if (!(fit > 0)) { out.why = 'room'; break; }
      const r = await book.withdraw(material, fit, (k, q) => {
        const got = carry?.give ? carry.give(k, q) : (() => { const m = carry?.mint(k, q) ?? { bag: 0, pack: 0, left: q }; return { bag: m.bag, pack: m.pack, over: 0 }; })();
        out.bag += got.bag; out.pack += got.pack + (got.over | 0); out.stored -= q;
      });
      if (r?.kept) { out.coming += fit; out.stored -= fit; out.why = 'kept'; break; }
      if (!r?.ok) {
        out.why = r?.busy ? 'busy' : 'refused';
        if (!r?.busy && typeof r?.text === 'string' && r.text) out.text = r.text;
        break;
      }
      left -= fit;
    }
    if (!(out.stored > 0)) { out.why = null; delete out.text; }
    return out;
  }
  async function askDeposit(d, key, { saved: landed = false } = {}) {
    if (tracked() && !carry.stamped(d.id)) {
      const k0 = keptOf(key);
      k0.deposits = k0.deposits.filter((x) => x.id !== d.id);
      writeKept(k0, key);
      depositBacks.delete(d.id);
      return { ok: false, error: 'deposit-unsent' };
    }
    // The take is saved before the ask, so a save never holds both the items and their units in the Stores.
    if (tracked() && typeof carry.flush === 'function' && !landed) {
      let saved = false;
      try { saved = (await carry.flush()) === true; } catch { saved = false; }
      if (!saved) return { ok: false, error: 'deposit-kept', kept: true };
    }
    const r = await ask(() => door.deposit(d.character, d.material, d.qty, heldNow(d.material, null, d.counter === true), d.order, d.id, seenNow(d.material)), key);
    if (keptAnswer(r) || r?.error === 'prof-rate') return { ok: false, error: r?.error ?? 'offline', kept: true };
    if (key !== slot()) return { ok: false, error: 'elsewhere', kept: true };
    const kept = keptOf(key);
    const had = kept.deposits.some((x) => x.id === d.id);
    kept.deposits = kept.deposits.filter((x) => x.id !== d.id);
    writeKept(kept, key);
    const back = depositBacks.get(d.id);
    depositBacks.delete(d.id);
    const mine = tracked() ? carry.stamped(d.id) : had;
    if (tracked()) carry.unstamp?.(d.id);
    if (mine && r && !r.ok) {
      try {
        if (back) back();
        else if (typeof carry?.give === 'function') carry.give(d.material, d.qty);
      } catch (e) { console.warn('[prof] a deposit would not give back', e); }
    }
    if (r?.ok) { applyStore(r.data?.store); applyCarried(r.data?.carried); return r; }
    shutBy(r);
    if (r?.error === 'carried-short' || r?.error === 'stores-full') state.reread = true;
    return r ?? { ok: false, error: 'server' };
  }
  async function settleDeposits() {
    const key = slot();
    for (const d of [...keptOf(key).deposits]) await askDeposit(d, key);
    const c = character();
    if (!c || key !== slot()) return;
    for (const t of strayStamps(key)) {
      await askDeposit({ id: t.id, character: c, material: t.material, qty: t.qty, order: typeof t.order === 'string' ? t.order : 'all' }, key);
      if (key !== slot()) return;
    }
  }
  async function settleOne(w, key, mint) {
    const r = await ask(() => door.withdraw(w.character, w.material, w.qty, w.rid, w.carry === true
      ? (carry ? { held: heldNow(w.material, w.rid), seen: seenNow(w.material) } : { held: w.held | 0 }) : null), key);
    if (key !== slot()) return { ok: false, kept: true, text: '' };
    const kept = keptOf(key);
    if (r?.ok) {
      // A saved withdrawal is read and removed in one turn before its items are made, so a second tab mints none.
      const had = kept.withdrawals.some((x) => x.rid === w.rid);
      kept.withdrawals = kept.withdrawals.filter((x) => x.rid !== w.rid);
      writeKept(kept, key);
      applyStore(r.data?.store);
      applyCarried(r.data?.carried);
      if (!had) return { ok: true, text: '', material: w.material, qty: 0, elsewhere: true };
      try { mint(r.data?.material ?? w.material, Number.isSafeInteger(r.data?.qty) ? r.data.qty : w.qty); } catch (e) { console.warn('[prof] a withdrawal would not mint', e); }
      return { ok: true, text: '', material: w.material, qty: r.data?.qty ?? w.qty };
    }
    if (keptAnswer(r)) return { ok: false, kept: true, text: t('prof.page.stores.withdrawKept', 'Your withdrawal is saved and will be sent again once the account server responds.') };
    kept.withdrawals = kept.withdrawals.filter((x) => x.rid !== w.rid);
    writeKept(kept, key);
    shutBy(r);
    return { ok: false, text: accountRefusalText(r?.error) };
  }

  return book;
}
