import { STAT_KEYS_ORDER } from '../characters/chargen.js';
import { statUp, statDown, MAX_STAT_VALUE } from './chargen.js';
import { mustDistributeBonusPointsText } from './charsheet.js';
import { REMAINING_POINTS_ERROR, remainingPointsLabel, TAKE_ONE_BACK_HINT } from './virtueLevelUp.js';
import { attributeOffset, canRaiseAttribute, canLowerAttribute, LEVELUP_TOTAL, levelBarProgress, levelingSettings, usesVirtueLeveling } from '../characters/oblivionLeveling.js';
import { LEVELUP_SKILL_SUM_PER_LEVEL, skillRecentlyIncreased } from '../characters/advancement.js';
import { atLevelCap } from '../characters/levelCap.js';
import { SKILL_NAMES, displaySkillValue } from '../characters/skills.js';
import { liveStat } from '../characters/statMods.js';
import { sheetModel } from './enhancedCharSheet.js';
import { t } from './textManager.js';
import { isOnlinePage } from '../platform/onlineLane.js';

export const LANE_CLASSIC = 'classic';
export const LANE_OGHMA = 'oghma';
export const LANE_VIRTUE = 'virtue';

export function levelUpLane(screen) {
  if (!screen) return LANE_CLASSIC;
  if (screen.isVirtueLevelUp) return LANE_VIRTUE;
  return screen.oghma ? LANE_OGHMA : LANE_CLASSIC;
}

const ATTRIBUTE_NAME = Object.freeze({
  strength: () => t('levelup.attr.strength', 'Strength'),
  intelligence: () => t('levelup.attr.intelligence', 'Intelligence'),
  willpower: () => t('levelup.attr.willpower', 'Willpower'),
  agility: () => t('levelup.attr.agility', 'Agility'),
  endurance: () => t('levelup.attr.endurance', 'Endurance'),
  personality: () => t('levelup.attr.personality', 'Personality'),
  speed: () => t('levelup.attr.speed', 'Speed'),
  luck: () => t('levelup.attr.luck', 'Luck'),
});
export const attributeLabel = (k) => (Object.hasOwn(ATTRIBUTE_NAME, k) ? ATTRIBUTE_NAME[k]() : k ? k.charAt(0).toUpperCase() + k.slice(1) : '');

export const ATTRIBUTE_BLURB = Object.freeze({
  get strength() { return t('levelup.blurb.strength', 'More damage with every hit, and more you can carry.'); },
  get intelligence() { return t('levelup.blurb.intelligence', 'Your maximum magicka: Intelligence times your class’s multiplier.'); },
  get willpower() { return t('levelup.blurb.willpower', 'Resists spells. A tenth of your Willpower is added to every saving throw.'); },
  get agility() { return t('levelup.blurb.agility', 'You hit more often and get hit less.'); },
  get endurance() { return isOnlinePage() ? t('levelup.blurb.enduranceOnline', 'More health each level. Online, your health never drops below your class’s average for your level at your current Endurance.') : t('levelup.blurb.endurance', 'More health each level from now on.'); },
  get personality() { return t('levelup.blurb.personality', 'Better prices, friendlier townspeople and better odds in court.'); },
  get speed() { return t('levelup.blurb.speed', 'You move and swing faster.'); },
  get luck() { return t('levelup.blurb.luck', 'Helps you hit and dodge, like Agility, and improves your loot.'); },
});

export const STAR_FIGURE = Object.freeze({
  box: Object.freeze({ w: 100, h: 62 }),
  stars: Object.freeze({
    strength: Object.freeze({ x: 10, y: 35 }),
    intelligence: Object.freeze({ x: 20, y: 16 }),
    willpower: Object.freeze({ x: 36, y: 31 }),
    agility: Object.freeze({ x: 52, y: 11 }),
    endurance: Object.freeze({ x: 27, y: 54 }),
    personality: Object.freeze({ x: 84, y: 15 }),
    speed: Object.freeze({ x: 92, y: 37 }),
    luck: Object.freeze({ x: 64, y: 51 }),
  }),
  edges: Object.freeze([
    Object.freeze(['strength', 'intelligence']),
    Object.freeze(['intelligence', 'agility']),
    Object.freeze(['agility', 'personality']),
    Object.freeze(['personality', 'speed']),
    Object.freeze(['speed', 'luck']),
    Object.freeze(['luck', 'endurance']),
    Object.freeze(['endurance', 'strength']),
    Object.freeze(['intelligence', 'willpower']),
    Object.freeze(['willpower', 'luck']),
  ]),
});

