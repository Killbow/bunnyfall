// @ts-check
// The bestiary kit's law: what one enemy file looks like and the problems that refuse it. Pure: no DOM, network or
// clock, and no imports but the boss's own pure laws, so the client, the relay, the check tool and tests all read it.
// Card: tools/codex/cards/bestiary-kit-overview.md.
import { wakingOk } from './waking.js';
import { siteOk, arenaOk, PHASES_MAX } from './arena.js';
import { roamsOk } from './roams.js';
import { BOSS_FX_SHEETS } from './bossFxSheets.js';

export const KIT_ID_MIN = 3200;
export const KIT_ID_MAX = 3583;
export const KIT_ARCHIVE_MIN = 9600;
export const KIT_ARCHIVE_MAX = 9899;
/** Ids and archives given before the kit, kept by a file with `legacyId: true` (the Magebreaker Sentinel). */
export const LEGACY_IDS = Object.freeze([3144]);
export const LEGACY_ARCHIVES = Object.freeze([9949]);

export const POSES = Object.freeze(['idle', 'windup', 'strike', 'hurt', 'dead']);
export const VIEWS = Object.freeze(['front', 'side', 'back']);
export const FAMILIES = Object.freeze(['beasts', 'undead', 'daedra', 'monsters', 'humans']);
export const STANCES = Object.freeze(['presses', 'keeps-distance', 'circles', 'corners', 'flanks', 'stalks']);
export const TACTICS = Object.freeze(['always', 'switch']);
export const SLUG_RE = /^[a-z][a-z0-9-]{1,47}$/;

export const KIT_LEVEL_MAX = 30;
export const COMBO_STEPS_MAX = 6;
export const COMBOS_MAX = 8;
export const SWAPS_MAX = 8;
export const STEP_GAP_MAX = 3;
export const RECOVER_MAX = 6;

/** The classic ceilings at a level: the most health of any classic monster row at or below it (net/foeBounds.js
 *  FOE_BOUND_ROWS), and the most damage (characters/enemyBasics.js). tools/bestiary.test.mjs recomputes both.
 *  Index 0 is level 1. */
export const KIT_CEILINGS = Object.freeze([
  [35, 4], [35, 15], [40, 15], [110, 15], [110, 15], [110, 15], [110, 15], [110, 15], [110, 15], [200, 50],
  [200, 50], [200, 50], [200, 50], [200, 50], [200, 50], [300, 50], [300, 100], [300, 100], [300, 100], [300, 100],
  [300, 100], [300, 100], [300, 100], [300, 100], [300, 100], [300, 100], [300, 100], [300, 100], [300, 100], [300, 100],
].map((r) => Object.freeze(r)));

/** @param {number} level */
export const kitCeiling = (level) => KIT_CEILINGS[Math.max(1, Math.min(KIT_LEVEL_MAX, level | 0)) - 1];

/** Every problem code, for the check tool's legend. */
export const PROBLEM_CODES = Object.freeze([
  'shape', 'slug', 'id-range', 'name', 'family', 'base', 'body', 'level', 'health', 'damage', 'armor', 'weight',
  'health-bound', 'damage-bound', 'fight', 'combo', 'move', 'pattern', 'stance', 'tactics', 'cooldown', 'spell-share',
  'pictures', 'archive-range', 'appears', 'drops', 'hook', 'boss', 'boss-site', 'boss-waking', 'boss-clues',
  'boss-arena', 'boss-phases', 'boss-rewards', 'boss-show', 'boss-roams',
]);

