// @ts-check
// Farms follow the bounties held and are never saved or sent.
import { bountyHash } from './bountyBoard.js';
import { trs, multiply } from '../world/mat4.js';
import { onFloatingFrame } from '../player/collider.js';

export const FARM_LINGER_M = 200;
export const FARM_PIXEL_SIDE = 819.2;
const FARM_BAND = [0.25, 0.75];
export const FARM_SPOT_TRIES = 16;
export const FARM_SINK_M = 0.25;
export const FARM_RETRY_SYNCS = 4;
export const FARM_MAX_RISE_M = 8;
export const FARM_BUILDING_CLEAR_M = 1.5;
export const FARM_BUCKET = 'bounty:farm:';

export const FARM_PICK_NEAREST = 8;
// FNV-1a, so every client derives the same farm from a bounty id.
export function farmKeyHash(key) {
  let h = 0x811c9dc5;
  const s = String(key ?? '');
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h >>> 0;
}
/**
 * @param {Array<{px:number, py:number}>} farms
 * @param {number} px
 * @param {number} py
 * @param {string} key
 */
export function pickFarm(farms, px, py, key) {
  if (!farms?.length) return null;
  const near = farms.map((f) => /** @type {[number, any]} */ ([Math.hypot(f.px - px, f.py - py), f]))
    .sort((a, b) => (a[0] - b[0]) || (a[1].px - b[1].px) || (a[1].py - b[1].py))
    .slice(0, FARM_PICK_NEAREST);
  return near[bountyHash(farmKeyHash(key), 0xfa7) % near.length][1];
}

/**
 * @param {string} id
 * @param {number} k
 */
export function farmSpotLocal(id, k = 0) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193) >>> 0;
  const a = bountyHash(h, k, 0xfa), b = bountyHash(h, k, 0xfb);
  const span = FARM_BAND[1] - FARM_BAND[0];
  return [FARM_PIXEL_SIDE * (FARM_BAND[0] + span * ((a % 1000) / 1000)), FARM_PIXEL_SIDE * (FARM_BAND[0] + span * ((b % 1000) / 1000))];
}

/**
 * @param {{
 *   collider: () => any,
 *   pixelTranslation: (px:number, py:number) => number[],
 *   floatingFrame?: () => any,
 *   pixelBuilt: (px:number, py:number) => any,
 *   farmBlockNear: (px:number, py:number, key:string) => ({ models: Array<{modelIdNum:number, matrix:any, enhancedOnly?:boolean}>, side:number } | null),
 *   getGpuMesh: (id:number) => Promise<any>,
 *   cpuModel: (id:number) => any,
 *   prepare: (gpu:any, pixel:any) => Promise<void>,
 *   spotOk: (sceneX:number, sceneZ:number, radius:number) => boolean,
 *   feet: () => (number[] | null),
 *   mode: () => string,
 *   enhanced?: () => boolean,
 * }} deps
 */
