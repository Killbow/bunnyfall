// @ts-check
import { TransientObjectTracker } from '../world/deepWaterTransients.js';
import { isOutsideImmediateView } from '../world/underwaterEnemies.js';
import {
  LOOT_PULSE_DISTANCE, MIN_PULSE_INTERVAL_SECONDS, FAILED_PULSE_RETRY_SECONDS, DESPAWN_DISTANCE, SHORE_LOOT_PULSE_MULTIPLIER,
  NEARBY_WATER_PROBE_DIRECTIONS, NEARBY_WATER_GATE_CHECK_INTERVAL, NEARBY_WATER_MINIMUM_DEPTH, DEEP_WATER_PULSE_DEPTH,
  DEFAULT_LOOT_MIN_SPAWN_DISTANCE, DEFAULT_LOOT_MAX_SPAWN_DISTANCE, FOG_AHEAD_MAX_DISTANCE, SPAWN_SPOT_ATTEMPTS, SPAWN_CELL_SIZE,
  MAX_REMEMBERED_SPAWN_CELLS, LOOSE_LOOT_DEBRIS_SPOT_ATTEMPTS, LOOT_VIEWPORT_MARGIN,
  worldCellKey, depthSpawnMultiplier, shouldSpawnTreasureCluster, rollStrayLootCount, pickSpawnAngle, tryPickFogAheadPoint,
  resolveSeafloorAt, isDeepEnoughForWreck, pickClusterLootSpot, pickClusterDebrisPoint, pickLooseDebrisPoint, clusterDebrisCount,
  rollClusterTreasureCount, rollClusterItemCount, rollLooseDebrisCount, pickTreasurePileRecord, pickRubbleRecord,
  pickRubbleRecordExcept, pickRandomItemKind, pruneLiveClusters,
} from '../world/underwaterLoot.js';
import { pickRingDistance } from '../world/underwaterEnemies.js';

/**
 * @typedef {{destroyed(): boolean, position(): number[], destroy(): void}} Transient
 * @typedef {{archive: number, record: number, local: number[]}} RubblePlacement
 */

/**
 * @param {object} deps
 * @param {() => {rate: number, maxLive: number, clusterRate: number, maxClusters: number, cove: boolean, waterDepth: number}} deps.settings
 * @param {() => boolean} deps.canRunHeavy
 * @param {() => boolean} deps.exteriorWaterContext
 * @param {() => ?number[]} deps.playerPosition
 * @param {(x: number, z: number) => ?{depth: number, oceanY: number, renderedSeafloorY: number, entry: ?object}} deps.column
 * @param {(x: number, z: number, near: number, far: number, directions: number, minimumDepth: number) => boolean} deps.hasNearbyColumn
 * @param {(minimumDepth: number) => boolean} deps.inOrAboveDeepWater
 * @param {() => ?{forward: number[], viewport: (p: number[]) => number[], revealDistance: number}} deps.view
 * @param {() => ?number[]} deps.playerForward
 * @param {() => number} deps.vision
 * @param {(entry: object) => number[]} deps.pixelOrigin
 * @param {(o: {pos: number[], record: number, entry: object}) => ?(Transient & {add: (item: object) => void})} deps.spawnContainer
 * @param {(entry: object, placements: RubblePlacement[]) => ?{count: number, anchor: ?Transient}} deps.spawnRubble
 * @param {(centre: number[]) => number} deps.spawnGuards
 * @param {(kind: string) => ?object} deps.makeItem
 * @param {() => number} [deps.roll]
 */