/**
 * @typedef {{ move: string, gap?: number, pattern?: string }} ComboStep
 * @typedef {{ steps: ComboStep[], recover: number, weight: number,
 *   when?: { range?: [number, number], healthBelow?: number, near?: number } }} Combo
 * @typedef {{ from: number[], places: { dungeon?: number[]|'any', region?: number[], wild?: boolean, climate?: number[] },
 *   level: [number, number], chance: number, night?: boolean, salt?: number }} Swap
 */

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
/**
 * @typedef {{ level: [number, number], health: [number, number], damage: [number, number], armor: number,
 *   weight: number, resist?: Record<string, number>, traits?: string[] }} Body
 * @typedef {{ combos: Combo[], stance: string, tactics: 'always'|'switch', cooldown?: [number, number],
 *   spellShare?: number }} Fight
 * @typedef {{ wash?: [number, number, number], dye?: number }} Wash   (a colour drawn over the sprite, any mode)
 */
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
/**
 * @typedef {({ mode: 'poses', scale: number|[number, number], archive?: number, motion?: Record<string, number> }
 *   | { mode: 'frames', archive: number, dir: string, records: Record<string, string[]>, scale?: number|[number, number],
 *       layout?: Record<string, number>, charge?: { ready: number, dash: number },
 *       corpse?: { record: number, byFacing?: boolean } }
 *   | { mode: 'base' }) & Wash} Pictures
 */
const num = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
/**
 * @typedef {{ slug: string, id: number, legacyId?: boolean, name: string, family: string, note?: string, base: number,
 *   gender?: 'male'|'female', body: Body, fight: Fight, pictures: Pictures, appears: Swap[],
 *   drops: { table: string, hook?: string }, hook?: string, boss?: any }} EnemyFile
 */
const pair = (v, lo, hi, f = int) => Array.isArray(v) && v.length === 2 && f(v[0], lo, hi) && f(v[1], lo, hi) && v[0] <= v[1];
/** A classic enemy id a kit file may borrow a career from: a monster (0-42) or a class (128-146). */
export const classicBase = (id) => int(id, 0, 42) || int(id, 128, 146);
const scaleOk = (s) => num(s, 0.1, 4) || (Array.isArray(s) && s.length === 2 && num(s[0], 0.1, 4) && num(s[1], 0.1, 4));

/**
 * The problems that refuse a file, as codes (empty when it passes). With `ctx`, moves, patterns and hooks are checked
 * against the real sets; without it only their shape is.
 * @param {any} file
 * @param {{ moves?: Set<string>, patterns?: Set<string>, hooks?: Set<string>, slugs?: Set<string> }} [ctx]
 * @returns {string[]}
 */
