// @ts-check
// The play side of The Borrowed Skins: reading the book teaches the kit, each released druid spell does its part
// (druidForms.js, druidZones.js, druidFlower.js), Barkskin softens and returns blows, the spider bites, and peers see
// the animal a player wears. Installed once from scenes/shared.js. Card: tools/codex/cards/druids.md.
import { playerEntity, registerPlayerDamageMod, setDeathListener } from '../../characters/playerEntity.js';
import { registerPlayerStrikeListener, registerPlayerStruckListener } from '../../combat/formulas.js';
import { registerEntityFold } from '../../characters/entityMods.js';
import { registerLocalPlayerSpare } from '../../characters/enemyTargets.js';
import { registerClimbingSure } from '../../player/climbing.js';
import { setStepOverride } from '../../player/stepOverride.js';
import { playerDoor } from '../../player/playerDoor.js';
import { registerPlayerCastListener } from '../../magic/playerCasts.js';
import { assignModBundle, isImmuneToParalysis, isMarkedFoe } from '../../magic/effects.js';
import { registerSpellLandedListener } from '../../magic/spellPower.js';
import { abilityMayStrike } from '../../combat/abilities/previewHits.js';
import { registerBookReadListener } from '../../items/bookRead.js';
import { spellRecordOfIndex } from '../../items/loot.js';
import { registerModSaveData } from '../../saves/modSaveData.js';
import { worldMinutes } from '../../world/worldTick.js';
import { shrunk } from '../gadgets/gadgetMotion.js';
import { t } from '../../ui/textManager.js';
import { DRUID_BOOK_ID, DRUID_RECORDS, BARK, ENTANGLE, FORM, FORMS, ART, druidIndexOf, formCode, formOfCode, isFormKind } from './druidIds.js';
import { druidKindOf, knownDruidKinds, teachDruidKit } from './druidSpells.js';
import { formStep, formNow, formMods, endDruidBundle, endOtherForms, druidActive, ratSpares, noteStruck, resetForms } from './druidForms.js';
import { bloomAt, zonesStep } from './druidZones.js';
import { growFlower, flowerStep, flowerSeesFire, flowerOut, flowerSave, flowerRestore } from './druidFlower.js';
import { DW, druidWorldStep, druidSay, druidFlat } from './druidWorld.js';
import { installDruidArt } from './druidArt.js';

const R = { /** @type {any} */ m: null, yaw: 0, bearPool: 0, bearRegenS: 0 };
const FIRE = 0;

export const DRUID_TEXT = Object.freeze({
  learned: (/** @type {number} */ n) => t('druid.book.learned', 'The words stay with you. {n} druid spells are now in your spellbook.', { n }),
  known: () => t('druid.book.known', 'You already know every working in this book.'),
});

/**
 * Keeps a live entry under the druid spell's index. A classic slot whose effect is already running (Free Action from
 * Spore Bloom, a stock Levitate) renews that entry instead of starting one, and the shape would then go unseen, so a
 * marker entry with the spell's own length stands in. @param {any} entity @param {string} kind @param {any} spell
 */
function holdDruidEntry(entity, kind, spell) {
  if (druidActive(entity, kind)) return;
  const e = spell?.effects?.[0];
  if (!e) return;
  const per = Math.max(1, e.durationPerLevel | 0);
  const rounds = (e.durationBase | 0) + (e.durationMod | 0) * Math.max(1, Math.floor(Math.max(1, entity.level ?? 1) / per));
  if (!(rounds > 0)) return;
  const name = DRUID_RECORDS[/** @type {keyof typeof DRUID_RECORDS} */ (kind)]?.name ?? kind;
  const entry = assignModBundle(entity, { name, kind: 'druidMark', rounds });
  entry.bundleSpellIndex = druidIndexOf(kind);
  entry.bundleIcon = DRUID_RECORDS[/** @type {keyof typeof DRUID_RECORDS} */ (kind)]?.icon ?? 0;
}