export const STAR_MIN_APART_X = 15;
export const STAR_MIN_APART_Y = 18;

export function crowdedStarPairs(fig = STAR_FIGURE) {
  const keys = Object.keys(fig.stars);
  const bad = [];
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const a = fig.stars[keys[i]], b = fig.stars[keys[j]];
      if (Math.abs(a.x - b.x) < STAR_MIN_APART_X && Math.abs(a.y - b.y) < STAR_MIN_APART_Y) bad.push([keys[i], keys[j]]);
    }
  }
  return bad;
}

export function viewOnlyScreen(entity, virtue = false) {
  const e = entity ?? {};
  const stats = { ...(e.stats ?? {}) };
  return {
    viewOnly: true,
    entity: e,
    cursor: 0,
    done: false,
    pool: 0,
    base: stats,
    working: { ...stats },
    isVirtueLevelUp: virtue,
    purse: 0,
    deltas: Object.fromEntries(STAT_KEYS_ORDER.map((k) => [k, 0])),
    s: virtue ? levelingSettings() : null,
    allMax: () => false,
    input(action) { if (action === 'confirm') this.done = true; },
  };
}

export const liveAttribute = (entity, key, permanent) =>
  liveStat({ stats: { [key]: permanent }, activeEffects: entity?.activeEffects, _mods: entity?._mods }, key);

const liveOf = (entity, key, value, canRaise) => {
  const live = liveAttribute(entity, key, value);
  return { live, capped: canRaise && liveAttribute(entity, key, value + 1) === live };
};

export function rolloutRows(screen) {
  if (!screen) return [];
  const virtue = levelUpLane(screen) === LANE_VIRTUE;
  return STAT_KEYS_ORDER.map((key, index) => {
    if (virtue) {
      const stats = screen.entity?.stats ?? {};
      const base = stats[key] ?? 0;
      const delta = screen.deltas?.[key] ?? 0;
      const canRaise = canRaiseAttribute(key, stats, screen.deltas ?? {}, screen.purse ?? 0, screen.s);
      return {
        key, index, label: attributeLabel(key),
        base, value: base + delta, delta,
        ...liveOf(screen.entity, key, base + delta, canRaise),
        cost: attributeOffset(key, screen.s),
        canRaise,
        canLower: canLowerAttribute(key, screen.deltas ?? {}),
      };
    }
    const base = screen.base?.[key] ?? 0;
    const value = screen.working?.[key] ?? base;
    const pool = screen.pool ?? 0;
    const canRaise = statUp(value, pool).working !== value;
    return {
      key, index, label: attributeLabel(key),
      base, value, delta: value - base,
      ...liveOf(screen.entity, key, value, canRaise),
      cost: 1,
      canRaise,
      canLower: statDown(value, base, pool).working !== value,
    };
  });
}

export function liveNote(row) {
  if (!row || row.live === row.value) return '';
  const said = row.live > row.value ? t('levelup.live.boosted', '{live} with its bonus', { live: row.live }) : t('levelup.live.lowered', 'Lowered to {live} for now', { live: row.live });
  return row.capped ? t('levelup.live.capped', '{said} (a point here won’t show)', { said }) : said;
}

export const liveTint = (row) => (!row ? '' : row.live > row.value ? 'boosted' : row.live < row.value ? 'lowered' : '');

export function starLabel(row) {
  const said = [row.live !== row.value ? t('levelup.star.permanent', '{name} {live} ({value} permanent)', { name: row.label, live: row.live, value: row.value })
    : t('levelup.star.value', '{name} {live}', { name: row.label, live: row.live })];
  if (row.delta > 0) said.push(t('levelup.star.raised', 'raised by {n}', { n: row.delta }));
  if (!row.canRaise) said.push(t('levelup.star.cannotRaise', 'can\'t raise'));
  if (row.capped) said.push(t('levelup.star.capped', 'a point here won\'t show for now'));
  return said.join(', ');
}

