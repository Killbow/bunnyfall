import { t } from './textManager.js';
import { getPref } from './uiPrefs.js';
import { foeTitle } from '../characters/foeTitle.js';
import { bossTraitWords, bossTraitRules, bossWardNow, bossClockS, WARD_TITLES } from '../characters/bossTraits.js';
import { innateWardOf, attuneNow, ATTUNE_MOST } from '../combat/balance/spellArmor.js';

export const FOE_TARGET_SECONDS = 6;
export const FOE_ICON_MODES = Object.freeze(['centered', 'name', 'left', 'off']);
/** The player's Enemy bar icons setting. @returns {'centered'|'name'|'left'|'off'} */
export function foeIconsMode() {
  const v = getPref('foeIcons');
  return /** @type {any} */ (FOE_ICON_MODES.includes(v) ? v : 'centered');
}
export { WARD_TITLES };
const WARD_RULES = Object.freeze({
  arcane: () => t('spellDefense.rule.arcane', 'An Arcane Ward takes every blow first. Weapons break it twice as fast, and spells deal half damage.'),
  flame: () => t('spellDefense.rule.flame', 'A Flame Barrier takes every blow first. Weapons and Frost spells break it twice as fast, and other spells deal half damage.'),
  frost: () => t('spellDefense.rule.frost', 'A Frost Barrier takes every blow first. Weapons and Fire spells break it twice as fast, and other spells deal half damage.'),
  iron: () => t('spellDefense.rule.iron', 'An Iron Barrier takes every blow first. Weapons and Magic spells break it twice as fast, and other spells deal half damage.'),
});
const ELEMENT_WORDS = [
  () => t('spellDefense.element.fire', 'Fire'), () => t('spellDefense.element.frost', 'Frost'),
  () => t('spellDefense.element.poison', 'Poison'), () => t('spellDefense.element.shock', 'Shock'),
  () => t('spellDefense.element.magic', 'Magic'),
];
const ELEMENT_PIPS = Object.freeze(['fire', 'frost', 'poison', 'shock', 'magic']);
const ELEMENT_GLYPHS = Object.freeze(['elementFire', 'elementFrost', 'elementPoison', 'elementShock', 'elementMagic']);
/** @param {number|null} el */
export const elementWord = (el) => (Number.isInteger(el) ? ELEMENT_WORDS[/** @type {number} */ (el)]?.() ?? '' : '');
/** @param {number} el @param {number} n */
export const attunedTag = (el, n) => t('spellDefense.attuned', 'Attuned: {element} {n}/{most}', { element: ELEMENT_WORDS[el]?.() ?? '', n, most: ATTUNE_MOST });
const ATTUNED_RULE = () => t('spellDefense.rule.attuned', 'Each cast of one element makes this enemy resist it more. Casting another element resets the resistance, and weapon strikes wear it down.');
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
  const wardKind = innateWardOf(e);
  const ward = bossWardNow(e, bossClockS())?.now ?? 0;
  const att = attuneNow(e, bossClockS());
  const traitWords = [...bossTraitWords(e), ...(e.cromwarkWardkeeper ? [t('cromwark.ward.keeper', 'Wardkeeper')] : e.cromwarkWarded?.() ? [t('cromwark.ward.active', 'Warded')] : [])];
  const traitRules = bossTraitRules(e);
  const tags = [
    ...traitWords.map((text) => ({ kind: 'trait', text, lines: traitRules })),
    ...(wardKind && ward > 0 ? [{ kind: 'ward', pip: wardKind, icon: 'ward', text: WARD_TITLES[/** @type {keyof typeof WARD_TITLES} */ (wardKind)](), lines: [WARD_RULES[/** @type {keyof typeof WARD_RULES} */ (wardKind)]()] }] : []),
    ...(att ? [{ kind: 'attuned', pip: ELEMENT_PIPS[att.el] ?? null, icon: ELEMENT_GLYPHS[att.el] ?? null, count: att.n, text: attunedTag(att.el, att.n), lines: [ATTUNED_RULE()] }] : []),
  ];
  return {
    name: String(titled(e, e.name ?? e.career?.name ?? 'Foe')),
    level: !e.relayHealth && Number.isFinite(e.level) ? e.level : null,
    health: share != null ? share * max : Math.max(0, e.health ?? 0),
    maxHealth: max,
    fade: Math.min(1, _left / 1.5),
    poise: _poiseOf ? _poiseOf(_foe) ?? null : null,
    tags,
    traits: tags.map((g) => g.text),
    rules: [...traitRules, ...tags.filter((g) => g.kind !== 'trait').flatMap((g) => g.lines)],
    ward,
    wardKind,
  };
}

export function foeTargetRef() {
  const e = _foe?.entity;
  return e && !_foe.dead && !(e.relayHealth && !(relayShareOf(e) > 0)) ? e : null;
}

export function clearFoeTarget() { _foe = null; _left = 0; _sinceStruck = Infinity; }
