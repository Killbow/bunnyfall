// @ts-check
// BUNNYFALL (2026-12-12, something big wakes): WHAT WOKE IN THE DEEP, on the page (net/mine/mineBig.js). The relay says
// when it wakes (`big:s:c:t`) and keeps it in the state until it dies; the page that holds the room's foes stands it
// (spawnFoeNear stands nothing on the others) with more health, off the leash, and every MINE_BIG.huntMs tells it where
// its player is, so it hunts. Every page hears its footsteps when it is near; the page that sees it die says so
// (`big` slain), and on `big:dead` every page with an account asks for its share (`big` take, a find receipt).
import { MINE_BIG, mineBigType } from '../../net/mine/mineBig.js';
import { t } from '../../ui/textManager.js';

export const MINE_BIG_TEXT = Object.freeze({
  woke: (/** @type {number} */ tier) => (tier >= 2
    ? t('mine.big.wokeAbyss', 'A roar rolls up out of the Abyss. Something big has woken, and it is coming for you.')
    : t('mine.big.wokeDeep', 'The rock shudders under a heavy tread. Something big has woken in the Deep, and it is coming for you.')),
  awake: () => t('mine.big.awake', 'Something big is awake down here, and hunting.'),
  steps: () => t('mine.big.steps', 'Heavy footsteps shake the floor nearby.'),
  dead: () => t('mine.big.dead', 'The thing from the deep is dead. The Society will want to hear about this.'),
});

/**
 * @param {{ ctx: any, layout: any, say: (x: string) => void, shake: (k: number) => void, send: (k: string, f?: any) => boolean,
 *   me: () => (string|null), sound?: (name: string) => void, now?: () => number }} deps
 */
export function createMineBigStand({ ctx, layout, say, shake, send, me, sound = () => {}, now = () => performance.now() }) {
  /** @type {any} */
  let big = null;
  /** @type {any} */
  let foe = null;
  let tried = false, told = false, slainSent = false, asked = false, gone = false;
  let huntAt = -Infinity, stepsAt = -Infinity;

  async function stand(/** @type {{ s: number, c: number, t: number }} */ b) {
    if (tried || gone) return;
    tried = true;
    const ch = layout?.sections?.[b.s]?.chambers?.[b.c];
    if (!ch) return;
    const at = ch.spawn ?? ch.c;
    let f = null;
    try { f = await ctx.spawnFoeNear?.(mineBigType(layout.mineId, layout.reset, b.t), [at[0], at[1], at[2]], 1, Math.max(2, (ch.spawnR ?? 4) - 1)); } catch { f = null; }
    if (!f || gone) return;
    const e = f.entity;
    if (e && Number.isFinite(e.maxHealth)) { e.maxHealth = Math.max(1, Math.round(e.maxHealth * MINE_BIG.hpK)); e.health = e.maxHealth; }
    foe = f;
  }
  const takeShare = () => { if (asked || !me()) return; asked = true; send('big', { a: 'take' }); };

  return {
    state(/** @type {any} */ st) {
      big = st?.big ?? null;
      if (!big) return;
      if (big.dead) { const who = me(); if (who && !big.took.includes(who)) takeShare(); return; }
      if (!told) { told = true; say(MINE_BIG_TEXT.awake()); }
      void stand(big);
    },
    heard(/** @type {string[]} */ ev) {
      for (const e of ev) {
        const w = /^big:(\d+):(\d+):(\d)$/.exec(e);
        if (w) { told = true; say(MINE_BIG_TEXT.woke(Number(w[3]))); shake(1.2); sound('collapse'); continue; }
        if (e === 'big:dead') { say(MINE_BIG_TEXT.dead()); sound('haul'); takeShare(); }
      }
    },
    frame(/** @type {number[]} */ feet) {
      if (!foe) return;
      if (foe.dead || !(foe.entity?.health > 0)) {
        if (!slainSent) { slainSent = true; send('big', { a: 'slain' }); }
        return;
      }
      const tNow = now();
      if (tNow - huntAt >= MINE_BIG.huntMs && foe.ai) {
        huntAt = tNow;
        foe.ai.detected = true;
        foe.ai.makeHostileToPlayer?.(undefined, feet);
      }
      const at = foe.ai?.feet;
      if (at && tNow - stepsAt >= MINE_BIG.stepsQuietMs) {
        const d = Math.hypot(at[0] - feet[0], at[2] - feet[2]);
        if (d <= MINE_BIG.stepsM && d > 6) { stepsAt = tNow; say(MINE_BIG_TEXT.steps()); shake(0.3); }
      }
    },
    /** The hunter, if this page stood it. */
    foe: () => foe,
    dispose() { gone = true; foe = null; },
  };
}