export function createUnderwaterLoot({ settings, canRunHeavy, exteriorWaterContext, playerPosition, column, hasNearbyColumn, inOrAboveDeepWater,
  view, playerForward, vision, pixelOrigin, spawnContainer, spawnRubble, spawnGuards, makeItem, roll = Math.random }) {
  const tracked = new TransientObjectTracker();
  const recentCells = new Set();
  const recentOrder = [];
  const clusters = [];
  let anchor = null;
  let nextAllowedPulseTime = 0;
  let nextGateTime = 0;
  let gateCached = false;
  let gateResult = false;
  let time = 0;

  function canRunLootPulse() {
    if (!canRunHeavy()) return null;
    const s = settings();
    if (s.rate <= 0 && s.clusterRate <= 0) return null;
    if (!exteriorWaterContext()) return null;
    const pos = playerPosition();
    if (!pos) return null;
    if (gateCached && time < nextGateTime) return gateResult ? pos : null;
    gateResult = hasNearbyColumn(pos[0], pos[2], DEFAULT_LOOT_MIN_SPAWN_DISTANCE, DEFAULT_LOOT_MAX_SPAWN_DISTANCE, NEARBY_WATER_PROBE_DIRECTIONS, NEARBY_WATER_MINIMUM_DEPTH);
    gateCached = true;
    nextGateTime = time + NEARBY_WATER_GATE_CHECK_INTERVAL;
    return gateResult ? pos : null;
  }

  function rememberSpawnCell(key) {
    if (recentCells.has(key)) return;
    recentCells.add(key);
    recentOrder.push(key);
    while (recentOrder.length > MAX_REMEMBERED_SPAWN_CELLS) recentCells.delete(recentOrder.shift());
  }

  function pickSpawnSpot(pos, minDistance, maxDistance) {
    minDistance = Math.max(0, minDistance);
    maxDistance = Math.max(minDistance + 1, maxDistance);
    const v = view();
    for (let i = 0; i < SPAWN_SPOT_ATTEMPTS; i++) {
      let x, z;
      const ahead = roll() < 0.5 ? tryPickFogAheadPoint(pos, FOG_AHEAD_MAX_DISTANCE, v?.forward ?? null, v?.revealDistance ?? vision(), roll) : null;
      if (ahead) { x = ahead[0]; z = ahead[2]; } else {
        const angle = pickSpawnAngle(v?.forward ?? null, playerForward(), roll);
        const d = pickRingDistance(minDistance, maxDistance, roll);
        x = pos[0] + Math.cos(angle) * d;
        z = pos[2] + Math.sin(angle) * d;
      }
      const key = worldCellKey(x, z, SPAWN_CELL_SIZE);
      if (recentCells.has(key)) continue;
      const floor = resolveSeafloorAt(column(x, z));
      if (!floor) continue;
      const spot = [x, floor.y, z];
      if (!isOutsideImmediateView(spot, pos, vision(), LOOT_VIEWPORT_MARGIN, v)) continue;
      return { spot, entry: floor.entry, key };
    }
    return null;
  }

  /** @param {Map<object, Array<{archive: number, record: number, local: number[]}>>} lists */
  function queueRubble(p, entry, lists, rec) {
    let list = lists.get(entry);
    if (!list) { list = []; lists.set(entry, list); }
    const o = pixelOrigin(entry);
    list.push({ archive: rec.archive, record: rec.record, local: [p[0] - o[0], p[1] - o[1], p[2] - o[2]] });
  }

  function spawnRubbleBatches(lists) {
    let total = 0;
    for (const [entry, list] of lists) {
      if (!entry || !list?.length) continue;
      const r = spawnRubble(entry, list);
      if (!r) continue;
      if (r.anchor) tracked.add(r.anchor);
      total += r.count;
    }
    return total;
  }

  function fillRandomItem(container) {
    if (!container) return;
    const item = makeItem(pickRandomItemKind(roll()));
    if (item) container.add(item);
  }

  function spawnLooseLootDebris(pos) {
    const n = rollLooseDebrisCount(settings().cove, roll);
    if (n === 0) return 0;
    const lists = new Map();
    const used = new Set();
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < LOOSE_LOOT_DEBRIS_SPOT_ATTEMPTS; k++) {
        const p = pickLooseDebrisPoint(pos, roll);
        const floor = resolveSeafloorAt(column(p[0], p[2]));
        if (!floor) continue;
        p[1] = floor.y;
        const rec = pickRubbleRecordExcept(used, roll);
        used.add(rec);
        queueRubble(p, floor.entry, lists, rec);
        break;
      }
    }
    return spawnRubbleBatches(lists);
  }

  function trySpawnStrayLoot(pos, minDistance, maxDistance) {
    const s = pickSpawnSpot(pos, minDistance, maxDistance);
    if (!s) return false;
    const c = spawnContainer({ pos: s.spot, record: pickTreasurePileRecord(roll), entry: s.entry });
    if (!c) return false;
    tracked.add(c);
    rememberSpawnCell(s.key);
    fillRandomItem(c);
    spawnLooseLootDebris(s.spot);
    return true;
  }

  function spawnClusterDebris(centre) {
    const lists = new Map();
    const n = clusterDebrisCount(settings().cove);
    for (let i = 0; i < n; i++) {
      const p = pickClusterDebrisPoint(centre, roll);
      const floor = resolveSeafloorAt(column(p[0], p[2]));
      if (!floor) continue;
      p[1] = floor.y;
      queueRubble(p, floor.entry, lists, pickRubbleRecord(roll));
    }
    return spawnRubbleBatches(lists);
  }

  function spawnClusterTreasure(centre) {
    const cove = settings().cove;
    const n = rollClusterTreasureCount(cove, roll);
    const spots = [];
    let placed = 0;
    for (let i = 0; i < n; i++) {
      const p = pickClusterLootSpot(centre, spots, roll);
      if (!p) continue;
      const floor = resolveSeafloorAt(column(p[0], p[2]));
      if (!floor) continue;
      p[1] = floor.y;
      const c = spawnContainer({ pos: p, record: pickTreasurePileRecord(roll), entry: floor.entry });
      if (!c) continue;
      tracked.add(c);
      const items = rollClusterItemCount(cove, roll);
      for (let k = 0; k < items; k++) fillRandomItem(c);
      spots.push(p);
      placed++;
    }
    return placed;
  }

  function trySpawnTreasureCluster(pos, minDistance, maxDistance) {
    const s = pickSpawnSpot(pos, minDistance, maxDistance);
    if (!s) return false;
    if (!isDeepEnoughForWreck(column(s.spot[0], s.spot[2]), settings().waterDepth)) return false;
    const debris = spawnClusterDebris(s.spot);
    const treasure = spawnClusterTreasure(s.spot);
    if (debris === 0 && treasure === 0) return false;
    rememberSpawnCell(s.key);
    spawnGuards(s.spot);
    clusters.push(s.spot);
    return true;
  }

  function tryRunLootPulse(force, pos) {
    if (!force && time < nextAllowedPulseTime) return;
    const s = settings();
    tracked.prune(pos, DESPAWN_DISTANCE, s.maxLive);
    pruneLiveClusters(clusters, pos);
    if (tracked.count >= s.maxLive) return;
    let cluster = false, stray = false;
    const shore = inOrAboveDeepWater(DEEP_WATER_PULSE_DEPTH) ? 1 : SHORE_LOOT_PULSE_MULTIPLIER;
    const depth = () => depthSpawnMultiplier(column(pos[0], pos[2]), s.waterDepth);
    if (shouldSpawnTreasureCluster({ rate: s.clusterRate, liveClusters: clusters.length, maxLiveClusters: s.maxClusters, cove: s.cove, shore, depthMultiplier: depth() }, roll)) {
      cluster = trySpawnTreasureCluster(pos, DEFAULT_LOOT_MIN_SPAWN_DISTANCE, DEFAULT_LOOT_MAX_SPAWN_DISTANCE);
    }
    const n = rollStrayLootCount({ clusterSpawned: cluster, cove: s.cove, rate: s.rate, shore, depthMultiplier: depth() }, roll);
    for (let i = 0; i < n; i++) if (trySpawnStrayLoot(pos, DEFAULT_LOOT_MIN_SPAWN_DISTANCE, DEFAULT_LOOT_MAX_SPAWN_DISTANCE)) stray = true;
    nextAllowedPulseTime = time + (cluster || stray ? MIN_PULSE_INTERVAL_SECONDS : FAILED_PULSE_RETRY_SECONDS);
  }

  return {
    tracked,
    get clusterCount() { return clusters.length; },

    /** @param {{time: number}} f */
    pump(f) {
      time = f.time;
      const pos = canRunLootPulse();
      if (!pos) { anchor = null; return; }
      if (!anchor) {
        anchor = [pos[0], pos[1], pos[2]];
        tryRunLootPulse(true, pos);
        return;
      }
      const dx = pos[0] - anchor[0], dz = pos[2] - anchor[2];
      if (dx * dx + dz * dz < LOOT_PULSE_DISTANCE * LOOT_PULSE_DISTANCE) return;
      anchor = [pos[0], pos[1], pos[2]];
      tryRunLootPulse(false, pos);
    },

    // No offsetAll, as in the mod: the pulse anchor and wreck centers stay in world space when the origin
    // recenters, so the next pulse forgets every wreck. Piles and rubble are parented to their terrains and move
    // with the world.

    reset() {
      recentCells.clear();
      recentOrder.length = 0;
      anchor = null;
      nextAllowedPulseTime = 0;
      gateCached = false;
      gateResult = false;
      tracked.clear();
      clusters.length = 0;
    },

    get debug() { return { tracked: tracked.count, wrecks: clusters.length, cells: recentCells.size, nextPulse: nextAllowedPulseTime }; },
  };
}
