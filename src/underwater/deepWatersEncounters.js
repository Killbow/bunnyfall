// @ts-check
import { TransientObjectTracker } from '../world/deepWaterTransients.js';
import {
  PassiveFishSchool, pickSpecies, resolveFishPosition, pickSchoolmatePosition, schoolRadius, scaledAttemptsPerPixel,
  rangeInt, rangeFloat, MAX_PENDING_FISH_SPAWNS_PER_FRAME, MAX_LIVE_FISH_LIMIT,
} from '../world/passiveFish.js';
import { TILE_WORLD_SIZE } from '../world/deepWaterFloor.js';
import {
  resolveSpawnColumn, pickEnemyForDepth, pickEnemyPosition, pickTreasureGuardType, scaledEnemyAttemptsPerPixel, rollTreasureGuardCount,
  pickRingDistance, isOutsideImmediateView, MAX_PENDING_ENEMY_SPAWNS_PER_FRAME, TREASURE_GUARD_DISTANCE, TREASURE_GUARD_BOSS_CHANCE,
  TREASURE_GUARD_TEAM, SPAWN_VIEWPORT_MARGIN,
} from '../world/underwaterEnemies.js';

export const TICK_INTERVAL = 0.1;
export const POPULATE_RADIUS = 200;
export const DESPAWN_RADIUS = 300;
export const MAX_PENDING_DESTROYS_PER_FRAME = 12;
export const FISH_ATTEMPTS_PER_PIXEL_PER_TICK = 2;
export const ENEMY_ATTEMPTS_PER_PIXEL_PER_TICK = 4;
export const DISABLE_CLEAR_GRACE_SECONDS = 2;

export function nearestEdgeDistanceSq(p, originX, originZ, size) {
  const dx = Math.max(originX - p[0], 0, p[0] - (originX + size));
  const dz = Math.max(originZ - p[2], 0, p[2] - (originZ + size));
  return dx * dx + dz * dz;
}

/**
 * @param {object} deps
 * @param {() => {frequency: number, maxLive: number, waterDepth: number}} deps.settings
 * @param {() => object[]} deps.spawnable
 * @param {(o: {pos: number[], species: object, school: ?PassiveFishSchool, column: object}) => ?object} deps.makeFish
 * @param {(entry: object) => number[]} deps.pixelOrigin
 * @param {(entry: object) => number} deps.climateIndexOf
 */
