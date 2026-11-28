// @ts-check
import {
  floorTriangles, deriveFloors, floorAt, planBounds, floorPlan, PLAN_CELL,
  levelField, storeyLinks, groupSheets, sheetOfStorey, fieldOccupancy,
} from '../maps/automapFloors.js';
import { boundarySegments, linkSegments, fitView, toPaper, toMap, viewCentredOn, scaleMinOf, SCALE_MAX, FIT_MARGIN as INK_FIT_MARGIN } from './inkMap.js';
import { tryAddOrEditUserNote, setUserNote, automapTrailPoints } from '../maps/automap.js';
import { aabbContains } from '../maps/automapModel.js';
import { readPartyBodies, PARTY_MARK_CSS } from './partyMapMarks.js';
import { QUEST_MARK_LIFT, QUEST_FOLLOWED_TEXT, QUEST_LEGEND_TEXT } from './questMarks.js';
import {
  paintPlanStatic, paintPlanOverlay, floorStripLayout, floorStripHit, paintFloorStrip, paintFloorStripParty, paintStairs,
} from './inkAutomap.js';
import { stripFont, STRIP } from './mapStrip.js';
import { dungeonInkFor, SLICE_ABOVE, rowMesh } from './inkDungeonGL.js';
import { INK_RGB as FLOOR_INK_RGB } from './inkMap.js';
import { t } from './textManager.js';
const NAME_FACE_CSS = "'Cormorant', Georgia, serif";
import {
  buildSolid, rowMaskOf, orbitFrame, SOLID, toSheet, fromSheet, makeCamera, paintSolidStatic, paintBeacon,
  orbitButtonsLayout, orbitButtonHit, paintOrbitButtons, paintCompass, easeOrbit, headingOnPaper, ORBIT, GHOST,
} from './inkDungeonSolid.js';

export const AUTOMAP_HINT = 'drag to pan · scroll to zoom · PgUp/PgDn floors · click a stair to take it · Esc to close';
export const AUTOMAP_HINT_3D = '';
export const PLAN_KEY = 'KeyP';

const PAPER_VIEW = Object.freeze({ ox: 0, oy: 0, scale: 1 });
export const IMAGE_MARGIN = 0.5;
export const ZOOM_REST_S = 0.18;
export const COMPASS_R = 24;
export const CUT_STEP = Math.PI / 8;
export const ABOVE_STRENGTH = 0.7;
export const SOLID_PAD_BASE = 48;
const BEACON_STAFF = 3.2;

export const STAIR_MERGE = 6;
export const PORTAL_SEEN_TOL = 1.5;
export const ME_MIDDLE_PX = 40;
export const ALL_FLOORS_KEY = 'KeyL';
let _fullMapPref = false;

export { FIT_MARGIN } from './inkMap.js';

const EMPTY_SIZE = Object.freeze({ width: 1, height: 1 });

export const READABLE_SCALE = 4;

const _frames = new WeakMap();

/**
 * @typedef {{revealed?: Set<string>, visitedThisRun?: Set<string>, entranceDiscovered?: boolean,
 *            notes?: Map<number, {position: number[], note: string}>,
 *            teleporters?: Map<string, {entrance?: {pos: number[]}, exit?: {pos: number[]}}>,
 *            trail?: Set<string>, trailAll?: boolean}} AutomapRecord
 *
 * @param {{
 *   record?: () => AutomapRecord|null,
 *   model?: () => {rows?: Array<object>}|null,
 *   player?: () => {feet?: number[], yaw?: number}|null,
 *   startMarker?: {x:number,y:number,z:number}|null,
 *   insideBuilding?: boolean,
 *   title?: string,
 *   askText?: (initial: string, done: (text: string|null) => void) => void,
 *   party?: () => Array<{acct?: string|null, name?: string, feet?: number[], yaw?: number}>,
 *   solid?: boolean,
 *   domTools?: boolean,
 *   portals?: Map<string, {entrance?: {pos: number[]}, exit?: {pos: number[]}}>
 *     | (() => Map<string, {entrance?: {pos: number[]}, exit?: {pos: number[]}}>|null),
 *   fires?: ReadonlyArray<number[]> | (() => ReadonlyArray<number[]>|null),
 *   echoes?: ReadonlyArray<number[]> | (() => ReadonlyArray<number[]>|null),
 *   quests?: ReadonlyArray<{at: number[], name?: string, followed?: boolean}>
 *     | (() => ReadonlyArray<{at: number[], name?: string, followed?: boolean}>|null),
 * }} deps
 */
