// @ts-check
import { createHoldHost } from './hopersHold.js';
import { createCampHost } from './hopersCamp.js';
import { createFerryHost } from './hopersFerry.js';
import { CROMWARK_ON, cromwarkPeace, createHazeClock, setHazeMult, setHazeWard, HAZE_RING, hazeClockText, HAZE_CSS, nyxCoinChance, NYX_RING_LUCK, CROMWARK_CAMP_UV, blightHere, heartStayStep } from './cromwark.js';
import { setCromwarkMaps } from './cromwarkTowns.js';
import { setCourtMaps, courtPosts } from './cromwarkCourts.js';
import { NYX_GEAR, NYX_GARMENTS, NYX_HUNT, HEART_WARDEN_S, nyxSale, nyxCoinsHeld, giveNyxCoins, nyxCoinsText, spendNyxCoins } from './nyxShop.js';
import { wildMaskOf } from '../wildZone.js';
import { INSIGNIA } from '../../net/insignia.js';
import { nyxFound, nyxTotal, nyxExchange, buyInsignia, equipTitle, equipAura } from '../../net/accountClient.js';
import { NYX_SHARDS_PER_TOKEN, NYX_EXCHANGE_DAY_MAX, NYX_EXCHANGE_LOTS } from '../../net/nyxExchangeLaw.js';
import { shardsHeld, shardsText } from '../../items/reforge.js';
import { welkyndShards } from '../../worldEvents/gateSpoils.js';
import { addItem } from '../../items/inventory.js';
import { registerPlayerKillListener } from '../../player/playerKills.js';
import { powerKind } from '../../items/lootPowers.js';
import { TITLE_TEXT, AURA_TEXT } from '../../ui/playerBadge.js';
import { createNyxOverlay } from '../../ui/nyxWindow.js';
import { createCannonHost } from '../../systems/naval/cannonHost.js';
import { createSentinelHost } from './sentinelHost.js';
import { createLastWatchHost } from '../../systems/embertales/lastWatchHost.js';
import { createBreachMouth } from '../../systems/breach/breachMouth.js';
import { noteAct } from '../../systems/questlines/qlActs.js';
import { createWorldEventsBoard } from '../../ui/worldEventsBoard.js';
import { markEventWaypoint, listWaypoints, removeWaypoint } from '../../maps/mapWaypoints.js';
import { t } from '../../ui/textManager.js';

const OWED_KEY = 'bunnyfall.nyx.owed';
const HEART_KEY = 'bunnyfall.nyx.heartWarden';
const CAMP_MARK_KEY = 'bunnyfall.nyx.campMark';
const CAMP_GONE_KEY = 'bunnyfall.nyx.campGone';
const store = {
  get(k) { try { return globalThis.localStorage?.getItem(k) ?? null; } catch { return null; } },
  set(k, v) { try { globalThis.localStorage?.setItem(k, v); } catch { } },
};

/**
 * @param {any} deps
 */
