// The roof dressing (src/world/city/roofDress.js) on every building of real towns, offline: how many ridges and stacks it
// finds, and whether any piece could hang in the air. A stack's four corners must stand on roof (the building's own
// faces over the corner no lower than the stack's foot, and below its top); a ridge cap's feet must sit below the slopes
// they rest on along the whole ridge. Run: ARENA2_PATH=... node tools/roofDressAudit.mjs [Region/Town ...]
import { openWorld } from './lib/townModel.mjs';

const A = process.env.ARENA2_PATH ?? '/home/claude/dfdata/arena2';
const { dressRoof, roofRidges, ROOF_DRESS_LAW: L } = await import('../src/world/city/roofDress.js');
const { buildingProbe } = await import('../src/world/city/buildingProbe.js');
const towns = process.argv.slice(2).length ? process.argv.slice(2) : ['Daggerfall/Daggerfall', 'Wrothgarian Mountains/Wrothgaria', 'Satakalaam/Satakalaam', 'Sentinel/Sentinel'];
const world = await openWorld(A);
const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
let bad = 0;
for (const name of towns) {
  const [region, loc] = name.split('/');
  const town = world.openTown(region, loc, { storeys: true });
  if (!town) { console.log(`${name}: not found`); bad++; continue; }
  let parts = 0, dressed = 0, ridges = 0, stacks = 0, fails = 0, ms = 0, worstCap = -Infinity, worstStack = -Infinity, tris = 0;
  const seen = new Map();
  for (const f of town.frames.values()) for (const [mesh] of f.parts) {
    parts++;
    const t0 = performance.now(), d = dressRoof(mesh, { seed: (f.key * 2654435761) >>> 0 });
    ms += performance.now() - t0;
    if (!d) continue;
    dressed++; ridges += d.ridges; stacks += d.stacks; tris += d.mesh.indices.length / 3;
    let probe = seen.get(mesh);
    if (!probe) { probe = buildingProbe(); probe.add(0, mesh, I4); seen.set(mesh, probe); }
    const surface = (p) => probe.at(0, p[0], p[2]);
    for (const r of d.caps) {
      // The caps' feet along the ridge as capped, both sides, ends 5 mm in: the roof over each must be above the foot.
      for (let k = 0; k <= 8; k++) {
        const t = r.t0 + 0.005 + ((r.t1 - r.t0 - 0.01) * k) / 8;
        for (const [s, tan] of [[L.cap.half, r.tanP], [-L.cap.half, r.tanM]]) {
          const x = r.dir[0] * t + r.perp[0] * (r.off + s), z = r.dir[1] * t + r.perp[1] * (r.off + s), foot = r.y - L.cap.half * tan - L.cap.sink;
          const g = surface([x, 0, z]), gap = g == null ? Infinity : foot - g;
          worstCap = Math.max(worstCap, gap);
          if (gap > 0.005) { fails++; if (fails <= 6) console.log(`  CAP ${name} key ${f.key} t ${t.toFixed(2)} s ${s}: foot ${foot.toFixed(3)} roof ${g?.toFixed(3)}`); }
        }
      }
    }
    // The stacks: every corner of the body over roof between its foot and its top.
    const hi = d.stacks ? Math.max(...roofRidges(mesh).map((r) => r.y)) : 0;
    for (const fl of d.flues) {
      const main = roofRidges(mesh).filter((r) => r.y >= hi - 0.5).sort((p, q) => q.t1 - q.t0 - (p.t1 - p.t0))[0];
      const tc = (fl[0] * main.dir[0] + fl[2] * main.dir[1]), [ha, hs] = L.stack.half, low = main.y - hs * Math.max(main.tanP, main.tanM) - L.stack.foot;
      for (const dt of [-ha, ha, 0]) for (const ds of [-hs, hs, 0]) {
        // The flue may sit on the second pot: the stack's middle is within a pot's width of it.
        for (const shift of [0, -(L.pot[0] / 2 + 0.05)]) {
          const t = tc + shift + dt, x = main.dir[0] * t + main.perp[0] * (main.off + ds), z = main.dir[1] * t + main.perp[1] * (main.off + ds);
          const g = surface([x, 0, z]), gap = g == null ? Infinity : low - g;
          worstStack = Math.max(worstStack, gap);
          if (gap > 0.005 || (g != null && g > main.y + L.stack.top)) { fails++; if (fails <= 6) console.log(`  STACK ${name} key ${f.key}: foot ${low.toFixed(3)} roof ${g?.toFixed(3)}`); }
        }
      }
    }
  }
  bad += fails;
  console.log(`${name}: ${parts} parts, ${dressed} dressed, ${ridges} ridges, ${stacks} stacks, ${tris} triangles, ${ms.toFixed(0)} ms; worst cap foot ${worstCap.toFixed(3)} m over roof, worst stack foot ${worstStack.toFixed(3)}; ${fails} fails`);
}
console.log(`ROOF DRESS FAILS ${bad}`);
process.exit(bad ? 1 : 0);
