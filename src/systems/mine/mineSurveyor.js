// @ts-check
// BUNNYFALL (2026-12-12, surveyor escort): THE TRAPPED SURVEYOR, on the page (net/mine/mineSituations.js `surveyor`).
// The relay keeps who leads them (`sit.lead`, renewed by that page every MINE_SURVEYOR.renewS) and whether they got
// home or fell; the leader's page walks them along the trail its player leaves (so a cavern's walls never catch them;
// a rope or a fall in the trail is a step they take in one), hurts them while a hostile creature is at their side, and
// says `home` near the mouth or `lost` when they fall. Other pages show them waiting at the cave-in until someone leads
// them, and not at all while they walk with someone else.
import { MINE_SIT, MINE_SURVEYOR } from '../../net/mine/mineSituations.js';
import { MOBILE_TYPES } from '../../characters/mobileTypes.js';
import { ENEMY_BASICS } from '../../characters/enemyBasics.js';
import { mobileBillboardSize } from '../../world/rmbFlats.js';
import { t } from '../../ui/textManager.js';

/** Their pace, how far behind the leader they keep, the trail's step, a step long enough to be a rope or a fall, their
 *  health, what a creature at their side takes from it each second and how near counts as at their side. */
export const SURVEYOR_WALK = Object.freeze({ speed: 3.4, gap: 2.5, crumb: 0.5, jump: 4, hp: 100, hurtPerS: 10, hurtR: 2.2, mobile: MOBILE_TYPES.Healer });

export const MINE_SURVEYOR_TEXT = Object.freeze({
  name: () => t('mine.surveyor.name', 'Society surveyor'),
  buried: (/** @type {number} */ n, /** @type {number} */ of) => t('mine.surveyor.buried', 'Trapped: {n} of {of} planks to shore the cave-in', { n, of }),
  free: () => t('mine.surveyor.free', 'Lead them out'),
  following: () => t('mine.surveyor.following', 'Following you to the mouth'),
  told: () => t('mine.surveyor.told', 'A voice behind the rubble: "Help! I am with the Society - the roof came down on me!"'),
  freed: () => t('mine.surveyor.freed', 'The cave-in is shored. The surveyor crawls out, shaken: "Get me out of here and the Society will pay you."'),
  shored: (/** @type {number} */ n, /** @type {number} */ of) => t('mine.surveyor.shored', 'You wedge a plank into the cave-in ({n} of {of}).', { n, of }),
  lead: () => t('mine.surveyor.lead', '"Lead the way. I will stay right behind you."'),
  led: () => t('mine.surveyor.led', 'The surveyor is already following someone else.'),
  hurt: () => t('mine.surveyor.hurt', 'The surveyor cries out - something is on them!'),
  home: () => t('mine.surveyor.home', 'The surveyor stumbles out into the daylight. The Society owes everyone here a share.'),
  lost: () => t('mine.surveyor.lost', 'The surveyor has fallen. There will be no reward this time.'),
  noPlanks: () => t('mine.surveyor.noPlanks', 'You need a plank to shore the cave-in.'),
});

/**
 * The trail a leader leaves and the surveyor walks: `lay` each frame with the leader's feet, `walk` to move them.
 * @param {number[]} from where they start
 */
