// @ts-check
// Trees sit at the forest tree flat nearest their law point (see src/professions/gatherHost.js).
// A felled flat is sunk in its batch.
import { t } from '../ui/textManager.js';
import { trees, nodeKey, WOOD_TABLES } from '../net/nodeLaw.js';
import { FELLED } from '../ai/cover.js';
import { tierOpen, TIER_RANKS, woodAxeBand, chopsFor, storesFullIn, goneIn, fullWordsIn, GROUND_WHERE, GROUND_WHERE_WORDS } from '../net/professionLaw.js';
import { createChopAct } from './chopAct.js';
import { groveHeart } from './groves.js';
import { FT } from './foragingLaw.js';
import { foragingActRefusal, foragingToolIn, actChecksRefusal } from './foragingInstall.js';
import { materialLabel } from './profItems.js';
import { liveStat } from '../characters/statMods.js';
import { getPref } from '../ui/uiPrefs.js';
import { TERRAIN_SIZE } from '../world/terrainSampler.js';
import { JUNGLE_MEASURES, FOOT_TOP } from '../world/jungle/jungleModels.js';
import { insideRocks, TREE_RECORDS, isTreeRecord, FOREST } from '../world/terrainNature.js';
import { noteAct } from '../systems/questlines/qlActs.js';

export { TREE_RECORDS, isTreeRecord };
export const STUMP_RECORD = 19;
export const STUMP_ARCHIVES = Object.freeze([504, 506, 508, 510]);
export const LOGS_RECORD = 31;
export const LOGS_ARCHIVES = Object.freeze([504, 508]);
export const FALL_S = 1.5;
export const FALL_ANGLE = Math.PI / 2;
export const LOGS_TAKE_M = 1.5;
export const TRUNK_LIFT = 1.2;
export const TREE_MARK = Object.freeze({ w: 2.6, h: 3.4 });
export const JUNGLE_MARK_CLEAR = 0.6;
const _jungleMarks = new Map();
/** @param {{ jungle: number, js: number }} flat */
export function jungleTreeMark(flat) {
  const key = flat.jungle * 1000 + Math.round(flat.js * 100);
  let m = _jungleMarks.get(key);
  if (!m) {
    const t = JUNGLE_MEASURES[flat.jungle], hung = t.crownFrom <= FOOT_TOP;
    m = Object.freeze({ w: TREE_MARK.w, h: TREE_MARK.h, pull: (hung ? t.foot : t.trunk) * flat.js + JUNGLE_MARK_CLEAR });
    _jungleMarks.set(key, m);
  }
  return m;
}
export const AXE_HAND = Object.freeze({ group: 'Weapons', templateIndex: 128, material: 0 });
const CHOP_FRAMES = 5;
export const axeHandFrame = (swing) => (swing > 0 ? { state: 'StrikeDownRight', frame: Math.min(CHOP_FRAMES - 1, Math.floor((1 - swing) * CHOP_FRAMES)) } : { state: 'Idle', frame: 0 });

/** @param {{ px: number, py: number, day: number, climate: number, confirmed?: boolean, forest?: { trees: Array<{ id: number, group: string, i: number, x: number, y: number, z: number, wood?: number }> }|null, rocks?: number[][] }} p */
export function standTrees({ px, py, day, climate, confirmed = false, forest = null, rocks = [] }) {
  const out = [];
  const all = forest?.trees ?? [];
  if (!WOOD_TABLES[climate] || !all.length) return out;
  const woods = all.filter((f) => (f.wood ?? 0) >= FOREST.woods);
  // The rock check runs once per flat, not once per tree, since a pixel has far more flats than trees.
  const flats = (woods.length ? woods : all).filter((f) => !insideRocks(rocks, f.x, f.z));
  const claimed = new Set();
  const law = trees({ x: px, y: py, day, climate, confirmed });
  for (const t of law) {
    const heart = groveHeart(law, t);
    const lx = heart.u * TERRAIN_SIZE, lz = heart.v * TERRAIN_SIZE;
    let best = null, bestD = Infinity;
    for (const f of flats) {
      if (claimed.has(f.id)) continue;
      const d = (f.x - lx) ** 2 + (f.z - lz) ** 2;
      if (d < bestD) { bestD = d; best = f; }
    }
    if (!best) break;
    claimed.add(best.id);
    out.push({
      key: nodeKey({ kind: 'tree', x: px, y: py, day, slot: t.slot }), what: 'tree', slot: t.slot, tier: t.tier, material: t.material,
      rare: t.rare, flat: best, local: [best.x, best.y, best.z], lift: TRUNK_LIFT,
    });
  }
  return out;
}

