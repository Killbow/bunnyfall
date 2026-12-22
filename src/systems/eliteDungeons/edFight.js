// @ts-check
import { eliteDungeonSummon, eliteDungeonClear } from '../../net/accountClient.js';
import {
  edKillsNeeded, ED_SIFRIT_SUMMON_EVERY_S, ED_SIFRIT_SUMMON_N,
  ED_SIFRIT_SUMMONS_MAX, ED_SIFRIT_SUMMON_RING, ED_SIFRIT_SUMMON_DAMAGE_X, ED_SIFRIT_HELPERS,
} from '../../net/eliteDungeonLaw.js';
import { SIFRIT_ID } from '../sifrit/sifritLaw.js';
import { sifritBarOf } from '../sifrit/sifritFight.js';
import { sifritFxSpawn, SIFRIT_PORTAL_MS } from '../sifrit/sifritFx.js';
import { setEliteDungeonInside } from '../../world/wild/cromwark.js';
import { t } from '../../ui/textManager.js';
import { noteAct } from '../questlines/qlActs.js';
import { edSummonSpot } from './edSummonSpot.js';

const ASK_AGAIN_MS = 60_000;
const CLAIM_RETRY_MS = 15_000;
const CLAIM_TRIES = 30;
const PORTAL_REOPEN_MS = 200_000;

// The defenders a player has seen fall in an elite dungeon, kept per dungeon key so leaving or a second visit does not
// take progress back: the kills counted (`k`), and the layout indices lying dead when last seen (`d`), so the same body
// is not counted twice. A defender that stands again (its respawn) leaves `d`, and its next death counts again. Kept in
// the browser: the portal is each client's own reading.
export const ED_FALLEN_PREFIX = 'bunnyfall.ed.fallen.';
// A defender seen dead and then standing counts as respawned only once the run has settled (a joiner's copy stands
// every foe alive until the room's frame says who is dead) and it has stood this long without a break.
export const ED_SETTLE_S = 10;
export const ED_STOOD_S = 3;
const ED_KILLS_KEPT_MAX = 100000;
const localStore = {
  get: (/** @type {string} */ k) => { try { return globalThis.localStorage?.getItem(k) ?? null; } catch { return null; } },
  set: (/** @type {string} */ k, /** @type {string} */ v) => { try { globalThis.localStorage?.setItem(k, v); } catch { } },
  remove: (/** @type {string} */ k) => { try { globalThis.localStorage?.removeItem(k); } catch { } },
  keys: () => { try { const ls = globalThis.localStorage; return ls ? Array.from({ length: ls.length }, (_, i) => ls.key(i) ?? '') : []; } catch { return []; } },
};
/** @param {string | null} text */
export const edFallenOf = (text) => new Set(String(text ?? '').split(',').filter((x) => /^\d+$/.test(x)).map(Number).filter((n) => Number.isSafeInteger(n) && n >= 0 && n < 4096));
/**
 * What is kept for one dungeon: `{"k":kills,"d":"i,j,..."}`, or the older bare list of indices (each one a kill).
 * @param {string | null} text
 * @returns {{ kills: number, down: Set<number> }}
 */
export function edProgressOf(text) {
  const raw = String(text ?? '');
  if (raw.startsWith('{')) {
    let o = null;
    try { o = JSON.parse(raw); } catch { o = null; }
    const down = edFallenOf(typeof o?.d === 'string' ? o.d : '');
    const k = Number.isSafeInteger(o?.k) && o.k >= 0 ? Math.min(o.k, ED_KILLS_KEPT_MAX) : 0;
    return { kills: Math.max(k, down.size), down };
  }
  const down = edFallenOf(raw);
  return { kills: down.size, down };
}
/** @param {{ kills: number, down: Set<number> }} p */
export const edProgressText = (p) => JSON.stringify({ k: Math.min(p.kills, ED_KILLS_KEPT_MAX), d: [...p.down].join(',') });

/**
 * The line at the top of the screen while a hall's defenders hold the way to Sifrit: how many are left to fall before
 * the rift opens, then that the rift is open. Nothing in her court, while she stands, or once the dungeon is cleansed
 * (her health bar and the chat say those). `dead` is the defenders killed so far: a respawn does not take one back, and
 * a respawned defender killed again counts again.
 * @param {{ dead: number, need: number, met: boolean, claimed?: boolean, arena?: boolean, sifritUp?: boolean, defeated?: boolean }} s
 * @returns {string | null}
 */
