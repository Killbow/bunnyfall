// @ts-check
import { VANILLA_ENEMY_BASICS, enemyDisplayName } from '../characters/enemyBasics.js';
import { drawBelow } from './dice.js';
import { roundToInt } from '../world/mathf.js';

export const KG_COLS = 15;
export const KG_ROWS = 13;
export const KG_ZONE_TOP = 3;
export const KG_ZONE_BOTTOM = 9;
export const KG_TILE = Object.freeze({ floor: 0, wall: 1, pillar: 2, water: 3 });
export const KG_KING_CELL = Object.freeze([7, 12]);
export const KG_HAZARD_KINDS = Object.freeze(['fire', 'spikes', 'poison']);
export const KG_HAZARD_DAMAGE = Object.freeze({ fire: 8, spikes: 6, poison: 5 });
export const KG_HAZARD_PAIRS_AT_START = 3;
export const KG_HAZARD_SPAWN_EVERY = 2;
export const KG_MAX_HAZARDS = 14;
export const KG_HAZARD_TRIES = 40;
export const KG_MAP_TRIES = 30;
export const KG_PLAYABLE_SHARE = 0.97;
export const KG_UNREACHABLE = 9999;
export const KG_POINT_BUDGET = 300;
export const KG_MAX_UNITS = 12;
export const KG_MIN_COST = 6;
export const KG_COST_SCALE = 1;
export const KG_RANGED_COST_FACTOR = 1.35;
export const KG_DAMAGE_PER_LEVEL = 2;
export const KG_RANGED_DAMAGE_FACTOR = 0.75;
export const KG_KING_LEVEL = 8;
export const KG_KING_HP = 70;
export const KG_CLASS_LEVEL = 6;
export const KG_CLASS_HP = 30;
export const KG_RANGED_CLASSES = Object.freeze([128, 131, 141, 142]);
export const KG_KING_CLASSES = Object.freeze([145, 143]);
export const KG_ACTIONS_PER_TURN = 2;
export const KG_POTIONS_PER_SIDE = 3;
export const KG_POTION_HEAL = 30;
export const KG_POTIONS_MAX = 9;
export const KG_BUDGET_MAX = 10_000;
export const KG_MOVE_RANGE = 3;
export const KG_RANGED_RANGE = 4;
export const KG_SIGHT_SAMPLES = 4;
export const KG_BLOW_LOW = 0.8;
export const KG_BLOW_SPREAD = 0.4;
export const KG_AUTOFILL_ROUNDS = 200;
export const KG_AUTOFILL_RANGED = 2;
export const KG_AUTOFILL_LEAN = 0.5;
export const KG_RAND_DRAWS_MAX = 100_000;

export const KG_LAYOUTS = Object.freeze([
  Object.freeze({ key: 'pillared-hall', floor: Object.freeze([Object.freeze([0.27, 0.27, 0.3]), Object.freeze([0.36, 0.36, 0.4])]) }),
  Object.freeze({ key: 'guard-rooms', floor: Object.freeze([Object.freeze([0.3, 0.23, 0.17]), Object.freeze([0.4, 0.31, 0.22])]) }),
  Object.freeze({ key: 'ruined-keep', floor: Object.freeze([Object.freeze([0.24, 0.29, 0.2]), Object.freeze([0.32, 0.38, 0.26])]) }),
  Object.freeze({ key: 'moat-and-bridges', floor: Object.freeze([Object.freeze([0.4, 0.35, 0.24]), Object.freeze([0.49, 0.43, 0.3])]) }),
]);
export const KG_OPEN_FIELD = Object.freeze({ key: 'open-field', floor: Object.freeze([Object.freeze([0.24, 0.29, 0.2]), Object.freeze([0.32, 0.38, 0.26])]) });

export const KG_COMMANDS = Object.freeze(['move', 'attack', 'potion', 'end']);

