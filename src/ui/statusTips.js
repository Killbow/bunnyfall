import { DISEASE_NAMES, DISEASE_DATA } from '../afflictions/diseases.js';
import { BOON } from '../systems/survival/needs.js';
import { t } from './textManager.js';
import { shieldAbsorbsLeft } from '../characters/playerEntity.js';
import { LEVEL_WORDS } from '../systems/survival/status.js';
import { STIFF_PENALTY } from '../systems/survival/rest.js';
import { WILD_TEXT, zoneWord } from '../world/wildZone.js';
import { madeLevelRule } from '../characters/madeLevel.js';
import { REGEN_HELD_HURT_MS, regenHeldNow } from '../worldEvents/courtRules.js';
import { EG_POTIONS_PER_HALL } from './eliteGates/egHud.js';
import { SD_REZ_MS } from '../net/sdLaw.js';
import { SD_REZ_PAGE_SLACK_MS } from '../worldEvents/sdSlots.js';
import { EG_DOWN_MS } from '../net/eliteGates/egBrain.js';

export const STAT_WORDS = Object.freeze({
  strength: 'Strength', intelligence: 'Intelligence', willpower: 'Willpower', agility: 'Agility',
  endurance: 'Endurance', personality: 'Personality', speed: 'Speed', luck: 'Luck',
});
const statWord = (k) => STAT_WORDS[k] ?? String(k ?? '');
const RESIST_WORDS = Object.freeze(['fire', 'frost', 'poison', 'shock', 'magic']);

/**
 * R4: whether the status tiles show their tips: whenever a pointer can reach them (a freed mouse or the pad's cursor,
 * which both free the cursor, or a touch screen) and no window stands over the game.
 * @param {{ cursor: boolean, overlay: boolean, touch: boolean }} o
 */
export const statusTipsReach = ({ cursor, overlay, touch }) => !overlay && (cursor || touch);

export const TIP_KIND_WORDS = Object.freeze({
  buff: 'Buff', debuff: 'Debuff', set: 'Set power', warn: 'Need', danger: 'Need', more: 'More effects',
});