export function edPortalText({ dead, need, met, claimed = false, arena = false, sifritUp = false, defeated = false }) {
  if (claimed || arena || sifritUp || defeated) return null;
  if (met) return t('ed.bannerOpen', 'Sifrit\'s rift is open');
  const left = Math.max(0, need - Math.max(0, dead | 0));
  return t('ed.bannerLeft', '{left, plural, one {# defender} other {# defenders}} left to open Sifrit\'s rift ({dead} / {need})', { left, dead: Math.min(dead, need), need });
}

/** @param {{ io: () => any, book: () => any, loc: () => any, foes: () => any[], layoutCount: () => number | undefined, standNear: (mobileType: number) => any, standAt: (mobileType: number, at: number[]) => any, collider?: () => any, portal?: (entry: any) => boolean, inArena?: () => boolean, won?: () => void, feet: () => number[] | null, say: (text: string) => void, bar: (b: { name: string, frac: number } | null) => void, banner?: (text: string | null) => void, giveTokens?: (n: number) => void, store?: typeof localStore, now?: () => number, nowMs?: () => number }} deps */
export function createEliteDungeonFight(deps) {
  const now = deps.now ?? (() => performance.now() / 1000);
  const nowMs = deps.nowMs ?? Date.now;
  let run = null;
  let barUp = false;
  /** @type {string | null} */
  let bannerShown = null;
  const store = deps.store ?? localStore;
  /** @type {Map<string, { kills: number, down: Set<number> }>} */
  const fallenByKey = new Map();
  /** @param {string} key */
  function fallenFor(key) {
    let p = fallenByKey.get(key);
    if (!p) { p = edProgressOf(store.get(ED_FALLEN_PREFIX + key)); fallenByKey.set(key, p); }
    return p;
  }
  /** Forget what is kept for dungeons no longer standing. */
  function pruneFallen() {
    const list = deps.book?.()?.list?.();
    if (!Array.isArray(list) || !list.length) return;
    const live = new Set(list.map((e) => e?.key));
    for (const k of store.keys()) if (k.startsWith(ED_FALLEN_PREFIX) && !live.has(k.slice(ED_FALLEN_PREFIX.length))) store.remove(k);
  }

  function begin(loc) {
    const e = loc.eliteDungeon;
    run = { loc, key: e.key, name: e.name, fallen: fallenFor(e.key), startedAt: now(), stood: new Map(), portalAt: 0, asked: false, askAt: 0, standing: false, seen: false, claimed: false, claimTries: 0, claimAt: 0, told: false, met: false, ringAt: 0, summonAt: 0, summons: new Set(), pending: 0 };
    if (loc.sifritArena) { run.met = true; deps.say(t('ed.arena', 'Sifrit the Forbidden One waits in her court.')); return; }   // her arena: nothing left to clear, she is the fight
    pruneFallen();
    deps.say(t('ed.enter', 'An elite dungeon held by Cromwark\'s creatures. Defeat them to draw out its keeper.'));
  }

  /**
   * Defenders in the layout, and the kills counted so far. A body lying dead that is not yet in `down` is a kill (mine,
   * a party member's, or one made while I was away); a defender in `down` that has stood again for ED_STOOD_S, once the
   * run has settled, has respawned: it leaves `down`, so its next death is another kill.
   */
  function tally(foes, count, r, t0) {
    const p = r.fallen;
    let total = 0, grew = false;
    const settled = t0 - r.startedAt >= ED_SETTLE_S;
    for (let i = 0; i < count; i++) {
      const f = foes[i];
      if (!f?.entity?.edFoe || f.entity.edSummon || f.entity.allied) continue;
      total++;
      if (f.dead) {
        r.stood.delete(i);
        if (!p.down.has(i)) { p.down.add(i); p.kills++; grew = true; }
      } else if (p.down.has(i)) {
        if (!settled) continue;
        const since = r.stood.get(i);
        if (since == null) r.stood.set(i, t0);
        else if (t0 - since >= ED_STOOD_S) { p.down.delete(i); r.stood.delete(i); grew = true; }
      }
    }
    if (grew) store.set(ED_FALLEN_PREFIX + r.key, edProgressText(p));
    return { total, dead: p.kills };
  }

  async function ask(r) {
    r.asked = true; r.askAt = nowMs();
    const door = deps.io?.();
    if (!door) return;
    const res = await eliteDungeonSummon(door, r.key).catch(() => null);
    if (run !== r || r.defeated) return;
    if (res?.ok && res.data?.summon) {
      const live = (deps.foes() ?? []).some((f) => f && !f.dead && f.entity?.edSifrit);
      if (live) return;
      r.standing = true;
      const f = await Promise.resolve(deps.standNear(SIFRIT_ID)).catch(() => null);
      if (run !== r) return;
      if (f) deps.say(t('ed.sifrit', 'Sifrit the Forbidden One rises to defend the dungeon.'));
      else r.askAt = 0;
    } else if (res?.ok && !r.told) {
      r.told = true;
      deps.say(t('ed.stirs', 'The Forbidden One stirs. Another challenger has called her out.'));
    } else if (res && !res.ok && res.error === 'ed-cleansed') {
      cleansed(r, 0, 0);
      void claim(r);   // a fighter who was in her fight and never saw her fall: the claim pays their tokens all the same
    }
  }

  /** The fighter's Dusk Tokens into the pack, and a line saying so. @param {number} tokens */
  function payTokens(tokens) {
    const n = Math.max(0, Math.trunc(Number(tokens) || 0));
    if (!n) return;
    deps.giveTokens?.(n);
    deps.say(t('ed.tokens', '+{n, plural, one {# Dusk Token} other {# Dusk Tokens}} for the fight against Sifrit.', { n }));
  }

  /** What is kept for a dungeon that is gone. @param {string} key */
  function forget(key) {
    fallenByKey.delete(key); store.remove(ED_FALLEN_PREFIX + key);
    deps.book()?.drop?.(key);
  }

  function cleansed(r, argents, tokens) {
    r.claimed = true;
    forget(r.key);
    deps.won?.();   // in her arena, the rift home carries everyone out a while after
    if (r.loc) delete r.loc.eliteDungeon;
    setEliteDungeonInside(false);
    noteAct('sifrit-felled');   // BUNNYFALL (Legend chapter 5): the quest follows her rift from here
    deps.say(argents > 0
      ? t('ed.cleansedArgents', 'Sifrit falls and {name} is cleansed. +{argents} Imperial Argents.', { name: r.name || t('ed.theDungeon', 'the dungeon'), argents })
      : t('ed.cleansed', 'Sifrit falls and {name} is cleansed.', { name: r.name || t('ed.theDungeon', 'the dungeon') }));
    payTokens(tokens);
  }

  async function claim(r) {
    const door = deps.io?.();
    if (door) {
      const res = await eliteDungeonClear(door, r.key).catch(() => null);
      if (res?.ok && res.data?.cleansed) {
        if (run === r && !r.claimed) cleansed(r, Number(res.data.argents) || 0, Number(res.data.tokens) || 0);
        else { forget(r.key); payTokens(Number(res.data.tokens) || 0); }   // out of her court already, or told of the cleanse first: the tokens still land
        return;
      }
      if (res?.error === 'ed-unknown') return;
      if (res?.error === 'ed-not-present') await eliteDungeonSummon(door, r.key).catch(() => null);
    }
    if (++r.claimTries < CLAIM_TRIES) setTimeout(() => void claim(r), CLAIM_RETRY_MS);
  }

  function hers(f, t0) {
    if (!f.ai?.target && !f.ai?.inSight) return;
    const hurt = (f.entity.health ?? 1) / Math.max(1, f.entity.maxHealth ?? 1) < 0.5;
    const r = run;
    // Her old ring is gone: her blows are the script's now (systems/sifrit/sifritDirector.js).
    if (!r.summonAt) r.summonAt = t0 + 3;
    for (const m of [...r.summons]) if (!m || m.dead) r.summons.delete(m);
    if (t0 < r.summonAt || r.pending > 0) return;
    r.summonAt = t0 + ED_SIFRIT_SUMMON_EVERY_S * (hurt ? 0.75 : 1);
    const pool = ED_SIFRIT_HELPERS;
    const room = ED_SIFRIT_SUMMONS_MAX - r.summons.size;
    for (let i = 0; i < Math.min(ED_SIFRIT_SUMMON_N, room); i++) {
      const at = summonSpot(f);
      if (!at) continue;   // no spot in the room this time: she calls again on her next turn
      r.pending++;
      sifritFxSpawn('portal', at);   // a rift opens, and the summon steps out of it
      const kind = pool[Math.floor(Math.random() * pool.length)];
      setTimeout(() => {
        if (run !== r || f.dead) { r.pending--; return; }
        Promise.resolve(deps.standAt(kind, at))
          .then((m) => { if (m?.entity) { m.entity.edSummon = true; m.entity.damageScale = (Number.isFinite(m.entity.damageScale) && m.entity.damageScale > 0 ? m.entity.damageScale : 1) * ED_SIFRIT_SUMMON_DAMAGE_X; if (run === r) r.summons.add(m); } }, () => {})
          .finally(() => { r.pending--; });
      }, SIFRIT_PORTAL_MS);
    }
  }

  // A summon's feet on her ring: with the level's collider, a spot the classic placement accepts (edSummonSpot.js);
  // without one (a test's host), the ring alone.
  function summonSpot(f) {
    const [lo, hi] = ED_SIFRIT_SUMMON_RING;
    const collider = deps.collider?.();
    if (collider) return edSummonSpot({ collider, centre: f.ai.feet, lo, hi, foes: deps.foes(), player: deps.feet() });
    const a = Math.random() * Math.PI * 2, d = lo + Math.random() * (hi - lo);
    return [f.ai.feet[0] + Math.sin(a) * d, f.ai.feet[1], f.ai.feet[2] + Math.cos(a) * d];
  }

  return {
    frame() {
      const loc = deps.loc?.();
      const on = !!loc?.eliteDungeon?.key;
      setEliteDungeonInside(on);
      if (!loc) { run = null; } else if (on && run?.loc !== loc) begin(loc);
      const r = run;
      let b = null;
      /** @type {string | null} */
      let line = null;
      if (r && run.loc === loc) {
        const foes = deps.foes() ?? [];
        const t0 = now();
        if (!r.claimed) {
          const count = deps.layoutCount();
          const { total, dead } = tally(foes, count ?? 0, r, t0);
          const need = edKillsNeeded(total);
          if (!r.met && count != null && dead >= need) { r.met = true; deps.say(t('ed.met', 'Enough defenders have fallen. Something stirs in the dark...')); }
          let sifrit = null;
          for (const f of foes) if (f?.entity?.edSifrit) { if (!f.dead) { sifrit = f; break; } sifrit ??= f; }
          if (on && count != null) line = edPortalText({ dead, need, met: r.met, arena: !!r.loc.sifritArena, sifritUp: !!sifrit && !sifrit.dead, defeated: !!r.defeated || !!sifrit?.dead });
          if (sifrit && !sifrit.dead) {
            r.seen = true;
            // The summon request records presence on the server, and the cleanse claim is refused without it.
            if (!r.asked) void ask(r);
            if (!sifrit.puppet) hers(sifrit, t0);
          } else if (r.defeated || sifrit?.dead) {
            if (!r.defeated) { r.defeated = true; void claim(r); }
          } else if (r.met && !r.loc.sifritArena && deps.portal) {
            // In the hall the keeper is not stood: a rift opens and she waits on its other side (systems/sifrit/sifritArenaHost.js).
            if (!r.portalAt || nowMs() - r.portalAt >= PORTAL_REOPEN_MS) { if (deps.portal(r.loc.eliteDungeon)) r.portalAt = nowMs(); }
          } else if (r.met && (!r.asked || nowMs() - r.askAt >= ASK_AGAIN_MS)) {
            void ask(r);
          }
        }
        const at = deps.feet?.();
        b = at ? sifritBarOf(foes, at) : null;
      }
      if (b || barUp) { deps.bar(b); barUp = !!b; }
      if (line || bannerShown) { deps.banner?.(line); bannerShown = line; }   // every frame while shown, so the host's hidden state (a pause, a hidden HUD) is read
    },
    state: () => (run ? { key: run.key, met: run.met, seen: run.seen, claimed: run.claimed } : null),
  };
}