export function createAutomapSheet(deps = {}) {
  let frame = null;
  let cut = null;
  let index = 0;
  let strip = null;
  let lastPaper = 0;
  let lastView = null;

  const solidOn = !!deps.solid;
  const domTools = !!deps.domTools;
  /** @type {{yaw: number, pitch: number, goalYaw: number, goalPitch: number}} */
  const orbit = { yaw: ORBIT.yawRest, pitch: ORBIT.pitchRest, goalYaw: ORBIT.yawRest, goalPitch: ORBIT.pitchRest };
  let framedAt = null;
  let wantHome = false;
  let wantMe = false;
  const _extCache = new WeakMap();
  let lastPaperH = 0;
  let lastHands = null;
  let hoverButton = null;
  let hoverNote = null;
  let noteBoxes = [];
  let hoverStair = null;
  let hoverRow = null;
  const solids = new Map();
  let glInk;
  let fullMap = _fullMapPref;
  let viewFloor = null;
  let floorShift = 0;
  let pivotW = null, pivotP = null, holding = false;
  let pivotFrom = null;
  let meLock = false;
  let solidImage = null;
  let solidBlitted = false;
  let clockNow = 0, lastZoomAt = -1e9, lastScale = null;


  const rec = () => deps.record?.() ?? null;
  const idx = () => deps.model?.() ?? null;

  // Plan y runs south from the level's north edge (bounds.z1), so north is up on the paper.
  const toPlan = (x, z) => [x - (frame?.origin[0] ?? 0), (frame?.origin[1] ?? 0) - z];

  const occToPlan = (o, b) => (o ? {
    ...o,
    x0: o.x0 - b.x0,
    z0: (b.z1 - o.z0) - o.h * o.cell,
    at: (x, y) => o.at(x, o.h - 1 - y),
  } : o);

  function ensureFrame() {
    const model = idx();
    const rows = model?.rows ?? [];
    if (frame && frame.rows === rows) return frame;
    let base = _frames.get(rows);
    if (!base) {
      const tris = floorTriangles(rows);
      const bounds = planBounds(tris, PLAN_CELL);
      const floors = deriveFloors(tris);
      const field = bounds && floors.length ? levelField(rows, floors, { bounds }) : null;
      const sheets = groupSheets(field, floors);
      base = {
        bounds, floors, field, sheets,
        links: storeyLinks(field),
        sheetOf: sheetOfStorey(sheets, floors.length),
        keyIndex: new Map(rows.map((r, i) => [/** @type {{key?: string}} */ (r).key, i])),
        full: new Map(), pass: new Map(),
      };
      if (rows.length) _frames.set(rows, base);
    }
    frame = {
      model,
      rows,
      ...base,
      origin: base.bounds ? [base.bounds.x0, base.bounds.z1] : [0, 0],
    };
    cut = null;
    const feet = deps.player?.()?.feet;
    const here = feet ? sheetAt(frame, feet[1]) : -1;
    index = here >= 0 ? here : Math.max(0, Math.min(frame.sheets.length - 1, index));
    return frame;
  }

  function sheetAt(f, y) {
    const s = floorAt(f.floors, y);
    return s >= 0 ? f.sheetOf[s] : -1;
  }

  function fullFloor(f, i) {
    if (!f.field || !f.sheets[i]) return null;
    if (!f.full.has(i)) f.full.set(i, fieldOccupancy(f.field, f.sheets[i].storeys));
    return f.full.get(i);
  }

  function passCells(f, i) {
    if (!f.pass.has(i)) {
      const out = new Set();
      for (const l of f.links) if (f.sheetOf[l.from] === i && f.sheetOf[l.to] !== i) for (const k of l.far) out.add(k);
      f.pass.set(i, out);
    }
    return f.pass.get(i);
  }

  const fromPlan = (px, py) => [px + (frame?.origin[0] ?? 0), (frame?.origin[1] ?? 0) - py];

  function rowsIn(model, keys) {
    if (!model?.rows || !keys) return [];
    return model.rows.filter((r) => keys.has(r.key));
  }

  function walkedKeys(r) {
    if (!r) return null;
    return deps.insideBuilding ? r.revealed : r.visitedThisRun;
  }

  function cutKey() {
    // Runs first: building the frame sets index for a new level, and the key reads index below.
    const you = youSheet();
    // Read from the live record, not the cache, which a frame rebuild drops.
    const r = rec();
    const walked = walkedKeys(r);
    return [index, r?.revealed?.size ?? -1, walked?.size ?? -1, r?.entranceDiscovered ? 1 : 0,
      r?.notes?.size ?? 0, r?.teleporters?.size ?? 0, you, r?.trail?.size ?? 0, r?.trailAll ? 1 : 0].join('|');
  }

  function ensure() {
    const f = ensureFrame();
    const r = rec();
    const model = f.model;
    if (!model?.rows?.length || !f.sheets.length) return null;
    const seen = r?.revealed ?? null;
    const walked = walkedKeys(r);
    const key = cutKey();
    if (cut?.key === key) return cut;
    const storeys = f.sheets[index].storeys;
    const plan = floorPlan(rowsIn(model, seen), storeys, {
      segments: boundarySegments, link: linkSegments, floors: f.floors, bounds: f.bounds,
      full: fullFloor(f, index),
      pass: passCells(f, index),
    });
    // The wash reuses the outline's storeys and bounds so its cells land inside the wall.
    const tint = walked?.size
      ? floorPlan(rowsIn(model, walked), storeys, {
        segments: boundarySegments, link: linkSegments, floors: f.floors, bounds: f.bounds,
      })
      : null;
    const stairs = stairsOn(f, plan.occupancy);
    for (const chain of [...plan.chains, ...(plan.openChains ?? [])]) for (const p of chain) [p.x, p.y] = toPlan(p.x, p.y);
    plan.occupancy = occToPlan(plan.occupancy, f.bounds);
    if (tint) tint.occupancy = occToPlan(tint.occupancy, f.bounds);
    cut = { key, plan, walked: tint, stairs, seen: seenSheets(f, seen) };
    return cut;
  }

  function stairsOn(f, occ) {
    const out = [];
    if (!occ?.covered) return out;
    const drawn = solidOn && trailInfo().useTrail ? solidOf(index)?.shown ?? null : null;
    const sheets = f.sheets;
    for (const l of f.links) {
      if (f.sheetOf[l.from] !== index) continue;
      const to = f.sheetOf[l.to];
      const inside = to === index;
      if (inside && l.from > l.to) continue;
      let seen = false;
      for (const k of l.cells) if (drawn ? drawn[k] : occ.covered[k]) { seen = true; break; }
      if (!seen) continue;
      const [x, z] = toPlan(l.x, l.z);
      const up = inside ? true : to > index;
      if (out.some((s) => s.to === to && s.up === up && Math.hypot(s.x - x, s.z - z) < STAIR_MERGE)) continue;
      out.push({
        y: f.floors[l.from]?.y ?? sheets[index]?.y ?? 0,
        x, z, dx: l.dx, dz: -l.dz,
        up, to, cross: !inside,
        known: inside || listed(to),
        name: inside ? '' : listed(to) ? `${up ? 'up' : 'down'} to ${sheets[to]?.label ?? ''}` : `${up ? 'up' : 'down'} · not explored yet`,
      });
    }
    return out;
  }

  function seenSheets(f, keys) {
    const out = new Set();
    if (!f.field || !keys?.size) return out;
    const mask = new Uint8Array(f.rows.length);
    for (const k of keys) { const i = f.keyIndex.get(k); if (i != null) mask[i] = 1; }
    const { storey, row, count } = f.field;
    for (let e = 0; e < count; e++) if (mask[row[e]]) out.add(f.sheetOf[storey[e]]);
    return out;
  }

  function youSheet() {
    const f = ensureFrame();
    const feet = deps.player?.()?.feet;
    return feet && f.sheets.length ? sheetAt(f, feet[1]) : -1;
  }

  function marksHere() {
    const f = ensureFrame();
    const r = rec();
    const out = [];
    if (!f.sheets.length || !r) return out;
    const mine = (y) => solidOn || sheetAt(f, y) === index;
    for (const [id, n] of r.notes ?? []) {
      const p = n?.position;
      if (!p || !mine(p[1])) continue;
      const [x, z] = toPlan(p[0], p[2]);
      out.push({ x, z, y: p[1], kind: 'note', name: n.note ?? '', id });
    }
    for (const [, t] of r.teleporters ?? []) {
      const ends = [t?.entrance?.pos, t?.exit?.pos];
      ends.forEach((p, i) => {
        if (!p || !mine(p[1])) return;
        const [x, z] = toPlan(p[0], p[2]);
        const other = ends[1 - i];
        const there = other ? sheetAt(f, other[1]) : -1;
        out.push({ x, z, y: p[1], kind: 'teleporter', name: there >= 0 && there !== index ? `to ${f.sheets[there].label}` : '' });
      });
    }
    for (const [key, t] of seenPortals()) {
      if (r.teleporters?.has?.(key)) continue;
      const p = t.entrance.pos;
      if (!mine(p[1])) continue;
      const [x, z] = toPlan(p[0], p[2]);
      out.push({ x, z, y: p[1], kind: 'teleporter', name: 'Teleporter', unwalked: true });
    }
    for (const p of seenFires()) {
      if (!mine(p[1])) continue;
      const [x, z] = toPlan(p[0], p[2]);
      out.push({ x, z, y: p[1], kind: 'fire', name: 'Campfire' });
    }
    const floorOf = (y) => {
      const s = sheetAt(f, y);
      return solidOn && s >= 0 && s !== index ? ` \u00b7 ${f.sheets[s].label}` : '';
    };
    for (const p of echoesHere()) {
      if (!mine(p[1])) continue;
      const [x, z] = toPlan(p[0], p[2]);
      out.push({ x, z, y: p[1], kind: 'echo', name: `Moved${floorOf(p[1])}` });
    }
    for (const q of questsHere()) {
      const p = q.at;
      if (!mine(p[1])) continue;
      const [x, z] = toPlan(p[0], p[2]);
      out.push({ x, z, y: p[1], kind: 'quest', name: `${q.name ?? ''}${floorOf(p[1])}`, followed: !!q.followed });
    }
    return out;
  }

  function echoesBreathe() {
    const all = echoesHere();
    if (!all.length) return false;
    if (solidOn) return true;
    const f = ensureFrame();
    return f.sheets.length > 0 && all.some((p) => sheetAt(f, p[1]) === index);
  }
  function echoesHere() {
    const all = typeof deps.echoes === 'function' ? deps.echoes() : deps.echoes;
    return Array.isArray(all) ? all.filter((p) => Array.isArray(p) && p.length >= 3) : [];
  }
  function questsHere() {
    const all = typeof deps.quests === 'function' ? deps.quests() : deps.quests;
    return Array.isArray(all) ? all.filter((q) => Array.isArray(q?.at) && q.at.length >= 3) : [];
  }
  function questSheets() {
    const f = ensureFrame();
    const out = new Set();
    if (!f.sheets.length) return out;
    for (const q of questsHere()) out.add(sheetAt(f, q.at[1]));
    return out;
  }

  function seenFires() {
    const all = typeof deps.fires === 'function' ? deps.fires() : deps.fires;
    const r = rec();
    const f = ensureFrame();
    if (!all?.length || !r?.revealed?.size) return [];
    const rows = f.rows ?? [];
    if (_fireMemo && _fireMemo.all === all && _fireMemo.rows === rows && _fireMemo.n === r.revealed.size && _fireMemo.rec === r) return _fireMemo.out;
    const out = all.filter((p) => rows.some((row) => r.revealed.has(row.key) && row.aabb && aabbContains(row.aabb, p, PORTAL_SEEN_TOL)));
    _fireMemo = { all, rows, n: r.revealed.size, rec: r, out };
    return out;
  }
  let _fireMemo = null;

  function seenPortals() {
    const all = typeof deps.portals === 'function' ? deps.portals() : deps.portals;
    const r = rec();
    const f = ensureFrame();
    if (!all?.size || !r?.revealed?.size) return [];
    const rows = f.rows ?? [];
    if (_portalMemo && _portalMemo.all === all && _portalMemo.rows === rows && _portalMemo.n === r.revealed.size && _portalMemo.rec === r) return _portalMemo.out;
    const out = [];
    for (const [key, t] of all) {
      const p = t?.entrance?.pos;
      if (!p) continue;
      if (rows.some((row) => r.revealed.has(row.key) && row.aabb && aabbContains(row.aabb, p, PORTAL_SEEN_TOL))) out.push([key, t]);
    }
    _portalMemo = { all, rows, n: r.revealed.size, rec: r, out };
    return out;
  }
  let _portalMemo = null;

  function linksHere() {
    const f = ensureFrame();
    const r = rec();
    const out = [];
    if (!f.sheets.length || !r) return out;
    for (const [, t] of r.teleporters ?? []) {
      const a = t?.entrance?.pos, b = t?.exit?.pos;
      if (!a || !b || (!solidOn && (sheetAt(f, a[1]) !== index || sheetAt(f, b[1]) !== index))) continue;
      const [x0, z0] = toPlan(a[0], a[2]);
      const [x1, z1] = toPlan(b[0], b[2]);
      out.push({ x0, z0, x1, z1, y0: a[1], y1: b[1] });
    }
    return out;
  }

  function revealedExtent() {
    const occ = ensure()?.plan?.occupancy;
    if (!occ) return null;
    if (_extCache.has(occ)) return _extCache.get(occ);
    const e = revealedExtentOf(occ);
    _extCache.set(occ, e);
    return e;
  }
  function revealedExtentOf(occ) {
    let gx0 = Infinity, gy0 = Infinity, gx1 = -Infinity, gy1 = -Infinity;
    for (let gy = 0; gy < occ.h; gy++) {
      for (let gx = 0; gx < occ.w; gx++) {
        if (!occ.at(gx, gy)) continue;
        if (gx < gx0) gx0 = gx; if (gx > gx1) gx1 = gx;
        if (gy < gy0) gy0 = gy; if (gy > gy1) gy1 = gy;
      }
    }
    if (!(gx1 >= gx0)) return null;
    return { x0: occ.x0 + gx0 * occ.cell, y0: occ.z0 + gy0 * occ.cell, x1: occ.x0 + (gx1 + 1) * occ.cell, y1: occ.z0 + (gy1 + 1) * occ.cell };
  }

  function restScale(min, fit) {
    const want = Math.max(READABLE_SCALE, fit);
    return Math.max(min, want > SCALE_MAX && min < SCALE_MAX ? SCALE_MAX : want);
  }

  function drawnExtent(i = index) {
    const m = solidOf(i);
    if (!m?.count) return null;
    if (_extCache.has(m)) return _extCache.get(m);
    const e = drawnExtentOf(m);
    _extCache.set(m, e);
    return e;
  }
  function drawnExtentOf(m) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of [...m.flat, ...m.cols]) {
      if (q.k != null && q.k !== 1) continue;
      if (q.x < x0) x0 = q.x; if (q.x > x1) x1 = q.x; if (q.y < y0) y0 = q.y; if (q.y > y1) y1 = q.y;
    }
    return x1 >= x0 ? { x0, y0, x1: x1 + m.cell, y1: y1 + m.cell } : null;
  }

  function contentPts() {
    const pts = [];
    if (solidOn) {
      const fr = orbitNow(), y0 = groundY(), f = ensureFrame();
      for (let i = 0; i < f.sheets.length; i++) {
        const m = sheetExtent(i), e = m?.e;
        if (!e) continue;
        for (const yy of [m.yMin, m.yMax + SOLID.wallRise]) for (const [x, y] of [[e.x0, e.y0], [e.x1, e.y0], [e.x1, e.y1], [e.x0, e.y1]]) pts.push(toSheet(fr, x, y, yy, y0));
      }
      const ext = pts.length ? null : revealedExtent();
      if (ext) for (const [x, y] of [[ext.x0, ext.y0], [ext.x1, ext.y0], [ext.x1, ext.y1], [ext.x0, ext.y1]]) pts.push(toSheet(fr, x, y, y0, y0));
    } else {
      const ext = revealedExtent();
      if (ext) pts.push([ext.x0, ext.y0], [ext.x1, ext.y1]);
    }
    return pts;
  }
  const _sheetExt = new Map();
  function sheetExtent(i) {
    const f = ensureFrame(), r = rec();
    const walked = walkedKeys(r), t = trailInfo();
    const key = `${r?.revealed?.size ?? -1}|${walked?.size ?? -1}|${t.useTrail ? t.size : 'all'}`;
    const have = _sheetExt.get(i);
    if (have && have.key === key && have.rows === f.rows) return have;
    const kept = solids.get(i);
    const m = (kept && kept.seenKey === key && kept.rows === f.rows ? kept.byCut.values().next().value : null) ?? solidOf(i);
    const e = m?.count ? drawnExtentOf(m) : null;
    const out = { key, rows: f.rows, e, yMin: m?.yMin ?? 0, yMax: m?.yMax ?? 0 };
    _sheetExt.set(i, out);
    return out;
  }
  const _floorTris = new WeakMap();
  function floorTrisOf(row) {
    let t = _floorTris.get(row);
    if (t) return t;
    const m = rowMesh(row), out = [];
    for (let k = 0; k < m.count; k += 3) {
      if (Math.abs(m.nrm[k * 4 + 1]) <= 0.6) continue;
      const o = k * 3, P = m.pos;
      const ax = P[o], ay = P[o + 1], az = P[o + 2], bx = P[o + 3], by = P[o + 4], bz = P[o + 5], cx = P[o + 6], cy = P[o + 7], cz = P[o + 8];
      out.push({ ax, az, bx, bz, cx, cz, y: (ay + by + cy) / 3, x0: Math.min(ax, bx, cx), x1: Math.max(ax, bx, cx), z0: Math.min(az, bz, cz), z1: Math.max(az, bz, cz) });
    }
    _floorTris.set(row, out);
    return out;
  }
  function drawnUnder(px, py, view, fr, y0) {
    const f = ensureFrame(), r = rec();
    if (!f.bounds || !r?.revealed) return null;
    const clip = sliceY(), yv = viewBase();
    const storeys = f.floors.map((q) => q.y);
    const cutAt = (y) => {
      if (!fullMap) return clip;
      let base = storeys[0] ?? y;
      for (const s0 of storeys) if (s0 <= y + 0.35) base = Math.max(base, s0);
      return Math.min(clip, base + SLICE_ABOVE);
    };
    const U = view.ox + px / view.scale, V0 = view.oy + py / view.scale;
    const [ox0, oz1] = f.origin;
    let best = null;
    for (const row of rowsIn(f.model, r.revealed)) {
      for (const t of floorTrisOf(row)) {
        if (t.y > cutAt(t.y) + 0.05 || (best && t.y <= best.y)) continue;
        const [qx, qy] = fromSheet(fr, U, V0 + (t.y - y0) * fr.cP);
        const x = qx + ox0, z = oz1 - qy;
        if (x < t.x0 || x > t.x1 || z < t.z0 || z > t.z1) continue;
        const d1 = (x - t.bx) * (t.az - t.bz) - (t.ax - t.bx) * (z - t.bz);
        const d2 = (x - t.cx) * (t.bz - t.cz) - (t.bx - t.cx) * (z - t.cz);
        const d3 = (x - t.ax) * (t.cz - t.az) - (t.cx - t.ax) * (z - t.az);
        const neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
        if (neg && pos) continue;
        best = { px: qx, py: qy, y: t.y };
      }
    }
    void yv;
    return best;
  }
  function drawnMiddle() {
    const b = drawnBox();
    return b ? { px: (b.x0 + b.x1) / 2, py: (b.y0 + b.y1) / 2, y: viewBase() } : null;
  }
  function exploredMiddle() {
    const f = ensureFrame();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, lo = Infinity, hi = -Infinity;
    for (let i = 0; i < f.sheets.length; i++) {
      const m = sheetExtent(i), e = m?.e;
      if (!e) continue;
      x0 = Math.min(x0, e.x0); y0 = Math.min(y0, e.y0); x1 = Math.max(x1, e.x1); y1 = Math.max(y1, e.y1);
      lo = Math.min(lo, m.yMin); hi = Math.max(hi, m.yMax);
    }
    if (!(x1 >= x0)) return drawnMiddle();
    const y = Number.isFinite(lo) && Number.isFinite(hi) ? (lo + hi) / 2 : viewBase();
    return { px: (x0 + x1) / 2, py: (y0 + y1) / 2, y };
  }
  function drawnBox() {
    const f = ensureFrame();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < f.sheets.length; i++) {
      const e = sheetExtent(i)?.e;
      if (!e) continue;
      x0 = Math.min(x0, e.x0); y0 = Math.min(y0, e.y0); x1 = Math.max(x1, e.x1); y1 = Math.max(y1, e.y1);
    }
    return x1 >= x0 ? { x0, y0, x1, y1 } : null;
  }

  function playerNearMiddle(view, limits) {
    const me = mePoint();
    if (!me || !view) return false;
    const dx = (me[0] - view.ox) * view.scale - limits.paperW / 2, dy = (me[1] - view.oy) * view.scale - limits.paperH / 2;
    return dx * dx + dy * dy <= ME_MIDDLE_PX * ME_MIDDLE_PX;
  }
  function mePoint() {
    const p = playerHere();
    if (!p) return null;
    if (!solidOn) return [p.x, p.z];
    const y0 = groundY();
    return toSheet(orbitNow(), p.x, p.z, p.y ?? y0, y0);
  }
  function restScaleOf(limits, pts = contentPts()) {
    const min = scaleMinOf(limits);
    if (!pts.length) return restScale(min, min);
    const us = pts.map((q) => q[0]), vs = pts.map((q) => q[1]);
    const w = Math.max(...us) - Math.min(...us), h = Math.max(...vs) - Math.min(...vs);
    return restScale(min, INK_FIT_MARGIN * Math.min(limits.paperW / Math.max(1, w), limits.paperH / Math.max(1, h)));
  }

  function onRevealedFloor(mx, my) {
    const occ = ensure()?.plan?.occupancy;
    if (!occ) return false;
    return occ.at(Math.floor((mx - occ.x0) / occ.cell), Math.floor((my - occ.z0) / occ.cell));
  }

  function noteHeight(f, wx, wz) {
    const sheet = f.sheets[index];
    const fl = f.field;
    const r = rec();
    if (fl && r?.revealed) {
      const gx = Math.floor((wx - fl.x0) / fl.cell), gz = Math.floor((wz - fl.z0) / fl.cell);
      if (gx >= 0 && gz >= 0 && gx < fl.w && gz < fl.h) {
        const k = gz * fl.w + gx;
        for (let e = fl.start[k]; e < fl.start[k + 1]; e++) {
          const s = fl.storey[e];
          if (sheet.storeys.includes(s) && r.revealed.has(f.rows[fl.row[e]]?.key)) return f.floors[s].y;
        }
      }
    }
    return sheet.y;
  }

  function playerHere() {
    const f = ensureFrame();
    const p = deps.player?.();
    const feet = p?.feet;
    if (!feet || !f.sheets.length) return null;
    if (!solidOn && sheetAt(f, feet[1]) !== index) return null;
    const [x, z] = toPlan(feet[0], feet[2]);
    return { x, z, y: feet[1], yaw: p?.yaw ?? 0 };
  }

  function partyHere() {
    const f = ensureFrame();
    if (!f.sheets.length) return [];
    const out = [];
    for (const m of readPartyBodies(deps.party)) {
      if (!solidOn && sheetAt(f, m.feet[1]) !== index) continue;
      const [x, z] = toPlan(m.feet[0], m.feet[2]);
      out.push({ x, z, y: m.feet[1], yaw: m.yaw, name: m.name });
    }
    return out;
  }

  function partyStoreys() {
    const f = ensureFrame();
    if (!f.sheets.length) return new Set();
    return new Set(readPartyBodies(deps.party).map((m) => sheetAt(f, m.feet[1])));
  }

  function entranceHere() {
    const f = ensureFrame();
    const r = rec();
    const sm = deps.startMarker;
    if (!sm || !r?.entranceDiscovered || !f.sheets.length) return null;
    if (!solidOn && sheetAt(f, sm.y) !== index) return null;
    const [x, z] = toPlan(sm.x, sm.z);
    return { x, z, y: sm.y };
  }

  function exitSheet() {
    const f = ensureFrame();
    const sm = deps.startMarker;
    return sm && rec()?.entranceDiscovered && f.sheets.length ? sheetAt(f, sm.y) : -1;
  }

  const MARK_REACH = 12;

  function noteBoxHit(px, py) {
    return [...noteBoxes].reverse().find((b) => px >= b.x0 && px <= b.x1 && py >= b.y0 && py <= b.y1) ?? null;
  }
  function nearestMark(px, py) {
    if (!lastView) return null;
    const box = noteBoxHit(px, py);
    if (box) { const m = marksHere().find((q) => q.kind === 'note' && q.id === box.id); if (m) return m; }
    let best = null, bestD = MARK_REACH * MARK_REACH;
    for (const m of marksHere()) {
      const [x, y] = markPaper(m);
      let d = (x - px) * (x - px) + (y - py) * (y - py);
      if (m.kind === 'quest') d = Math.min(d, (x - px) * (x - px) + (y - QUEST_MARK_LIFT - py) * (y - QUEST_MARK_LIFT - py));
      if (d < bestD) { bestD = d; best = m; }
    }
    return best;
  }

  function nearestStair(px, py) {
    if (!lastView) return null;
    let best = null, bestD = MARK_REACH * MARK_REACH;
    for (const s of ensure()?.stairs ?? []) {
      const [x, y] = markPaper(s);
      const d = (x - px) * (x - px) + (y - py) * (y - py);
      if (d < bestD) { bestD = d; best = s; }
    }
    return best;
  }

  let trailMemo = null;
  function trailInfo() {
    const f = ensureFrame();
    const r = rec();
    const size = r?.trail?.size ?? 0;
    if (trailMemo && trailMemo.rec === r && trailMemo.size === size && trailMemo.rows === f.rows && trailMemo.all === !!r?.trailAll) return trailMemo;
    const useTrail = size > 0 && !r?.trailAll && !deps.insideBuilding;
    const points = useTrail ? automapTrailPoints(r) : null;
    const visited = new Set();
    if (points && f.sheets.length) for (const p of points) { const s = sheetAt(f, p[1]); if (s >= 0) visited.add(s); }
    trailMemo = { rec: r, size, rows: f.rows, all: !!r?.trailAll, useTrail, points, visited };
    return trailMemo;
  }
  function listedSheets() {
    const f = ensureFrame();
    if (!f.sheets.length) return [];
    const t = trailInfo();
    if (!t.useTrail) return f.sheets;
    const keep = new Set(t.visited);
    const you = youSheet();
    if (you >= 0) keep.add(you);
    keep.add(index);
    for (const q of questSheets()) keep.add(q);
    return f.sheets.filter((s) => keep.has(s.index));
  }
  const listed = (i) => listedSheets().some((s) => s.index === i);

  function planSize() {
    const f = ensureFrame();
    return f.bounds ? [Math.max(1, f.bounds.x1 - f.bounds.x0), Math.max(1, f.bounds.z1 - f.bounds.z0)] : [1, 1];
  }
  function orbitNow(yaw = orbit.yaw, pitch = orbit.pitch) {
    const [w, h] = planSize();
    const fr = orbitFrame(w, h, yaw, pitch);
    const fl = ensureFrame().floors;
    const span = fl.length ? Math.max(0, fl[fl.length - 1].y - fl[0].y) : 0;
    const SOLID_PAD = SOLID_PAD_BASE + span;
    return { ...fr, umin: fr.umin - SOLID_PAD, vmin: fr.vmin - SOLID_PAD, width: fr.width + 2 * SOLID_PAD, height: fr.height + 2 * SOLID_PAD };
  }
  function groundY() { const f = ensureFrame(); return f.sheets[index]?.y ?? 0; }
  function paperOf(px, py, y, view = lastView) {
    const [U, V] = toSheet(orbitNow(), px, py, y ?? groundY(), groundY());
    return toPaper(view, U, V);
  }
  function planOfPaper(px, py, view = lastView, y = groundY()) {
    const [U, V] = toMap(view, px, py);
    const fr = orbitNow();
    return fromSheet(fr, U, V + (y - groundY()) * fr.cP);
  }
  function markPaper(m) {
    if (!solidOn) return toPaper(lastView, m.x, m.z);
    return paperOf(m.x, m.z, m.y);
  }
  function solidOf(i, bucket = Math.round(orbit.yaw / CUT_STEP)) {
    const f = ensureFrame();
    const r = rec();
    if (!f.field || !f.sheets[i] || !f.bounds) return null;
    const walked = walkedKeys(r);
    const t = trailInfo();
    const useTrail = t.useTrail;
    const seenKey = `${r?.revealed?.size ?? -1}|${walked?.size ?? -1}|${useTrail ? t.size : 'all'}`;
    let kept = solids.get(i);
    if (!kept || kept.seenKey !== seenKey || kept.rows !== f.rows) { kept = { seenKey, rows: f.rows, byCut: new Map(), classified: null }; solids.set(i, kept); }
    const have = kept.byCut.get(bucket);
    if (have) return have;
    const fl = f.field;
    const model = buildSolid(fl, f.sheets[i].storeys, {
      revealed: rowMaskOf(f.keyIndex, f.rows.length, r?.revealed ?? null),
      walked: rowMaskOf(f.keyIndex, f.rows.length, walked ?? null),
      pass: passCells(f, i),
      storeyY: f.floors.map((s) => s.y),
      trail: useTrail ? t.points : null,
      cutYaw: bucket * CUT_STEP,
      classified: kept.classified,
      planX0: fl.x0 - f.bounds.x0,
      planY0: f.bounds.z1 - (fl.z0 + fl.h * fl.cell),
    });
    kept.classified = model?.classified ?? null;
    kept.byCut.set(bucket, model);
    return model;
  }
  function warmCuts() {
    if (glInk) return;
    if (Math.abs(orbit.goalYaw - orbit.yaw) > 1e-4) return;
    const f = ensureFrame();
    const here = Math.round(orbit.yaw / CUT_STEP);
    for (const off of [1, -1, 2, -2]) {
      for (let i = 0; i < f.sheets.length; i++) {
        const kept = solids.get(i);
        if (!kept || !kept.classified || kept.byCut.has(here + off)) continue;
        solidOf(i, here + off);
        return;
      }
    }
  }
  function paintSolid(ctx, env) {
    const f = ensureFrame();
    const c = env.model ?? cut;
    lastView = env.view; lastPaper = env.paperW; lastPaperH = env.paperH; lastHands = env.reserveHands ?? null;
    if (!f.sheets.length) { ctx?.clearRect?.(0, 0, env.paperW * (env.dpr ?? 1), env.paperH * (env.dpr ?? 1)); return; }
    const cam = makeCamera(orbitNow(), env.view, groundY());
    if (glInk === undefined || glInk?.lost?.()) glInk = dungeonInkFor(ctx?.canvas?.ownerDocument ?? null);
    if (glInk && f.bounds) {
      const r = rec();
      glInk.setMesh(`${r?.revealed?.size ?? 0}|${f.rows.length}`, rowsIn(f.model, r?.revealed ?? null), solids);
      const ox0 = f.origin[0], oz1 = f.origin[1];
      const dpr = env.dpr ?? 1;
      const img = glInk.render({
        paper: (x, y, z) => cam.P(x - ox0, oz1 - z, y),
        depth: (x, y, z) => cam.depth(x - ox0, oz1 - z, y),
        clipY: sliceY(), W: Math.max(1, Math.round(env.paperW * dpr)), H: Math.max(1, Math.round(env.paperH * dpr)), dpr, scale: env.view.scale,
        storeys: fullMap ? f.floors.map((q) => q.y) : null,
        focusY: viewBase(),
      });
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, env.paperW * dpr, env.paperH * dpr);
      ctx.drawImage(img, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return;
    }
    const layers = [];
    for (let i = 0; i < f.sheets.length; i++) {
      const model = solidOf(i);
      if (model?.count) layers.push({ model, strength: i > index ? ABOVE_STRENGTH : GHOST[0] });
    }
    void c;
    const dpr = env.dpr ?? 1;
    if (orbitMoving()) {
      solidBlitted = false;
      paintSolidStatic(ctx, layers, cam, { paperW: env.paperW, paperH: env.paperH, dpr });
      return;
    }
    const page = ctx?.canvas?.ownerDocument ?? null;
    const canKeep = !!ctx?.drawImage && typeof page?.createElement === 'function';
    if (!canKeep) { paintSolidStatic(ctx, layers, cam, { paperW: env.paperW, paperH: env.paperH, dpr }); return; }
    const v = env.view, sc = v.scale;
    const turnKey = `${orbit.yaw.toFixed(5)}|${orbit.pitch.toFixed(5)}|${dpr}|${layers.map((l) => l.model.count).join(',')}|${solidKeys()}`;
    const vw = env.paperW / sc, vh = env.paperH / sc;
    const k = solidImage;
    const inside = k && k.turnKey === turnKey && Math.abs(k.scale - sc) < 1e-9 &&
      v.ox >= k.u0 && v.oy >= k.v0 && v.ox + vw <= k.u0 + k.w / sc && v.oy + vh <= k.v0 + k.h / sc;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, env.paperW * dpr, env.paperH * dpr);
    if (!inside && k && k.turnKey === turnKey && Math.abs(k.scale - sc) > 1e-9 && clockNow - lastZoomAt < ZOOM_REST_S) {
      const r = sc / k.scale;
      ctx.drawImage(k.canvas, (k.u0 - v.ox) * sc * dpr, (k.v0 - v.oy) * sc * dpr, k.canvas.width * r, k.canvas.height * r);
      solidBlitted = true;
      return;
    }
    solidBlitted = false;
    if (!inside) {
      const u0 = v.ox - vw * IMAGE_MARGIN, v0 = v.oy - vh * IMAGE_MARGIN;
      const w = env.paperW * (1 + 2 * IMAGE_MARGIN), h = env.paperH * (1 + 2 * IMAGE_MARGIN);
      const canvas = k?.canvas ?? page.createElement('canvas');
      const W = Math.ceil(w * dpr), Hh = Math.ceil(h * dpr);
      if (canvas.width !== W || canvas.height !== Hh) { canvas.width = W; canvas.height = Hh; }
      const kctx = canvas.getContext('2d');
      if (!kctx) { paintSolidStatic(ctx, layers, cam, { paperW: env.paperW, paperH: env.paperH, dpr }); return; }
      paintSolidStatic(kctx, layers, makeCamera(orbitNow(), { ox: u0, oy: v0, scale: sc }, groundY()), { paperW: w, paperH: h, dpr });
      solidImage = { canvas, turnKey, scale: sc, u0, v0, w, h };
    }
    const K = solidImage;
    ctx.drawImage(K.canvas, Math.round((K.u0 - v.ox) * sc * dpr), Math.round((K.v0 - v.oy) * sc * dpr));
  }
  function sliceY() {
    if (fullMap) return Math.max(viewBase(), topExploredY()) + SLICE_ABOVE;
    return viewBase() + SLICE_ABOVE;
  }
  let _topMemo = null;
  function topExploredY() {
    const f = ensureFrame(), r = rec();
    const n = r?.revealed?.size ?? 0;
    if (_topMemo && _topMemo.rows === f.rows && _topMemo.n === n && _topMemo.rec === r) return _topMemo.y;
    let y = -Infinity;
    for (const row of f.rows ?? []) {
      if (!r?.revealed?.has(row.key)) continue;
      if (row.aabb) { y = Math.max(y, row.aabb.min[1]); continue; }
      const m = rowMesh(row);
      let lo = Infinity;
      for (let i = 1; i < m.pos.length; i += 3) if (m.pos[i] < lo) lo = m.pos[i];
      if (Number.isFinite(lo)) y = Math.max(y, lo);
    }
    if (!Number.isFinite(y)) y = viewBase();
    _topMemo = { rows: f.rows, n, rec: r, y };
    return y;
  }
  function toggleFullMap() {
    fullMap = !fullMap;
    _fullMapPref = fullMap;
    viewFloor = null; floorShift = 0;
    return true;
  }
  function viewBase() {
    const f = ensureFrame();
    if (viewFloor != null && f.floors[viewFloor]) return f.floors[viewFloor].y;
    const feet = deps.player?.()?.feet;
    return Number.isFinite(feet?.[1]) ? feet[1] : groundY();
  }
  function viewStorey() {
    const f = ensureFrame();
    if (viewFloor != null) return viewFloor;
    const y = viewBase();
    let best = 0;
    f.floors.forEach((s, i) => { if (Math.abs(s.y - y) < Math.abs(f.floors[best].y - y)) best = i; });
    return best;
  }
  function floorWords() {
    const fl = ensureFrame().floors;
    if (fl.length < 2) return null;
    const at = viewStorey();
    let you = null;
    const feet = deps.player?.()?.feet;
    if (Number.isFinite(feet?.[1])) {
      let b = 0;
      fl.forEach((q, i) => { if (Math.abs(q.y - feet[1]) < Math.abs(fl[b].y - feet[1])) b = i; });
      if (b !== at) you = b + 1;
    }
    return { at: at + 1, of: fl.length, you, top: at >= fl.length - 1, bottom: at <= 0 };
  }
  function floorStep(by) {
    const f = ensureFrame();
    if (!f.floors.length) return false;
    if (fullMap) { fullMap = false; _fullMapPref = false; }
    const from = viewStorey(), to = from + by;
    if (to < 0 || to >= f.floors.length) return false;
    const was = viewBase();
    viewFloor = to;
    floorShift += f.floors[to].y - was;
    return true;
  }
  function solidKeys() {
    const r = rec();
    return `${r?.revealed?.size ?? -1}|${r?.trail?.size ?? 0}|${r?.trailAll ? 1 : 0}|${index}`;
  }
  function orbitMoving() {
    return Math.abs(orbit.goalYaw - orbit.yaw) > 1e-4 || Math.abs(orbit.goalPitch - orbit.pitch) > 1e-4;
  }
  function paintSolidOverlay(ctx, env) {
    lastView = env.view;
    const P = (m) => (m ? paperOf(m.x, m.z, m.y, env.view) : null);
    const flat = (m) => { const p = P(m); return p ? { ...m, x: p[0], z: p[1] } : null; };
    const me = playerHere();
    let player = null;
    if (me) {
      const [x, y] = P(me);
      player = { x, z: y, yaw: headingOnPaper((px, py) => paperOf(px, py, me.y, env.view), me.x, me.z, me.yaw) };
    }
    const party = partyHere().map((m) => {
      const [x, y] = P(m);
      return { ...m, x, z: y, yaw: headingOnPaper((px, py) => paperOf(px, py, m.y, env.view), m.x, m.z, m.yaw ?? 0) };
    });
    const links = linksHere().map((l) => {
      const [x0, z0] = paperOf(l.x0, l.z0, l.y0, env.view), [x1, z1] = paperOf(l.x1, l.z1, l.y1, env.view);
      return { x0, z0, x1, z1 };
    });
    const ent = entranceHere();
    paintPlanOverlay(ctx, PAPER_VIEW, {
      paperW: env.paperW, paperH: env.paperH, dpr: env.dpr, pulse: env.pulse,
      player, entrance: flat(ent), marks: marksHere().map(flat).filter(Boolean), links, party, partyFill: PARTY_MARK_CSS,
      hoverNote, noteBoxes: (noteBoxes = []),
    });
    if (ent) paintBeacon(ctx, paperOf(ent.x, ent.z, ent.y, env.view), paperOf(ent.x, ent.z, ent.y + BEACON_STAFF, env.view), env.pulse ?? 0);
    const CR = COMPASS_R;
    const [cx, cy] = [env.paperW - CR - 26, (env.reserveTop ?? 0) + CR + 18];
    const [w, h] = planSize();
    const [n0x, n0y] = paperOf(w / 2, h / 2, groundY(), env.view), [n1x, n1y] = paperOf(w / 2, h / 2 - 1, groundY(), env.view);
    const len = Math.hypot(n1x - n0x, n1y - n0y) || 1;
    paintCompass(ctx, cx, cy, [(n1x - n0x) / len, (n1y - n0y) / len], len / Math.max(1e-6, env.view.scale), CR);
    const fl = ensureFrame().floors;
    if (!domTools && fl.length > 1 && ctx.fillText) {
      const at = viewStorey(), mine = viewFloor == null;
      ctx.save();
      ctx.font = `${Math.round(13)}px ${NAME_FACE_CSS}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.fillStyle = `rgba(${FLOOR_INK_RGB.join(',')}, ${mine ? 0.75 : 0.95})`;
      let you = '';
      if (!mine) {
        const feet = deps.player?.()?.feet;
        if (Number.isFinite(feet?.[1])) {
          let b = 0;
          fl.forEach((q, i) => { if (Math.abs(q.y - feet[1]) < Math.abs(fl[b].y - feet[1])) b = i; });
          if (b !== at) you = ` \u00b7 you are on ${b + 1}`;
        }
      }
      ctx.fillText(`Floor ${at + 1} of ${fl.length}${you}`, cx + 22, cy);
      ctx.restore();
    }
    if (hoverStair) {
      const [x, y] = paperOf(hoverStair.x, hoverStair.z, hoverStair.y, env.view);
      const [ax, ay] = paperOf(hoverStair.x + hoverStair.dx, hoverStair.z + hoverStair.dz, hoverStair.y, env.view);
      paintStairs(ctx, PAPER_VIEW, [{ ...hoverStair, x, z: y, dx: ax - x, dz: ay - y }], { hands: env.reserveHands ?? null });
    }
    if (!domTools) paintOrbitButtons(ctx, orbitButtonsLayout(env.paperW, env.paperH, env.reserveHands ?? null), {
      flat: orbit.goalPitch >= ORBIT.pitchMax - 1e-3, hover: hoverButton,
    });
  }
  function orbitTick(dt) { easeOrbit(orbit, dt); }
  function turn(by) { orbit.goalYaw += by; return true; }
  function tilt(by) { orbit.goalPitch = Math.max(ORBIT.pitchMin, Math.min(ORBIT.pitchMax, orbit.goalPitch + by)); return true; }
  let yawBeforeFlat = null;
  function toggleFlat() {
    if (orbit.goalPitch >= ORBIT.pitchMax - 1e-3) {
      orbit.goalPitch = ORBIT.pitchRest;
      if (yawBeforeFlat != null) orbit.goalYaw = yawBeforeFlat;
      yawBeforeFlat = null;
    } else {
      yawBeforeFlat = orbit.goalYaw;
      orbit.goalPitch = ORBIT.pitchMax;
      orbit.goalYaw = Math.round(orbit.goalYaw / (2 * Math.PI)) * 2 * Math.PI;
    }
    return true;
  }
  function pressButton(id) {
    if (id === 'turnLeft') turn(-ORBIT.yawStep);
    else if (id === 'turnRight') turn(ORBIT.yawStep);
    else if (id === 'tiltUp') tilt(ORBIT.pitchStep);
    else if (id === 'tiltDown') tilt(-ORBIT.pitchStep);
    else if (id === 'flat') toggleFlat();
    else if (id === 'allFloors') toggleFullMap();
    else if (id === 'floorUp') floorStep(1);
    else if (id === 'floorDown') floorStep(-1);
    else if (id === 'home') backToMe();
  }
  function backToMe() {
    viewFloor = null; floorShift = 0;
    const feet = deps.player?.()?.feet;
    const f = ensureFrame();
    if (feet && f.sheets.length) setFloor(sheetAt(f, feet[1]));
    if (solidOn) { wantHome = false; wantMe = true; meLock = true; }
  }

  function stripHitWide(px, py) {
    const rows = strip?.rows ?? [];
    if (!rows.length) return null;
    const s = strip.scale ?? 1;
    const x0 = Math.min(...rows.map((r) => r.x)) - STRIP.grab * 4 * s;
    const y0 = rows[0].y - STRIP.grab * s, y1 = rows[rows.length - 1].y + rows[rows.length - 1].h + STRIP.grab * s;
    if (px < x0 || py < y0 || py > y1) return null;
    let best = null, bestD = Infinity;
    for (const r of rows) { const d = Math.abs(py - (r.y + r.h / 2)); if (d < bestD) { bestD = d; best = r; } }
    return best ? best.index : null;
  }

  function stripAt(px, py) { return floorStripHit(strip, px, py) ?? stripHitWide(px, py); }

  function stripBand() {
    const rows = strip?.rows ?? [];
    if (!rows.length) return null;
    const s = strip.scale ?? 1;
    const x0 = Math.min(...rows.map((r) => r.x)) - STRIP.grab * 4 * s;
    return { x0, x1: lastPaper, s, rows };
  }
  function paintStripPlate(ctx, st) {
    const b = stripBand();
    if (!ctx?.fillRect || !b || st !== strip) return;
    const y0 = b.rows[0].y - STRIP.grab * b.s, last = b.rows[b.rows.length - 1], y1 = last.y + last.h + STRIP.grab * b.s;
    ctx.save();
    ctx.fillStyle = 'rgba(60, 44, 24, 0.10)';
    ctx.fillRect(b.x0, y0, b.x1 - b.x0 - 4 * b.s, y1 - y0);
    ctx.restore();
  }
  function paintStripHover(ctx, st, row) {
    const b = stripBand();
    if (!ctx?.fillRect || !b || row == null) return;
    const i = b.rows.findIndex((r) => r.index === row);
    if (i < 0) return;
    const r = b.rows[i];
    const up = i > 0 ? (b.rows[i - 1].y + b.rows[i - 1].h + r.y) / 2 : r.y - STRIP.grab * b.s;
    const dn = i < b.rows.length - 1 ? (r.y + r.h + b.rows[i + 1].y) / 2 : r.y + r.h + STRIP.grab * b.s;
    ctx.save();
    ctx.fillStyle = 'rgba(60, 44, 24, 0.16)';
    ctx.fillRect(b.x0, up, b.x1 - b.x0 - 4 * b.s, dn - up);
    ctx.restore();
  }

  function step(by) {
    const list = listedSheets().map((s) => s.index);
    const next = by > 0 ? list.find((i) => i > index) : [...list].reverse().find((i) => i < index);
    return next == null ? false : setFloor(next);
  }

  function setFloor(next) {
    const f = ensureFrame();
    const want = Math.max(0, Math.min(f.sheets.length - 1, next));
    if (want === index) return false;
    index = want;
    cut = null;
    if (solidOn) wantHome = true;
    hoverRow = null;
    return true;
  }

  return {
    id: 'automap',

    size() {
      if (solidOn) { const fr = orbitNow(); return { width: fr.width, height: fr.height }; }
      const f = ensureFrame();
      if (!f.bounds) return EMPTY_SIZE;
      return {
        width: Math.max(1, f.bounds.x1 - f.bounds.x0),
        height: Math.max(1, f.bounds.z1 - f.bounds.z0),
      };
    },

    ensure,

    staticKey() {
      const turned = solidOn ? `|${fullMap ? 'all' : 'one'}|${sliceY().toFixed(2)}|${orbit.yaw.toFixed(4)}|${orbit.pitch.toFixed(4)}|${orbitMoving() ? 'm' : 's'}|${solidBlitted && clockNow - lastZoomAt >= ZOOM_REST_S ? 'fresh' : ''}` : '';
      return `${cutKey()}|${deps.insideBuilding ? 'in' : 'dn'}${turned}`;
    },

    paintStatic(ctx, env) {
      const c = env.model ?? cut;
      if (solidOn) paintSolid(ctx, env);
      else paintPlanStatic(ctx, c?.plan ?? null, env.view, {
        paperW: env.paperW, paperH: env.paperH, dpr: env.dpr,
        walked: c?.walked ?? null,
      });
      if (!solidOn) paintStairs(ctx, env.view, c?.stairs ?? [], { hands: env.reserveHands ?? null });
      const f = ensureFrame();
      lastPaper = env.paperW;
      lastView = env.view;
      if (solidOn) { strip = null; void f; return; }
      strip = floorStripLayout(listedSheets(), index, {
        paperW: env.paperW,
        paperH: env.paperH,
        reserveTop: env.reserveTop ?? 0,
        hands: env.reserveHands ?? null,
        you: youSheet(), exit: exitSheet(), seen: c?.seen ?? null, quest: questSheets(),
        measure: ctx?.measureText ? (t) => { ctx.font = stripFont(env.paperW); return ctx.measureText(t).width; } : null,
      });
      lastPaper = env.paperW;
      lastView = env.view;
      paintStripPlate(ctx, strip);
      paintFloorStrip(ctx, strip, { font: stripFont(env.paperW) });
    },

    paintOverlay(ctx, env) {
      lastView = env.view;
      if (solidOn) { paintSolidOverlay(ctx, env); return; }
      paintPlanOverlay(ctx, env.view, {
        paperW: env.paperW, paperH: env.paperH, dpr: env.dpr, pulse: env.pulse,
        player: playerHere(),
        entrance: entranceHere(),
        marks: marksHere(),
        links: linksHere(),
        party: partyHere(),
        partyFill: PARTY_MARK_CSS,
        hoverNote, noteBoxes: (noteBoxes = []),
      });
      paintStripHover(ctx, strip, hoverRow);
      paintFloorStripParty(ctx, strip, partyStoreys(), PARTY_MARK_CSS);
    },

    pickAt(px, py) {
      if (solidOn && !domTools) {
        const b = orbitButtonHit(orbitButtonsLayout(lastPaper, lastPaperH, lastHands), px, py);
        if (b) { pressButton(b.id); return; }
      }
      const hit = stripAt(px, py);
      if (hit != null) { setFloor(hit); return; }
      if (noteBoxHit(px, py)) { this.mark(px, py); return; }
      const stair = solidOn ? null : nearestStair(px, py);
      if (stair?.cross && stair.known) setFloor(stair.to);
    },

    control(px, py) {
      if (solidOn && !domTools && orbitButtonHit(orbitButtonsLayout(lastPaper, lastPaperH, lastHands), px, py)) return true;
      return stripAt(px, py) != null || !!noteBoxHit(px, py);
    },

    hoverLabel(px, py) {
      hoverStair = null;
      hoverRow = null;
      hoverNote = null;
      if (solidOn && !domTools) {
        const b = orbitButtonHit(orbitButtonsLayout(lastPaper, lastPaperH, lastHands), px, py);
        hoverButton = b?.id ?? null;
        if (b) return { label: b.tip, cursor: 'pointer' };
      }
      const hit = stripAt(px, py);
      if (hit != null) {
        const f = ensureFrame();
        hoverRow = hit;
        return { label: f.sheets.find((s) => s.index === hit)?.label ?? '', cursor: 'pointer' };
      }
      if (lastView) {
        for (const m of partyHere()) {
          const [x, y] = markPaper(m);
          if ((x - px) ** 2 + (y - py) ** 2 <= MARK_REACH * MARK_REACH) return { label: m.name, cursor: '' };
        }
      }
      const mark = nearestMark(px, py);
      if (mark?.kind === 'note') { hoverNote = mark.id; return { label: `${mark.name || t('automap.sheet.note', 'Note')}: click to rename, empty to remove`, cursor: 'pointer' }; }
      if (mark?.kind === 'quest') return { label: `${mark.name || QUEST_LEGEND_TEXT} - ${mark.followed ? QUEST_FOLLOWED_TEXT : QUEST_LEGEND_TEXT}`, cursor: 'pointer' };
      if (mark) return { label: mark.name || (deps.title ?? ''), cursor: 'pointer' };
      const stair = solidOn ? null : nearestStair(px, py);
      hoverStair = null;
      if (stair) return { label: stair.cross ? `Stairs ${stair.name}` : t('automap.sheet.stairsUp', 'Stairs up'), cursor: stair.cross && stair.known ? 'pointer' : '' };
      return { label: deps.title ?? '', cursor: '' };
    },

    mark(px, py) {
      const f = ensureFrame();
      const r = rec();
      if (!lastView || !r?.notes || !f.sheets.length || typeof deps.askText !== 'function') return false;
      const near = nearestMark(px, py);
      let id, fresh = false;
      if (near?.kind === 'note') id = near.id;
      else {
        const [mx, my] = solidOn ? planOfPaper(px, py, lastView, viewBase()) : toMap(lastView, px, py);
        if (!solidOn && !onRevealedFloor(mx, my)) return false;
        const [wx, wz] = fromPlan(mx, my);
        const res = tryAddOrEditUserNote(r, { point: [wx, solidOn ? viewBase() + 0.1 : noteHeight(f, wx, wz), wz], normal: [0, 1, 0], name: '' });
        if (res.action !== 'add') return false;
        id = res.id; fresh = true;
      }
      deps.askText(r.notes.get(id)?.note ?? '', (text) => {
        if (text == null) { if (fresh) r.notes.delete(id); }
        else if (!String(text).trim()) r.notes.delete(id);
        else setUserNote(r, id, text);
        cut = null;
      });
      cut = null;
      return true;
    },

    breathes() { return !!entranceHere() || echoesBreathe() || readPartyBodies(deps.party).length > 0 || hoverRow != null || hoverNote != null || (solidOn && (!!(hoverStair || hoverButton) || solidBlitted)); },

    hint() { return solidOn ? AUTOMAP_HINT_3D : AUTOMAP_HINT; },

    key(code) {
      if (solidOn) {
        if (code === 'KeyQ') return turn(-ORBIT.yawStep);
        if (code === 'KeyE') return turn(ORBIT.yawStep);
        if (code === 'KeyR') return tilt(ORBIT.pitchStep);
        if (code === 'KeyF') return tilt(-ORBIT.pitchStep);
        if (code === PLAN_KEY) return toggleFlat();
        if (code === ALL_FLOORS_KEY) return toggleFullMap();
      }
      if (solidOn && (code === 'PageUp' || code === 'BracketRight')) { floorStep(1); return true; }
      if (solidOn && (code === 'PageDown' || code === 'BracketLeft')) { floorStep(-1); return true; }
      if (code === 'PageUp' || code === 'BracketRight') return step(1);
      if (code === 'PageDown' || code === 'BracketLeft') return step(-1);
      if (code === 'Home') { backToMe(); return 'home'; }
      return false;
    },

    tick(dt) { clockNow += dt || 0; if (solidOn) { orbitTick(dt); warmCuts(); } },

    reframe(view, limits) {
      if (!solidOn || !view) return null;
      if (lastScale !== view.scale) { lastScale = view.scale; lastZoomAt = clockNow; }
      if (wantMe) { wantMe = false; wantHome = false; floorShift = 0; framedAt = { yaw: orbit.yaw, pitch: orbit.pitch }; pivotW = null; return this.meView(limits, view); }
      if (wantHome) { wantHome = false; floorShift = 0; framedAt = { yaw: orbit.yaw, pitch: orbit.pitch }; return this.homeView(limits); }
      if (!framedAt) { framedAt = { yaw: orbit.yaw, pitch: orbit.pitch }; return null; }
      if (floorShift) {
        const dv = -floorShift * orbitNow().cP;
        floorShift = 0;
        return { ...view, oy: view.oy + dv };
      }
      const settled = Math.abs(orbit.goalYaw - orbit.yaw) < 1e-6 && Math.abs(orbit.goalPitch - orbit.pitch) < 1e-6;
      if (Math.abs(framedAt.yaw - orbit.yaw) < 1e-6 && Math.abs(framedAt.pitch - orbit.pitch) < 1e-6) {
        if (settled && !holding) { pivotW = null; pivotFrom = null; }
        return null;
      }
      const y0 = groundY(), yv = viewBase();
      const before = orbitNow(framedAt.yaw, framedAt.pitch), after = orbitNow();
      if (!pivotW) {
        const cx = limits.paperW / 2, cy = limits.paperH / 2;
        const me = playerHere();
        const meW = me ? { px: me.x, py: me.z, y: me.y ?? yv } : null;
        if (meLock && meW) pivotW = meW;
        if (!pivotW) pivotW = exploredMiddle();
        if (!pivotW) pivotW = drawnUnder(cx, cy, view, before, y0);
        if (!pivotW) {
          const U = view.ox + cx / view.scale, V = view.oy + cy / view.scale + (yv - y0) * before.cP;
          const [qx, qy] = fromSheet(before, U, V);
          pivotW = { px: qx, py: qy, y: yv };
        }
        const [U, V] = toSheet(before, pivotW.px, pivotW.py, pivotW.y, y0);
        pivotP = { x: (U - view.ox) * view.scale, y: (V - view.oy) * view.scale };
      }
      const [U2, V2] = toSheet(after, pivotW.px, pivotW.py, pivotW.y, y0);
      framedAt = { yaw: orbit.yaw, pitch: orbit.pitch };
      if (settled && !holding) { pivotW = null; pivotFrom = null; }
      return { ...view, ox: U2 - pivotP.x / view.scale, oy: V2 - pivotP.y / view.scale, turned: true };
    },

    orbitBy(dx, dy) {
      if (!solidOn) return false;
      orbit.goalYaw += dx * ORBIT.dragYaw;
      orbit.goalPitch = Math.max(ORBIT.pitchMin, Math.min(ORBIT.pitchMax, orbit.goalPitch + dy * ORBIT.dragPitch));
      return true;
    },
    tools() {
      if (!solidOn) return null;
      const flat = orbit.goalPitch >= ORBIT.pitchMax - 1e-3;
      const fw = floorWords();
      return [
        { id: 'turnLeft', group: 'turn', label: 'Turn', key: 'Q', icon: 'turnLeft', title: t('automap.sheet.turnLeft', 'Turn left') },
        { id: 'turnRight', group: 'turn', label: 'Turn', key: 'E', icon: 'turnRight', title: t('automap.sheet.turnRight', 'Turn right') },
        { id: 'tiltUp', group: 'tilt', label: 'Tilt', key: 'R', icon: 'tiltUp', title: t('automap.sheet.tiltTop', 'Tilt toward top-down'), disabled: orbit.goalPitch >= ORBIT.pitchMax - 1e-3 },
        { id: 'tiltDown', group: 'tilt', label: 'Tilt', key: 'F', icon: 'tiltDown', title: t('automap.sheet.tiltSide', 'Tilt toward side view'), disabled: orbit.goalPitch <= ORBIT.pitchMin + 1e-3 },
        ...(fw ? [
          { id: 'floorDown', group: 'floor', label: 'Down', key: 'PgDn', icon: 'floorDown', title: t('automap.sheet.floorDown', 'Down a floor'), disabled: fw.bottom },
          { id: 'floorUp', group: 'floor', label: 'Up', key: 'PgUp', icon: 'floorUp', title: t('automap.sheet.floorUp', 'Up a floor'), disabled: fw.top },
        ] : []),
        { id: 'flat', group: 'view', label: flat ? '3D' : t('automap.sheet.plan', 'Plan'), key: 'P', icon: flat ? 'solid' : 'plan', title: flat ? t('automap.sheet.back3d', 'Back to 3D') : t('automap.sheet.flatPlan', 'Flat plan'), on: flat },
        ...(fw ? [{ id: 'allFloors', group: 'view', label: 'All', key: 'L', icon: 'allFloors', title: fullMap ? t('automap.sheet.oneFloor', 'Back to one floor') : t('automap.sheet.allFloors', 'Every floor explored'), on: fullMap }] : []),
        { id: 'home', group: 'view', label: 'Me', key: 'Home', icon: 'home', title: t('automap.sheet.home', 'Back to you') },
      ];
    },
    toolStatus() { const w = solidOn ? floorWords() : null; return w && fullMap ? { ...w, all: true } : w; },
    get allFloors() { return solidOn && fullMap; },
    press(id) {
      if (!solidOn) return false;
      pressButton(id);
      return id === 'home' ? 'home' : true;
    },
    // Dropping the pivot makes the next reframe pick a fresh one, so a pan between turn ticks sticks.
    viewMoved({ keepMe = false } = {}) { if (!keepMe) meLock = false; pivotW = null; pivotP = null; pivotFrom = null; },
    get meLocked() { return meLock; },
    planOf(x, z) { ensureFrame(); return toPlan(x, z); },
    get pivot() { return pivotW ? { ...pivotW, paper: pivotP ? { ...pivotP } : null } : null; },
    orbitFrom(px, py) {
      if (!solidOn || !Number.isFinite(px) || !Number.isFinite(py)) return false;
      pivotW = null; pivotFrom = { x: px, y: py };
      return true;
    },
    orbitHold(on) { holding = !!on; },
    paperAt(px, py, y) { return solidOn && lastView ? paperOf(px, py, y, lastView) : null; },
    planAt(px, py) { return solidOn && lastView ? planOfPaper(px, py, lastView, viewBase()) : null; },
    get viewStorey() { return solidOn ? viewStorey() : null; },
    twist(rad) {
      if (!solidOn || !Number.isFinite(rad)) return false;
      orbit.goalYaw -= rad; orbit.yaw -= rad;
      return true;
    },
    get solid() { return solidOn; },
    get orbit() { return { yaw: orbit.yaw, pitch: orbit.pitch, goalYaw: orbit.goalYaw, goalPitch: orbit.goalPitch }; },

    mount() { },
    unmount() { },
    context() { return false; },

    homeView(limits) {
      const p = playerHere();
      const ext = solidOn ? drawnExtent() ?? revealedExtent() : revealedExtent();
      if (!ext && !p) return fitView(limits, null);
      if (solidOn) {
        const fr = orbitNow(), y0 = groundY();
        const min3 = scaleMinOf(limits);
        const pts = contentPts();
        let fit3 = min3, mid = null;
        if (pts.length) {
          const us = pts.map((q) => q[0]), vs = pts.map((q) => q[1]);
          const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
          fit3 = INK_FIT_MARGIN * Math.min(limits.paperW / Math.max(1, u1 - u0), limits.paperH / Math.max(1, v1 - v0));
          mid = [(u0 + u1) / 2, (v0 + v1) / 2];
        }
        const scale3 = restScale(min3, fit3);
        const me = p ? toSheet(fr, p.x, p.z, p.y ?? y0, y0) : null;
        let [cu, cv] = mid ?? me;
        if (me && (Math.abs(me[0] - cu) * scale3 > limits.paperW * 0.42 || Math.abs(me[1] - cv) * scale3 > limits.paperH * 0.42)) [cu, cv] = me;
        return viewCentredOn(cu, cv, scale3, limits);
      }
      const min = scaleMinOf(limits);
      const fit = ext ? INK_FIT_MARGIN * Math.min(limits.paperW / Math.max(1, ext.x1 - ext.x0), limits.paperH / Math.max(1, ext.y1 - ext.y0)) : min;
      const scale = restScale(min, fit);
      const c = p ? { x: p.x, y: p.z } : { x: (ext.x0 + ext.x1) / 2, y: (ext.y0 + ext.y1) / 2 };
      return viewCentredOn(c.x, c.y, scale, limits);
    },

    meView(limits, view = null) {
      const me = mePoint();
      if (!me) return this.homeView(limits);
      const rest = restScaleOf(limits);
      const scale = Math.min(SCALE_MAX, Math.max(rest, view?.scale ?? 0));
      return viewCentredOn(me[0], me[1], scale, limits);
    },

    me() { const m = mePoint(); return m ? { x: m[0], y: m[1] } : null; },

    findMe(limits, view = null) {
      backToMe();
      return mePoint() ? this.meView(limits, view) : null;
    },

    panBox() {
      const pts = contentPts();
      const me = mePoint();
      if (me) pts.push(me);
      if (!pts.length) return null;
      const us = pts.map((q) => q[0]), vs = pts.map((q) => q[1]);
      return { x0: Math.min(...us), y0: Math.min(...vs), x1: Math.max(...us), y1: Math.max(...vs), ...(me ? { me } : {}) };
    },

    // The frame comes first: building it sets the player's floor.
    get floor() { ensureFrame(); return index; },
    floors() { return ensureFrame().sheets; },
    storeys() { return ensureFrame().floors; },
    links() { return ensureFrame().links; },
    stairs() { return ensure()?.stairs ?? []; },
    partyHere,
    partyStoreys,
    setFloor,
    step,
    get strip() { return strip; },
    get paperW() { return lastPaper; },
  };
}