export const FOREST_STAMP = { n: 0 };

/**
 * @param {{ groups: Map<string, { batch: any, centers: Array<number[] & { ts?: number }>, size: { w: number, h: number }, scales?: ArrayLike<number> | null, sunkN?: number }> }} forest
 * @param {Set<string>} sunk
 * @param {{ moveBillboardBatch: (b: any, c: number[][]) => boolean }} renderer
 */
export function sinkFelled(forest, sunk, renderer) {
  for (const [gk, g] of forest.groups) {
    if (!g.batch) continue;
    const had = g.sunkN ?? 0;
    let n = 0;
    const centers = g.centers.map((c, i) => {
      const felled = sunk.has(`${gk}#${i}`);
      if (felled) FELLED.add(c); else FELLED.delete(c);
      if (!felled) return c;
      n++;
      return [c[0], c[1] - g.size.h * Math.max(1, g.scales?.[i] ?? 1, c.ts ?? 1) - 1, c[2]];   // WILD FORESTS: an aged tree is drawn taller
    });
    if (n === 0 && had === 0) continue;
    renderer.moveBillboardBatch(g.batch, centers);
    g.sunkN = n;
    FOREST_STAMP.n++;
  }
}

export function treePlan({ node, taken, counting, rank, axe, storesFull, lumberjack = false, fullWords = 'Stores full' }) {
  const name = materialLabel(node.material).replace(/ Log$/, '');
  const verb = `Chop ${name}`;
  const rankWord = `Logging ${rank} - ${chopsFor(node.tier, lumberjack)} chops`;
  if (taken || counting) return { harvest: 'logs', verb, rest: 'felled today', ready: false };
  if (!tierOpen(rank, node.tier)) return { harvest: 'logs', verb, rest: `needs Logging ${TIER_RANKS[node.tier - 1]}`, ready: false, needsRank: TIER_RANKS[node.tier - 1] };
  if (!axe) return { harvest: 'logs', verb, rest: 'needs a Wood-Axe', ready: false };
  if (storesFull(node.material)) return { harvest: 'logs', verb, rest: `${fullWords} - ${materialLabel(node.material)}`, ready: false };
  return { harvest: 'logs', verb, rest: rankWord, ready: true };
}

/**
 * @param {{ book: any, renderer?: any, flatBatchAabb?: (c: number[][], s: any) => number[], getTexture?: (a: number) => Promise<any>, billboardSize?: (t: any, r: number) => { w: number, h: number }, uploadRecord?: (a: number, r: number) => void }} deps
 * @returns {import('./gatherHost.js').GatherKind}
 */
