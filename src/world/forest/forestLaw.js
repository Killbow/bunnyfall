// @ts-check
// WILD FORESTS: the forest law. Real Forests decide where a wood is (forestField); this decides what it is like: thick
// and old in the hollows, thin on crests and steep ground, none on bare rock, groves with hearts and gaps, a mantle of
// shrubs and saplings at the edge, giants one per 30 m at most, glades with a centrepiece, snags, stumps and fallen
// trees. Every choice is a pure function of the world tile (tileDraw, perlin, the ghost-sampled land), so every client
// and the terrain worker grow the same wood and two pixels agree along their edge. Card: wild-forests-law.
import { perlinNoise } from '../perlin.js';
import { HEIGHTMAP_DIMENSION, MAX_TERRAIN_HEIGHT, STREAMING_TERRAIN_SCALE, TERRAIN_SIZE, SCALED_BEACH_ELEVATION } from '../terrainSampler.js';
import { WORLD_MAP_TILE_DIM, sampleHeight } from '../terrainTiles.js';
import { FOREST, forestField, forestAt, placesPull, tileDraw, groundAt, NATURE_CLEARANCE, SLOPE_SINK_RATIO, coverOf } from '../terrainNature.js';
import { forestLand } from './forestLand.js';
import { rolesOf } from './forestRoles.js';

export const WILD_FOREST = Object.freeze({
  // Land: hollows thicken a stand, crests thin it, steep ground thins it from ny 0.97 (14 degrees) to 0.6 at ny 0.9.
  hollowThick: 0.35, crestThin: 0.55, steep: Object.freeze([0.97, 0.9, 0.6]),
  grove: Object.freeze({ wave: 24, lo: 0.55, hi: 1.15 }),
  // Ages, as a scale on the tree's model.
  age: Object.freeze({
    sapling: Object.freeze([0.35, 0.55]), young: Object.freeze([0.55, 0.8]), mature: Object.freeze([0.8, 1.3]),
    old: Object.freeze([1.25, 1.5]), giant: Object.freeze([1.6, 2.1]),
  }),
  // Giants: a hash cell of 5 tiles (32 m), kept where its draw is the least of its 3 x 3 neighbours: 30 m apart at least.
  giant: Object.freeze({ cell: 5, draw: 0.08, stand: 0.85 }),
  // The mantle (about 10 m of shrubs and saplings) where a stand is between these.
  mantle: Object.freeze([0.25, 0.5]),
  heart: Object.freeze({ stand: 0.8, draw: 0.25 }),
  glade: Object.freeze({ cell: 32, share: 0.125, deep: 0.8, r: Object.freeze([10, 22]) }),
  // Share of undergrowth that stays the classic cover (rocks and the rest), so woods keep their stones.
  classicCover: 0.15,
  wetReach: 3,
  fall: Object.freeze({ nearGiant: 0.35, trunk: 0.004 }),
});

const TDIM = WORLD_MAP_TILE_DIM, HDIM = HEIGHTMAP_DIMENSION, SCALE = TERRAIN_SIZE / TDIM;
const METRES = MAX_TERRAIN_HEIGHT * STREAMING_TERRAIN_SCALE;
const TAN_MAX_STEEP_SQ = Math.tan(50 * Math.PI / 180) ** 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const pick = (list, u) => list[Math.min(list.length - 1, Math.floor(u * list.length))];
/** @param {readonly number[]} r a [lo, hi] range @param {number} u */
const within = (r, u) => r[0] + (r[1] - r[0]) * u;

/** @typedef {{ record: number, x: number, y: number, z: number, wood: number, ts?: number, archive?: number }} Flat */
/** @typedef {{ kind: 'giant'|'trunk', x: number, z: number, yaw: number, len: number, r: number, seed: number }} Fall */

/**
 * @param {Float32Array} heightmapData the pixel's samples
 * @param {Uint8Array} tilemapData
 * @param {any} opts layoutNature's options; opts.forests = { archive, pois, paths, wild, ghost, waterOf? }
 */