// Unit stats, costs, and blow rolls are computed in single precision to match the original mod.
const f32 = Math.fround;

/** @typedef {{id: number, name: string, level: number, hp: number, atk: number, cost: number, ranged: boolean, king: boolean}} GambitUnit */

/**
 * @param {number} mobileType
 * @param {{king?: boolean, ranged?: boolean}} [o]
 * @returns {GambitUnit|null}
 */
export function makeUnit(mobileType, { king = false, ranged = false } = {}) {
  const row = Number.isInteger(mobileType) ? VANILLA_ENEMY_BASICS[String(mobileType)] : undefined;
  if (!row) return null;
  const calling = mobileType >= 128;
  if (!king && !calling && !(Number.isInteger(row.level) && Number.isInteger(row.minHealth) && Number.isInteger(row.maxHealth))) return null;
  const level = king ? KG_KING_LEVEL : calling ? KG_CLASS_LEVEL : row.level;
  const hp = king ? KG_KING_HP : calling ? KG_CLASS_HP : Math.max(1, Math.trunc((row.minHealth + row.maxHealth) / 2));
  const atk = Math.max(1, roundToInt(f32(f32(f32(level) * KG_DAMAGE_PER_LEVEL) * f32(ranged ? KG_RANGED_DAMAGE_FACTOR : 1))));
  const worth = f32(f32(f32(Math.sqrt(f32(hp * atk))) * KG_COST_SCALE) * f32(ranged ? KG_RANGED_COST_FACTOR : 1));
  return Object.freeze({ id: mobileType, name: enemyDisplayName(mobileType), level, hp, atk, cost: king ? 0 : Math.max(KG_MIN_COST, roundToInt(worth)), ranged, king });
}

const ordinal = (/** @type {string} */ a, /** @type {string} */ b) => (a < b ? -1 : a > b ? 1 : 0);

export const KG_ROSTER = Object.freeze(buildRoster());
function buildRoster() {
  /** @type {GambitUnit[]} */
  const out = [];
  for (const key of Object.keys(VANILLA_ENEMY_BASICS)) {
    const id = Number(key), row = VANILLA_ENEMY_BASICS[key];
    if (!(row.maleTexture > 0)) continue;
    let ranged;
    if (id < 128) ranged = row.hasRangedAttack1 === true;
    else if (KG_RANGED_CLASSES.includes(id)) ranged = true;
    else continue;
    const u = makeUnit(id, { ranged });
    if (u) out.push(u);
  }
  return out.sort((a, b) => a.cost - b.cost || ordinal(a.name, b.name) || a.id - b.id);
}
const BY_ID = new Map(KG_ROSTER.map((u) => [u.id, u]));
/**
 * @param {number} id
 * @returns {GambitUnit|null}
 */
export const rosterUnit = (id) => BY_ID.get(id) ?? null;
export const KG_KINGS = Object.freeze(KG_KING_CLASSES.map((id) => makeUnit(id, { king: true })));

/** @param {number[]} ids */
export function armyCost(ids) {
  let sum = 0;
  for (const id of ids) sum += rosterUnit(id)?.cost ?? 0;
  return sum;
}

/**
 * @param {any} ids
 * @param {number} [budget]
 */
export function armyRefusal(ids, budget = KG_POINT_BUDGET) {
  if (!Array.isArray(ids) || !Array.from(ids).every(Number.isInteger)) return 'shape';
  if (!ids.length) return 'empty';
  if (ids.length > KG_MAX_UNITS) return 'units';
  if (!ids.every((id) => BY_ID.has(id))) return 'unit';
  return armyCost(ids) > budget ? 'points' : null;
}

/**
 * @param {number[]} army
 * @param {number} id
 * @param {number} [budget]
 */
export function canRecruit(army, id, budget = KG_POINT_BUDGET) {
  const u = rosterUnit(id);
  return !!u && army.length < KG_MAX_UNITS && armyCost(army) + u.cost <= budget;
}

