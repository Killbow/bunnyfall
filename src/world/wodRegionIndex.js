// Which region packs an online pixel's pick can read, as a build-time table (regionIndex.bin, no imports).
// tools/worldOfDaggerfallIndex.mjs writes it from the packs. Layout, little-endian:
// 'WODX', u16 version, u16 classCount, and per class u8 mountain, u8 n, and n region bytes.
// Then u32 entryCount, entryCount varint slot gaps (slot = x + y * 1000, first from -1), and class bytes.

export const WOD_INDEX_MAGIC = 'WODX';
export const WOD_INDEX_VERSION = 1;
export const WOD_INDEX_W = 1000;
export const WOD_INDEX_H = 500;

/**
 * The index of a set of region packs.
 * @param {Array<{region:number, count:number, worldX:ArrayLike<number>, worldY:ArrayLike<number>,
 *   type:ArrayLike<number>, prefab:string[]}>} packs - in the list's order (region 17, then ascending)
 * @param {RegExp} mountain - the prefab names that are a massif
 * @returns {Uint8Array}
 */
export function encodeRegionIndex(packs, mountain) {
  const rank = new Map(packs.map((p, i) => [p.region, i]));
  const named = new Map();
  const type0 = new Set();
  for (const p of packs) {
    for (let i = 0; i < p.count; i++) {
      if (p.type[i] === 0) type0.add(p.region);
      const x = p.worldX[i], y = p.worldY[i];
      if (x < 0 || y < 0 || x >= WOD_INDEX_W || y >= WOD_INDEX_H) continue;
      const slot = x + y * WOD_INDEX_W;
      let e = named.get(slot);
      if (!e) named.set(slot, e = { regions: new Set(), mountain: false });
      e.regions.add(p.region);
      if (mountain.test(p.prefab[i] ?? '')) e.mountain = true;
    }
  }
  // a type 0 listed before a pixel's last instance can end its walk, so its region is read too
  const classes = [{ mountain: 0, regions: [] }];
  const classOf = new Map([['0:', 0]]);
  const slots = [...named.keys()].sort((a, b) => a - b);
  const ids = [];
  for (const slot of slots) {
    const e = named.get(slot);
    const last = Math.max(...[...e.regions].map((r) => rank.get(r)));
    const set = new Set(e.regions);
    for (const r of type0) if (rank.get(r) < last) set.add(r);
    const regions = [...set].sort((a, b) => rank.get(a) - rank.get(b));
    const key = `${e.mountain ? 1 : 0}:${regions.join(',')}`;
    if (!classOf.has(key)) { classOf.set(key, classes.length); classes.push({ mountain: e.mountain ? 1 : 0, regions }); }
    ids.push(classOf.get(key));
  }
  if (classes.length > 255) throw new Error('WOD index: more than 255 classes');
  const gaps = [];
  let prev = -1;
  for (const s of slots) {
    let g = s - prev; prev = s;
    while (g >= 0x80) { gaps.push((g & 0x7f) | 0x80); g >>>= 7; }
    gaps.push(g);
  }
  let size = 4 + 2 + 2 + 4 + gaps.length + ids.length;
  for (const c of classes) size += 2 + c.regions.length;
  const out = new Uint8Array(size);
  const dv = new DataView(out.buffer);
  let o = 0;
  for (let i = 0; i < 4; i++) out[o++] = WOD_INDEX_MAGIC.charCodeAt(i);
  dv.setUint16(o, WOD_INDEX_VERSION, true); o += 2;
  dv.setUint16(o, classes.length, true); o += 2;
  for (const c of classes) {
    out[o++] = c.mountain; out[o++] = c.regions.length;
    for (const r of c.regions) { if (r > 255) throw new Error('WOD index: region over 255'); out[o++] = r; }
  }
  dv.setUint32(o, slots.length, true); o += 4;
  out.set(gaps, o); o += gaps.length;
  out.set(ids, o); o += ids.length;
  return out;
}

/**
 * @param {Uint8Array} bytes
 * @returns {{regionsAt:(x:number, y:number) => number[], mountainSlots:number[], classes:Array<{mountain:number, regions:number[]}>}}
 *   regionsAt: the packs a pixel's pick can read, in the list's order; empty for a pixel no instance names
 */
export function decodeRegionIndex(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let o = 0;
  if (String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== WOD_INDEX_MAGIC) throw new Error('WOD index: bad magic');
  o += 4;
  if (dv.getUint16(o, true) !== WOD_INDEX_VERSION) throw new Error('WOD index: version');
  o += 2;
  const nc = dv.getUint16(o, true); o += 2;
  const classes = [];
  for (let i = 0; i < nc; i++) {
    const mountain = bytes[o++], n = bytes[o++];
    classes.push({ mountain, regions: Array.from(bytes.subarray(o, o + n)) }); o += n;
  }
  const n = dv.getUint32(o, true); o += 4;
  const slots = new Int32Array(n);
  let prev = -1;
  for (let i = 0; i < n; i++) {
    let g = 0, shift = 0, b;
    do { b = bytes[o++]; g |= (b & 0x7f) << shift; shift += 7; } while (b & 0x80);
    prev += g; slots[i] = prev;
  }
  const classOf = new Uint8Array(WOD_INDEX_W * WOD_INDEX_H);
  for (let i = 0; i < n; i++) classOf[slots[i]] = bytes[o++];
  if (o !== bytes.length) throw new Error('WOD index: trailing bytes');
  const mountainSlots = [];
  for (let i = 0; i < n; i++) if (classes[classOf[slots[i]]].mountain) mountainSlots.push(slots[i]);
  return {
    classes, mountainSlots,
    regionsAt: (x, y) => (Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < WOD_INDEX_W && y < WOD_INDEX_H
      ? classes[classOf[x + y * WOD_INDEX_W]].regions : []),
  };
}