/** The release of a druid spell (after its classic effects landed). @param {any} entity @param {any} spell @param {number} cost */
function onCast(entity, spell, cost) {
  if (entity !== playerEntity) return;
  if (spell?.element === FIRE && flowerOut()) flowerSeesFire();
  const kind = druidKindOf(spell);
  if (!kind) return;
  const m = R.m;
  if (isFormKind(kind)) {
    if (kind === 'fish' && !(m?.swimming || m?.isPlayerSwimming)) {
      endDruidBundle(entity, 'fish');
      if (cost > 0) entity.magicka = Math.min(entity.maxMagicka ?? Infinity, (entity.magicka ?? 0) + cost);
      druidSay(t('druid.fish.dry', 'The fish shape needs water. Cast it while you swim.'));
      return;
    }
    endOtherForms(entity, kind);
    holdDruidEntry(entity, kind, spell);
    if (kind === 'bear') { R.bearPool = FORM.bear.pool.base + FORM.bear.pool.perLevel * Math.max(1, entity.level ?? 1); R.bearRegenS = 0; }
    return;
  }
  if (kind === 'bark') holdDruidEntry(entity, kind, spell);
  const feet = playerDoor()?.feet?.() ?? m?.pos ?? null;
  if (kind === 'spores' && feet) bloomAt(feet, entity.level ?? 1);
  else if (kind === 'commune' && feet) growFlower(feet, playerDoor()?.lookDirection?.() ?? null);
}

/** A stock spell she teaches, by its SPELLS.STD index: its name, or null when known or missing. @param {number} index */
function teachStock(index) {
  const rec = spellRecordOfIndex(index);
  if (!rec) return null;
  playerEntity.spells ??= [];
  if (playerEntity.spells.some((/** @type {any} */ s) => s?.index === index && !s.custom)) return null;
  playerEntity.spells.push({ ...rec, effects: (rec.effects ?? []).map((/** @type {any} */ e) => ({ ...e })) });
  return String(rec.name ?? '');
}

/** @param {any} m @param {number} dt @param {any} input @param {number} yaw */
function step(m, dt, input, yaw) {
  R.m = m; R.yaw = yaw;
  if (!m?.collider) return false;
  druidWorldStep(m.collider, dt);
  bearStep(dt);
  zonesStep(dt);
  const door = playerDoor();
  flowerStep(dt, {
    feet: door?.feet?.() ?? m.pos, fwd: door?.lookDirection?.() ?? [Math.sin(yaw), 0, Math.cos(yaw)],
    day: Math.floor(worldMinutes() / 1440), outdoors: Number.isFinite(m.collider?.heightAt?.(m.pos[0], m.pos[2])), teach: teachStock,
  });
  return formStep(playerEntity, m, dt, input, yaw, { otherSmall: () => { try { return shrunk(); } catch { return false; } } });
}

/** The bear's regeneration: FORM.bear.regenHp health every regenS seconds while the shape lasts. @param {number} dt */
function bearStep(dt) {
  if (formNow() !== 'bear') { R.bearPool = 0; R.bearRegenS = 0; return; }
  R.bearRegenS += dt;
  if (R.bearRegenS < FORM.bear.regenS) return;
  R.bearRegenS -= FORM.bear.regenS;
  const e = playerEntity;
  if ((e.health ?? 0) > 0) e.health = Math.min(e.maxHealth ?? e.health, e.health + FORM.bear.regenHp);
}

/** The bear's extra health: a pool that takes damage first. @param {any} e @param {number} d */
function bearSoaks(e, d) {
  if (e !== playerEntity || !(R.bearPool > 0) || !druidActive(e, 'bear')) return d;
  const took = Math.min(R.bearPool, d);
  R.bearPool -= took;
  return d - took;
}

/** Entangle on each foe it reaches: a root (one-round paralyze) on a chance, and a slow for the whole spell. @param {any} info */
function onLanded(info) {
  if (info?.self || info?.caster !== playerEntity || druidKindOf(info?.spell) !== 'entangle') return;
  const target = info.target, rec = info.foe;
  if (!target || (rec && !abilityMayStrike(rec))) return;
  // The classic slot slowed it for a short while; the roots hold the slow for the whole spell.
  const slow = (target.activeEffects ?? []).find((/** @type {any} */ a) => a?.kind === 'slowed' && !a.ended);
  if (slow) slow.roundsRemaining = Math.max(slow.roundsRemaining ?? 0, ENTANGLE.slowRounds);
  else assignModBundle(target, { name: 'Entangle', kind: 'slowed', rounds: ENTANGLE.slowRounds });
  if (!isMarkedFoe(target) && !isImmuneToParalysis(target) && Math.random() * 100 < ENTANGLE.paralyzeChance) {
    assignModBundle(target, { name: 'Entangle', kind: 'paralyze', rounds: 1 });
  }
}

/** The change-back key (the Social Interact key, F by default): true when it ended a shape. */
export function druidRevertKey() {
  const k = formNow();
  if (!k) return false;
  return endDruidBundle(playerEntity, k);
}

/** A foe rec of a struck or striking entity, from the door's foes. @param {any} entity */
const recOf = (entity) => (playerDoor()?.foes?.() ?? []).find((/** @type {any} */ f) => f?.entity === entity) ?? null;