/**
 * @param {number[]} army
 * @param {number} budget
 * @param {() => number} source
 * @returns {number[]|null}
 */
export function autoFill(army, budget, source) {
  const out = army.slice();
  const rand32 = checkedRand32(source);
  let money = budget - armyCost(out);
  try {
    for (let round = 0; out.length < KG_MAX_UNITS && round < KG_AUTOFILL_ROUNDS; round++) {
      let list = KG_ROSTER.filter((u) => u.cost <= money);
      if (!list.length) break;
      if (out.filter((id) => rosterUnit(id)?.ranged).length < KG_AUTOFILL_RANGED && f32(nextDouble(rand32)) < f32(KG_AUTOFILL_LEAN)) {
        const ranged = list.filter((u) => u.ranged);
        if (ranged.length) list = ranged;
      }
      let u = list[drawBelow(list.length, rand32)];
      const v = list[drawBelow(list.length, rand32)];
      if (v.cost > u.cost) u = v;
      out.push(u.id);
      money -= u.cost;
    }
  } catch { return null; }
  return out;
}

/** @param {() => number} rand32 */
export const nextDouble = (rand32) => (rand32() >>> 0) / 4294967296;

export const cellIndex = (/** @type {number} */ c, /** @type {number} */ r) => r * KG_COLS + c;
export const inBounds = (/** @type {number} */ c, /** @type {number} */ r) => c >= 0 && c < KG_COLS && r >= 0 && r < KG_ROWS;
/**
 * @param {number[]} tiles
 * @param {number} c
 * @param {number} r
 */
export const tileAt = (tiles, c, r) => (inBounds(c, r) ? tiles[cellIndex(c, r)] : -1);
/**
 * @param {number[]} tiles
 * @param {number} c
 * @param {number} r
 */
export const isPassable = (tiles, c, r) => tileAt(tiles, c, r) === KG_TILE.floor;
/**
 * @param {number[]} tiles
 * @param {number} c
 * @param {number} r
 */
export const blocksSight = (tiles, c, r) => { const t = tileAt(tiles, c, r); return t === KG_TILE.wall || t === KG_TILE.pillar; };

const STEPS = Object.freeze([Object.freeze([1, 0]), Object.freeze([-1, 0]), Object.freeze([0, 1]), Object.freeze([0, -1])]);

/**
 * @param {() => number} rand32
 * @param {number} a
 * @param {number} b
 */
const rand = (rand32, a, b) => a + drawBelow(b - a, rand32);

function setTile(/** @type {number[]} */ tiles, /** @type {number} */ c, /** @type {number} */ r, /** @type {number} */ t) {
  if (c >= 0 && c < KG_COLS && r >= KG_ZONE_TOP && r <= KG_ZONE_BOTTOM) {
    tiles[cellIndex(c, r)] = t;
    tiles[cellIndex(KG_COLS - 1 - c, KG_ROWS - 1 - r)] = t;
  }
}
function placeWallCell(/** @type {number[]} */ tiles, /** @type {number} */ c, /** @type {number} */ r) {
  if (c >= 1 && c <= KG_COLS - 2 && r >= KG_ZONE_TOP && r <= KG_ZONE_BOTTOM && tiles[cellIndex(c, r)] === KG_TILE.floor) setTile(tiles, c, r, KG_TILE.wall);
}
function randomChunks(/** @type {number[]} */ tiles, /** @type {number} */ count, /** @type {() => number} */ rand32) {
  for (let i = 0; i < count; i++) {
    const c = rand(rand32, 1, 14), r = rand(rand32, 3, 7), shape = rand(rand32, 0, 5);
    placeWallCell(tiles, c, r);
    if (shape === 1) placeWallCell(tiles, c + 1, r);
    else if (shape === 2) placeWallCell(tiles, c, r + 1);
    else if (shape === 3) { placeWallCell(tiles, c + 1, r); placeWallCell(tiles, c, r + 1); }
    else if (shape === 4) { placeWallCell(tiles, c - 1, r); placeWallCell(tiles, c + 1, r); }
  }
}

