// @ts-check
// BUNNYFALL (2026-12-04, mech companion): THE MECH WITH ITS MAKER (docs/archive/superpowers/specs/2026-12-04-mech-companion-
// design.md). A one-member party for the shared follower placement (systems/naval/crewAshore.js), as a thrall's is:
// out when its maker took it from the Society's desk (the save keeps that), it stands as an allied Archer and shoots
// with the bow rules, as strong as its step and its maker's level allow (net/mine/mineMech.js). It takes one companion
// slot while out, fallen or not; fallen, it rebuilds itself after MECH_REBUILD_MIN game minutes and walks back in. Its
// step is the account service's (`mech` from /v1/society), read once it is out, and set again after a step is bought.
import { createCrewAshore } from '../systems/naval/crewAshore.js';
import { companionSlotFree, registerCompanionCount, registerCompanionRoster } from '../characters/companionSlots.js';
import { registerModSaveData } from '../saves/modSaveData.js';
import { contentOn } from '../mods/contentOff.js';
import { MECH_MOBILE, MECH_REBUILD_MIN, mechStep, mechStrength, mechFights } from '../net/mine/mineMech.js';
import { t } from '../ui/textManager.js';
import { BLOODLESS_INDEX } from '../combat/bloodDecals.js';

export const MECH_SAVE_VENDOR = 'bunnyfall-mech';
// a failed read of its step waits this long before the next
export const MECH_READ_RETRY_MS = 60_000;

// What the save keeps (whether it went along, and when a fallen mech is rebuilt, in game minutes) and what is read
// again after each load (its step).
let _s = { out: false };
/** @type {number|null} */
let _step = null;
/** @type {any} */
let _member = null;
let _downUntil = -Infinity, _now = 0, _down = false;

/** The save's word, or none (a new game). */
export function restoreMechSave(/** @type {any} */ r) {
  _s = { out: r?.out === true };
  _step = null; _member = null; _downUntil = -Infinity; _down = false;
  if (Number.isFinite(r?.down)) { _downUntil = r.down; _down = true; }
}
/** What the save keeps. */
export const mechSaveData = () => ({ out: _s.out, down: _down ? _downUntil : null });
registerModSaveData(MECH_SAVE_VENDOR, {
  newSaveData: () => ({ out: false }),
  getSaveData: () => mechSaveData(),
  restoreSaveData: (r) => restoreMechSave(r),
  newGame: () => restoreMechSave(null),
});

/**
 * The mech's party for createCrewAshore.
 * @param {{ level: () => number, on?: () => boolean, say?: (s: string) => void }} o
 */
export function mechParty({ level, on = () => contentOn('mechCompanion'), say = () => {} }) {
  const built = () => on() && (_step ?? 0) > 0;
  const standing = () => built() && _s.out && _now >= _downUntil;
  const member = () => {
    if (!_member) _member = { boat: 'mech', name: 'mech', key: 'mech:1', mobile: MECH_MOBILE, gender: 'male', healthK: null };
    _member.title = t('mech.name', 'Clockwork Walker');
    _member.role = t('mech.role', 'Mech');
    _member.mech = _step ?? 0;
    return _member;
  };
  // out holds the slot while the step is still being read after a load (null), so no fourth companion slips in
  const holds = () => on() && _s.out && _step !== 0;
  registerCompanionCount('mech', () => (holds() ? 1 : 0));
  registerCompanionRoster('mech', () => (holds() ? [{ name: t('mech.name', 'Clockwork Walker'), role: t('mech.role', 'Mech') }] : []));
  return {
    get party() { return standing() ? [member()] : []; },
    wake(/** @type {number} */ now) {
      _now = now;
      if (_down && now >= _downUntil) { _down = false; if (_s.out && built()) say(t('mech.rebuilt', 'Your mech has rebuilt itself, and comes clanking back.')); }
    },
    knock(/** @type {string} */ _b, /** @type {string} */ _n, /** @type {number} */ now) {
      _downUntil = now + MECH_REBUILD_MIN; _down = true;
      if (_member) _member.healthK = null;
      say(t('mech.fell', 'Your mech falls apart. It will rebuild itself in a while.'));
      return true;
    },
    hurt(/** @type {string} */ _b, /** @type {string} */ _n, /** @type {number} */ h, /** @type {number} */ hm) {
      if (_member) _member.healthK = Number.isFinite(h) && hm > 0 ? Math.max(0, Math.min(1, h / hm)) : null;
    },
    isAshore() { return standing(); },
    step: () => _step,
    setStep(/** @type {unknown} */ s) { _step = mechStep(s); if (_member) _member.mech = _step; },
    out: () => _s.out,
    /** @returns {null | 'off' | 'none' | 'full'} */
    takeOut() {
      if (!on()) return 'off';
      if (!((_step ?? 0) > 0)) return 'none';
      if (_s.out) return null;
      if (!companionSlotFree()) return 'full';
      _s.out = true;
      return null;
    },
    leave() { _s.out = false; },
    level,
  };
}