export function enemyProblems(file, ctx = {}) {
  /** @type {Set<string>} */
  const out = new Set();
  const no = (/** @type {string} */ code) => { out.add(code); };
  if (!isObj(file)) return ['shape'];
  if (typeof file.slug !== 'string' || !SLUG_RE.test(file.slug)) no('slug');
  if (file.legacyId === true ? !LEGACY_IDS.includes(file.id) : !int(file.id, KIT_ID_MIN, KIT_ID_MAX)) no('id-range');
  if (typeof file.name !== 'string' || !file.name.trim() || file.name.length > 48) no('name');
  if (!FAMILIES.includes(file.family)) no('family');
  if (file.note !== undefined && typeof file.note !== 'string') no('shape');
  if (!classicBase(file.base)) no('base');
  if (file.gender !== undefined && file.gender !== 'male' && file.gender !== 'female') no('shape');
  const hookOk = (h) => typeof h === 'string' && /^[a-z][a-zA-Z0-9-]{0,47}$/.test(h) && (!ctx.hooks || ctx.hooks.has(h));
  if (file.hook !== undefined && !hookOk(file.hook)) no('hook');

  const b = file.body;
  if (!isObj(b)) no('body');
  else {
    if (!pair(b.level, 1, KIT_LEVEL_MAX)) no('level');
    if (!pair(b.health, 1, 100000)) no('health');
    if (!pair(b.damage, 0, 10000)) no('damage');
    if (!int(b.armor, -12, 12)) no('armor');
    if (!int(b.weight, 0, 10000)) no('weight');
    if (b.resist !== undefined && !(isObj(b.resist) && Object.values(b.resist).every((v) => num(v, 0, 1)))) no('body');
    if (b.traits !== undefined && !(Array.isArray(b.traits) && b.traits.every((t) => typeof t === 'string'))) no('body');
    if (pair(b.level, 1, KIT_LEVEL_MAX) && !file.boss) {
      const [hp, dmg] = kitCeiling(b.level[1]);
      if (pair(b.health, 1, 100000) && b.health[1] > hp) no('health-bound');
      if (pair(b.damage, 0, 10000) && b.damage[1] > dmg) no('damage-bound');
    }
  }

  const f = file.fight;
  if (!isObj(f)) no('fight');
  else {
    if (!Array.isArray(f.combos) || !f.combos.length || f.combos.length > COMBOS_MAX) no('combo');
    else {
      for (const c of f.combos) comboProblems(c, ctx, no);
      // A move fires one pattern wherever the file uses it: the wire names the move and the seed, not the pattern.
      const fires = new Map(), phased = Array.isArray(file.boss?.phases) ? file.boss.phases.flatMap((p) => (Array.isArray(p?.combos) ? p.combos : [])) : [];
      for (const c of [...f.combos, ...phased]) for (const s of Array.isArray(c?.steps) ? c.steps : []) {
        if (!s?.pattern) continue;
        if (fires.has(s.move) && fires.get(s.move) !== s.pattern) no('pattern');
        fires.set(s.move, s.pattern);
      }
    }
    if (!STANCES.includes(f.stance)) no('stance');
    if (!TACTICS.includes(f.tactics)) no('tactics');
    if (f.cooldown !== undefined && !pair(f.cooldown, 0.5, 30, num)) no('cooldown');
    if (f.spellShare !== undefined && !num(f.spellShare, 0, 1)) no('spell-share');
  }

  const p = file.pictures;
  if (!isObj(p)) no('pictures');
  else if (p.mode === 'poses') {
    if (!scaleOk(p.scale)) no('pictures');
    if (p.motion !== undefined && !(isObj(p.motion) && Object.values(p.motion).every((v) => num(v, 0, 4)))) no('pictures');
    // Poses take the archive matching their id (KIT_ARCHIVE_MIN + id - KIT_ID_MIN) unless they name one.
    const arch = p.archive ?? (int(file.id, KIT_ID_MIN, KIT_ID_MAX) ? KIT_ARCHIVE_MIN + file.id - KIT_ID_MIN : -1);
    if (!int(arch, KIT_ARCHIVE_MIN, KIT_ARCHIVE_MAX)) no('archive-range');
  } else if (p.mode === 'frames') {
    if (file.legacyId === true ? !LEGACY_ARCHIVES.includes(p.archive) : !int(p.archive, KIT_ARCHIVE_MIN, KIT_ARCHIVE_MAX)) no('archive-range');
    const names = (v) => Array.isArray(v) && v.length > 0 && v.length <= 8 && v.every((n) => typeof n === 'string' && /^[a-z0-9][a-z0-9-]{0,47}$/.test(n));
    if (typeof p.dir !== 'string' || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(p.dir)) no('pictures');
    if (!isObj(p.records) || !Object.entries(p.records).every(([k, v]) => /^\d{1,3}$/.test(k) && Number(k) <= 255 && names(v))) no('pictures');
    if (p.layout !== undefined && !(isObj(p.layout) && Object.values(p.layout).every((v) => int(v, 0, 255)))) no('pictures');
    if (p.charge !== undefined && !(isObj(p.charge) && int(p.charge.ready, 0, 255) && int(p.charge.dash, 0, 255))) no('pictures');
    if (p.scale !== undefined && !scaleOk(p.scale)) no('pictures');
    if (p.corpse !== undefined && !(isObj(p.corpse) && int(p.corpse.record, 0, 255))) no('pictures');
  } else if (p.mode !== 'base') no('pictures');   // base: the base enemy's own sprites, no art of its own
  if (isObj(p) && p.wash !== undefined && !(Array.isArray(p.wash) && p.wash.length === 3 && p.wash.every((v) => num(v, 0, 2)))) no('pictures');
  if (isObj(p) && p.dye !== undefined && !num(p.dye, 0, 1)) no('pictures');

  if (!Array.isArray(file.appears) || file.appears.length > SWAPS_MAX) no('appears');
  else for (const s of file.appears) if (!swapOk(s)) no('appears');

  const d = file.drops;
  if (!isObj(d) || typeof d.table !== 'string' || !/^[A-Z]$/.test(d.table) || (d.hook !== undefined && !hookOk(d.hook))) no('drops');
  if (file.boss !== undefined) bossProblems(file, ctx, no);
  return [...out];
}