/**
 * @param {number[]} tiles
 * @param {number} c
 * @param {number} r
 */
export function pathMap(tiles, c, r) {
  const dist = new Array(KG_COLS * KG_ROWS).fill(KG_UNREACHABLE);
  if (!inBounds(c, r)) return dist;
  dist[cellIndex(c, r)] = 0;
  const queue = [[c, r]];
  for (let q = 0; q < queue.length; q++) {
    const [x, y] = queue[q];
    for (const [dx, dy] of STEPS) {
      const nx = x + dx, ny = y + dy;
      if (isPassable(tiles, nx, ny) && dist[cellIndex(nx, ny)] === KG_UNREACHABLE) {
        dist[cellIndex(nx, ny)] = dist[cellIndex(x, y)] + 1;
        queue.push([nx, ny]);
      }
    }
  }
  return dist;
}

/** @param {number[]} tiles */
export function mapIsPlayable(tiles) {
  const [kc, kr] = KG_KING_CELL;
  const dist = pathMap(tiles, kc, kr);
  if (dist[cellIndex(kc, KG_ROWS - 1 - kr)] >= KG_UNREACHABLE) return false;
  let floor = 0, reached = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] !== KG_TILE.floor) continue;
    floor++;
    if (dist[i] < KG_UNREACHABLE) reached++;
  }
  return f32(reached) >= f32(f32(floor) * f32(KG_PLAYABLE_SHARE));
}

/** @typedef {{col: number, row: number, kind: string, active: boolean}} GambitHazard */
/** @typedef {{id: number, side: number, unit: number, king: boolean, ranged: boolean, col: number, row: number, level: number, hp: number, maxHp: number, atk: number}} GambitPiece */
/** @typedef {{tiles: number[], hazards: GambitHazard[], pieces: GambitPiece[]}} GambitBoard */

/**
 * @param {{hazards: GambitHazard[]}} board
 * @param {number} c
 * @param {number} r
 */
export const hazardAt = (board, c, r) => board.hazards.find((h) => h.col === c && h.row === r) ?? null;
/** @param {number} round */
export const warningsArmAt = (round) => round + ((KG_HAZARD_SPAWN_EVERY - ((round + 1) % KG_HAZARD_SPAWN_EVERY)) % KG_HAZARD_SPAWN_EVERY);
/**
 * @param {{pieces: GambitPiece[]}} board
 * @param {number} c
 * @param {number} r
 */
export const pieceAt = (board, c, r) => board.pieces.find((p) => p.col === c && p.row === r) ?? null;
/**
 * @param {{pieces: GambitPiece[]}} board
 * @param {number} id
 */
export const pieceById = (board, id) => board.pieces.find((p) => p.id === id) ?? null;

/** @param {GambitBoard} board */
function freeForHazard(board, /** @type {number} */ c, /** @type {number} */ r) {
  return isPassable(board.tiles, c, r) && !hazardAt(board, c, r) && !pieceAt(board, c, r);
}
/** @param {GambitBoard} board */
function spawnHazardPair(board, /** @type {boolean} */ active, /** @type {() => number} */ rand32) {
  for (let i = 0; i < KG_HAZARD_TRIES; i++) {
    const c = rand(rand32, 0, KG_COLS), r = rand(rand32, KG_ZONE_TOP, KG_ZONE_BOTTOM + 1);
    const mc = KG_COLS - 1 - c, mr = KG_ROWS - 1 - r;
    if ((c !== mc || r !== mr) && freeForHazard(board, c, r) && freeForHazard(board, mc, mr)) {
      const kind = KG_HAZARD_KINDS[rand(rand32, 0, KG_HAZARD_KINDS.length)];
      board.hazards.push({ col: c, row: r, kind, active }, { col: mc, row: mr, kind, active });
      return true;
    }
  }
  return false;
}