export const ENTRY_WORDS = Object.freeze({
  fortifyAttribute: (a) => (Number.isFinite(a.magnitude) ? `Raises ${statWord(a.stat)} by ${a.magnitude}.` : `Raises ${statWord(a.stat)}.`),
  drainAttribute: (a) => (Number.isFinite(a.magnitude) ? `Lowers ${statWord(a.stat)} by ${a.magnitude}.` : `Lowers ${statWord(a.stat)}.`),
  transferAttribute: (a) => `Takes ${statWord(a.stat)} from you.`,
  continuousDamage: () => t('status.tip.damageHealth', 'Damages your health every round.'),
  continuousDamageFatigue: () => t('status.tip.drainFatigue', 'Drains your fatigue every round.'),
  continuousDamageSpellPoints: () => t('status.tip.drainMagicka', 'Drains your magicka every round.'),
  regenerate: () => (regenHeldNow() ? t('madeRules.regenTip', 'Restores health every round. Here: half as much, and none for {s} seconds after you’re hurt.', { s: REGEN_HELD_HURT_MS / 1000 }) : t('status.tip.restoreHealth', 'Restores health every round.')),
  paralyze: () => t('status.tip.paralyzed', 'You cannot move.'),
  // The damage it still takes, soak mods included, as the HUD's Shield bar shows.
  shield: (a, entity) => (Number.isFinite(a.shieldRemaining)
    ? t('status.tip.absorbsMore', 'Absorbs {n} more damage.', { n: Math.max(0, Math.round(entity ? shieldAbsorbsLeft(entity, a) : a.shieldRemaining)) })
    : t('status.tip.absorbDamage', 'Absorbs damage.')),
  elementalResistance: (a) => `Resists ${RESIST_WORDS[a.element] ?? t('status.tip.theElement', 'the element')}${Number.isFinite(a.chance) ? ` (${a.chance}% chance)` : ''}.`,
  slowfall: () => t('status.tip.slowfall', 'You fall slowly and take no damage from a fall.'),
  waterWalking: () => t('status.tip.waterWalk', 'You can walk on water.'),
  waterBreathing: () => t('status.tip.waterBreathe', 'You can breathe under water.'),
  levitate: () => t('status.tip.levitate', 'You float and can move through the air.'),
  chameleonNormal: () => t('status.tip.chameleon', 'You blend in: enemies find it harder to see you.'),
  chameleonTrue: () => t('status.tip.chameleon', 'You blend in: enemies find it harder to see you.'),
  invisNormal: () => t('status.tip.invisible', 'You are invisible.'),
  invisTrue: () => t('status.tip.invisible', 'You are invisible.'),
  shadeNormal: () => t('status.tip.shade', 'You are a shade: enemies find it harder to see you.'),
  shadeTrue: () => t('status.tip.shade', 'You are a shade: enemies find it harder to see you.'),
  freeAction: () => t('status.tip.freeAction', 'You cannot be paralyzed.'),
  jumping: () => t('status.tip.jump', 'You jump higher.'),
  climbing: () => t('status.tip.climb', 'You climb more easily.'),
  detectMagic: () => t('status.tip.detectMagic', 'Shows magic items nearby on your compass.'),
  detectEnemy: () => t('status.tip.detectEnemy', 'Shows enemies nearby on your compass.'),
  detectTreasure: () => t('status.tip.detectTreasure', 'Shows treasure nearby on your compass.'),
  silenced: () => t('status.tip.silenced', 'You cannot cast spells.'),
  light: () => t('status.tip.light', 'A light follows you.'),
  soulTrap: () => t('status.tip.soulTrap', 'A creature that dies under it gives up its soul to an empty soul gem.'),
  openArmed: () => null,
  lockArmed: () => null,
});
export const kindSaid = (kind) => {
  const s = String(kind ?? '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().trim();
  return s ? `${s.charAt(0).toUpperCase()}${s.slice(1)}.` : null;
};

export function spellTipLines(entity, bundleId) {
  const out = [];
  if (bundleId == null) return out;
  for (const a of entity?.activeEffects ?? []) {
    if (!a || a.ended || a.bundleId !== bundleId || a.instant) continue;
    const say = Object.hasOwn(ENTRY_WORDS, a.kind) ? ENTRY_WORDS[a.kind](a, entity) : kindSaid(a.kind);
    if (say && !out.includes(say)) out.push(say);
  }
  return out;
}

export function diseaseLines(id) {
  const d = DISEASE_DATA[id];
  if (!d) return [];
  const stats = [['STR', 'strength'], ['INT', 'intelligence'], ['WIL', 'willpower'], ['AGI', 'agility'], ['END', 'endurance'],
    ['PER', 'personality'], ['SPD', 'speed'], ['LUC', 'luck']].filter(([c]) => d[c]).map(([, k]) => statWord(k));
  const pools = [['HEA', 'health'], ['FAT', 'fatigue'], ['SPL', 'magicka']].filter(([c]) => d[c]).map(([, w]) => w);
  const all = [...stats, ...pools];
  const list = all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}` : all[0] ?? '';
  return [
    list ? `Each day it wears down your ${list}.` : t('status.tip.diseaseWear', 'It wears you down each day.'),
    t('status.tip.diseaseCure', 'A temple healer, a potion or a Cure Disease spell cures it.'),
  ];
}

const NEED_LINES = Object.freeze({
  hunger: 'Your body needs food. Eat something to ease it.',
  thirst: 'Your body needs water. Drink to ease it.',
  sleep: 'You need sleep. Rest in a bed or by a fire.',
  wet: 'Your clothes are wet. A fire or dry weather dries them, and wet clothes let the cold in.',
  temp: 'How hot or cold you feel. Clothing, shelter and a fire change it.',
  stiff: `A rough night left you stiff: Speed and Agility are ${STIFF_PENALTY} lower until it wears off.`,
  drunk: 'Lowers Agility, Intelligence, Willpower and Speed, and makes you a little friendlier.',
  get vitae() { return t('vampire.tip.vitae', 'Your Vitae is running low and the Beast is rising. Feed in Steal mode: on townsfolk, or on a sleeper through their bed. While Starving, you cannot rest.'); },
});
function boonLines(id) {
  if (id === 'hearth') return [t('status.tip.hearth', 'A lit fire close by gives back fatigue while you are awake.')];
  if (id === 'vitae') return [t('vampire.tip.sated', 'The Beast is quiet. You pass for mortal.')];
  if (id === 'blood') return [t('vampire.tip.blood', 'The last blood you drank still sings in you and grants a gift based on its kind. Better blood gives a higher tier. The gift fades as the days pass.')];
  if (id === 'meal') return [t('survival.boon.mealTip', 'A hearty tavern meal keeps you fed and holds off thirst while it lasts.')];
  const b = BOON[id];
  if (!b) return [];
  return [`${Object.entries(b).map(([k, n]) => `${n > 0 ? '+' : ''}${n} ${statWord(k)}`).join(', ')}.`];
}
export function needCostLine(entity) {
  const e = (entity?.activeEffects ?? []).find((a) => a?.kind === 'survival');
  const mods = Object.entries(e?.statMods ?? {}).filter(([, n]) => n);
  if (!mods.length) return null;
  return `Your needs now: ${mods.map(([k, n]) => `${statWord(k)} ${n > 0 ? '+' : ''}${n}`).join(', ')}.`;
}

/**
 * @param {any} tile
 * @param {any} entity
 * @param {{ endHint?: string, setLine?: (tile: any) => string|null }} [extra]
 */
export function statusTip(tile, entity, extra = {}) {
  if (!tile) return null;
  const meta = TIP_KIND_WORDS[tile.kind] ?? '';
  const lines = [];
  let foot = null;
  let title = String(tile.name ?? '');
  if (tile.key === 'more') {
    return { title, meta, lines: [t('status.tip.moreTiles', 'Not every effect fits on the screen. Make room or open your character sheet to see them all.')], foot: null };
  }
  if (tile.key === 'wild') {
    title = WILD_TEXT.chip;
    lines.push(String(tile.name ?? ''), zoneWord('chipTip'));
    return { title, meta: 'Zone', lines, foot: tile.foot ? `Ring ${tile.foot}` : null };
  }
  if (tile.key === 'nomercy') {
    lines.push(t('status.tip.noMercy', 'Your language skills won\'t calm the enemies you meet. Press its key (Controls > Combat > No Mercy) to switch it off.'));
    return { title, meta: t('status.tip.noMercyMeta', 'Combat'), lines, foot: null };
  }
  if (tile.key === 'rules') {
    lines.push(...madeRulesLines(tile.level));
    return { title, meta: t('madeRules.meta', 'Event rules'), lines, foot: tile.foot ? t('madeRules.foot', 'Regeneration resumes in {foot}', { foot: tile.foot }) : null };
  }
  if (tile.key === 'rested') {
    lines.push(t('status.tip.rested', 'You have slept through a night. This is how long until another night of sleep counts.'));
    return { title, meta, lines, foot: tile.foot ? `${tile.foot} left` : null };
  }
  if (tile.key === 'poison') {
    lines.push(t('status.tip.poison', 'Poison is in your blood and works on you over time.'), t('status.tip.poisonCure', 'A Cure Poison spell or potion stops it.'));
    return { title, meta, lines, foot: null };
  }
  if (tile.key === 'bleed') {
    lines.push(t('status.tip.bleed', 'An open wound: you lose health with each tick.'));
    return { title, meta, lines, foot: tile.foot ? `${tile.foot} ticks left` : null };
  }
  if (String(tile.key).startsWith('disease:')) {
    const id = Number(String(tile.key).slice(8));
    title = DISEASE_NAMES[id] ?? title;
    lines.push(...diseaseLines(id));
    return { title, meta: 'Disease', lines, foot: null };
  }
  if (String(tile.key).startsWith('need:')) {
    const k = String(tile.key).slice(5);
    if (k.startsWith('boon:')) {
      lines.push(...boonLines(k.slice(5)));
      return { title, meta: 'Boon', lines, foot: tile.foot ? `${tile.foot} left` : null };
    }
    if (NEED_LINES[k]) lines.push(NEED_LINES[k]);
    const level = tile.kind === 'danger' ? LEVEL_WORDS.danger : LEVEL_WORDS.warn;
    lines.push(`${level.charAt(0).toUpperCase()}${level.slice(1)}.`);
    const cost = needCostLine(entity);
    if (cost) lines.push(cost);
    return { title, meta, lines, foot: tile.foot && /\//.test(tile.foot) ? `Stage ${tile.foot}` : null };
  }
  if (String(tile.key).startsWith('set:')) {
    const said = tile.key === 'set:shieldGate'
      ? t('status.tip.shieldGate', 'When your last Shield spell breaks, it absorbs the remaining damage from that blow, up to twice its strength. Until the Shield Gate is ready again, the rest of the blow passes through.')
      : extra.setLine?.(tile) ?? null;
    if (said) lines.push(said);
    lines.push(tile.recovering ? t('status.tip.recovering', 'Recovering.') : t('status.tip.active', 'Active.'));
    return { title, meta: tile.set === 'technique' ? t('status.tip.metaTechnique', 'Weapon technique') : tile.set === 'martial' ? t('status.tip.metaSpecialization', 'Specialization') : meta, lines, foot: tile.foot ? (tile.recovering ? `Ready in ${tile.foot}` : tile.foot) : null };
  }
  if (String(tile.key).startsWith('spell')) {
    lines.push(...spellTipLines(entity, tile.bundle));
    if (!lines.length) lines.push(tile.kind === 'buff' ? t('status.tip.spellBuff', 'A spell on you.') : t('status.tip.spellDebuff', 'A spell cast on you.'));
    if (tile.item) foot = t('status.tip.spellItem', 'Lasts while you wear the item.');
    else if (tile.foot) foot = t('status.tip.timeLeft', 'About {time} left', { time: tile.foot });
    if (tile.endable && extra.endHint) lines.push(extra.endHint);
    return { title, meta, lines, foot };
  }
  return { title, meta, lines, foot: tile.foot ?? null };
}

export const MADE_LEVEL_PLACE = Object.freeze({
  court: () => t('madeRules.place.court', 'The Burning Court'),
  hour: () => t('madeRules.place.hour', 'The Shattered Hour'),
  spire: () => t('madeRules.place.spire', 'The Spire'),
  ketch: () => t('madeRules.place.ketch', 'The Sky-Ketch'),
});

/**
 * @param {string|null|undefined} level
 * @returns {string[]}
 */
export function madeRulesLines(level) {
  const r = (k) => madeLevelRule(level, k);
  if (!level || !Object.hasOwn(MADE_LEVEL_PLACE, level)) return [];
  const out = [];
  if (r('regen') === 'held') out.push(t('madeRules.regen', 'Regeneration heals at half strength, and not at all for {s} seconds after you are hurt.', { s: REGEN_HELD_HURT_MS / 1000 }));
  if (r('save') === 'refused' && r('rest') === 'refused') out.push(t('madeRules.noSaveRest', 'No saving and no resting.'));
  if (r('automap') === 'off') out.push(t('madeRules.noMap', 'No map.'));
  if (r('mark') === 'refused') out.push(r('recall') === 'refused' ? t('madeRules.noMarkRecall', 'Mark and Recall do not work here.') : t('madeRules.noMark', 'Mark does not work here.'));
  if (r('portalStone') === 'refused') out.push(t('madeRules.noPortal', 'No Portal Stone.'));
  if (r('companions') === 'out') out.push(t('madeRules.companions', 'Companions wait outside.'));
  if (r('potions') === 'counted') out.push(t('madeRules.potions', '{n} restoring potions per hall.', { n: EG_POTIONS_PER_HALL }));
  if (r('levitate') === 'banned') out.push(r('slowfall') === 'banned' ? t('madeRules.noFlightFall', 'No Levitate and no Slowfall.') : t('madeRules.noFlight', 'No Levitate.'));
  if (r('techFlight') === 'refused') out.push(t('madeRules.techFlight', 'A weapon technique cannot carry you over a gap.'));
  if (r('runLeap') === 'refused') out.push(t('madeRules.runLeap', 'No running leap: every gap is a plain jump.'));
  if (r('avoidDeath') === 'refused') out.push(t('madeRules.avoidDeath', 'Stendarr\'s protection from death does not work here.'));
  if (r('unstuck') === 'refused') out.push(t('madeRules.noUnstuck', 'No /unstuck.'));
  if (r('unstuck') === 'wayHome') out.push(t('madeRules.unstuckHome', '/unstuck takes you out by the way home.'));
  const death = r('death');
  if (death === 'castOut') out.push(t('madeRules.castOut', 'If you die, you are sent back outside the gate.'));
  // The text shows the server window less the page's slack, since the page stops offering a raise that early.
  if (death === 'final') out.push(t('madeRules.finalIn', 'Death is final in this Abyss Dungeon, unless a party member raises you within {s} seconds.', { s: (SD_REZ_MS - SD_REZ_PAGE_SLACK_MS) / 1000 }));
  if (death === 'fall') out.push(t('madeRules.fallDown', 'When you die, you stay down for {s} seconds and a party member can raise you. After that, you fall.', { s: EG_DOWN_MS / 1000 }));
  if (r('deathPenalty') === 'none') out.push(t('madeRules.noPenalty', 'A death costs you no gold.'));
  return out;
}

/**
 * @param {string|null|undefined} level
 * @param {number} pausedMs
 * @returns {{ level: string, name: string, foot: string|null }|null}
 */
export function madeRulesTile(level, pausedMs = 0) {
  if (!level || !Object.hasOwn(MADE_LEVEL_PLACE, level)) return null;
  return { level, name: MADE_LEVEL_PLACE[/** @type {'court'|'hour'|'spire'|'ketch'} */ (level)](), foot: pausedMs > 0 ? `${Math.ceil(pausedMs / 1000)}s` : null };
}