export const rolloutPool = (screen) =>
  (levelUpLane(screen) === LANE_VIRTUE ? (screen?.purse ?? 0) : (screen?.pool ?? 0));

export const poolLabel = (screen) =>
  (levelUpLane(screen) === LANE_VIRTUE ? remainingPointsLabel() : t('levelup.pool.bonus', 'Bonus points left'));

export const canAscend = (screen) => !!screen && (rolloutPool(screen) === 0 || allMaxed(screen));

export const allMaxed = (screen) => typeof screen?.allMax === 'function' && screen.allMax();

export const allMaxLine = () => t('levelup.allMax', 'Every attribute is maxed. Leftover points can’t be spent.');

export const refusalText = (screen) =>
  (levelUpLane(screen) === LANE_VIRTUE ? REMAINING_POINTS_ERROR : mustDistributeBonusPointsText());

export function corneredHint(screen) {
  if (!screen || rolloutPool(screen) <= 0) return null;
  if (rolloutRows(screen).some((r) => r.canRaise)) return null;
  return allMaxed(screen) ? allMaxLine() : TAKE_ONE_BACK_HINT;
}

export function pressAt(screen, key, action) {
  const index = STAT_KEYS_ORDER.indexOf(key);
  if (!screen || index < 0) return false;
  const before = rolloutPool(screen);
  screen.cursor = index;
  screen.input(action);
  return rolloutPool(screen) !== before;
}

export const focusAt = (screen, key) => {
  const index = STAT_KEYS_ORDER.indexOf(key);
  if (!screen || index < 0) return false;
  screen.cursor = index;
  return true;
};
export const raiseAt = (screen, key) => pressAt(screen, key, 'plus');
export const lowerAt = (screen, key) => pressAt(screen, key, 'minus');

export const focusedKey = (screen) => STAT_KEYS_ORDER[screen?.cursor ?? 0] ?? STAT_KEYS_ORDER[0];

export function ascend(screen) {
  if (!screen) return false;
  screen.input('confirm');
  return !!screen.done;
}

export function levelUpCrown(entity, screen) {
  const e = entity ?? {};
  const lane = levelUpLane(screen);
  const from = e.level ?? 1;
  const viewOnly = !!screen?.viewOnly;
  return {
    name: e.name ?? t('levelup.crown.adventurer', 'Adventurer'),
    race: e.race ?? '',
    career: e.career?.name ?? '',
    lane,
    viewOnly,
    from,
    to: (viewOnly || lane === LANE_OGHMA) ? from : (e.pendingLevel ?? from + 1),
  };
}

export function levelProgress(entity, screen) {
  const e = entity ?? {};
  if (atLevelCap(e)) return { now: 1, max: 1, carried: 0, label: t('levelup.progress.cap', 'Highest level reached'), cap: true };
  if (levelUpLane(screen) === LANE_VIRTUE || usesVirtueLeveling(e)) {
    return {
      now: levelBarProgress(e),
      max: LEVELUP_TOTAL,
      carried: e.levelRollUp ?? 0,
      label: t('levelup.progress.virtue', 'Progress to next level'),
    };
  }
  const span = (e.currentLevelUpSkillSum ?? 0) - (e.startingLevelUpSkillSum ?? 0) + 28;
  const per = LEVELUP_SKILL_SUM_PER_LEVEL;
  return {
    now: ((span % per) + per) % per,
    max: per,
    carried: 0,
    label: t('levelup.progress.classic', 'Skill progress to next level'),
  };
}

export const ROLE_COUNTS = 'counts';
export const ROLE_DROPPED = 'dropped';
export const ROLE_BEST = 'best';
export const ROLE_IDLE = 'idle';