const clearTiles = () => new Array(KG_COLS * KG_ROWS).fill(KG_TILE.floor);

// Draws from rand32 follow the original mod's order, so the sequence of calls must not change.
/** @param {() => number} rand32 */
export function buildMap(rand32) {
  for (let i = 0; i < KG_MAP_TRIES; i++) {
    const tiles = clearTiles(), board = { tiles, hazards: [], pieces: [] };
    const which = rand(rand32, 0, KG_LAYOUTS.length);
    if (which === 0) {
      for (let r = 3; r <= 9; r += 2) for (let c = 1; c < 14; c += 3) setTile(tiles, c, r, KG_TILE.pillar);
      randomChunks(tiles, 2, rand32);
    } else if (which === 1) {
      const k = rand(rand32, 1, 4);
      for (let c = 0; c < KG_COLS; c++) if (c !== k && c !== 7 && c !== 14 - k) setTile(tiles, c, 5, KG_TILE.wall);
      setTile(tiles, 5, 6, KG_TILE.wall);
      randomChunks(tiles, 2, rand32);
    } else if (which === 2) {
      randomChunks(tiles, 8, rand32);
    } else {
      const k = rand(rand32, 2, 6);
      for (let c = 0; c < KG_COLS; c++) if (c !== k && c !== 7 && c !== 14 - k) setTile(tiles, c, 6, KG_TILE.water);
      randomChunks(tiles, 3, rand32);
    }
    for (let n = 0; n < KG_HAZARD_PAIRS_AT_START; n++) spawnHazardPair(board, true, rand32);
    if (mapIsPlayable(tiles)) return { tiles, hazards: board.hazards, layout: KG_LAYOUTS[which].key };
  }
  const board = { tiles: clearTiles(), hazards: [], pieces: [] };
  for (let n = 0; n < KG_HAZARD_PAIRS_AT_START; n++) spawnHazardPair(board, true, rand32);
  return { tiles: board.tiles, hazards: board.hazards, layout: KG_OPEN_FIELD.key };
}

export const KG_CENTER_OUT = Object.freeze((() => {
  const mid = KG_KING_CELL[0], out = [mid];
  for (let i = 1; i < KG_COLS; i++) {
    if (mid - i >= 0) out.push(mid - i);
    if (mid + i < KG_COLS) out.push(mid + i);
  }
  return out;
})());

function placeArmy(/** @type {GambitPiece[]} */ pieces, /** @type {number[]} */ ids, /** @type {number} */ side, /** @type {{n: number}} */ next) {
  const [kc, kr] = KG_KING_CELL;
  const add = (/** @type {GambitUnit} */ u, /** @type {number} */ col, /** @type {number} */ row) => {
    if (side === 1) { col = KG_COLS - 1 - col; row = KG_ROWS - 1 - row; }
    pieces.push({ id: next.n++, side, unit: u.id, king: u.king, ranged: u.ranged, col, row, level: u.level, hp: u.hp, maxHp: u.hp, atk: u.atk });
  };
  add(KG_KINGS[side], kc, kr);
  /** @type {number[][]} */ const back = [], middle = [], front = [];
  for (const c of KG_CENTER_OUT) {
    if (c !== kc) back.push([c, kr]);
    middle.push([c, kr - 1]);
    front.push([c, kr - 2]);
  }
  const units = ids.map(rosterUnit).sort((a, b) => b.cost - a.cost || a.id - b.id);
  for (const u of units) {
    const slot = u.ranged ? (back.shift() ?? front.shift() ?? middle.shift()) : (middle.shift() ?? front.shift() ?? back.shift());
    if (slot) add(u, slot[0], slot[1]);
  }
}

/** @typedef {GambitBoard & {layout: string, turn: number, actions: number, round: number, potions: number[], ending: boolean, over: {winner: number, fallen: number}|null}} GambitState */