export function treeKind({ book, renderer = null, flatBatchAabb = null, getTexture = null, billboardSize = null, uploadRecord = null }) {
  const falls = [];
  const logsLying = [];
  // Keys refused before their logs were laid; those logs are dropped as soon as they are laid.
  const unlaid = new Set();
  // Pixels torn down: a fall's logs whose texture arrives after the pixel went are never laid.
  const torn = new WeakSet();
  const pictured = new WeakMap();
  const drop = (entry, b) => {
    const i = entry.batches.indexOf(b);
    if (i >= 0) entry.batches.splice(i, 1);
    renderer?.destroyBatch(b);
  };
  return {
    id: 'tree',
    professions: Object.freeze(['logging']),
    nodesOf({ px, py, day, info, confirmed, entry, near }) {
      return standTrees({ px, py, day, climate: info.climate, confirmed, forest: entry.forest ?? null, rocks: [...(entry.rocks ?? []), ...(near ?? [])] });
    },
    flatsOf: () => [],
    goneFlatsOf(n, entry) {
      const f = entry?.forest;
      if (!f) return [];
      const base = n.flat?.base ?? f.base, archive = n.flat?.archive ?? f.archive;
      if (!STUMP_ARCHIVES.includes(base)) return [];
      return [{ archive, record: STUMP_RECORD, scale: 1, centers: [n.local] }];
    },
    /** @param {any} entry @param {any[]} nodes @param {(key: string) => boolean} [landing] */
    stood(entry, nodes, landing = () => false) {
      const f = entry?.forest;
      if (!f?.groups || !renderer) return;
      // A tree whose felling chop is still in the air is not sunk; it falls as the chop lands.
      const sunk = new Set(nodes.filter((n) => goneIn(book, n.key, 'logs') && !landing(n.key)).map((n) => `${n.flat.group}#${n.flat.i}`));
      sinkFelled(f, sunk, renderer);
    },
    gone: (n) => goneIn(book, n.key, 'logs'),
    goneSound: 'fall',
    mark: (n) => (goneIn(book, n.key, 'logs') ? null : n.flat?.jungle != null ? jungleTreeMark(n.flat) : TREE_MARK),
    picturesOf(n, entry) {
      const g = entry?.forest?.groups?.get(n.flat?.group);
      const c = g?.centers?.[n.flat.i];
      if (!g?.batch || !c) return null;
      let p = pictured.get(n);
      if (!p || p[0].batch !== g.batch || p[0].center !== c) pictured.set(n, (p = [{ batch: g.batch, first: n.flat.i, count: 1, centers: [c], center: c, entry }]));
      return p;
    },
    tools: Object.freeze([FT.WoodAxe]),
    where: () => actChecksRefusal(GROUND_WHERE, GROUND_WHERE_WORDS),
    nodeName: (n) => `${materialLabel(n.material).replace(/ Log$/, '')} Tree`,
    plan(n, { entity, rank, specs }) {
      const plan = treePlan({
        node: n, taken: book.taken(n.key, 'logs'), counting: book.counting(n.key, 'logs'), rank: rank('logging'),
        lumberjack: specs?.('logging')?.[50] === 'lumberjack',
        axe: !!foragingToolIn(entity, FT.WoodAxe), storesFull: (key) => storesFullIn(book, key), fullWords: fullWordsIn(book),
      });
      return { ...plan, profession: 'logging' };
    },
    start(n, plan, { entity, rank, specs }) {
      const refusal = foragingActRefusal(FT.WoodAxe);
      if (refusal) return { refused: refusal };
      return {
        act: createChopAct({
          tier: n.tier, rank: rank('logging'), lumberjack: specs('logging')[50] === 'lumberjack',
          band: woodAxeBand({ intelligence: liveStat(entity, 'intelligence'), strength: liveStat(entity, 'strength') }),
          gentle: getPref('gentleActs') === true,
        }),
        harvest: plan.harvest, tool: foragingToolIn(entity, FT.WoodAxe), profession: 'logging', label: '',
        material: n.material,
        hand: (a) => (a.tool ? { ...AXE_HAND, ...axeHandFrame(a.act.swing) } : null),
      };
    },
    async felled(n, { entry, from, tr }) {
      const f = entry?.forest;
      const g = f?.groups?.get(n.flat.group);
      if (!renderer || !g?.batch || !entry || torn.has(entry)) return;
      const c = g.centers[n.flat.i];
      if (!c) return;
      let dx = c[0] + tr[0] - from[0], dz = c[2] + tr[2] - from[2];
      const l = Math.hypot(dx, dz);
      if (l < 1e-6) { dx = 0; dz = 1; } else { dx /= l; dz /= l; }
      const b = renderer.createBillboardBatch(g.batch.archive, g.batch.record, g.size, [c], g.scales ? { scales: [g.scales[n.flat.i]] } : undefined);
      const reach = Math.max(g.size.w, g.size.h);
      b._box = [c[0] - reach, c[1] - 1, c[2] - reach, c[0] + reach, c[1] + g.size.h, c[2] + reach];
      b.noShadow = true;
      b.tip = [dx, dz, 0];
      entry.batches.push(b);
      falls.push({ entry, batch: b, t: 0, key: n.key });
      if (LOGS_ARCHIVES.includes(f.base) && getTexture && billboardSize) {
        const t = await getTexture(f.archive);
        if (!t || LOGS_RECORD >= t.recordCount || torn.has(entry)) return;
        uploadRecord?.(f.archive, LOGS_RECORD);
        const size = billboardSize(t, LOGS_RECORD);
        const at = [c[0] + dx * 0.8, c[1], c[2] + dz * 0.8];
        const logs = renderer.createBillboardBatch(f.archive, LOGS_RECORD, size, [at]);
        logs._box = flatBatchAabb ? flatBatchAabb([at], size) : [at[0] - size.w, at[1], at[2] - size.w, at[0] + size.w, at[1] + size.h, at[2] + size.w];
        entry.batches.push(logs);
        if (unlaid.delete(n.key)) { drop(entry, logs); return; }
        logsLying.push({ entry, batch: logs, at, key: n.key });
      }
    },
    frame(dt, { feet, translation, say = null }) {
      for (let i = falls.length - 1; i >= 0; i--) {
        const fl = falls[i];
        fl.t += dt;
        const k = Math.min(1, fl.t / FALL_S);
        fl.batch.tip[2] = FALL_ANGLE * k * k;
        if (k >= 1) { drop(fl.entry, fl.batch); falls.splice(i, 1); }
      }
      for (let i = logsLying.length - 1; i >= 0; i--) {
        const lg = logsLying[i];
        const tr = translation(lg.entry);
        if (!tr) { logsLying.splice(i, 1); continue; }
        if (Math.hypot(lg.at[0] + tr[0] - feet[0], lg.at[2] + tr[2] - feet[2]) <= LOGS_TAKE_M) { drop(lg.entry, lg.batch); logsLying.splice(i, 1); say?.('logs'); }
      }
    },
    // A refused fall restores its tree, and its falling picture and logs go with it.
    refused(key) {
      if (typeof key !== 'string') return;
      let fell = false, laid = false;
      for (let i = falls.length - 1; i >= 0; i--) if (falls[i].key === key) { drop(falls[i].entry, falls[i].batch); falls.splice(i, 1); fell = true; }
      for (let i = logsLying.length - 1; i >= 0; i--) if (logsLying[i].key === key) { drop(logsLying[i].entry, logsLying[i].batch); logsLying.splice(i, 1); laid = true; }
      if (fell && !laid) unlaid.add(key);
    },
    dropped(entry) {
      torn.add(entry);
      for (let i = falls.length - 1; i >= 0; i--) if (falls[i].entry === entry) falls.splice(i, 1);
      for (let i = logsLying.length - 1; i >= 0; i--) if (logsLying[i].entry === entry) logsLying.splice(i, 1);
    },
    cleanNote: () => ' (every chop a Clean Cut)',
    answered(/** @type {any} */ d, /** @type {(t: string) => void} */ say) {
      noteAct('wood-chopped');
      if (d?.grade === 'prime') say?.(t('prof.timberPrime', 'Prime timber: these logs will saw to an extra plank each.'));
      else if (d?.grade === 'knotty') say?.(t('prof.timberKnotty', 'Knotty timber: these logs will saw to one plank fewer each. Cleaner chops make better wood.'));
    },
    title: () => 'Woodcutter',
  };
}
