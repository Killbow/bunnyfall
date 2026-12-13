// @ts-check
// Dungeon Systems: a small scene of nodes built from boxes and meshes, the stand-in for the mod's Unity GameObjects.
// A node has a parent, a position and a rotation; its pieces draw as one mesh in the level's dynamic draws, and its
// solid pieces are one collision bucket (`ds:<n>`), which is also its activation key. Moving a node re-poses its
// bucket and its draw matrix, and those of its children. Units and axes are the game's: metres, y up, z forward.

import { Builder, eulerMatrix } from './dsMesh.js';

export const DS_KEY = 'ds:';
/** A node's activation and collision key. */
export const nodeKey = (n) => `${DS_KEY}${n.id}`;

/** 4x4 column-major from a 3x3 row-major rotation and a translation. */
function mat4(r, t) {
  return new Float32Array([r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, t[0], t[1], t[2], 1]);
}
function mul4(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}
export const applyPoint = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
export const applyDir = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];
/** The inverse of a rigid (rotation + translation) matrix. */
export function invertRigid(m) {
  const r = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
  const t = [m[12], m[13], m[14]];
  return new Float32Array([r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0,
    -(r[0] * t[0] + r[1] * t[1] + r[2] * t[2]), -(r[3] * t[0] + r[4] * t[1] + r[5] * t[2]), -(r[6] * t[0] + r[7] * t[1] + r[8] * t[2]), 1]);
}

/** Flat normals averaged per vertex (RecalculateNormals). */
function normalsOf(v, t) {
  const n = new Float32Array(v.length);
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3;
    const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2];
    const wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
    // Clockwise front faces (the game's frontFace(CW)) in a left-handed frame: u x w points out.
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    for (const k of [a, b, c]) { n[k] += nx; n[k + 1] += ny; n[k + 2] += nz; }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return n;
}

/**
 * @param {{
 *   renderer?: any, collider: () => any, dynamicDraws: any[], record: (tex: string) => number, archive: number,
 *   prefix?: string,
 * }} deps (prefix: the start of every node's key, DS_KEY unless two scenes share one collider)
 */