export function createFishSpawner({ settings, spawnable, makeFish, pixelOrigin, climateIndexOf }) {
  /** @type {Map<string, {fish: TransientObjectTracker, attemptsRemaining: number, liveOrPending: number, active: boolean}>} */
  const groups = new Map();
  /** @type {Array<{group: any, pos: number[], species: object, school: ?PassiveFishSchool, column: object}>} */
  const pending = [];
  let liveCount = 0;

  const cap = () => settings().maxLive;

  function clearAll() {
    for (const g of groups.values()) { g.active = false; g.fish.clear(); }
    groups.clear();
    pending.length = 0;
    liveCount = 0;
  }

  function reserve(group, pos, species, school, column) {
    if (!group?.active || !species) return false;
    pending.push({ group, pos, species, school, column });
    group.liveOrPending++;
    liveCount++;
    return true;
  }

  function speciesContext(f, x, z) {
    const col = f.column(x, z);
    if (!col) return { climateIndex: 0, depthFraction: 0 };
    const depth = Math.max(1, settings().waterDepth);
    return { climateIndex: climateIndexOf(col.entry) ?? 0, depthFraction: Math.min(1, Math.max(0, col.depth / depth)) };
  }

  function spawnSchool(f, first, species, size, liveCap, group) {
    const radius = schoolRadius(size);
    const school = size > 1 ? new PassiveFishSchool(first.pos, radius, species.cruiseSpeedMultiplier, species.fleeSpeedMultiplier, f) : null;
    const placed = size > 1 ? [] : null;
    if (!reserve(group, first.pos, species, school, first.column)) return;
    placed?.push(first.pos);
    for (let i = 1; i < size; i++) {
      if (liveCount >= liveCap) break;
      const mate = pickSchoolmatePosition(f, first.pos, radius, placed);
      if (mate && reserve(group, mate.pos, species, school, mate.column)) placed?.push(mate.pos);
    }
  }

  return {
    get liveCount() { return liveCount; },
    get pendingCount() { return pending.length; },
    groupOf: (key) => groups.get(key) ?? null,
    clearAll,

    pumpPendingSpawns() {
      let n = MAX_PENDING_FISH_SPAWNS_PER_FRAME;
      while (n > 0 && pending.length) {
        n--;
        const r = pending.shift();
        if (!r.group?.active) continue;
        const fish = makeFish({ pos: r.pos, species: r.species, school: r.school, column: r.column });
        if (fish) { r.group.fish.add(fish); continue; }
        r.group.liveOrPending = Math.max(0, r.group.liveOrPending - 1);
        liveCount = Math.max(0, liveCount - 1);
      }
    },

    tickDespawn(keepKeys, queueDestroy) {
      for (const [key, g] of [...groups]) {
        if (keepKeys.has(key)) continue;
        g.active = false;
        liveCount = Math.max(0, liveCount - g.liveOrPending);
        g.fish.release(queueDestroy);
        groups.delete(key);
      }
    },

    /**
     * @param {import('../world/passiveFish.js').FishFrame} f
     * @param {object} entry
     * @param {{n: number}} budget
     */
    tickPopulate(f, entry, key, budget) {
      if (budget.n <= 0 || !entry) return;
      let g = groups.get(key);
      if (!g) {
        g = { fish: new TransientObjectTracker(), attemptsRemaining: scaledAttemptsPerPixel(settings().frequency), liveOrPending: 0, active: true };
        groups.set(key, g);
      }
      if (g.attemptsRemaining <= 0) return;
      const liveCap = cap();
      const origin = pixelOrigin(entry);
      const s = settings();
      while (budget.n > 0 && g.attemptsRemaining > 0) {
        if (liveCount >= liveCap) { g.attemptsRemaining = 0; break; }
        budget.n--;
        g.attemptsRemaining--;
        const x = origin[0] + f.roll() * TILE_WORLD_SIZE;
        const z = origin[2] + f.roll() * TILE_WORLD_SIZE;
        const ctx = speciesContext(f, x, z);
        const species = pickSpecies(spawnable(), ctx.climateIndex, ctx.depthFraction, f.roll);
        if (!species) continue;
        const first = resolveFishPosition(f, x, z, species, s.waterDepth);
        if (!first) continue;
        const size = Math.min(rangeInt(species.minSchoolSize, species.maxSchoolSize + 1, f.roll), liveCap - liveCount);
        if (size <= 0) { g.attemptsRemaining = 0; break; }
        spawnSchool(f, first, species, size, liveCap, g);
      }
    },
  };
}

/**
 * @param {object} deps
 * @param {() => boolean} deps.canRunHeavy
 * @param {() => boolean} deps.exteriorWaterContext
 * @param {() => ?number[]} deps.playerPosition
 * @param {() => Iterable<object>} deps.loadedPixels
 * @param {(entry: object) => boolean} deps.isWaterPixel
 * @param {(entry: object) => number[]} deps.pixelOrigin
 * @param {(entry: object) => string} deps.keyOf
 * @param {{spawner: any, canPopulate: () => boolean, attempts: number}} deps.fish
 * @param {?{spawner: any, canPopulate: () => boolean, attempts: number}} [deps.enemies]
 * @param {() => void} [deps.updateInventoryState]
 */