const SIDES = Object.freeze([0, 1]);

/**
 * @param {any} source
 * @returns {() => number}
 */
export function checkedRand32(source) {
  let draws = 0;
  return () => {
    const v = source();
    if (!Number.isInteger(v) || v < 0 || v > 0xFFFFFFFF || ++draws > KG_RAND_DRAWS_MAX) throw new Error('rand32');
    return v;
  };
}

/**
 * @param {{armies: number[][], rand32: () => number, potions?: number[], budgets?: number[]}} p
 * @returns {GambitState|null}
 */
export function newGambit({ armies, rand32: source, potions = [KG_POTIONS_PER_SIDE, KG_POTIONS_PER_SIDE], budgets = [KG_POINT_BUDGET, KG_POINT_BUDGET] }) {
  if (!Array.isArray(armies) || armies.length !== 2 || typeof source !== 'function') return null;
  if (!Array.isArray(budgets) || budgets.length !== 2 || !SIDES.every((s) => Number.isInteger(budgets[s]) && budgets[s] >= 0 && budgets[s] <= KG_BUDGET_MAX)) return null;
  if (!Array.isArray(potions) || potions.length !== 2 || !SIDES.every((s) => Number.isInteger(potions[s]) && potions[s] >= 0 && potions[s] <= KG_POTIONS_MAX)) return null;
  if (SIDES.some((s) => armyRefusal(armies[s], budgets[s]) !== null)) return null;
  let map;
  try { map = buildMap(checkedRand32(source)); } catch { return null; }
  /** @type {GambitPiece[]} */ const pieces = [];
  const next = { n: 0 };
  placeArmy(pieces, armies[0], 0, next);
  placeArmy(pieces, armies[1], 1, next);
  return { layout: map.layout, tiles: map.tiles, hazards: map.hazards, pieces, turn: 0, actions: KG_ACTIONS_PER_TURN, round: 1, potions: potions.slice(), ending: false, over: null };
}

export const distance = (/** @type {number} */ c1, /** @type {number} */ r1, /** @type {number} */ c2, /** @type {number} */ r2) => Math.abs(c1 - c2) + Math.abs(r1 - r2);
/** @param {{ranged: boolean}} p */
export const rangeOf = (p) => (p.ranged ? KG_RANGED_RANGE : 1);
export function roundDiv(/** @type {number} */ num, /** @type {number} */ den) {
  const q = Math.trunc((2 * Math.abs(num) + den) / (2 * den));
  return num >= 0 ? q : -q;
}
/**
 * @param {number[]} tiles
 * @param {number} c1
 * @param {number} r1
 * @param {number} c2
 * @param {number} r2
 */
export function hasLineOfSight(tiles, c1, r1, c2, r2) {
  const dc = c2 - c1, dr = r2 - r1, n = Math.max(Math.abs(dc), Math.abs(dr)) * KG_SIGHT_SAMPLES;
  for (let i = 1; i < n; i++) {
    const c = c1 + roundDiv(dc * i, n), r = r1 + roundDiv(dr * i, n);
    if ((c !== c1 || r !== r1) && (c !== c2 || r !== r2) && blocksSight(tiles, c, r)) return false;
  }
  return true;
}
/**
 * @param {GambitBoard} board
 * @param {GambitPiece} p
 * @param {number} col
 * @param {number} row
 * @param {GambitPiece} target
 */
export function targetInRange(board, p, col, row, target) {
  const d = distance(col, row, target.col, target.row);
  if (d < 1 || d > rangeOf(p)) return false;
  return !(p.ranged && d > 1 && !hasLineOfSight(board.tiles, col, row, target.col, target.row));
}
/**
 * @param {GambitBoard} board
 * @param {GambitPiece} p
 */