/**
 * A stood mech's strength: its step's numbers as its maker's level allows, its health kept as a share. Worked from the
 * body's own rolled pool (kept on it the first time), so standing it again for a new step or level never compounds.
 */
export function mechStood(/** @type {any} */ c, /** @type {any} */ rec, /** @type {number} */ level) {
  const { hpK, dmgK, shotK } = mechStrength(c.mech, level), e = rec.entity;
  rec.mech = mechStep(c.mech);
  // a machine: it throws sparks, never blood, though it fights as the Archer (the pools' bleed views and the blow's
  // splash read the body's own `bloodIndex` before its mobile's)
  rec.bloodIndex = BLOODLESS_INDEX;
  if (e) {
    const base = rec.mechBase ??= { maxHealth: Number(e.maxHealth) || 1, damageScale: Number(e.damageScale) || 1 };
    e.maxHealth = Math.max(1, Math.round(base.maxHealth * hpK));
    e.health = c.healthK != null ? Math.max(1, Math.round(e.maxHealth * c.healthK)) : e.maxHealth;
    e.damageScale = base.damageScale * dmgK;
  }
  if (rec.attack) { rec.attack.shotK = shotK; rec.attack.rangedAttack = true; }
  // it fights as the Archer but never swings: up close it keeps shooting (characters/enemyAttack.js `rangedOnly`)
  if (rec.ai) rec.ai.rangedOnly = true;
}

/**
 * @param {{ place: () => any, leader: () => ({ feet: number[], yaw: number, grounded?: boolean } | null), now: () => number,
 *   say: (s: string) => void, playerEntity: any, read: () => Promise<number|null>, on?: () => boolean, clock?: () => number }} deps
 */
export function createMechHost(deps) {
  const level = () => Number(deps.playerEntity?.level) || 1;
  const party = mechParty({ level, say: deps.say, ...(deps.on ? { on: deps.on } : {}) });
  const clock = deps.clock ?? (() => Date.now());
  let reading = false, retryAt = -Infinity;
  const ashore = createCrewAshore({
    party: () => /** @type {any} */ (party), place: deps.place, leader: deps.leader, now: deps.now,
    onStood: (c, rec) => mechStood(c, rec, level()),
  });
  function readStep() {
    if (reading || party.step() !== null || !party.out() || clock() < retryAt) return;
    reading = true;
    Promise.resolve().then(() => deps.read()).then((s) => { if (s == null) retryAt = clock() + MECH_READ_RETRY_MS; else party.setStep(s); },
      () => { retryAt = clock() + MECH_READ_RETRY_MS; }).finally(() => { reading = false; });
  }
  // a step bought or a level gained reaches a mech already standing, in place, its share of health kept
  let applied = '';
  function restrength() {
    const step = party.step() ?? 0, k = `${step}:${mechFights(step, level())}`;
    if (k === applied) return;
    applied = k;
    for (const rec of ashore.bodies()) {
      const e = rec.entity, healthK = e && e.maxHealth > 0 ? Math.min(1, Math.max(0, e.health / e.maxHealth)) : null;
      if (rec.mechBase) mechStood({ mech: step, healthK }, rec, level());
    }
  }
  return {
    tick() {
      readStep();
      try { ashore.frame(); } catch (e) { console.warn('[mech] the walker', e?.message ?? e); }
      try { restrength(); } catch (e) { console.warn('[mech] its strength', e?.message ?? e); }
    },
    clear: () => ashore.clear(),
    bodies: () => ashore.bodies(),
    /** A step bought at the desk. */
    stepKnown: (/** @type {number} */ s) => party.setStep(s),
    party,
  };
}