function onStrike(/** @type {any} */ attacker, /** @type {any} */ target, /** @type {number} */ damage) {
  if (attacker !== playerEntity) return;
  noteStruck(target);
  if (formNow() !== 'spider' || !(damage > 0)) return;
  const rec = recOf(target);
  if (!rec || !abilityMayStrike(rec)) return;
  playerDoor()?.hurtFoe?.(rec, Math.max(1, damage * FORM.spider.biteDamage));
  if (!isMarkedFoe(target) && !isImmuneToParalysis(target) && Math.random() < FORM.spider.biteParalyzeChance) {
    assignModBundle(target, { name: 'Spider Form', kind: 'paralyze', rounds: 1 });
  }
}

function onStruck(/** @type {any} */ attacker, /** @type {any} */ target, /** @type {number} */ damage) {
  if (target !== playerEntity || !druidActive(target, 'bark') || !(damage > 0)) return;
  const rec = recOf(attacker);
  if (rec && abilityMayStrike(rec)) playerDoor()?.hurtFoe?.(rec, Math.max(1, damage * BARK.reflect));
}

/** What this player's pose tells peers: the shape worn. */
export const druidPose = () => { const c = formCode(formNow()); return c ? { dk: c } : {}; };

/** Shows peers' shapes: the creature's own sprite at their feet, and their body hidden. */
export function createDruidPeers() {
  /** @type {Map<string, { kind: string, flat: any, tick: number }>} */
  const seen = new Map();
  let tick = 0;
  const drop = (/** @type {string} */ id) => { seen.get(id)?.flat?.retire?.(); seen.delete(id); };
  return {
    update(/** @type {string} */ id, /** @type {any} */ pose, /** @type {number[] | null} */ feet) {
      const kind = formOfCode(pose?.dk);
      let p = seen.get(id);
      if (!kind || !feet) { if (p) drop(id); return; }
      if (p && p.kind !== kind) { drop(id); p = undefined; }
      if (!p) { p = { kind, flat: druidFlat([ART.form[/** @type {keyof typeof ART.form} */ (kind)].archive, 0], feet, ART.form[/** @type {keyof typeof ART.form} */ (kind)].scale), tick }; seen.set(id, p); }
      p.tick = tick;
      const s = p.flat?.size?.();
      const lift = kind === 'bat' ? 1.2 : 0;
      p.flat?.move?.([feet[0], feet[1] + lift + (s ? s.h / 2 : 0.6), feet[2]]);
    },
    /** A peer's drawn size: hidden while it wears a shape. @param {string} id */
    scaleOf(id) { return seen.has(id) ? 0.05 : 1; },
    forget(/** @type {string} */ id) { drop(id); },
    frame() {
      for (const [id, p] of seen) if (p.tick < tick) drop(id);
      tick++;
    },
  };
}

let _installed = false;
export function installDruids() {
  if (_installed) return;
  _installed = true;
  installDruidArt();
  registerPlayerCastListener('druid', onCast);
  setStepOverride(step);
  registerEntityFold('druid', (/** @type {any} */ e) => (e === playerEntity ? formMods(formNow()) : null));
  registerClimbingSure(() => formNow() === 'spider');
  registerLocalPlayerSpare('druid-rat', ratSpares);
  registerPlayerStrikeListener('druid', onStrike);
  registerPlayerStruckListener('druid', onStruck);
  registerSpellLandedListener('druid-entangle', onLanded);
  registerPlayerDamageMod('druid-bear', bearSoaks);
  registerPlayerDamageMod('druid-bark', (/** @type {any} */ e, /** @type {number} */ d) => (druidActive(e, 'bark') ? d * BARK.keep : d));
  registerBookReadListener('druid', (/** @type {any} */ item) => {
    if (item?.message !== DRUID_BOOK_ID) return;
    const n = teachDruidKit(playerEntity);
    druidSay(n > 0 ? DRUID_TEXT.learned(n) : DRUID_TEXT.known());
  });
  setDeathListener('druid', () => { R.bearPool = 0; for (const k of FORMS) endDruidBundle(playerEntity, k); resetForms(R.m); });
  registerModSaveData('DruidKit', { newSaveData: () => ({ taughtDay: -1 }), getSaveData: flowerSave, restoreSaveData: flowerRestore });
}
export { knownDruidKinds };
/** For probes. */
export const _druidMotorForTests = () => R.m;
export const _druidRuntimeForTests = R;
export const _druidWorldForTests = DW;