export function createEncounterPulse({ canRunHeavy, exteriorWaterContext, playerPosition, loadedPixels, isWaterPixel, pixelOrigin, keyOf, fish, enemies = null, updateInventoryState = () => {} }) {
  let nextTickTime = 0;
  const disabledSince = { fish: -1, enemies: -1 };
  const keepKeys = new Set();
  /** @type {Array<{entry: object, key: string, edgeDistanceSq: number}>} */
  const candidates = [];
  const pendingDestroys = [];
  /** @type {Array<[string, {spawner: any, canPopulate: () => boolean, attempts: number}]>} */
  const lanes = /** @type {any} */ ([['fish', fish], ['enemies', enemies]].filter(([, l]) => l));

  const live = (o) => !!o && !o.destroyed?.();
  function queueDestroy(o) {
    if (!live(o)) return;
    o.hide?.();
    pendingDestroys.push(o);
  }
  function pumpPendingDestroys() {
    let n = MAX_PENDING_DESTROYS_PER_FRAME;
    while (n-- > 0 && pendingDestroys.length) {
      const o = pendingDestroys.shift();
      if (live(o)) o.destroy?.();
    }
  }
  function flushPendingDestroys() {
    while (pendingDestroys.length) {
      const o = pendingDestroys.shift();
      if (live(o)) o.destroy?.();
    }
  }
  function clearEverything() {
    flushPendingDestroys();
    for (const [, l] of lanes) l.spawner.clearAll();
  }
  function handleDisable(name, enabled, time, clearAll) {
    if (enabled) disabledSince[name] = -1;
    else if (disabledSince[name] < 0) disabledSince[name] = time;
    else if (time - disabledSince[name] >= DISABLE_CLEAR_GRACE_SECONDS) clearAll();
  }
  function collectPixels(p) {
    keepKeys.clear();
    candidates.length = 0;
    for (const e of loadedPixels()) {
      if (!e) continue;
      const o = pixelOrigin(e);
      const d = nearestEdgeDistanceSq(p, o[0], o[2], TILE_WORLD_SIZE);
      if (d > DESPAWN_RADIUS * DESPAWN_RADIUS) continue;
      const key = keyOf(e);
      keepKeys.add(key);
      if (d <= POPULATE_RADIUS * POPULATE_RADIUS && isWaterPixel(e)) candidates.push({ entry: e, key, edgeDistanceSq: d });
    }
    candidates.sort((a, b) => a.edgeDistanceSq - b.edgeDistanceSq);
  }

  return {
    queueDestroy,
    get pendingDestroyCount() { return pendingDestroys.length; },
    get keepKeys() { return keepKeys; },

    /** @param {import('../world/passiveFish.js').FishFrame} f */
    pump(f) {
      pumpPendingDestroys();
      for (const [, l] of lanes) l.spawner.pumpPendingSpawns();
      if (f.time < nextTickTime) return;
      nextTickTime = f.time + TICK_INTERVAL;
      if (!canRunHeavy()) { clearEverything(); return; }
      updateInventoryState();
      const context = exteriorWaterContext();
      const on = {};
      for (const [name, l] of lanes) {
        on[name] = context && l.canPopulate();
        handleDisable(name, on[name], f.time, () => l.spawner.clearAll());
      }
      const pos = playerPosition();
      if (!lanes.some(([name]) => on[name]) || !pos) return;
      collectPixels(pos);
      for (const [name, l] of lanes) if (on[name]) l.spawner.tickDespawn(keepKeys, queueDestroy);
      for (const c of candidates) {
        for (const [name, l] of lanes) {
          if (on[name]) l.spawner.tickPopulate(f, c.entry, c.key, { n: l.attempts });
        }
      }
    },

    reset() {
      nextTickTime = 0;
      disabledSince.fish = disabledSince.enemies = -1;
      keepKeys.clear();
      candidates.length = 0;
      clearEverything();
    },
  };
}

/**
 * @param {object} deps
 * @param {() => {on: boolean, frequency: number, maxLive: number, waterDepth: number}} deps.settings
 * @param {(o: {pos: number[], type: number, team: ?string}, failed: () => void) => ?object} deps.spawnEnemy
 * @param {(entry: object) => number[]} deps.pixelOrigin
 */
