// @ts-check
// The five borrowed shapes. A shape is the live bundle its spell left on the player (the bundle's spell index names
// it), so a save, the effect tiles and the end-early tile all work on it as on any spell. This file adds what the
// classic effects cannot: the stat and skill folds, the small bodies, the spider's ceiling crawl and bite, the rat's
// truce with rats, the bat's soft landing and the fish's need for water. Numbers: druidIds.js.
import { computeEntityMods } from '../../characters/entityMods.js';
import { SKILLS } from '../../characters/skills.js';
import { MOBILE_TYPES } from '../../characters/mobileTypes.js';
import { assignModBundle } from '../../magic/effects.js';
import { capsuleFits } from '../../player/parkour.js';
import { t } from '../../ui/textManager.js';
import { FORMS, FORM, DRUID_RECORDS, druidIndexOf, druidKindOfIndex, isFormKind } from './druidIds.js';
import { druidSay, druidFx } from './druidWorld.js';

const S = {
  /** @type {string | null} */ kind: null,
  cling: false, jumpWas: false, dryS: 0, growWait: false,
  /** @type {WeakSet<object>} */ ratsHit: new WeakSet(),
};
export const formNow = () => S.kind;
export const clinging = () => S.cling;

/** The live druid bundle entries of a kind on an entity. @param {any} entity @param {string} kind */
const liveEntries = (entity, kind) => (entity?.activeEffects ?? []).filter((/** @type {any} */ a) => !a.ended && a.bundleSpellIndex === druidIndexOf(kind));
/** Whether the entity carries a live bundle of this druid kind. @param {any} entity @param {string} kind */
export const druidActive = (entity, kind) => liveEntries(entity, kind).length > 0;
/** The shape the entity wears by its bundles (the newest wins), or null. @param {any} entity */
export function wornForm(entity) {
  let best = null, id = -Infinity;
  for (const a of entity?.activeEffects ?? []) {
    if (a.ended) continue;
    const k = druidKindOfIndex(a.bundleSpellIndex);
    if (k && isFormKind(k) && (a.bundleId ?? 0) > id) { best = k; id = a.bundleId ?? 0; }
  }
  return best;
}

/** Ends a druid bundle early. @param {any} entity @param {string} kind */
export function endDruidBundle(entity, kind) {
  if (!entity?.activeEffects) return false;
  const before = entity.activeEffects.length;
  entity.activeEffects = entity.activeEffects.filter((/** @type {any} */ a) => a.bundleSpellIndex !== druidIndexOf(kind));
  return entity.activeEffects.length !== before;
}
/** A new shape gives back the others. @param {any} entity @param {string} keep */
export function endOtherForms(entity, keep) { for (const k of FORMS) if (k !== keep) endDruidBundle(entity, k); }

/** What the shape adds to stats and skills (characters/entityMods.js registerEntityFold). @param {string | null} kind */
export function formMods(kind) {
  if (kind === 'bear') return { stats: { strength: FORM.bear.strength, endurance: FORM.bear.endurance } };
  if (kind === 'spider') return { stats: { speed: FORM.spider.speed }, skills: { [SKILLS.Climbing]: FORM.spider.climbing } };
  if (kind === 'rat') return { skills: { [SKILLS.Stealth]: FORM.rat.stealth } };
  if (kind === 'fish') return { stats: { speed: FORM.fish.speed }, skills: { [SKILLS.Swimming]: FORM.fish.swimming } };
  return null;
}
/** @param {string | null} kind */
export const formScale = (kind) => (kind === 'rat' ? FORM.rat.scale : kind === 'spider' ? FORM.spider.scale : 1);

export const FORM_TEXT = Object.freeze({
  took: (/** @type {string} */ kind) => ({
    bear: () => t('druid.took.bear', 'You take the shape of a bear.'),
    spider: () => t('druid.took.spider', 'You take the shape of a spider.'),
    rat: () => t('druid.took.rat', 'You take the shape of a rat.'),
    bat: () => t('druid.took.bat', 'You take the shape of a bat.'),
    fish: () => t('druid.took.fish', 'You take the shape of a fish.'),
  })[kind]?.() ?? '',
  back: () => t('druid.back', 'You give the skin back and stand as yourself again.'),
  dry: () => t('druid.fish.dry', 'The fish shape needs water. Cast it while you swim.'),
  stranded: () => t('druid.fish.stranded', 'Out of the water, the fish shape slips away.'),
  cling: () => t('druid.spider.cling', 'You cling to the ceiling. Jump to drop.'),
});

/** A shape began or ended: refold the stats and say so. @param {any} entity @param {string | null} was @param {string | null} now */
function changed(entity, was, now) {
  S.kind = now;
  S.dryS = 0;
  try { computeEntityMods(entity); } catch { }
  if (now) { druidSay(FORM_TEXT.took(now)); return; }
  if (was) druidSay(FORM_TEXT.back());
}