/** @param {any} c @param {{ moves?: Set<string>, patterns?: Set<string> }} ctx @param {(code: string) => void} no */
function comboProblems(c, ctx, no) {
  if (!isObj(c) || !Array.isArray(c.steps) || !c.steps.length || c.steps.length > COMBO_STEPS_MAX) { no('combo'); return; }
  if (!num(c.recover, 0, RECOVER_MAX) || !num(c.weight, 0.001, 1000)) no('combo');
  for (const s of c.steps) {
    if (!isObj(s) || typeof s.move !== 'string' || !s.move) { no('combo'); continue; }
    if (ctx.moves && !ctx.moves.has(s.move)) no('move');
    if (s.gap !== undefined && !num(s.gap, 0, STEP_GAP_MAX)) no('combo');
    if (s.pattern !== undefined && (typeof s.pattern !== 'string' || (ctx.patterns && !ctx.patterns.has(s.pattern)))) no('pattern');
  }
  const w = c.when;
  if (w !== undefined) {
    if (!isObj(w)) no('combo');
    else {
      if (w.range !== undefined && !pair(w.range, 0, 100, num)) no('combo');
      if (w.healthBelow !== undefined && !num(w.healthBelow, 0, 1)) no('combo');
      if (w.near !== undefined && !int(w.near, 0, 16)) no('combo');
    }
  }
}

/** The bounds of a boss's own repeat lock (`rewards.againS`); without one, a week (server-account/src/bestiary.js). */
export const BOSS_AGAIN_MIN_S = 3600;
export const BOSS_AGAIN_MAX_S = 30 * 24 * 3600;
export const CLUE_KINDS = Object.freeze(['rumour', 'book', 'npc', 'landmark']);
export const CLUES_MAX = 8;
/** The events of a boss's fight its show plays sheets on (bestiary/bossShow.js), and how many sheets one plays. */
export const SHOW_EVENTS = Object.freeze(['wake', 'phase', 'adds', 'water', 'falls']);
export const SHOW_FX_MAX = 3;
const KEY_RE = /^[a-z][a-z0-9-]{0,47}$/;

/** A boss's problems: a hidden one has its site, waking, clues, arena, phases and rewards, and never swaps in.
 *  @param {any} file @param {{ moves?: Set<string>, patterns?: Set<string>, hooks?: Set<string>, slugs?: Set<string> }} ctx
 *  @param {(code: string) => void} no */
function bossProblems(file, ctx, no) {
  const b = file.boss;
  if (!isObj(b) || (b.kind !== 'hidden' && b.kind !== 'duty')) { no('boss'); return; }
  if (Array.isArray(file.appears) && file.appears.length) no('appears');
  // A duty boss stands in a Duty Finder run (systems/duty/dutyFoes.js): its phases and show alone, no site or claim.
  if (b.kind === 'duty') { phaseProblems(b.phases ?? [], ctx, no); if (b.show !== undefined && !showOk(b.show)) no('boss-show'); return; }
  if (!siteOk(b.site)) no('boss-site');
  // a roaming boss (roams.js) moves its wild site each day; its plaque has no one place to stand
  if (b.roams !== undefined && (!roamsOk(b.roams) || !b.site?.wild || b.site.wild.plaque !== undefined)) no('boss-roams');
  if (!wakingOk(b.waking)) no('boss-waking');
  const clueOk = (c) => isObj(c) && CLUE_KINDS.includes(c.kind) && typeof c.ref === 'string' && c.ref.length > 0 && c.ref.length <= 64
    && (c.text === undefined || (typeof c.text === 'string' && c.text.length <= 400))
    && (c.kind !== 'landmark' || (Array.isArray(c.at) && c.at.length === 2 && c.at.every((v) => num(v, 0, 1 << 25))));   // a carving's native spot
  if (!Array.isArray(b.clues) || !b.clues.length || b.clues.length > CLUES_MAX || !b.clues.every(clueOk)) no('boss-clues');
  if (!arenaOk(b.arena)) no('boss-arena');
  phaseProblems(b.phases ?? [], ctx, no);
  const r = b.rewards;
  const hookOk = (h) => typeof h === 'string' && /^[a-z][a-zA-Z0-9-]{0,47}$/.test(h) && (!ctx.hooks || ctx.hooks.has(h));
  if (!isObj(r) || !hookOk(r.item) || typeof r.trophy !== 'string' || !KEY_RE.test(r.trophy)
    || typeof r.title !== 'string' || !r.title.trim() || r.title.length > 40
    || (r.plaque !== undefined && (typeof r.plaque !== 'string' || r.plaque.length > 120))
    // `againS`: how old a character's last rewarded kill must be before the next rewards (the account service's lock)
    || (r.againS !== undefined && !(Number.isInteger(r.againS) && r.againS >= BOSS_AGAIN_MIN_S && r.againS <= BOSS_AGAIN_MAX_S))) no('boss-rewards');
  if (b.hook !== undefined && !hookOk(b.hook)) no('hook');
  if (b.show !== undefined && !showOk(b.show)) no('boss-show');
}