export function createSurveyorTrail(from) {
  const at = from.slice();
  /** @type {Array<{ p: number[], jump: boolean }>} */
  const trail = [];
  /** @type {number[]|null} */
  let last = null;
  return {
    at: () => at,
    lay(/** @type {number[]} */ feet) {
      if (!last) { last = feet.slice(); trail.push({ p: feet.slice(), jump: Math.hypot(feet[0] - at[0], feet[1] - at[1], feet[2] - at[2]) > SURVEYOR_WALK.jump }); return; }
      const d = Math.hypot(feet[0] - last[0], feet[1] - last[1], feet[2] - last[2]);
      if (d < SURVEYOR_WALK.crumb) return;
      trail.push({ p: feet.slice(), jump: d > SURVEYOR_WALK.jump });
      last = feet.slice();
    },
    /** One frame's walk towards `leader`; returns whether they moved. */
    walk(/** @type {number[]} */ leader, /** @type {number} */ dt) {
      if (Math.hypot(leader[0] - at[0], leader[2] - at[2]) <= SURVEYOR_WALK.gap && Math.abs(leader[1] - at[1]) < 2) return false;
      let left = SURVEYOR_WALK.speed * dt, moved = false;
      while (left > 0 && trail.length) {
        const n = trail[0];
        if (n.jump) { at[0] = n.p[0]; at[1] = n.p[1]; at[2] = n.p[2]; trail.shift(); moved = true; continue; }
        const dx = n.p[0] - at[0], dy = n.p[1] - at[1], dz = n.p[2] - at[2], d = Math.hypot(dx, dy, dz);
        if (d <= left) { at[0] = n.p[0]; at[1] = n.p[1]; at[2] = n.p[2]; trail.shift(); left -= d; moved = true; continue; }
        at[0] += (dx / d) * left; at[1] += (dy / d) * left; at[2] += (dz / d) * left; left = 0; moved = true;
      }
      return moved;
    },
    size: () => trail.length,
  };
}

/**
 * @param {{ ctx: any, renderer?: any, art?: { getTexture?: any, uploadRecordFrame?: any } | null, layout: any, spot: any, at: number[],
 *   say: (x: string) => void, send: (k: string, f?: any) => boolean, me: () => (string|null), sound?: (n: string) => void,
 *   nowS?: () => number }} deps
 */