export const foesInRange = (board, p) => board.pieces.filter((o) => o.side !== p.side && targetInRange(board, p, p.col, p.row, o));
/**
 * @param {GambitBoard} board
 * @param {GambitPiece} p
 */
function walkFrom(board, p) {
  /** @type {number[][]} */ const met = [];
  const start = cellIndex(p.col, p.row);
  const steps = new Map([[start, 0]]), from = new Map([[start, -1]]), queue = [[p.col, p.row]];
  for (let q = 0; q < queue.length; q++) {
    const [x, y] = queue[q], d = steps.get(cellIndex(x, y));
    if (d >= KG_MOVE_RANGE) continue;
    for (const [dx, dy] of STEPS) {
      const nx = x + dx, ny = y + dy;
      if (isPassable(board.tiles, nx, ny) && !steps.has(cellIndex(nx, ny)) && !pieceAt(board, nx, ny)) {
        steps.set(cellIndex(nx, ny), d + 1);
        from.set(cellIndex(nx, ny), cellIndex(x, y));
        queue.push([nx, ny]);
        met.push([nx, ny]);
      }
    }
  }
  return { met, from };
}

/**
 * @param {GambitBoard} board
 * @param {GambitPiece} p
 */
export const reachable = (board, p) => walkFrom(board, p).met;

/**
 * @param {GambitBoard} board
 * @param {GambitPiece} p
 * @param {number} col
 * @param {number} row
 */
export function reachPath(board, p, col, row) {
  const { from } = walkFrom(board, p);
  const end = inBounds(col, row) ? cellIndex(col, row) : -1;
  if (end === cellIndex(p.col, p.row) || !from.has(end)) return null;
  /** @type {number[][]} */ const path = [];
  for (let i = end; i !== -1; i = /** @type {number} */ (from.get(i))) path.unshift([i % KG_COLS, Math.floor(i / KG_COLS)]);
  return path;
}

/**
 * @param {number} atk
 * @param {number} u
 */
export function blowRoll(atk, u) {
  const m = f32(f32(KG_BLOW_LOW) + f32(f32(u) * f32(KG_BLOW_SPREAD)));
  return Math.max(1, roundToInt(f32(f32(atk) * m)));
}

/**
 * @param {GambitState|null} state
 * @param {number} side
 * @param {any} cmd
 */
export function gambitRefusal(state, side, cmd) {
  if (!state || state.over) return 'over';
  if (side !== 0 && side !== 1) return 'side';
  if (!cmd || typeof cmd !== 'object' || !KG_COMMANDS.includes(cmd.type)) return 'shape';
  if (state.ending || state.actions <= 0) return 'ending';
  if (side !== state.turn) return 'turn';
  if (cmd.type === 'end') return null;
  if (!Number.isInteger(cmd.piece)) return 'shape';
  const p = pieceById(state, cmd.piece);
  if (!p || p.side !== side) return 'piece';
  if (cmd.type === 'move') {
    if (!Number.isInteger(cmd.col) || !Number.isInteger(cmd.row)) return 'shape';
    return reachable(state, p).some(([c, r]) => c === cmd.col && r === cmd.row) ? null : 'cell';
  }
  if (cmd.type === 'attack') {
    if (!Number.isInteger(cmd.target)) return 'shape';
    const t = pieceById(state, cmd.target);
    if (!t || t.side === side) return 'target';
    return targetInRange(state, p, p.col, p.row, t) ? null : 'range';
  }
  if (p.hp >= p.maxHp) return 'full';
  return state.potions[side] > 0 ? null : 'potions';
}

function checkOver(/** @type {GambitState} */ st, /** @type {any[]} */ events) {
  if (st.over) return true;
  const king = [false, false], any = [false, false];
  for (const p of st.pieces) {
    any[p.side] = true;
    if (p.king) king[p.side] = true;
  }
  const fallen = !king[1] || !any[1] ? 1 : !king[0] || !any[0] ? 0 : -1;
  if (fallen < 0) return false;
  st.over = { winner: 1 - fallen, fallen };
  st.ending = false;
  events.push({ t: 'over', winner: 1 - fallen, fallen });
  return true;
}