export function wildForestTiles(heightmapData, tilemapData, opts) {
  const F = opts.forests, W = WILD_FOREST;
  const px = opts.mapPixelX, py = opts.mapPixelY, ox = px * TDIM, oz = -py * TDIM;
  const land = forestLand(F.ghost);
  const woodAt = forestField(px, py);
  const pois = F.pois ?? [], paths = F.paths ?? null;
  const clear = [opts.locationRect, ...pois].filter((r) => r && r.xMax > r.xMin && r.yMax > r.yMin).map((r) => ({
    xMin: r.xMin - NATURE_CLEARANCE, xMax: r.xMax + NATURE_CLEARANCE, yMin: r.yMin - NATURE_CLEARANCE, yMax: r.yMax + NATURE_CLEARANCE,
  }));
  const cell = TERRAIN_SIZE / (HDIM - 1);
  const at = (x, y) => heightmapData[x * HDIM + y] * METRES;
  const [in0, in1] = FOREST.inset;

  // Glades: world cells of 32 tiles, a centre jittered inside the middle half, decided from world-pure terms only.
  const G = W.glade, glades = [];
  for (let cj = Math.floor((oz - G.cell) / G.cell); cj <= Math.floor((oz + TDIM + G.cell) / G.cell); cj++) {
    for (let ci = Math.floor((ox - G.cell) / G.cell); ci <= Math.floor((ox + TDIM + G.cell) / G.cell); ci++) {
      if (tileDraw(ci, cj, 41) >= G.share) continue;
      const cx = ci * G.cell + G.cell / 4 + (G.cell / 2) * tileDraw(ci, cj, 42), cz = cj * G.cell + G.cell / 4 + (G.cell / 2) * tileDraw(ci, cj, 43);
      if (forestAt(cx, cz) < G.deep) continue;
      const l = land.at(cx - ox, cz - oz);   // the ghost reads past the pixel, so a neighbour's glade reads the same land
      if (l.rock > 0.2 || l.ny < W.steep[0]) continue;
      glades.push({ ci, cj, x: cx - ox, y: cz - oz, r: within(G.r, tileDraw(ci, cj, 44)) / SCALE, kind: tileDraw(ci, cj, 45) });
    }
  }
  const gladeAt = (x, y) => {
    let f = 1;
    for (const g of glades) {
      const d = Math.hypot(x - g.x, y - g.y);
      if (d < g.r) f = Math.min(f, 0.05 + 0.95 * smoothstep(0.6 * g.r, g.r, d));
    }
    return f;
  };

  // How thick the wood stands at a tile coordinate (fractional allowed), 0 to 1. No tile data: the canopy reads it too.
  const standAt = (x, y) => {
    const l = land.at(x, y);
    const base = clamp01(woodAt(x, y) + placesPull(pois, x, y));
    if (base <= 0) return { s: 0, l };
    const shape = (1 + W.hollowThick * Math.max(0, -l.hollow)) * (1 - W.crestThin * Math.max(0, l.hollow));
    const steep = l.ny >= W.steep[0] ? 1 : l.ny <= W.steep[1] ? W.steep[2] : W.steep[2] + (1 - W.steep[2]) * (l.ny - W.steep[1]) / (W.steep[0] - W.steep[1]);
    const gw = W.grove.wave, n = perlinNoise((ox + x) / gw + 71.3, (oz + y) / gw + 13.7);
    const grove = W.grove.lo + (W.grove.hi - W.grove.lo) * smoothstep(0.3, 0.7, n);
    return { s: clamp01(base * shape * (1 - l.rock) * steep * grove * gladeAt(x, y)), l };
  };

  // The refusals Real Forests have, plus bare rock and water the caller knows of. Returns the slope's grade squared.
  const refuse = (x, y) => {
    if (x < 0 || y < 0 || x >= TDIM || y >= TDIM) return -1;
    const ti = y * TDIM + x;
    if (!FOREST.ground[tilemapData[ti] & 0x3f] || paths?.[ti]) return -1;
    if (clear.some((r) => x >= r.xMin && x < r.xMax && y >= r.yMin && y < r.yMax)) return -1;
    const gx = (at(Math.min(HDIM - 1, x + 1), y) - at(Math.max(0, x - 1), y)) / (2 * cell);
    const gz = (at(x, Math.min(HDIM - 1, y + 1)) - at(x, Math.max(0, y - 1))) / (2 * cell);
    const g2 = gx * gx + gz * gz;
    if (g2 > TAN_MAX_STEEP_SQ) return -1;
    const hx = Math.min(HDIM - 1, Math.trunc(HDIM * (x / TDIM))), hy = Math.min(HDIM - 1, Math.trunc(HDIM * (y / TDIM)));
    if (sampleHeight((opts.beach ?? heightmapData)[hy + hx * HDIM]) < SCALED_BEACH_ELEVATION) return -1;
    if (land.at(x + 0.5, y + 0.5).rock > 0.5 || F.waterOf?.(x, y)) return -1;
    return g2;
  };
  const flatAt = (record, mx, mz, g2, wood, ts) => {
    /** @type {Flat} */
    const f = { record, x: mx, y: groundAt(heightmapData, mx, mz) - Math.atan(Math.sqrt(Math.max(0, g2))) * (180 / Math.PI) / SLOPE_SINK_RATIO, z: mz, wood };
    if (ts) f.ts = ts;
    return f;
  };
  const wetNear = (x, y) => {
    for (let dy = -W.wetReach; dy <= W.wetReach; dy++) for (let dx = -W.wetReach; dx <= W.wetReach; dx++) {
      const a = x + dx, b = y + dy;
      if (a >= 0 && b >= 0 && a < TDIM && b < TDIM && (tilemapData[b * TDIM + a] & 0x3f) === 0) return true;
    }
    return false;
  };

  // A giant's tile: its 5-tile world cell picks a tile, kept only where the cell's draw is the least of its 3 x 3.
  const GC = W.giant.cell;
  const giantCell = (gi, gj) => {
    const d = tileDraw(gi, gj, 52);
    if (d >= W.giant.draw) return null;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && tileDraw(gi + a, gj + b, 52) <= d) return null;
    return { wx: gi * GC + Math.floor(GC * tileDraw(gi, gj, 50)), wz: gj * GC + Math.floor(GC * tileDraw(gi, gj, 51)) };
  };
  const isGiant = (x, y) => {
    const wx = ox + x, wz = oz + y, c = giantCell(Math.floor(wx / GC), Math.floor(wz / GC));
    if (!c || c.wx !== wx || c.wz !== wz) return false;
    const { s, l } = standAt(x + 0.5, y + 0.5);
    return s > W.giant.stand && l.hollow < 0;
  };
  const trunkAt = (x, y) => {
    const wx = ox + x, wz = oz + y;
    return tileDraw(wx, wz, 10) < W.fall.trunk && standAt(x + 0.5, y + 0.5).s > 0.6;
  };

  const ageOf = (u, v, s, hollow) => {
    const old = clamp01(0.6 * s + 0.4 * Math.max(0, -hollow));
    const A = W.age;
    if (u < 0.1 + 0.2 * (1 - s)) return within(A.sapling, v);
    if (u < 0.45) return within(A.young, v);
    if (u < 0.92 - 0.3 * old) return within(A.mature, v);
    return within(A.old, v);
  };

  /** @returns {Flat[]} */
  const tile = (x, y, archive) => {
    const roles = rolesOf(archive);
    if (!roles) return [];
    const g2 = refuse(x, y);
    if (g2 < 0) return [];
    const wx = ox + x, wz = oz + y;
    const { s, l } = standAt(x + 0.5, y + 0.5);
    const ground = FOREST.ground[tilemapData[y * TDIM + x] & 0x3f];
    const mx = (x + in0 + (in1 - in0) * tileDraw(wx, wz, 2)) * SCALE, mz = (y + in0 + (in1 - in0) * tileDraw(wx, wz, 3)) * SCALE;
    const out = [];
    if (roles.giant.length && isGiant(x, y)) {
      out.push(flatAt(pick(roles.giant, tileDraw(wx, wz, 1)), mx, mz, g2, s, within(W.age.giant, tileDraw(wx, wz, 6))));
      return out;
    }
    const mantle = s > W.mantle[0] && s < W.mantle[1] ? 1 : 0;
    const tree = (FOREST.plainTree + (FOREST.forestTree - FOREST.plainTree) * s) * ground;
    const under = (FOREST.plainCover + (FOREST.undergrowth - FOREST.plainCover) * s) * ground * (1 + mantle);
    const roll = tileDraw(wx, wz, 0);
    if (roll < tree && !trunkAt(x, y)) {
      const r = tileDraw(wx, wz, 7), crest = Math.max(0, l.hollow), haunted = archive === 508 || archive === 509;
      const deadShare = (0.03 + 0.08 * crest) * (haunted ? 3 : 1);
      let pool;
      if (r < deadShare && roles.snag.length) pool = roles.snag;
      else if (roles.twisted.length && r < deadShare + 0.2 + 0.4 * crest) pool = roles.twisted;
      else if (roles.wet.length && (wetNear(x, y) || l.hollow < -0.3) && r < 0.6) pool = roles.wet;
      else {
        const wc = roles.conifer.length ? clamp01(0.3 + 0.5 * crest + 0.4 * Math.max(0, l.north)) : 0;
        pool = tileDraw(wx, wz, 8) < wc || !roles.broad.length ? roles.conifer : roles.broad;
      }
      const u = mantle ? tileDraw(wx, wz, 5) * 0.5 : tileDraw(wx, wz, 5);   // the mantle doubles saplings
      out.push(flatAt(pick(pool, tileDraw(wx, wz, 1)), mx, mz, g2, s, ageOf(u, tileDraw(wx, wz, 6), s, l.hollow)));
    } else if (roll < tree + under) {
      out.push(flatAt(underRecord(roles, archive, wx, wz, s, l), mx, mz, g2, s, 0));
    }
    if (s > W.heart.stand && tileDraw(wx, wz, 9) < W.heart.draw) {   // a stand's heart: a second, low plant
      const hx = (x + in0 + (in1 - in0) * tileDraw(wx, wz, 11)) * SCALE, hz = (y + in0 + (in1 - in0) * tileDraw(wx, wz, 12)) * SCALE;
      const pool = roles.fern.length ? roles.fern : roles.shrub;
      if (pool.length) out.push(flatAt(pick(pool, tileDraw(wx, wz, 13)), hx, hz, g2, s, 0));
    }
    return out;
  };

  /** @returns {number} an undergrowth record: mostly the wood's own plants, a share of the classic cover */
  function underRecord(roles, archive, wx, wz, s, l) {
    const r = tileDraw(wx, wz, 7), v = tileDraw(wx, wz, 1);
    if (r < W.classicCover) return pick(coverOf(archive), v);
    const deep = s > 0.7 ? 1 : 0, hollow = Math.max(0, -l.hollow), crest = Math.max(0, l.hollow);
    const weights = [
      [roles.shrub, 0.35 + 0.2 * crest], [roles.fern, 0.25 + 0.3 * hollow], [roles.flower, 0.1 * (1 - deep) + 0.04],
      [roles.mushroom, 0.08 * deep], [roles.stump, 0.07], [roles.log, 0.05 * deep], [roles.bones, 0.05],
    ].filter(([list]) => list.length);
    let total = 0;
    for (const [, w] of weights) total += w;
    let t = tileDraw(wx, wz, 14) * total;
    for (const [list, w] of weights) { if (t < w) return pick(list, v); t -= w; }
    return pick(coverOf(archive), v);
  }

  /** The glades' centrepieces whose centres lie in this pixel. @returns {Flat[]} */
  const extras = (archive) => {
    const roles = rolesOf(archive), out = [];
    if (!roles) return out;
    const put = (list, x, y, ts, u) => {
      if (!list.length) return;
      const tx = Math.floor(x), ty = Math.floor(y), g2 = refuse(tx, ty);
      if (g2 < 0) return;
      out.push(flatAt(pick(list, u), x * SCALE, y * SCALE, g2, 1, ts));
    };
    for (const g of glades) {
      if (g.x < 0 || g.y < 0 || g.x >= TDIM || g.y >= TDIM) continue;
      const d = (k) => tileDraw(g.ci, g.cj, 60 + k);
      const ring = (list, n, rr, ts) => {
        for (let k = 0; k < n; k++) {
          const a = (2 * Math.PI * k) / n + d(1);
          put(list, g.x + Math.cos(a) * rr, g.y + Math.sin(a) * rr, ts, d(10 + k));
        }
      };
      if (g.kind < 0.3) put(roles.giant.length ? roles.giant : roles.broad, g.x, g.y, within(W.age.giant, d(2)), d(3));
      else if (g.kind < 0.55) {
        const trees = roles.broad.length ? roles.broad : roles.conifer, n = 3 + Math.floor(4 * d(4));
        for (let k = 0; k < n; k++) {
          const a = 2 * Math.PI * d(20 + k), rr = 0.4 * g.r + 0.5 * g.r * d(30 + k);
          put(trees, g.x + Math.cos(a) * rr, g.y + Math.sin(a) * rr, within(W.age.sapling, d(40 + k)), d(50 + k));
        }
      } else if (g.kind < 0.8) {
        const haunted = archive === 508 || archive === 509;
        const list = haunted ? [...roles.bones, ...roles.snag] : roles.mushroom.length ? roles.mushroom : roles.flower;
        ring(list, 8 + Math.floor(5 * d(5)), Math.min(g.r * 0.5, 2), haunted && !roles.mushroom.length ? 1 : 0);
      } else {
        const list = [...roles.flower, ...roles.fern], n = 5 + Math.floor(5 * d(6));
        for (let k = 0; k < n; k++) {
          const a = 2 * Math.PI * d(20 + k), rr = 0.7 * g.r * Math.sqrt(d(30 + k));
          put(list, g.x + Math.cos(a) * rr, g.y + Math.sin(a) * rr, 0, d(50 + k));
        }
      }
    }
    return out;
  };

  /** The stand on the 33 x 33 lattice (every 4 tiles), row-major y then x, 255 = full canopy. */
  const canopy = () => {
    const out = new Uint8Array(33 * 33);
    for (let j = 0; j < 33; j++) for (let i = 0; i < 33; i++) out[j * 33 + i] = Math.round(255 * standAt(i * 4, j * 4).s);
    return out;
  };

  /** Fallen trees: giants down near giants and in glades, trunks where an old tree's draw says so. @returns {Fall[]} */
  const deadfall = () => {
    /** @type {Fall[]} */
    const out = [];
    const downhill = (x, y, u) => {
      const gx = F.ghost(x + 1, y) - F.ghost(x - 1, y), gz = F.ghost(x, y + 1) - F.ghost(x, y - 1);
      return Math.hypot(gx, gz) * METRES > 0.2 ? Math.atan2(-gz, -gx) + (u - 0.5) * 0.8 : 2 * Math.PI * u;
    };
    const fall = (kind, x, y, len, r, seed) => {
      if (refuse(Math.floor(x), Math.floor(y)) < 0) return;
      out.push({ kind, x: x * SCALE, z: y * SCALE, yaw: downhill(x, y, tileDraw(seed, 7, 71)), len, r, seed });
    };
    for (let gj = Math.floor(oz / GC); gj <= Math.floor((oz + TDIM - 1) / GC); gj++) {
      for (let gi = Math.floor(ox / GC); gi <= Math.floor((ox + TDIM - 1) / GC); gi++) {
        const c = giantCell(gi, gj);
        if (!c || tileDraw(gi, gj, 53) >= W.fall.nearGiant) continue;
        const x = c.wx - ox, y = c.wz - oz;
        if (x < 0 || y < 0 || x >= TDIM || y >= TDIM || !isGiant(x, y)) continue;
        const a = 2 * Math.PI * tileDraw(gi, gj, 54), rr = 3 + 2 * tileDraw(gi, gj, 55);
        fall('giant', x + 0.5 + Math.cos(a) * rr, y + 0.5 + Math.sin(a) * rr, 14 + 8 * tileDraw(gi, gj, 56), 0.7 + 0.3 * tileDraw(gi, gj, 57), (gi * 7919 + gj * 104729) | 0);
      }
    }
    for (const g of glades) {
      if (g.kind < 0.3 || g.kind >= 0.55 || g.x < 0 || g.y < 0 || g.x >= TDIM || g.y >= TDIM) continue;
      fall('giant', g.x, g.y, 16 + 8 * tileDraw(g.ci, g.cj, 70), 0.8 + 0.3 * tileDraw(g.ci, g.cj, 72), (g.ci * 31337 + g.cj * 7331) | 0);
    }
    for (let y = 0; y < TDIM; y++) for (let x = 0; x < TDIM; x++) {
      if (!trunkAt(x, y)) continue;
      const wx = ox + x, wz = oz + y;
      fall('trunk', x + 0.5, y + 0.5, 7 + 6 * tileDraw(wx, wz, 15), 0.3 + 0.2 * tileDraw(wx, wz, 16), (wx * 73856093 ^ wz * 19349663) | 0);
    }
    return out;
  };

  return { tile, extras, canopy, deadfall };
}

/** Ground the wild wood does not own (a jungle, a neighbour climate without woods) keeps no canopy and no fallen tree.
 * @param {{ canopy: Uint8Array | null, fallen: Fall[] }} out the law's canopy and deadfall
 * @param {(x: number, y: number) => number} keep the wood's share of the ground at a tile coordinate, 0 to 1
 * @returns {{ canopy: Uint8Array | null, fallen: Fall[] }} */
export function maskWild({ canopy, fallen }, keep) {
  const c = canopy ? Uint8Array.from(canopy, (v, k) => Math.round(v * Math.max(0, Math.min(1, keep((k % 33) * 4, Math.floor(k / 33) * 4))))) : null;
  return { canopy: c, fallen: (fallen ?? []).filter((f) => keep(f.x / SCALE, f.z / SCALE) >= 0.999) };
}