export function createCromwarkHost(deps) {
  const { renderer = null, meshes = null, maps = null } = deps;
  setCromwarkMaps(maps);
  setCourtMaps(maps);
  const clock = createHazeClock();
  const hold = createHoldHost(deps);
  const camp = createCampHost(deps);   // Nareli, the Lungaris camp warden, who takes the players' votes
  const ferry = createFerryHost(deps);   // the captain who sails players back to the mainland
  const cannon = createCannonHost(deps);
  const sentinel = createSentinelHost(deps);
  const watch = createLastWatchHost(deps);   // Embertales Chapter III, The Last Watch, around the envoy
  const breach = createBreachMouth(deps);   // The Breach: the hole in the wall, the Duty Finder's door
  const board = createWorldEventsBoard({ cannon: () => cannon.progress(), askCannon: () => cannon.ask(), sentinel: () => sentinel.progress(), askSentinel: () => sentinel.ask(), ready: () => !!deps.boardReady?.() });
  let lastT = null, heartS = 0, inHeart = false;
  let hud = null, hudShown = false, hudText = '';

  const hazeRing = () => (cromwarkPeace(deps.kind?.()) && deps.alive?.() ? (deps.ring?.() ?? 0) : 0);
  function hudFrame() {
    if (typeof document === 'undefined') return;
    const show = clock.on && deps.mode?.() !== 'interior';
    if (!show) { if (hud && hudShown) { hud.style.display = 'none'; hudShown = false; } return; }
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'cromwark-haze';
      hud.style.cssText = `position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:6;pointer-events:none;font:600 18px 'Cormorant',Georgia,serif;letter-spacing:0.12em;color:${HAZE_CSS};text-shadow:0 0 6px #000,0 0 12px rgba(120,40,200,0.8);text-align:center;white-space:nowrap`;
      document.body.append(hud);
    }
    if (!hudShown) { hud.style.display = ''; hudShown = true; }
    const pct = Math.round((clock.mult - 1) * 100);
    const text = `${t('cromwark.haze', 'PURPLE HAZE')} ${hazeClockText(clock.seconds)}${pct > 0 ? `  ·  ${t('cromwark.hazeHarder', '+{pct}% damage taken', { pct })}` : ''}`;
    if (text !== hudText) { hud.textContent = text; hudText = text; }
  }
  function frame() {
    const now = performance.now() / 1000;
    const dt = lastT == null ? 0 : Math.min(1, Math.max(0, now - lastT));
    lastT = now;
    const ring = hazeRing();
    const was = clock.minutes;
    const walk = powerKind(deps.entity, 'hazewalk');
    clock.frame(ring, walk?.step > 0 ? (dt * 60) / walk.step : dt);
    setHazeMult(clock.mult);
    setHazeWard(ring >= HAZE_RING ? deps.hazeWard?.() ?? 0 : 0);   // BUNNYFALL: the Coalition's Steady Breath (guilds/callingWorld.js)
    if (clock.on && clock.minutes > was) deps.mid?.(t('cromwark.hazeRises', 'The haze thickens. Enemies hit {pct}% harder.', { pct: Math.round((clock.mult - 1) * 100) }));
    // Walking into the Heart is an act (Legend chapter 9 waits for it, src/quests/files/LG09.js).
    if (ring === 4 && !inHeart) noteAct('cromwark-heart');
    inHeart = ring === 4;
    heartS = heartStayStep(heartS, ring, dt);
    if (ring === 4) { if (heartS >= HEART_WARDEN_S && store.get(HEART_KEY) !== '1') { store.set(HEART_KEY, '1'); deps.say?.(t('cromwark.heartWarden', 'You have endured the Heart. Nyx will sell you the title Warden of the Heart.')); } }
    hudFrame();
    campFrame();
    try { cannon.frame(); } catch (e) { console.warn('[cannon]', e?.message ?? e); }
    try { sentinel.frame(); } catch (e) { console.warn('[sentinel]', e?.message ?? e); }
    try { watch.frame(); } catch (e) { console.warn('[last watch]', e?.message ?? e); }
    try { breach.frame(); } catch (e) { console.warn('[breach]', e?.message ?? e); }
    try { board.frame(); } catch (e) { console.warn('[events board]', e?.message ?? e); }
    owedFrame(now);
  }
  function fog(r, row, color) {
    if (!clock.on || !r?.setFog || !row || !color) return;
    const k = Math.min(0.6, 0.35 + 0.05 * clock.minutes);
    const c = new Float32Array(color.length);
    const P = [0.34, 0.16, 0.5];
    for (let i = 0; i < color.length; i++) c[i] = i < 3 ? color[i] * (1 - k) + P[i] * k : color[i];
    const end = Number.isFinite(row.end) ? Math.min(row.end, 1500) : row.end;
    r.setFog(row.mode, (row.density ?? 0) * 1.4, row.start, end, c);
  }

  let owed = Math.max(0, Math.trunc(Number(store.get(OWED_KEY)) || 0)), owedAt = 0, owedBusy = false;
  function owedFrame(now) {
    if (!owed || owedBusy || now < owedAt) return;
    const io = deps.io?.();
    if (!io) { owedAt = now + 30; return; }
    owedBusy = true;
    const n = Math.min(5, owed);
    nyxFound(io, n).then((r) => {
      if (r?.ok) { owed -= n; store.set(OWED_KEY, String(owed)); owedAt = now; } else owedAt = now + 30;
    }, () => { owedAt = now + 30; }).finally(() => { owedBusy = false; });
  }
  registerPlayerKillListener('cromwark', (foe) => {
    const inZone = !!foe?.wildFoe && cromwarkPeace(deps.kind?.());
    if (!inZone && !(foe && !foe.isPlayer && blightHere())) return;
    const luck = powerKind(deps.entity, 'nyxluck') ? NYX_RING_LUCK : 0;
    if (Math.random() >= nyxCoinChance(inZone ? (foe.wildRing || deps.ring?.() || 1) : 1, luck)) return;
    const items = deps.items?.();
    if (!items) return;
    giveNyxCoins(items, 1);
    owed++; store.set(OWED_KEY, String(owed));
    deps.clink?.();
    deps.say?.(t('cromwark.coin', 'A Dusk Token. You carry {coins}.', { coins: nyxCoinsText(nyxCoinsHeld(items)) }));
    deps.saved?.();
  });

  const COURT_MARK_KEY = 'bunnyfall.courts.marks';
  function markCourts() {
    const mask = wildMaskOf(maps);
    const posts = courtPosts(mask);
    if (!posts.length) return;
    try {
      for (const p of posts) markEventWaypoint({ mx: p.x, my: p.y, name: p.court.name, color: p.court.wp }, store.get(COURT_MARK_KEY) === '1');
      store.set(COURT_MARK_KEY, '1'); courtsReady = true;
    } catch (e) { console.warn('[courts] the posts\' marks', e?.message ?? e); }
  }
  /** Nyx lives in the magic tavern now: the camp's old map mark is taken off once. */
  function dropOldCamp() {
    if (store.get(CAMP_GONE_KEY) === '1') return;
    try {
      const name = t('nyx.campMark', 'Guild Camp (Nyx)');
      for (const w of listWaypoints()) if (w.name === name || w.name === 'Guild Camp (Nyx)') removeWaypoint(w.id, { quiet: true });
      store.set(CAMP_GONE_KEY, '1');
    } catch (e) { console.warn('[nyx] the old camp mark', e?.message ?? e); }
  }
  let courtsReady = false, courtTried = 0;
  function campFrame() {
    if (!courtsReady && performance.now() > courtTried) { courtTried = performance.now() + 15000; markCourts(); }
    dropOldCamp();
  }

  let busy = false;
  const nyxTitles = () => INSIGNIA.filter((o) => /** @type {any} */ (o).currency === 'nyx');
  const titleRows = () => {
    const w = deps.wardrobe?.() ?? { held: [], title: null, aura: null };
    return nyxTitles().map((o) => ({
      id: o.id, key: o.key, kind: o.kind, name: (o.kind === 'aura' ? AURA_TEXT : TITLE_TEXT)[o.key] ?? o.key, price: o.price, owned: (w.held ?? []).includes(o.id), worn: o.kind === 'aura' ? w.aura === o.key : w.title === o.key,
      locked: o.key === 'heartwarden' && store.get(HEART_KEY) !== '1' ? t('nyx.heartLocked', 'Stay in the Heart for ten minutes without leaving first') : null,
    }));
  };
  function buy(id) {
    const offer = [...NYX_GEAR, ...NYX_GARMENTS, ...NYX_HUNT].find((o) => o.id === id);
    const items = deps.items?.();
    if (!offer || !items) return { ok: false, text: t('nyx.gone', 'Nyx does not sell that.') };
    const r = nyxSale(offer, { items, gender: deps.gender?.() ?? 'male', canCarry: (it) => deps.canCarry?.(it) ?? true });
    if (r.reason === 'heavy') return { ok: false, text: t('nyx.heavy', 'You cannot carry that.') };
    if (r.ok) { deps.clink?.(); deps.saved?.(); }
    return r;
  }
  /** The day's shard trade as the account service last told it. @type {{ taken: number, max: number } | null} */
  let today = null;
  async function readDay() {
    const io = deps.io?.();
    if (!io) return;
    const r = await nyxExchange(io, 0).catch(() => null);
    if (r?.ok) today = { taken: Number(r.data?.taken) || 0, max: Number(r.data?.max) || NYX_EXCHANGE_DAY_MAX };
  }
  /** `n` Dusk Tokens for Welkynd Shards: the account service agrees the day's room first, then the tokens go and the shards come. @param {number} n */
  async function trade(n) {
    const io = deps.io?.();
    if (!io) return { ok: false, text: t('nyx.tradeOffline', 'Sign in to trade shards with Nyx.') };
    if (nyxCoinsHeld(deps.items?.() ?? []) < n) return { ok: false, text: t('nyx.short', 'You need {coins}.', { coins: nyxCoinsText(n) }) };
    if (!(deps.canCarry?.(welkyndShards(n * NYX_SHARDS_PER_TOKEN)) ?? true)) return { ok: false, text: t('nyx.heavy', 'You cannot carry that.') };
    if (busy) return { ok: false, text: t('nyx.busy', 'Nyx is busy.') };
    busy = true;
    try {
      const r = await nyxExchange(io, n).catch(() => null);
      if (!r?.ok) return { ok: false, text: t('nyx.tradeFailed', 'Nyx could not trade right now.') };
      today = { taken: Number(r.data?.taken) || 0, max: Number(r.data?.max) || NYX_EXCHANGE_DAY_MAX };
      const given = Math.max(0, Math.trunc(Number(r.data?.given) || 0));
      if (!given) return { ok: false, text: t('nyx.tradeDayShards', 'Nyx sells you no more shards today.') };
      // Read the pack again: it may have been replaced while the account service answered.
      const items = deps.items?.() ?? [];
      if (!spendNyxCoins(items, given)) return { ok: false, text: t('nyx.tradeTokensGone', 'Your Dusk Tokens were gone before Nyx could take them.') };
      addItem(items, welkyndShards(given * NYX_SHARDS_PER_TOKEN));
      deps.clink?.(); deps.saved?.();
      return { ok: true, text: t('nyx.tradedShards', 'Gave {coins} for {shards}.', { coins: nyxCoinsText(given), shards: shardsText(given * NYX_SHARDS_PER_TOKEN) }) };
    } finally { busy = false; }
  }

  async function buyTitle(id) {
    const o = nyxTitles().find((x) => x.id === id);
    const io = deps.io?.();
    if (!o) return { ok: false, text: t('nyx.gone', 'Nyx does not sell that.') };
    if (!io) return { ok: false, text: t('nyx.signIn', 'Sign in and go online to buy a title.') };
    const row = titleRows().find((x) => x.id === id);
    if (row?.locked) return { ok: false, text: row.locked };
    const items = deps.items?.() ?? [];
    if (nyxCoinsHeld(items) < o.price) return { ok: false, text: t('nyx.short', 'You need {coins}.', { coins: nyxCoinsText(o.price) }) };
    if (busy) return { ok: false, text: t('nyx.busy', 'Nyx is busy.') };
    busy = true;
    try {
      let r = await buyInsignia(io, o.id);
      if (!r?.ok && r?.error === 'short') {
        const tot = await nyxTotal(io).catch(() => null);
        const mine = tot?.ok ? tot.data?.mine : null;
        let gap = mine ? o.price - Math.max(0, (Number(mine.found) || 0) - (Number(mine.spent) || 0)) : 0;
        while (gap > 0) { const n = Math.min(5, gap); const f = await nyxFound(io, n).catch(() => null); if (!f?.ok) break; gap -= n; }
        if (mine && gap <= 0) r = await buyInsignia(io, o.id);
      }
      if (!r?.ok) return { ok: false, text: r?.error === 'owned' ? t('nyx.ownedAlready', 'Your account already owns that.') : r?.error === 'short' ? t('nyx.unheard', 'The Guild has not counted enough of your coins yet. Try again in a moment.') : t('nyx.failed', 'Nyx could not sell that right now.') };
      spendNyxCoins(items, o.price);
      deps.adopt?.(r.data);
      deps.clink?.(); deps.saved?.();
      return { ok: true, text: t('nyx.sold', 'Bought: {name}, for {coins}.', { name: (o.kind === 'aura' ? AURA_TEXT : TITLE_TEXT)[o.key] ?? o.key, coins: nyxCoinsText(o.price) }) };
    } catch { return { ok: false, text: t('nyx.failed', 'Nyx could not sell that right now.') }; } finally { busy = false; }
  }
  async function wearTitle(id) {
    const row = titleRows().find((x) => x.id === id);
    const io = deps.io?.();
    if (!row?.owned || !io) return { ok: false, text: t('nyx.notOwned', 'Your account does not own that.') };
    if (busy) return { ok: false, text: t('nyx.busy', 'Nyx is busy.') };
    busy = true;
    try {
      const want = row.worn ? null : row.key;
      const r = row.kind === 'aura' ? await equipAura(io, want) : await equipTitle(io, want);
      if (!r?.ok) return { ok: false, text: t('nyx.failed', 'Nyx could not sell that right now.') };
      deps.adopt?.(r.data); deps.self?.(r.data, io.secret);
      return { ok: true, text: want ? t('nyx.wearing', 'Wearing {name}.', { name: row.name }) : t('nyx.takenOff', '{name} taken off.', { name: row.name }) };
    } catch { return { ok: false, text: t('nyx.failed', 'Nyx could not sell that right now.') }; } finally { busy = false; }
  }
  let win = null;
  function open() {
    if (win && !win.done) return;
    win = createNyxOverlay({
      purse: () => nyxCoinsHeld(deps.items?.() ?? []),
      gear: () => NYX_GEAR.map((g) => ({ id: g.id, name: g.name, brief: `${g.power.name}: ${g.power.brief}`, price: g.price })),
      garments: () => NYX_GARMENTS.map((g) => ({ id: g.id, name: g.name, price: g.price })),
      hunt: () => NYX_HUNT.map((g) => ({ id: g.id, name: g.name, price: g.price })),
      titles: titleRows, buy, buyTitle, wearTitle, busy: () => busy,
      shards: () => ({ held: shardsHeld(deps.items?.() ?? []), tokens: nyxCoinsHeld(deps.items?.() ?? []), per: NYX_SHARDS_PER_TOKEN, lots: NYX_EXCHANGE_LOTS, taken: today?.taken ?? null, max: today?.max ?? NYX_EXCHANGE_DAY_MAX, online: !!deps.io?.() }),
      trade,
      load: () => Promise.all([deps.loadWardrobe?.(), readDay()]).then(() => {}),
      onClose: () => { win = null; },
    });
    if (win) deps.show?.(win);
  }

  function command(text, out) {
    if (!/^\/nyxcoins?$/i.test(String(text ?? '').trim())) return false;
    const io = deps.io?.();
    if (!io) { out(t('nyx.cmdOffline', 'Sign in to read the Dusk Token count.')); return true; }
    nyxTotal(io).then((r) => {
      if (!r?.ok) { out(t('nyx.cmdFailed', 'The Dusk Token count could not be read.')); return; }
      const d = r.data ?? {};
      out(t('nyx.cmd', 'Dusk Tokens gathered: {total} by {players, plural, one {# adventurer} other {# adventurers}} ({spent} spent on titles). Yours: {mine}. In your pack: {pack}.',
        { total: d.total ?? 0, players: d.players ?? 0, spent: d.spent ?? 0, mine: d.mine?.found ?? 0, pack: nyxCoinsHeld(deps.items?.() ?? []) }));
    }, () => out(t('nyx.cmdFailed', 'The Dusk Token count could not be read.')));
    return true;
  }

  return {
    frame, holdFrame: () => { hold.frame(); camp.frame(); ferry.frame(); }, fog, command,
    /** Nyx's wares, from the keeper's tavern row in the magic hall (she has no camp any more). */
    openShop: () => { open(); return true; },
    /** Nyx's shard trade without her window (tests). */
    shardTrade: (/** @type {number} */ n) => trade(n),
    cannonFrame() { try { cannon.frame(); } catch (e) { console.warn('[cannon]', e?.message ?? e); } try { sentinel.frame(); } catch (e) { console.warn('[sentinel]', e?.message ?? e); } try { watch.frame(); } catch (e) { console.warn('[last watch]', e?.message ?? e); } try { breach.frame(); } catch (e) { console.warn('[breach]', e?.message ?? e); } },
    particles: () => cannon.particles(),
    batches: () => [...hold.batches(), ...camp.batches(), ...ferry.batches(), ...sentinel.batches(), ...watch.batches(), ...(deps.poiNpcs?.()?.batches() ?? [])],
    draw(r = renderer) { return cannon.draw(r) + watch.draw(r) + breach.draw(r); },
    targets: () => [...hold.targets(), ...camp.targets(), ...ferry.targets(), ...cannon.targets(), ...sentinel.targets(), ...watch.targets(), ...breach.targets(), ...(deps.poiNpcs?.()?.targets() ?? [])],
    hoverName: (key) => hold.hoverName(key) ?? camp.hoverName(key) ?? ferry.hoverName(key) ?? cannon.hoverName(key) ?? sentinel.hoverName(key) ?? watch.hoverName(key) ?? breach.hoverName(key) ?? deps.poiNpcs?.()?.hoverName(key),
    activate(key, mode = 'grab') {
      if (hold.ours(key)) return hold.activate(mode);
      if (camp.ours(key)) return camp.activate(mode);
      if (ferry.ours(key)) return ferry.activate(mode);
      if (cannon.ours(key)) return cannon.activate(key, mode);
      if (sentinel.ours(key)) return sentinel.activate(key, mode);
      if (watch.ours(key)) return watch.activate(key, mode);
      if (breach.ours(key)) return breach.activate(key, mode);
      if (deps.poiNpcs?.()?.ours(key)) return deps.poiNpcs().activate(key, mode);
      return false;
    },
    ours: (key) => hold.ours(key) || camp.ours(key) || ferry.ours(key) || cannon.ours(key) || sentinel.ours(key) || watch.ours(key) || breach.ours(key) || !!deps.poiNpcs?.()?.ours(key),
    state: () => ({ haze: { on: clock.on, s: clock.seconds, mult: clock.mult }, owed, heart: heartS }),
    died() { clock.reset(); setHazeMult(1); setHazeWard(0); },
    get hazeOn() { return clock.on; },
  };
}