/** A boss's phases: each below the last, with its own combos, stance and adds. @param {any} ph @param {any} ctx @param {(code: string) => void} no */
function phaseProblems(ph, ctx, no) {
  if (!Array.isArray(ph) || ph.length > PHASES_MAX) no('boss-phases');
  else {
    let last = 1;
    for (const p of ph) {
      if (!isObj(p) || !num(p.below, 0.01, 0.99) || !(p.below < last)) { no('boss-phases'); continue; }
      last = p.below;
      if (p.combos !== undefined) {
        if (!Array.isArray(p.combos) || !p.combos.length || p.combos.length > COMBOS_MAX) no('boss-phases');
        else for (const c of p.combos) comboProblems(c, ctx, no);
      }
      if (p.stance !== undefined && !STANCES.includes(p.stance)) no('boss-phases');
      if (p.pictures !== undefined && !isObj(p.pictures)) no('boss-phases');
      if (p.adds !== undefined && !(Array.isArray(p.adds) && p.adds.length <= 4 && p.adds.every((a) => isObj(a)
        && typeof a.slug === 'string' && SLUG_RE.test(a.slug) && (!ctx.slugs || ctx.slugs.has(a.slug)) && int(a.n, 1, 6)))) no('boss-phases');
    }
  }
}

/** A boss's show: a theme's name (public/sfx/bestiary/<theme>.mp3, which the check tool finds) and baked sheets by event. @param {any} v */
function showOk(v) {
  if (!isObj(v) || (v.theme !== undefined && !(typeof v.theme === 'string' && KEY_RE.test(v.theme)))) return false;
  if (v.fx === undefined) return true;
  return isObj(v.fx) && Object.entries(v.fx).every(([k, l]) => SHOW_EVENTS.includes(k) && Array.isArray(l) && l.length >= 1 && l.length <= SHOW_FX_MAX
    && l.every((n) => typeof n === 'string' && Object.hasOwn(BOSS_FX_SHEETS, n)));
}

/** @param {any} s */
function swapOk(s) {
  if (!isObj(s) || !Array.isArray(s.from) || !s.from.length || !s.from.every((id) => int(id, 0, 65535))) return false;
  const pl = s.places;
  if (!isObj(pl)) return false;
  const ints = (a) => Array.isArray(a) && a.every((v) => int(v, 0, 255));
  if (pl.dungeon !== undefined && pl.dungeon !== 'any' && !ints(pl.dungeon)) return false;
  if (pl.region !== undefined && !ints(pl.region)) return false;
  if (pl.climate !== undefined && !ints(pl.climate)) return false;
  if (pl.wild !== undefined && typeof pl.wild !== 'boolean') return false;
  if (pl.dungeon === undefined && pl.wild !== true) return false;   // a swap must happen somewhere
  if (!pair(s.level, 1, 99)) return false;
  if (!num(s.chance, 0.0001, 1)) return false;
  if (s.night !== undefined && typeof s.night !== 'boolean') return false;
  if (s.salt !== undefined && !int(s.salt, 0, 0xffffffff)) return false;
  return true;
}

/** A file's salt for slot swaps: FNV-1a of its slug, unless a swap names its own (the Sentinel keeps its old one).
 *  @param {string} slug */
export function slugSalt(slug) {
  let h = 0x811c9dc5;
  for (let i = 0; i < slug.length; i++) { h ^= slug.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