export function createScene(deps) {
  const nodes = new Map();
  const roots = [];
  let nextId = 1;
  const col = () => deps.collider?.();
  const prefix = deps.prefix ?? DS_KEY;

  class Node {
    /** @param {string} name @param {Node|null} parent */
    constructor(name, parent) {
      this.id = nextId++; this.name = name; this.parent = parent; /** @type {Node[]} */ this.children = [];
      this.pos = [0, 0, 0]; this.euler = [0, 0, 0];
      /** @type {Array<{part:any, solid:boolean}>} */ this.pieces = [];
      this.active = true; this.shown = true; this.solidOff = false;
      this.local = mat4(eulerMatrix(0, 0, 0), [0, 0, 0]); this.world = this.local;
      this.draw = null; this.gpu = null; this.dirtyMesh = true; this.dirtyPose = true; this.bucket = false;
      /** @type {any} */ this.tag = null;
      if (parent) /** @type {Node[]} */ (parent.children).push(this); else roots.push(this);
      nodes.set(this.id, this);
    }
    get key() { return `${prefix}${this.id}`; }
    at(x, y, z) { this.pos = [x, y, z]; this.moved(); return this; }
    turn(x, y, z) { this.euler = [x, y, z]; this.moved(); return this; }
    /** Poses the node by a whole local matrix (falling debris); a later at() or turn() goes back to pos and euler. */
    setMatrix(m) { this.local = new Float32Array(m); markPose(this); return this; }
    moved() { this.local = mat4(eulerMatrix(...this.euler), this.pos); markPose(this); return this; }
    /** A box centred at c (node-local), size s, texture tex. */
    box(c, s, tex, { solid = true, name = 'box' } = {}) {
      this.pieces.push({ part: new Builder(name, tex).box(c, s).part(), solid }); this.dirtyMesh = true; markPose(this); return this;
    }
    /** A dsMesh part ({ name, tex, v, uv, t }). */
    mesh(part, { solid = false } = {}) { this.pieces.push({ part, solid }); this.dirtyMesh = true; markPose(this); return this; }
    /** A collision-only box. */
    solidBox(c, s) { this.pieces.push({ part: new Builder('solid', null).box(c, s).part(), solid: true }); this.dirtyMesh = true; markPose(this); return this; }
    /** Changes every piece of one texture to another (lamps, dials, the fountain's water). */
    retexture(from, to) { for (const p of this.pieces) if (p.part.tex === from || from === '*') p.part = { ...p.part, tex: to }; this.dirtyMesh = true; markPose(this); return this; }
    setTex(tex) { return this.retexture('*', tex); }
    /** SetActive: hides the node and its children and takes away their collision. */
    setActive(on) { if (this.active !== on) { this.active = on; markPose(this); } return this; }
    /** Shown but not solid (a door's leaves while open never need this; debris does). */
    setSolid(on) { if (this.solidOff === on) { this.solidOff = !on; markPose(this); } return this; }
    activeInHierarchy() { for (let n = /** @type {Node|null} */ (this); n; n = n.parent) if (!n.active) return false; return true; }
    /** World-space point of a node-local point. */
    point(p) { refresh(this); return applyPoint(this.world, p); }
    dir(p) { refresh(this); return applyDir(this.world, p); }
    toLocal(p) { refresh(this); return applyPoint(invertRigid(this.world), p); }
    worldMatrix() { refresh(this); return this.world; }
    /** World AABB of the solid pieces (all pieces when none is solid). */
    aabb() {
      refresh(this);
      const any = this.pieces.some((p) => p.solid);
      let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
      for (const p of this.pieces) {
        if (any && !p.solid) continue;
        const v = p.part.v;
        for (let i = 0; i < v.length; i += 3) {
          const w = applyPoint(this.world, [v[i], v[i + 1], v[i + 2]]);
          for (let k = 0; k < 3; k++) { if (w[k] < min[k]) min[k] = w[k]; if (w[k] > max[k]) max[k] = w[k]; }
        }
      }
      return { min, max };
    }
    destroy() {
      for (const c of [...this.children]) c.destroy();
      dropDraw(this); dropBucket(this);
      if (this.gpu) { try { deps.renderer?.destroyMesh?.(this.gpu); } catch { /* gone with the context */ } this.gpu = null; }
      const list = this.parent ? this.parent.children : roots;
      const i = list.indexOf(this); if (i >= 0) list.splice(i, 1);
      nodes.delete(this.id);
    }
  }

  const dirty = new Set();
  function markPose(n) { n.dirtyPose = true; dirty.add(n); for (const c of n.children) markPose(c); }
  function refresh(n) {
    if (!n.dirtyPose) return;
    if (n.parent) refresh(n.parent);
    n.world = n.parent ? mul4(n.parent.worldMatrix(), n.local) : n.local;
    n.dirtyPose = false;
  }

  function solidGeometry(n) {
    const pos = [], idx = [];
    for (const p of n.pieces) {
      if (!p.solid) continue;
      const base = pos.length / 3;
      pos.push(...p.part.v);
      for (const i of p.part.t) idx.push(base + i);
    }
    return pos.length ? { positions: new Float32Array(pos), indices: new Uint32Array(idx) } : null;
  }
  function visualModel(n) {
    const byTex = new Map();
    for (const p of n.pieces) if (p.part.tex) (byTex.get(p.part.tex) ?? byTex.set(p.part.tex, []).get(p.part.tex)).push(p.part);
    if (!byTex.size) return null;
    const v = [], uv = [], idx = [], subMeshes = [];
    for (const [tex, parts] of byTex) {
      const start = idx.length;
      for (const part of parts) {
        const base = v.length / 3;
        v.push(...part.v); uv.push(...part.uv);
        for (const i of part.t) idx.push(base + i);
      }
      subMeshes.push({ textureArchive: deps.archive, textureRecord: deps.record(tex), startIndex: start, primitiveCount: (idx.length - start) / 3 });
    }
    const positions = new Float32Array(v), indices = new Uint32Array(idx);
    return { positions, normals: normalsOf(positions, indices), uvs: new Float32Array(uv), indices, subMeshes };
  }
  function dropDraw(n) {
    if (!n.draw) return;
    const i = deps.dynamicDraws.indexOf(n.draw); if (i >= 0) deps.dynamicDraws.splice(i, 1);
    n.draw = null;
  }
  function dropBucket(n) { if (n.bucket) { col()?.removeBucket?.(n.key); n.bucket = false; } }

  function sync(n) {
    const live = n.activeInHierarchy();
    if (n.dirtyMesh) {
      n.dirtyMesh = false;
      if (n.gpu) { try { deps.renderer?.destroyMesh?.(n.gpu); } catch { /* gone */ } n.gpu = null; }
      dropDraw(n);
      const model = deps.renderer?.createMesh ? visualModel(n) : null;
      if (model) n.gpu = deps.renderer.createMesh(model);
      n.solid = solidGeometry(n);
      dropBucket(n);
    }
    refresh(n);
    if (n.gpu && live && n.shown) {
      if (!n.draw) { n.draw = { gpu: n.gpu, object: { matrix: new Float32Array(16) }, noShadow: true, hidden: false, dsNode: n.id }; deps.dynamicDraws.push(n.draw); }
      n.draw.object.matrix.set(n.world);
    } else dropDraw(n);
    const c = col();
    if (!c) return;
    if (n.solid && live && !n.solidOff) {
      if (!n.bucket) { c.addMesh(n.key, n.solid.positions, n.solid.indices, n.world); n.bucket = true; } else c.poseBucket(n.key, n.solid.positions, n.solid.indices, n.world);
    } else dropBucket(n);
  }

  return {
    /** A new node under `parent` (or a root). */
    node(name, parent = null) { return new Node(name, parent); },
    get(id) { return nodes.get(id) ?? null; },
    /** The node a collision or activation key names. */
    byKey(key) { return typeof key === 'string' && key.startsWith(prefix) ? nodes.get(Number(key.slice(prefix.length))) ?? null : null; },
    /** Brings draws and buckets up to date with the nodes changed since the last call. */
    commit() { const list = [...dirty]; dirty.clear(); for (const n of list) if (nodes.has(n.id)) sync(n); },
    /** A pose for a moving node's bucket, for the platform carry (moverBody.meetBody's `place`). */
    placeBucket(n, m) {
      const c = col();
      if (!c || !n.solid) return;
      if (m) { if (n.bucket) c.poseBucket(n.key, n.solid.positions, n.solid.indices, m); else { c.addMesh(n.key, n.solid.positions, n.solid.indices, m); n.bucket = true; } }
      else { c.poseBucket(n.key, n.solid.positions, n.solid.indices, null); }
    },
    nodes: () => [...nodes.values()],
    dispose() { for (const n of [...roots]) n.destroy(); dirty.clear(); },
    mul4, mat4,
  };
}