export function createEnemySpawner({ settings, spawnEnemy, pixelOrigin }) {
  /** @type {Map<string, {enemies: TransientObjectTracker, attemptsRemaining: number, liveOrPending: number, active: boolean}>} */
  const groups = new Map();
  /** @type {Array<{group: any, pos: number[], type: number}>} */
  const pending = [];
  let liveCount = 0;

  function clearAll() {
    for (const g of groups.values()) { g.active = false; g.enemies.clear(); }
    groups.clear();
    pending.length = 0;
    liveCount = 0;
  }

  function reserve(group, pos, type, column) {
    if (!group?.active || !column) return false;
    pending.push({ group, pos, type });
    group.liveOrPending++;
    liveCount++;
    return true;
  }

  return {
    get liveCount() { return liveCount; },
    get pendingCount() { return pending.length; },
    groupOf: (key) => groups.get(key) ?? null,
    clearAll,
    dropPending() {
      for (const r of pending) if (r.group?.active) { r.group.liveOrPending = Math.max(0, r.group.liveOrPending - 1); liveCount = Math.max(0, liveCount - 1); }
      pending.length = 0;
    },
    canPopulate: () => { const s = settings(); return !!s.on && s.frequency > 0; },

    pumpPendingSpawns() {
      let n = MAX_PENDING_ENEMY_SPAWNS_PER_FRAME;
      while (n > 0 && pending.length) {
        n--;
        const r = pending.shift();
        if (!r.group?.active) continue;
        const g = r.group;
        let counted = true;
        // The group's count is given back once, and not after the group left, because its release already gave it
        // all back.
        const giveBack = () => {
          if (!counted || !g.active) return;
          counted = false;
          g.liveOrPending = Math.max(0, g.liveOrPending - 1);
          liveCount = Math.max(0, liveCount - 1);
        };
        const foe = spawnEnemy({ pos: r.pos, type: r.type, team: null }, giveBack);
        if (foe) g.enemies.add(foe);
        else giveBack();
      }
    },

    tickDespawn(keepKeys, queueDestroy) {
      for (const [key, g] of [...groups]) {
        if (keepKeys.has(key)) continue;
        g.active = false;
        liveCount = Math.max(0, liveCount - g.liveOrPending);
        g.enemies.release(queueDestroy);
        groups.delete(key);
      }
    },

    /**
     * @param {import('../world/passiveFish.js').FishFrame} f
     * @param {object} entry
     * @param {{n: number}} budget
     */
    tickPopulate(f, entry, key, budget) {
      if (budget.n <= 0 || !entry) return;
      let g = groups.get(key);
      if (!g) {
        g = { enemies: new TransientObjectTracker(), attemptsRemaining: scaledEnemyAttemptsPerPixel(settings().frequency), liveOrPending: 0, active: true };
        groups.set(key, g);
      }
      if (g.attemptsRemaining <= 0) return;
      const s = settings();
      const cap = s.maxLive;
      const origin = pixelOrigin(entry);
      while (budget.n > 0 && g.attemptsRemaining > 0) {
        if (liveCount >= cap) { g.attemptsRemaining = 0; break; }
        budget.n--;
        g.attemptsRemaining--;
        const x = origin[0] + f.roll() * TILE_WORLD_SIZE;
        const z = origin[2] + f.roll() * TILE_WORLD_SIZE;
        const c = resolveSpawnColumn(f, x, z, s.waterDepth);
        if (!c) continue;
        const type = pickEnemyForDepth(c.depthFraction, f.roll);
        reserve(g, pickEnemyPosition(x, z, c.floorY, c.surfaceY, type, c.depthFraction, f.roll), type, c.column);
      }
    },
  };
}

/**
 * @param {object} o
 * @param {import('../world/passiveFish.js').FishFrame} o.f
 * @param {number[]} o.centre
 * @param {{on: boolean, frequency: number, waterDepth: number}} o.settings
 * @param {boolean} o.canRunHeavy
 * @param {?number[]} o.playerPos
 * @param {number} o.vision
 * @param {?{forward: number[], viewport: (p: number[]) => number[], revealDistance: number}} o.view
 * @param {(o: {pos: number[], type: number, team: string, entry: ?object}) => ?object} o.spawnGuard
 * @returns {number}
 */
export function trySpawnTreasureGuards({ f, centre, settings, canRunHeavy, playerPos, vision, view, spawnGuard }) {
  if (!settings.on || !canRunHeavy || !playerPos) return 0;
  const boss = f.roll() < TREASURE_GUARD_BOSS_CHANCE;
  let count = rollTreasureGuardCount(settings.frequency, f.roll);
  if (boss) count = Math.max(1, count);
  if (count <= 0) return 0;
  let spawned = 0, tries = 0, bossSpawned = false;
  const stand = (x, z) => {
    const c = resolveSpawnColumn(f, x, z, settings.waterDepth);
    if (!c) return null;
    const type = pickTreasureGuardType(boss, bossSpawned, f.roll);
    const pos = pickEnemyPosition(x, z, c.floorY, c.surfaceY, type, c.depthFraction, f.roll);
    return { pos, type, entry: c.column.entry ?? null, outside: isOutsideImmediateView(pos, playerPos, vision, SPAWN_VIEWPORT_MARGIN, view) };
  };
  while (spawned < count && tries < 8 * count + 15) {
    tries++;
    const angle = rangeFloat(0, Math.fround(Math.PI * 2), f.roll);
    const d = pickRingDistance(TREASURE_GUARD_DISTANCE[0], TREASURE_GUARD_DISTANCE[1], f.roll);
    const s = stand(centre[0] + Math.cos(angle) * d, centre[2] + Math.sin(angle) * d);
    if (!s || !s.outside || !spawnGuard({ pos: s.pos, type: s.type, team: TREASURE_GUARD_TEAM, entry: s.entry })) continue;
    if (boss && !bossSpawned) bossSpawned = true;
    spawned++;
  }
  if (spawned === 0) {
    const s = stand(centre[0], centre[2]);
    if (s?.outside) spawned = spawnGuard({ pos: s.pos, type: s.type, team: TREASURE_GUARD_TEAM, entry: s.entry }) ? 1 : 0;
  }
  return spawned;
}

export const clampMaxLiveFish = (v) => Math.min(MAX_LIVE_FISH_LIMIT, Math.max(0, v | 0));