/**
 * @param {GambitState} state
 * @param {number} side
 * @param {any} cmd
 * @param {() => number} [rand32]
 */
export function gambitAct(state, side, cmd, rand32) {
  const no = gambitRefusal(state, side, cmd);
  if (no) return { refused: no };
  /** @type {any[]} */ const events = [];
  let u = 0;
  if (cmd.type === 'attack') {
    try { u = nextDouble(checkedRand32(rand32)); } catch { return { refused: 'rand' }; }
  }
  /** @type {GambitState} */ const st = structuredClone(state);
  if (cmd.type === 'end') {
    st.actions = 0;
    st.ending = true;
    events.push({ t: 'end', side });
    return { state: st, events };
  }
  const p = pieceById(st, cmd.piece);
  if (cmd.type === 'move') {
    const from = [p.col, p.row];
    p.col = cmd.col;
    p.row = cmd.row;
    events.push({ t: 'move', side, piece: p.id, from, to: [p.col, p.row] });
  } else if (cmd.type === 'attack') {
    const t = pieceById(st, cmd.target);
    const damage = blowRoll(p.atk, u);
    t.hp -= damage;
    const killed = t.hp <= 0;
    events.push({ t: 'attack', side, piece: p.id, target: t.id, damage, killed, shot: p.ranged && distance(p.col, p.row, t.col, t.row) > 1 });
    if (killed) st.pieces = st.pieces.filter((x) => x !== t);
    checkOver(st, events);
  } else {
    st.potions[side]--;
    const healed = Math.min(KG_POTION_HEAL, p.maxHp - p.hp);
    p.hp += healed;
    events.push({ t: 'potion', side, piece: p.id, healed });
  }
  st.actions--;
  if (!st.over && st.actions <= 0) st.ending = true;
  return { state: st, events };
}

/**
 * @param {GambitState} state
 * @param {() => number} [rand32]
 */
export function finishTurn(state, rand32) {
  if (!state || state.over) return { refused: 'over' };
  if (!state.ending) return { refused: 'ending' };
  /** @type {GambitState} */ const st = structuredClone(state);
  /** @type {any[]} */ const events = [];
  st.ending = false;
  const side = st.turn;
  for (const p of st.pieces.slice()) {
    if (p.side !== side) continue;
    const h = hazardAt(st, p.col, p.row);
    if (!h || !h.active) continue;
    const damage = KG_HAZARD_DAMAGE[h.kind];
    p.hp -= damage;
    const killed = p.hp <= 0;
    events.push({ t: 'hazard', side, piece: p.id, kind: h.kind, damage, killed });
    if (killed) st.pieces = st.pieces.filter((x) => x !== p);
    if (checkOver(st, events)) return { state: st, events };
  }
  if (side === 1) {
    st.round++;
    if (st.round % KG_HAZARD_SPAWN_EVERY === 0) {
      const armed = st.hazards.filter((h) => !h.active).map((h) => [h.col, h.row]);
      for (const h of st.hazards) h.active = true;
      if (armed.length) events.push({ t: 'armed', cells: armed });
      if (st.hazards.length + 2 <= KG_MAX_HAZARDS) {
        let laid;
        try { laid = spawnHazardPair(st, false, checkedRand32(rand32)); } catch { return { refused: 'rand' }; }
        if (laid) {
          const [a, b] = st.hazards.slice(-2);
          events.push({ t: 'warning', kind: a.kind, cells: [[a.col, a.row], [b.col, b.row]] });
        }
      }
    }
  }
  st.turn = 1 - side;
  st.actions = KG_ACTIONS_PER_TURN;
  events.push({ t: 'turn', side: st.turn, round: st.round });
  return { state: st, events };
}