export function createMineSurveyor({ ctx, renderer = null, art = null, layout, spot, at, say, send, me, sound = () => {}, nowS = () => Date.now() / 1000 }) {
  /** @type {any} */
  let sit = { fix: 0, until: 0, took: [] };
  /** @type {ReturnType<typeof createSurveyorTrail>|null} */
  let trail = null;
  let asked = false, hp = SURVEYOR_WALK.hp, renewAt = 0, hurtSaidAt = -Infinity, sentEnd = false, walkT = 0, gone = false;
  /** @type {any} */
  let batch = null, tex = null, loading = false;
  const archive = ENEMY_BASICS[SURVEYOR_WALK.mobile]?.maleTexture ?? null;
  const mouth = layout.mouth?.at ?? [0, 0, 0];

  const leading = () => { const who = me(); return !!who && sit.lead === who && !sit.home && !sit.lost; };
  const stale = () => !sit.lead || nowS() - (sit.leadAt ?? 0) >= MINE_SURVEYOR.staleS;
  /** Where they stand on this page, or null when not shown here. */
  const shownAt = () => (sit.home || sit.lost ? null : leading() && trail ? trail.at() : sit.lead && !stale() ? null : at);

  const drop = () => {
    if (!batch) return;
    const list = ctx.billboardBatches, i = list?.indexOf(batch) ?? -1;
    if (i >= 0) list.splice(i, 1);
    renderer?.destroyBillboardBatch?.(batch);
    batch = null;
  };
  function draw(/** @type {number[]|null} */ p, /** @type {boolean} */ moving) {
    if (!p) { drop(); return; }
    if (gone || !renderer?.createBillboardBatch || !archive || !art?.getTexture) return;
    if (!tex && !loading) { loading = true; Promise.resolve(art.getTexture(archive)).then((x) => { tex = x ?? null; }, () => { tex = null; }); }
    if (!tex) return;
    const frames = tex.getFrameCount?.(0) ?? 1, frame = moving ? Math.floor(walkT * 6) % Math.max(1, frames) : 0, rkey = `0#${frame}`;
    if (!renderer.textures?.has?.(`${archive}_${rkey}`)) art.uploadRecordFrame?.(archive, 0, frame);
    const sz = mobileBillboardSize(tex, 0);
    if (!batch) {
      batch = renderer.createBillboardBatch(archive, rkey, { w: sz.w, h: sz.h }, [[0, 0, 0]]);
      if (!batch) return;
      batch.origin = [0, 0, 0];
      ctx.billboardBatches?.push(batch);
    }
    batch.record = rkey;
    batch.origin[0] = p[0]; batch.origin[1] = p[1]; batch.origin[2] = p[2];
  }

  return {
    state(/** @type {any} */ s) {
      const was = sit;
      sit = s?.sit ?? { fix: 0, until: 0, took: [] };
      if (leading() && !trail) { trail = createSurveyorTrail(at); hp = SURVEYOR_WALK.hp; sentEnd = false; renewAt = nowS() + MINE_SURVEYOR.renewS; }
      if (!leading()) trail = null;
      if (!was.home && sit.home) { say(MINE_SURVEYOR_TEXT.home()); sound('haul'); }
      // home: every page with an account asks its share once, wherever its player is
      const who = me();
      if (sit.home && who && !sit.took.includes(who) && !asked) { asked = true; send('sit', { a: 'take' }); }
      if (!was.lost && sit.lost) say(MINE_SURVEYOR_TEXT.lost());
    },
    heard(/** @type {string[]} */ ev) {
      for (const e of ev) {
        if (e === 'sit:free') { say(MINE_SURVEYOR_TEXT.freed()); sound('collapse'); }
      }
    },
    /** @param {number[]} feet @param {number} dt seconds */
    frame(feet, dt) {
      if (leading() && trail) {
        trail.lay(feet);
        const moving = trail.walk(feet, dt);
        if (moving) walkT += dt;
        const p = trail.at();
        // a hostile creature at their side wears them down
        const near = (ctx.foes ?? []).some((/** @type {any} */ f) => !f.dead && f.ai?.feet && (f.ai.isHostile ?? true) && f.entity?.team !== 'PlayerAlly'
          && Math.hypot(f.ai.feet[0] - p[0], f.ai.feet[2] - p[2]) <= SURVEYOR_WALK.hurtR && Math.abs(f.ai.feet[1] - p[1]) < 2.5);
        if (near) {
          hp -= SURVEYOR_WALK.hurtPerS * dt;
          if (nowS() - hurtSaidAt > 8) { hurtSaidAt = nowS(); say(MINE_SURVEYOR_TEXT.hurt()); }
        }
        if (!sentEnd && hp <= 0) { sentEnd = true; send('sit', { a: 'lost' }); }
        else if (!sentEnd && Math.hypot(p[0] - mouth[0], p[2] - mouth[2]) <= MINE_SURVEYOR.homeM && Math.abs(p[1] - mouth[1]) < 6) { sentEnd = true; send('sit', { a: 'home' }); }
        if (!sentEnd && nowS() >= renewAt) { renewAt = nowS() + MINE_SURVEYOR.renewS; send('sit', { a: 'lead' }); }
        draw(p, moving);
        return;
      }
      draw(shownAt(), false);
    },
    /** The press target's sub-line. */
    sub(/** @type {boolean} */ mine) {
      if (sit.fix < MINE_SIT.fixes) return MINE_SURVEYOR_TEXT.buried(sit.fix, MINE_SIT.fixes);
      if (sit.home) return mine ? t('mine.sit.took', 'You have already had your share here.') : t('mine.sit.share', 'Take your share');
      if (sit.lost) return MINE_SURVEYOR_TEXT.lost();
      if (leading()) return MINE_SURVEYOR_TEXT.following();
      return sit.lead && !stale() ? MINE_SURVEYOR_TEXT.led() : MINE_SURVEYOR_TEXT.free();
    },
    /** What a press at the cave-in asks for: a plank, the lead, a share, or nothing. */
    want: () => (sit.fix < MINE_SIT.fixes ? 'fix' : sit.home ? 'take' : sit.lost || leading() ? null : sit.lead && !stale() ? 'led' : 'lead'),
    /** Their health on the leader's page (for tests and the HUD line). */
    hp: () => hp,
    at: shownAt,
    dispose() {
      gone = true;
      drop();
    },
  };
}