export function createBountyFarms(deps) {
  const farms = new Map();
  let gen = 0;
  const _world = new Float32Array(16);

  function takeDown(f) {
    try { deps.collider()?.removeBucket?.(f.bucket); } catch { }
    farms.delete(f.id);
  }
  function destroyAll() { for (const f of [...farms.values()]) takeDown(f); }

  const centreOf = (f) => { const t = deps.pixelTranslation(f.px, f.py); return [t[0] + f.lx, t[1] + f.ly, t[2] + f.lz]; };
  const occupied = (x, z, r = 0, except = null) => {
    for (const f of farms.values()) {
      if (f === except || !f.models || !Number.isFinite(f.half)) continue;
      const c = centreOf(f);
      if (Math.abs(x - c[0]) < f.half + r && Math.abs(z - c[2]) < f.half + r) return true;
    }
    return false;
  };
  const houseOf = (f) => { const t = deps.pixelTranslation(f.px, f.py); const h = f.house ?? [f.lx, f.ly, f.lz]; return [t[0] + h[0], t[1] + h[1], t[2] + h[2]]; };

  async function stand(f) {
    const myGen = f.gen = ++gen;
    const block = deps.farmBlockNear(f.px, f.py, f.id);
    const pixel = deps.pixelBuilt(f.px, f.py);
    if (!block?.models?.length || !pixel) { f.failed = true; return; }
    const half = (block.side ?? 0) / 2;
    const t = deps.pixelTranslation(f.px, f.py);
    const col = deps.collider();
    if (!col?.heightAt) { f.retry = FARM_RETRY_SYNCS; return; }
    let spot = null, best = Infinity, unbuilt = false;
    for (let k = 0; k < FARM_SPOT_TRIES; k++) {
      const [lx, lz] = farmSpotLocal(f.id, k);
      if (!deps.spotOk(t[0] + lx, t[2] + lz, half + 4) || occupied(t[0] + lx, t[2] + lz, half + 4, f)) continue;
      let lo = Infinity, hi = -Infinity;
      for (const dx of [-half, 0, half]) for (const dz of [-half, 0, half]) {
        const h = col.heightAt(t[0] + lx + dx, t[2] + lz + dz);
        if (Number.isFinite(h)) { lo = Math.min(lo, h); hi = Math.max(hi, h); }
      }
      if (!Number.isFinite(lo)) { unbuilt = true; continue; }
      if (hi - lo > FARM_MAX_RISE_M) continue;
      if (hi - lo < best) { best = hi - lo; spot = [lx, lz]; }
    }
    if (!spot) { if (unbuilt) f.retry = FARM_RETRY_SYNCS; else f.failed = true; return; }
    f.lx = spot[0]; f.lz = spot[1]; f.half = half;
    const centreGround = col.heightAt(t[0] + f.lx, t[2] + f.lz);
    f.ly = (Number.isFinite(centreGround) ? centreGround : 0) - t[1];
    const origin = trs(f.lx - half, 0, f.lz - half, 0, 0, 0);
    const models = [];
    for (const placed of block.models) {
      if (placed.enhancedOnly && !(deps.enhanced?.() ?? false)) continue;
      let gpu = null;
      try { gpu = await deps.getGpuMesh(placed.modelIdNum); } catch { gpu = null; }
      if (farms.get(f.id) !== f || f.gen !== myGen) return;
      if (!gpu) continue;
      try { await deps.prepare(gpu, pixel); } catch { }
      if (farms.get(f.id) !== f || f.gen !== myGen) return;
      const local = multiply(origin, placed.matrix);
      const g = col.heightAt(t[0] + local[12], t[2] + local[14]);
      local[13] = (Number.isFinite(g) ? g - t[1] : f.ly) + placed.matrix[13] - FARM_SINK_M;
      models.push({ gpu, local, id: placed.modelIdNum });
    }
    if (!models.length) { f.failed = true; return; }
    const live = deps.collider();
    if (live?.addMesh) {
      const tr0 = () => deps.pixelTranslation(f.px, f.py);
      const tr = deps.floatingFrame ? onFloatingFrame(deps.floatingFrame(), tr0) : tr0;
      for (const m of models) {
        const cpu = deps.cpuModel(m.id);
        if (cpu?.positions && cpu.indices) live.addMesh(f.bucket, cpu.positions, cpu.indices, m.local, tr);
      }
    }
    let house = null, widest = -1;
    const boxes = [];
    for (const m of models) {
      const pos = deps.cpuModel(m.id)?.positions;
      if (!pos?.length) continue;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < pos.length; i += 3) { x0 = Math.min(x0, pos[i]); x1 = Math.max(x1, pos[i]); y0 = Math.min(y0, pos[i + 1]); y1 = Math.max(y1, pos[i + 1]); z0 = Math.min(z0, pos[i + 2]); z1 = Math.max(z1, pos[i + 2]); }
      const area = (x1 - x0) * (z1 - z0);
      if (area > widest) { widest = area; house = m; }
      if (y1 - y0 < 2 || Math.min(x1 - x0, z1 - z0) < 1.5) continue;
      const L = m.local;
      let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
      for (const cx of [x0, x1]) for (const cz of [z0, z1]) {
        const wx = L[0] * cx + L[8] * cz + L[12], wz = L[2] * cx + L[10] * cz + L[14];
        bx0 = Math.min(bx0, wx); bx1 = Math.max(bx1, wx); bz0 = Math.min(bz0, wz); bz1 = Math.max(bz1, wz);
      }
      boxes.push([bx0, bz0, bx1, bz1]);
    }
    f.boxes = boxes;
    f.house = house ? [house.local[12], house.local[13], house.local[14]] : [f.lx, f.ly, f.lz];
    f.models = models;
  }

  function sync(wanted) {
    if (deps.mode() !== 'exterior') { destroyAll(); return; }
    const want = new Map((wanted ?? []).map((w) => [w.id, w]));
    const feet = deps.feet();
    for (const f of [...farms.values()]) {
      f.wanted = want.has(f.id);
      if (f.retry > 0 && --f.retry === 0) { takeDown(f); continue; }
      if (!deps.pixelBuilt(f.px, f.py)) { takeDown(f); continue; }
      if (!f.wanted && f.models) {
        const c = centreOf(f);
        if (!feet || Math.hypot(feet[0] - c[0], feet[2] - c[2]) > FARM_LINGER_M) takeDown(f);
      } else if (!f.wanted && !f.models) takeDown(f);
    }
    for (const w of want.values()) {
      if (farms.has(w.id) || !deps.pixelBuilt(w.px, w.py)) continue;
      const f = { id: w.id, px: w.px, py: w.py, lx: 0, lz: 0, ly: 0, models: null, wanted: true, gen: 0, bucket: FARM_BUCKET + w.id, failed: false, retry: 0 };
      farms.set(w.id, f);
      stand(f).catch(() => { f.failed = true; });
    }
  }

  function draw(r) {
    if (!r?.drawMesh) return 0;
    let n = 0;
    for (const f of farms.values()) {
      if (!f.models) continue;
      const pixel = deps.pixelBuilt(f.px, f.py);
      const t = deps.pixelTranslation(f.px, f.py);
      const pm = trs(t[0], t[1], t[2], 0, 0, 0);
      for (const m of f.models) { r.drawMesh(m.gpu, multiply(pm, m.local, _world), pixel?.texRemap ?? null); n++; }
    }
    return n;
  }

  return {
    sync, draw, destroyAll,
    anchorFor: (id) => { const f = farms.get(id); return f?.models ? houseOf(f) : null; },
    failed: (id) => !!farms.get(id)?.failed,
    standing: () => [...farms.values()].filter((f) => f.models).map((f) => f.id),
    occupied: (x, z, r = 0) => occupied(x, z, r),
    inBuilding: (x, z, r = FARM_BUILDING_CLEAR_M) => {
      for (const f of farms.values()) {
        if (!f.models || !f.boxes?.length) continue;
        const t = deps.pixelTranslation(f.px, f.py);
        const lx = x - t[0], lz = z - t[2];
        for (const b of f.boxes) if (lx > b[0] - r && lx < b[2] + r && lz > b[1] - r && lz < b[3] + r) return true;
      }
      return false;
    },
  };
}
