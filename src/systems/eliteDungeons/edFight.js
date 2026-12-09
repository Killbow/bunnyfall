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

const ASK_AGAIN_MS = 60_000;
const CLAIM_RETRY_MS = 15_000;
const CLAIM_TRIES = 30;
const PORTAL_REOPEN_MS = 200_000;

/**
 * The line at the top of the screen while a hall's defenders hold the way to Sifrit: how many are left to fall before
 * the rift opens, then that the rift is open. Nothing in her court, while she stands, or once the dungeon is cleansed
 * (her health bar and the chat say those). `dead` is the defenders lying dead now, so a respawn raises `left` again.
 * @param {{ dead: number, need: number, met: boolean, claimed?: boolean, arena?: boolean, sifritUp?: boolean, defeated?: boolean }} s
 * @returns {string | null}
 */
export function edPortalText({ dead, need, met, claimed = false, arena = false, sifritUp = false, defeated = false }) {
  if (claimed || arena || sifritUp || defeated) return null;
  if (met) return t('ed.bannerOpen', 'Sifrit\'s rift is open');
  const left = Math.max(0, need - Math.max(0, dead | 0));
  return t('ed.bannerLeft', '{left, plural, one {# defender} other {# defenders}} left to open Sifrit\'s rift ({dead} / {need})', { left, dead: Math.min(dead, need), need });
}

/** @param {{ io: () => any, book: () => any, loc: () => any, foes: () => any[], layoutCount: () => number | undefined, standNear: (mobileType: number) => any, standAt: (mobileType: number, at: number[]) => any, portal?: (entry: any) => boolean, inArena?: () => boolean, won?: () => void, feet: () => number[] | null, say: (text: string) => void, bar: (b: { name: string, frac: number } | null) => void, banner?: (text: string | null) => void, now?: () => number, nowMs?: () => number }} deps */
export function createEliteDungeonFight(deps) {
  const now = deps.now ?? (() => performance.now() / 1000);
  const nowMs = deps.nowMs ?? Date.now;
  let run = null;
  let barUp = false;
  /** @type {string | null} */
  let bannerShown = null;

  function begin(loc) {
    const e = loc.eliteDungeon;
    run = { loc, key: e.key, name: e.name, portalAt: 0, asked: false, askAt: 0, standing: false, seen: false, claimed: false, claimTries: 0, claimAt: 0, told: false, met: false, ringAt: 0, summonAt: 0, summons: new Set(), pending: 0 };
    if (loc.sifritArena) { run.met = true; deps.say(t('ed.arena', 'Sifrit the Forbidden One waits in her court.')); return; }   // her arena: nothing left to clear, she is the fight
    deps.say(t('ed.enter', 'An elite dungeon held by Cromwark\'s creatures. Defeat them to draw out its keeper.'));
  }

  function tally(foes, count) {
    let total = 0, dead = 0;
    for (let i = 0; i < count; i++) {
      const f = foes[i];
      if (!f?.entity?.edFoe || f.entity.edSummon || f.entity.allied) continue;
      total++;
      if (f.dead) dead++;
    }
    return { total, dead };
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
      deps.say(t('ed.stirs', 'The Forbidden One stirs. She answers another\'s call.'));
    } else if (res && !res.ok && res.error === 'ed-cleansed') {
      cleansed(r, 0);
    }
  }

  function cleansed(r, argents) {
    r.claimed = true;
    deps.won?.();   // in her arena, the rift home carries everyone out a while after
    deps.book()?.drop?.(r.key);
    if (r.loc) delete r.loc.eliteDungeon;
    setEliteDungeonInside(false);
    deps.say(argents > 0
      ? t('ed.cleansedArgents', 'Sifrit falls and {name} is cleansed. +{argents} Imperial Argents.', { name: r.name || t('ed.theDungeon', 'the dungeon'), argents })
      : t('ed.cleansed', 'Sifrit falls and {name} is cleansed.', { name: r.name || t('ed.theDungeon', 'the dungeon') }));
  }

  async function claim(r) {
    const door = deps.io?.();
    if (door) {
      const res = await eliteDungeonClear(door, r.key).catch(() => null);
      if (res?.ok && res.data?.cleansed) {
        if (run === r) cleansed(r, Number(res.data.argents) || 0);
        else deps.book()?.drop?.(r.key);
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
      const [lo, hi] = ED_SIFRIT_SUMMON_RING, a = Math.random() * Math.PI * 2, d = lo + Math.random() * (hi - lo);
      const at = [f.ai.feet[0] + Math.sin(a) * d, f.ai.feet[1], f.ai.feet[2] + Math.cos(a) * d];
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
          const { total, dead } = tally(foes, count ?? 0);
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