export const ROLE_NOTE = Object.freeze({
  get [ROLE_COUNTS]() { return t('levelup.role.counts', 'Every point counts toward your next level.'); },
  get [ROLE_DROPPED]() { return t('levelup.role.dropped', 'Your lowest major skill. It doesn\'t count toward your next level.'); },
  get [ROLE_BEST]() { return t('levelup.role.best', 'Your highest minor skill, and the only minor skill that counts toward your next level.'); },
  get [ROLE_IDLE]() { return t('levelup.role.idle', 'Doesn\'t count toward your next level.'); },
});

export function levelSumRoles(entity) {
  const e = entity ?? {};
  const c = e.career ?? {};
  const value = (id) => (Array.isArray(e.skills) ? (e.skills[id] ?? 0) : 0);
  const roles = new Map();
  for (const id of c.primarySkills ?? []) roles.set(id, ROLE_COUNTS);
  const majors = [...(c.majorSkills ?? [])];
  for (const id of majors) roles.set(id, ROLE_COUNTS);
  if (majors.length) {
    let lowest = majors[0];
    for (const id of majors) if (value(id) < value(lowest)) lowest = id;
    roles.set(lowest, ROLE_DROPPED);
  }
  const minors = [...(c.minorSkills ?? [])];
  for (const id of minors) roles.set(id, ROLE_IDLE);
  if (minors.length) {
    let best = minors[0];
    for (const id of minors) if (value(id) > value(best)) best = id;
    roles.set(best, ROLE_BEST);
  }
  return roles;
}

export function riseRibbon(entity) {
  const e = entity ?? {};
  const c = e.career ?? {};
  const roles = levelSumRoles(e);
  const groups = new Map();
  for (const id of c.primarySkills ?? []) groups.set(id, t('levelup.group.primary', 'Primary'));
  for (const id of c.majorSkills ?? []) groups.set(id, t('levelup.group.major', 'Major'));
  for (const id of c.minorSkills ?? []) groups.set(id, t('levelup.group.minor', 'Minor'));
  const ids = [...groups.keys()];
  for (let id = 0; id < SKILL_NAMES.length; id++) {
    if (!groups.has(id) && skillRecentlyIncreased(e, id)) ids.push(id);
  }
  const capped = atLevelCap(e);
  const rows = ids.map((id) => ({
    id,
    name: SKILL_NAMES[id] ?? '',
    value: displaySkillValue(e, id),
    group: groups.get(id) ?? t('levelup.group.misc', 'Miscellaneous'),
    role: roles.get(id) ?? ROLE_IDLE,
    note: capped ? '' : ROLE_NOTE[roles.get(id) ?? ROLE_IDLE],
    risen: !!skillRecentlyIncreased(e, id),
  }));
  return rows.map((r, i) => ({ r, i }))
    .sort((a, b) => (Number(b.r.risen) - Number(a.r.risen)) || (a.i - b.i))
    .map(({ r }) => r);
}

export function levelUpVitals(entity) {
  const m = sheetModel(entity ?? {});
  return [
    { key: 'health', label: t('levelup.vital.health', 'Health'), now: m.health.now, max: m.health.max, fill: 'blood' },
    { key: 'fatigue', label: t('levelup.vital.fatigue', 'Fatigue'), now: m.fatigue.now, max: m.fatigue.max, fill: '' },
    { key: 'magicka', label: t('levelup.vital.magicka', 'Magicka'), now: m.magicka.now, max: m.magicka.max, fill: 'verdigris' },
  ];
}

export const starBrightness = (value) => Math.max(0, Math.min(1, (value ?? 0) / MAX_STAT_VALUE));

export function levelUpFrame(entity, screen, refused = false) {
  return {
    lane: levelUpLane(screen),
    crown: levelUpCrown(entity, screen),
    progress: levelProgress(entity, screen),
    pool: rolloutPool(screen),
    poolLabel: poolLabel(screen),
    rows: rolloutRows(screen),
    focus: focusedKey(screen),
    canAscend: canAscend(screen),
    refusal: (refused || screen?.refused) ? refusalText(screen) : null,
    cornered: corneredHint(screen),
  };
}

export function levelUpModel(entity, screen, refused = false) {
  return {
    ...levelUpFrame(entity, screen, refused),
    ribbon: riseRibbon(entity),
    vitals: levelUpVitals(entity),
  };
}
