// @ts-check
// BUNNYFALL (2026-12-04, mech companion): THE MECH WITH ITS MAKER (docs/superpowers/specs/2026-12-04-mech-companion-
// design.md). A one-member party for the shared follower placement (systems/naval/crewAshore.js), as a thrall's is:
// out when its maker took it from the Society's desk (the save keeps that), it stands as an allied Archer and shoots
// with the bow rules, as strong as its step and its maker's level allow (net/mine/mineMech.js). It takes one companion
// slot while out, fallen or not; fallen, it rebuilds itself after MECH_REBUILD_MIN game minutes and walks back in. Its
// step is the account service's (`mech` from /v1/society), read once it is out, and set again after a step is bought.
import { createCrewAshore } from '../systems/naval/crewAshore.js';
import { companionSlotFree, registerCompanionCount, registerCompanionRoster } from '../characters/companionSlots.js';
import { registerModSaveData } from '../saves/modSaveData.js';
import { contentOn } from '../mods/contentOff.js';
import { MECH_MOBILE, MECH_REBUILD_MIN, mechStep, mechStrength } from '../net/mine/mineMech.js';
import { t } from '../ui/textManager.js';

export const MECH_SAVE_VENDOR = 'bunnyfall-mech';
// a failed read of its step waits this long before the next
export const MECH_READ_RETRY_MS = 60_000;

// What the save keeps (whether it went along) and what is read again after each load (its step).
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
}
registerModSaveData(MECH_SAVE_VENDOR, {
  newSaveData: () => ({ out: false }),
  getSaveData: () => ({ out: _s.out }),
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
  registerCompanionCount('mech', () => (built() && _s.out ? 1 : 0));
  registerCompanionRoster('mech', () => (built() && _s.out ? [{ name: t('mech.name', 'Clockwork Walker'), role: t('mech.role', 'Mech') }] : []));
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

/** A stood mech's strength: its step's numbers as its maker's level allows, its health kept as a share. */
export function mechStood(/** @type {any} */ c, /** @type {any} */ rec, /** @type {number} */ level) {
  const { hpK, dmgK, shotK } = mechStrength(c.mech, level), e = rec.entity;
  rec.mech = mechStep(c.mech);
  if (e) {
    e.maxHealth = Math.max(1, Math.round((Number(e.maxHealth) || 1) * hpK));
    e.health = c.healthK != null ? Math.max(1, Math.round(e.maxHealth * c.healthK)) : e.maxHealth;
    e.damageScale = (Number(e.damageScale) || 1) * dmgK;
  }
  if (rec.attack) { rec.attack.shotK = shotK; rec.attack.rangedAttack = true; }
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
  return {
    tick() {
      readStep();
      try { ashore.frame(); } catch (e) { console.warn('[mech] the walker', e?.message ?? e); }
    },
    clear: () => ashore.clear(),
    bodies: () => ashore.bodies(),
    /** A step bought at the desk. */
    stepKnown: (/** @type {number} */ s) => party.setStep(s),
    party,
  };
}
