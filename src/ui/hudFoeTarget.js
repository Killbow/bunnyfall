import { t } from './textManager.js';
import { foeTitle } from '../characters/foeTitle.js';
import { bossTraitWords, bossTraitRules, bossWardNow, bossClockS } from '../characters/bossTraits.js';

export const FOE_TARGET_SECONDS = 6;
const titled = (e, base) => foeTitle(e, base, { traits: false });

let _foe = null;
let _left = 0;
let _sinceStruck = Infinity;
export const THREAT_YIELD_S = 2;
let _poiseOf = null;
export function setFoePoiseReader(fn) { _poiseOf = typeof fn === 'function' ? fn : null; }

export function markFoeStruck(foe, { fromPlayer = true } = {}) {
  if (!fromPlayer || !foe?.entity) return;
  const bout = foe.entity.bout;
  if (bout && !bout.chained) return;
  _foe = foe;
  _left = FOE_TARGET_SECONDS;
  _sinceStruck = 0;
}

export function markHostStruck(hb, went) {
  if (went) markFoeStruck(hb);
  return went;
}
const relayShareOf = (e) => { try { const v = typeof e.relayShare === 'function' ? e.relayShare() : null; return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : null; } catch { return null; } };

export function markFoeThreat(foe) {
  if (!foe?.entity || foe.dead) return;
  const bout = foe.entity.bout;
  if (bout && !bout.chained) return;
  if (_foe && _foe !== foe && !_foe.dead && (_sinceStruck < THREAT_YIELD_S || _foe.duel)) return;
  _foe = foe;
  _left = FOE_TARGET_SECONDS;
}

export function tickFoeTarget(dt = 0) {
  _sinceStruck += dt;
  if (!_foe) return;
  _left -= dt;
  if (_left <= 0 || _foe.dead) { _foe = null; _left = 0; }
}

export function foeTarget() {
  const e = _foe?.entity;
  if (!e || _foe.dead) return null;
  const share = e.relayHealth ? relayShareOf(e) : null;
  if (e.relayHealth && !(share > 0)) return null;
  const max = e.maxHealth || e.health || 1;
  return {
    name: String(titled(e, e.name ?? e.career?.name ?? 'Foe')),
    level: !e.relayHealth && Number.isFinite(e.level) ? e.level : null,
    health: share != null ? share * max : Math.max(0, e.health ?? 0),
    maxHealth: max,
    fade: Math.min(1, _left / 1.5),
    poise: _poiseOf ? _poiseOf(_foe) ?? null : null,
    traits: [...bossTraitWords(e), ...(e.cromwarkWardkeeper ? [t('cromwark.ward.keeper', 'Wardkeeper')] : e.cromwarkWarded?.() ? [t('cromwark.ward.active', 'Warded')] : [])],
    rules: bossTraitRules(e),
    ward: bossWardNow(e, bossClockS())?.now ?? 0,
  };
}

export function foeTargetRef() {
  const e = _foe?.entity;
  return e && !_foe.dead && !(e.relayHealth && !(relayShareOf(e) > 0)) ? e : null;
}

export function clearFoeTarget() { _foe = null; _left = 0; _sinceStruck = Infinity; }