const sin = Math.sin, cos = Math.cos;
const headroom = (/** @type {any} */ m, /** @type {number} */ reach) => {
  const head = [m.pos[0], m.pos[1] + m.height - 0.05, m.pos[2]];
  try { const d = m.collider?.raycast?.(head, [0, 1, 0], reach); return Number.isFinite(d) ? d : null; } catch { return null; }
};

function letGo(/** @type {any} */ m) {
  if (!S.cling) return;
  S.cling = false;
  m.falling = true; m.jumping = true; m.grounded = false; m.velY = 0; m.fallStart = m.pos[1];
}

// The spider's ceiling crawl: Jump with a ceiling close over the head (from a wall climb or a jump) takes hold; the body
// then keeps to the ceiling and moves with the keys until Jump, the floor, or the end of the ceiling.
function ceilingStep(/** @type {any} */ m, /** @type {number} */ dt, /** @type {any} */ input, /** @type {number} */ yaw) {
  const jumpFresh = !!input.jump && !S.jumpWas;
  S.jumpWas = !!input.jump;
  if (S.kind !== 'spider' || !m.collider) { letGo(m); return false; }
  if (!S.cling) {
    const up = !m.grounded || m.climb?.isClimbing;
    const roof = up ? headroom(m, FORM.spider.ceilingReach) : null;
    if (roof == null || !(jumpFresh || (m.velY ?? 0) > 0.5)) return false;
    S.cling = true;
    m.climb?.stop?.();
    druidSay(FORM_TEXT.cling());
    return true;
  }
  if (jumpFresh || m.paralyzed) { letGo(m); return false; }
  const f = input.forward || 0, s = input.strafe || 0;
  const k = FORM.spider.crawl * dt * (f && s ? Math.SQRT1_2 : 1);
  const dx = (sin(yaw) * f + cos(yaw) * s) * k, dz = (cos(yaw) * f - sin(yaw) * s) * k;
  const roof = headroom(m, 0.5);
  const lift = roof == null ? 0 : Math.max(0, roof - 0.02);
  const r = m.collider.move(m.pos, dx, lift, dz, m.height, false);
  if (r?.grounded || headroom(m, 0.35) == null) { letGo(m); return false; }
  m.velY = 0; m._airVelX = 0; m._airVelZ = 0;
  m.falling = false; m.jumping = true; m.grounded = false; m.standing = false; m.fallStart = m.pos[1];
  m.moveSpeed = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
  return true;
}

// Small shapes shrink the body; growing back waits for headroom, as the shrink potion does. Another toy may hold the
// body small too (systems/gadgets/), so only this shape's own change of size is written.
function sizeStep(/** @type {any} */ m, /** @type {() => boolean} */ otherSmall) {
  const want = formScale(S.kind);
  if (want < 1) { m.bodyScale = Math.min(want, Number.isFinite(m.bodyScale) && m.bodyScale > 0 ? m.bodyScale : 1); S.growWait = true; return; }
  if (!S.growWait) return;
  if (otherSmall()) { S.growWait = false; return; }
  if (m.collider?.penetrationAt && !capsuleFits(m.collider, m.pos, 1.8)) return;
  S.growWait = false;
  m.bodyScale = 1;
}

/**
 * The shapes' step, ahead of the motor. Returns true only while the spider crawls a ceiling.
 * @param {any} entity @param {any} m @param {number} dt @param {any} input @param {number} yaw @param {{ otherSmall: () => boolean }} ctx
 */
export function formStep(entity, m, dt, input, yaw, ctx) {
  const now = wornForm(entity);
  if (now !== S.kind) {
    const was = S.kind;
    if (was === 'bat' && now !== 'bat' && !m.grounded) assignModBundle(entity, { name: DRUID_RECORDS.bat.name, kind: 'slowfall', rounds: FORM.bat.fallRounds });
    if (was === 'spider') letGo(m);
    changed(entity, was, now);
    if (now) druidFx('seal-burst', m.pos, { ground: m.pos[1], r: 1.6, material: 'leaf' });
  }
  if (S.kind === 'fish') {
    S.dryS = m.swimming || m.isPlayerSwimming ? 0 : S.dryS + dt;
    if (S.dryS > 2) { druidSay(FORM_TEXT.stranded()); endDruidBundle(entity, 'fish'); }
  }
  sizeStep(m, ctx.otherSmall);
  return ceilingStep(m, dt, input, yaw);
}

/** A rat leaves the player alone while the player wears the rat shape, unless the player struck that rat. @param {any} self */
export function ratSpares(self) {
  if (S.kind !== 'rat' || !self?.entity || self.companion != null) return false;
  return self.entity.mobileType === MOBILE_TYPES.Rat && !S.ratsHit.has(self.entity);
}
/** The player struck something: a struck rat remembers it. @param {any} target */
export function noteStruck(target) { if (target && typeof target === 'object') S.ratsHit.add(target); }

/** Death or a new character: every shape ends with the body. @param {any} m */
export function resetForms(m) {
  if (m) { letGo(m); if (S.growWait) m.bodyScale = 1; }
  S.kind = null; S.cling = false; S.growWait = false; S.dryS = 0;
}
