// @ts-check
// BUNNYFALL (2026-12-12, mine situations): A STOOD CAVERN'S SITUATION on the page (net/mine/mineSituations.js) - the
// old Society drill (mended with planks, then running), the geode's glint, the survey post, and the rival prospectors'
// camp. One press target (`mine:sit`); the relay judges every press (`sit` word) and signs a share as a find receipt,
// which the mine client claims (mineClient.js haul).
import { mineSituationSpot, mineChartHalls, MINE_SIT, MINE_FIND_PAY } from '../../net/mine/mineSituations.js';
import { trs } from '../../world/mat4.js';
import { t } from '../../ui/textManager.js';
import { RAY_DISTANCE, DEFAULT_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { createMineSurveyor, MINE_SURVEYOR_TEXT } from './mineSurveyor.js';

export const SIT_KEY = 'mine:sit';
const NEAR_TELL_M = 9, NEAR_Y_M = 4;
const GLINT = Object.freeze([0.45, 0.85, 1]), HUM = Object.freeze([1, 0.7, 0.35]);

export const MINE_SIT_TEXT = Object.freeze({
  drill: () => t('mine.sit.drill', 'Old Society drill'),
  drillBroken: (/** @type {number} */ n, /** @type {number} */ of) => t('mine.sit.drillBroken', 'Broken: {n} of {of} planks to mend it', { n, of }),
  drillRunning: (/** @type {number} */ s) => t('mine.sit.drillRunning', 'Running: {s} s left. Hold the hall!', { s }),
  drillDone: () => t('mine.sit.drillDone', 'Finished: take your share'),
  drillTold: () => t('mine.sit.drillTold', 'An old Society drill stands here, broken. A few planks might get it going again.'),
  fixed: (/** @type {number} */ n, /** @type {number} */ of) => t('mine.sit.fixed', 'You work a plank into the old drill ({n} of {of}).', { n, of }),
  run: () => t('mine.sit.run', 'The old drill roars to life! Everything down here will have heard that.'),
  geode: () => t('mine.sit.geode', 'Glinting geode'),
  geodeTold: () => t('mine.sit.geodeTold', 'Something glints in the rock here.'),
  post: () => t('mine.sit.post', 'Society survey post'),
  postLeft: (/** @type {number} */ n) => t('mine.sit.postLeft', '{n} halls still to chart', { n }),
  postReady: () => t('mine.sit.postReady', 'Every hall charted: sign the survey'),
  postTold: () => t('mine.sit.postTold', 'A Society survey post: chart every hall of this cavern and sign it for a reward.'),
  rivals: () => t('mine.sit.rivals', 'Rival prospectors! They are not sharing this hall.'),
  took: () => t('mine.sit.took', 'You have already had your share here.'),
  share: () => t('mine.sit.share', 'Take your share'),
  noPlanks: () => t('mine.sit.noPlanks', 'You need a plank to mend the drill.'),
  guest: () => t('mine.sit.guest', 'Only a character with an account can take a share.'),
  refused: (/** @type {string} */ e) => ({
    running: t('mine.sit.stillRunning', 'The drill is still running.'),
    unmended: t('mine.sit.notMended', 'The drill has to be mended first.'),
    uncharted: t('mine.sit.uncharted', 'Not every hall has been charted yet.'),
    took: t('mine.sit.took', 'You have already had your share here.'),
    mended: t('mine.sit.mended', 'The drill is already mended.'),
    led: MINE_SURVEYOR_TEXT.led(),
    lost: MINE_SURVEYOR_TEXT.lost(),
    away: t('mine.sit.away', 'The surveyor has to be brought home first.'),
  })[e] ?? null,
});

/**
 * @param {{ ctx: any, layout: any, say: (x: string) => void, send: (k: string, f?: any) => boolean,
 *   plank: () => Promise<boolean>, me: () => (string|null), sound?: (name: string) => void, meshes?: () => any,
 *   foes?: ((s: number, c: number, n: number) => void) | null, nowS?: () => number, renderer?: any, art?: any, surveyorOk?: () => boolean }} deps
 */
export function createMineSituationStand({ ctx, layout, say, send, plank, me, sound = () => {}, meshes = () => null, foes = null, nowS = () => Date.now() / 1000, renderer = null, art = null, surveyorOk = () => true }) {
  const spot = mineSituationSpot(layout);
  if (!spot || (spot.kind === 'surveyor' && !surveyorOk())) return null;
  const chart = mineChartHalls(layout);
  /** @type {any} */
  let st = null;
  let told = false, busy = false, spin = 0;
  const draws = [];
  const settle = (/** @type {number[]} */ at) => {
    const d = ctx.collider?.raycast?.([at[0], at[1] + 2, at[2]], [0, -1, 0], 6);
    return Number.isFinite(d) ? [at[0], at[1] + 2 - d, at[2]] : at.slice();
  };
  const at = settle(spot.at);
  /** @type {any} */
  let shaft = null;
  const m = spot.kind === 'rivals' ? null : meshes();
  if (m) {
    const put = (/** @type {any} */ gpu, /** @type {any} */ mat, shadow = true) => { const d = { gpu, object: { matrix: mat }, hidden: false, noShadow: !shadow, texRemap: null }; draws.push(d); ctx.dynamicDraws?.push(d); return d; };
    if (spot.kind === 'societyDrill') { put(m.frame, trs(at[0], at[1], at[2], 0, 23, 0)); shaft = put(m.shaft, trs(at[0], at[1] + 0.5, at[2], 0, 0, 0), false); }
    if (spot.kind === 'charting') put(m.post, trs(at[0], at[1], at[2], 0, 0, 0));
  }
  // the rival prospectors' camp: their takings, laid once a reset on the page (as an orc camp's chest)
  if (spot.kind === 'rivals' && typeof ctx.layRemains === 'function' && typeof ctx.rollLootPile === 'function') {
    const items = [...(ctx.rollLootPile() ?? []), ...(ctx.rollLootPile() ?? [])];
    if (items.length) ctx.layRemains(items, at, null, `mine:sit:${layout.mineId}:${layout.reset}`);
  }
  // BUNNYFALL (2026-12-12, surveyor escort): the trapped surveyor, behind the cave-in at the spot (mineSurveyor.js)
  const surveyor = spot.kind === 'surveyor' ? createMineSurveyor({ ctx, renderer, art, layout, spot, at, say, send, me, sound, nowS }) : null;
  let lastS = nowS();
  const sit = () => st?.sit ?? { fix: 0, until: 0, took: [] };
  const mine = () => { const who = me(); return !!who && sit().took.includes(who); };
  const charted = () => chart.filter((h) => !(st?.reached ?? []).includes(h)).length;

  return {
    spot,
    state(/** @type {any} */ s) { st = s; surveyor?.state(s); },
    heard(/** @type {string[]} */ ev) {
      surveyor?.heard(ev);
      for (const e of ev) {
        const r = /^rivals:(\d+):(\d+):(\d+)$/.exec(e);
        if (r) { say(MINE_SIT_TEXT.rivals()); sound('wave'); foes?.(Number(r[1]), Number(r[2]), Number(r[3])); continue; }
        const f = /^sit:fix:(\d+)$/.exec(e);
        if (f) { sound('shore'); continue; }
        if (e === 'sit:run') { say(MINE_SIT_TEXT.run()); sound('drillStart'); }
      }
    },
    frame(/** @type {number[]} */ f) {
      const tS = nowS(), dt = Math.min(0.25, Math.max(0, tS - lastS));
      lastS = tS;
      surveyor?.frame(f, dt);
      if (shaft && sit().until > nowS()) { spin += 0.2; shaft.object.matrix = trs(at[0], at[1] + 0.5, at[2], 0, (spin * 180) / Math.PI, 0); }
      if (told || spot.kind === 'rivals' || Math.abs(f[1] - at[1]) > NEAR_Y_M || Math.hypot(f[0] - at[0], f[2] - at[2]) > NEAR_TELL_M) return;
      told = true;
      say(spot.kind === 'societyDrill' ? MINE_SIT_TEXT.drillTold() : spot.kind === 'geode' ? MINE_SIT_TEXT.geodeTold() : spot.kind === 'surveyor' ? MINE_SURVEYOR_TEXT.told() : MINE_SIT_TEXT.postTold());
    },
    targets() {
      if (spot.kind === 'rivals') return [];
      return [{ key: SIT_KEY, aabb: { min: [at[0] - 0.8, at[1], at[2] - 0.8], max: [at[0] + 0.8, at[1] + 2, at[2] + 0.8] }, distance: RAY_DISTANCE, reach: DEFAULT_ACTIVATION_DISTANCE }];
    },
    name() {
      const s = sit(), now = nowS();
      if (spot.kind === 'societyDrill') {
        const sub = s.fix < MINE_SIT.fixes ? MINE_SIT_TEXT.drillBroken(s.fix, MINE_SIT.fixes) : s.until > now ? MINE_SIT_TEXT.drillRunning(Math.ceil(s.until - now)) : mine() ? MINE_SIT_TEXT.took() : MINE_SIT_TEXT.drillDone();
        return { title: MINE_SIT_TEXT.drill(), subs: [sub] };
      }
      if (surveyor) return { title: MINE_SURVEYOR_TEXT.name(), subs: [surveyor.sub(mine())] };
      if (spot.kind === 'geode') return { title: MINE_SIT_TEXT.geode(), subs: [mine() ? MINE_SIT_TEXT.took() : MINE_SIT_TEXT.share()] };
      const left = charted();
      return { title: MINE_SIT_TEXT.post(), subs: [mine() ? MINE_SIT_TEXT.took() : left > 0 ? MINE_SIT_TEXT.postLeft(left) : MINE_SIT_TEXT.postReady()] };
    },
    async press() {
      if (busy || spot.kind === 'rivals') return;
      const s = sit();
      if (surveyor) {
        const want = surveyor.want();
        if (want === 'fix') {
          busy = true;
          try {
            if (!(await plank())) { say(MINE_SURVEYOR_TEXT.noPlanks()); return; }
            if (send('sit', { a: 'fix' })) say(MINE_SURVEYOR_TEXT.shored(s.fix + 1, MINE_SIT.fixes));
          } finally { busy = false; }
          return;
        }
        if (want === 'led') { say(MINE_SURVEYOR_TEXT.led()); return; }
        if (want === 'lead') { if (!me()) { say(MINE_SIT_TEXT.guest()); return; } if (send('sit', { a: 'lead' })) say(MINE_SURVEYOR_TEXT.lead()); return; }
        if (want !== 'take') return;
      }
      if (spot.kind === 'societyDrill' && s.fix < MINE_SIT.fixes) {
        busy = true;
        try {
          if (!(await plank())) { say(MINE_SIT_TEXT.noPlanks()); return; }
          if (send('sit', { a: 'fix' })) say(MINE_SIT_TEXT.fixed(s.fix + 1, MINE_SIT.fixes));
        } finally { busy = false; }
        return;
      }
      if (!me()) { say(MINE_SIT_TEXT.guest()); return; }
      if (mine()) { say(MINE_SIT_TEXT.took()); return; }
      // a running drill is answered here: the relay would only refuse the share
      if (spot.kind === 'societyDrill' && s.until > nowS()) { say(/** @type {string} */ (MINE_SIT_TEXT.refused('running'))); return; }
      send('sit', { a: 'take' });
    },
    /** The glint over a geode, the drill's work-light while it runs. */
    lights(/** @type {number[]} */ eye) {
      if (Math.hypot(at[0] - eye[0], at[2] - eye[2]) > 30) return [];
      if (spot.kind === 'geode' && !mine()) return [{ x: at[0], y: at[1] + 0.8, z: at[2], range: 4, color: GLINT }];
      if (spot.kind === 'societyDrill' && sit().until > nowS()) return [{ x: at[0], y: at[1] + 1.5, z: at[2], range: 7, color: HUM }];
      return [];
    },
    /** The surveyor, when this cavern has one. */
    surveyor: () => surveyor,
    dispose() { surveyor?.dispose(); for (const d of draws) { const i = ctx.dynamicDraws?.indexOf(d) ?? -1; if (i >= 0) ctx.dynamicDraws.splice(i, 1); } },
  };
}

/** What a find's share pays, said when the claim lands. */
export const mineFindPaid = (/** @type {any} */ data, /** @type {(ore: string) => string} */ oreName) => {
  const parts = [];
  if (data.paid > 0 && data.ore) parts.push(`${data.paid} ${oreName(data.ore)}`);
  if (data.seals > 0) parts.push(t('mine.sit.seals', '{n} Survey Seals', { n: data.seals }));
  if (data.xp > 0) parts.push(t('mine.sit.xp', '{n} mining XP', { n: data.xp }));
  if (data.mech > 0) parts.push(t('mine.sit.mech', 'a mech part'));
  return t('mine.sit.paid', 'Your share: {what}.', { what: parts.join(', ') });
};
export { MINE_FIND_PAY };
