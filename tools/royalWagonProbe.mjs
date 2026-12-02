// Draws the Royal Wagon's baked model through the game's renderer, hitched to a pair of 3D horses, and saves a
// three-quarter and a side picture for the owner to judge the look.
// Run: node tools/royalWagonProbe.mjs [outDir] [look 0-5]. Default outDir: .superpowers/sdd/2026-12-02-royal-wagon.
// CHROMIUM=<path> picks the browser when the installed Playwright's own is missing.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const outDir = process.argv[2] || '.superpowers/sdd/2026-12-02-royal-wagon';
const look = Number(process.argv[3] ?? 0) || 0;
mkdirSync(outDir, { recursive: true });

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) { c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
// readPixels gives rows bottom-up, so they are flipped here.
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { const src = (h - 1 - y) * w * 4; raw[y * (w * 4 + 1)] = 0; Buffer.from(rgba.buffer, rgba.byteOffset + src, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const server = await createServer({ server: { port: 5243, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message)));
let fails = 0;
try {
  await page.route('**/__royal_probe__', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"></body>' }));
  await page.goto('http://localhost:5243/__royal_probe__', { waitUntil: 'domcontentloaded' });
  const out = await page.evaluate(async ({ look }) => {
    const [{ Renderer }, W, A, M, { dfLook, lookSeed }, { toColor32 }, { horseRigFor }, { WAGON_KINDS }, { WAGON_OUTSIDE_LOOKS }] = await Promise.all([
      import('/src/render/renderer.js'), import('/src/world/wagonModels.js'), import('/src/world/wagonArt.js'), import('/src/world/mat4.js'),
      import('/src/world/dfLook.js'), import('/src/formats/color32Order.js'), import('/src/world/horseRig.js'), import('/src/travel/wagonKinds.js'),
      import('/src/travel/wagonLooks.js'),
    ]);
    const dpr = window.devicePixelRatio || 1, cw = 960, ch = 600;
    const cv = document.createElement('canvas');
    // The renderer sizes its buffer to the canvas's CSS box, so the box is drawn at the device scale.
    cv.style.width = `${cw * dpr}px`; cv.style.height = `${ch * dpr}px`; cv.width = cw * dpr; cv.height = ch * dpr;
    document.body.append(cv);
    const r = new Renderer(cv);
    const bake = await (await fetch(W.WAGON_MODEL_URLS.royal)).json();
    const parts = W.buildBakedWagonParts(W.wagonGeometry(bake), W.rendererModelOf);
    const up = (m) => (m ? r.createMesh(m) : null);
    const gpu = { body: up(parts.body), bogie: up(parts.bogie?.model), wheels: parts.wheels.map((w) => ({ gpu: up(w.model), pivot: w.pivot })) };
    for (const [rec, pic] of A.wagonArt()) r.uploadTexture(A.WAGON_ARCHIVE, rec, toColor32(dfLook(pic, lookSeed(A.WAGON_ARCHIVE, rec))), { opaque: true });
    let remap = null;
    if (look > 0) {
      const names = WAGON_OUTSIDE_LOOKS.royal;
      remap = new Map();
      for (const [rec, pic] of A.wagonLookArt('royal', look, names[look])) r.uploadTexture(A.WAGON_ARCHIVE, rec, toColor32(dfLook(pic, lookSeed(A.WAGON_ARCHIVE, rec % A.LOOK_RECORD_STRIDE))), { opaque: true });
      for (const rec of A.LOOK_RECORDS.royal) remap.set(`${A.WAGON_ARCHIVE}_${rec}`, `${A.WAGON_ARCHIVE}_${A.lookRecord(rec, look)}`);
    }
    // Ground: a grass-and-dirt picture on a 60 m square.
    const G = 64, grass = new Uint8ClampedArray(G * G * 4);
    for (let i = 0; i < G * G; i++) { const n = ((i * 2654435761) >>> 24) / 255; grass[i * 4] = 92 + 24 * n; grass[i * 4 + 1] = 104 + 22 * n; grass[i * 4 + 2] = 62 + 12 * n; grass[i * 4 + 3] = 255; }
    r.uploadTexture(4242, 'ground', { colors: grass, width: G, height: G }, { opaque: true });
    const S2 = 30, ground = r.createMesh({
      name: 'ground', positions: new Float32Array([-S2, 0, -S2, S2, 0, -S2, S2, 0, S2, -S2, 0, S2]), normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
      uvs: new Float32Array([0, 0, 12, 0, 12, 12, 0, 12]), indices: new Uint32Array([0, 2, 1, 0, 3, 2]),
      subMeshes: [{ startIndex: 0, primitiveCount: 2, textureArchive: 4242, textureRecord: 'ground' }], doors: [],
    });
    const rig = horseRigFor(r);
    await rig.load();
    const team = [];
    if (rig.ready?.()) {
      for (const x of W.teamSidesOf('royal')) { const h = rig.horse(7 + team.length); if (h) team.push({ h, feet: [x, 0, WAGON_KINDS.royal.hitch] }); }
      for (let i = 0; i < 64; i++) rig.tick?.();
    }
    const at = M.trs(0, W.LIFT, 0, 0, 0, 0);
    const I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const shot = (eye, centre, fovDeg) => {
      const proj = M.mirrorProjectionX(M.perspective((fovDeg * Math.PI) / 180, cw / ch, 0.3, 200)), view = M.lookAt(eye, centre, [0, 1, 0]);
      for (const t of team) rig.step(t.h, { feet: t.feet, yaw: 0, speed: 0, dt: 0, look: 0 });
      r.setLighting(new Float32Array([0.62, 0.62, 0.66]), 1, new Float32Array([1, 0.95, 0.86]));
      r.beginFrame(proj, view, new Float32Array([0.45, 0.8, 0.35]));
      const gl = r.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0.62, 0.74, 0.86, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      r.drawMesh(ground, I);
      r.drawMesh(gpu.body, at, remap);
      if (gpu.bogie) r.drawMesh(gpu.bogie, at, remap);
      for (const w of gpu.wheels) r.drawMesh(w.gpu, M.multiply(at, M.trs(w.pivot[0], w.pivot[1], w.pivot[2], 0, 0, 0)), remap);
      let horses = 0;
      for (const t of team) if (rig.draw(t.h, cv, { proj, view, eye, fresh: true })) horses++;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const px = new Uint8Array(cv.width * cv.height * 4);
      gl.readPixels(0, 0, cv.width, cv.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let bin = '';
      for (let i = 0; i < px.length; i += 0x8000) bin += String.fromCharCode.apply(null, px.subarray(i, i + 0x8000));
      return { px: btoa(bin), horses };
    };
    return {
      w: cv.width, h: cv.height, team: team.length, rigFailed: rig.failure?.() ?? null, err: r.gl.getError(),
      threeQuarter: shot([9.5, 4.4, 13.2], [0, 1.8, 3.6], 40),
      side: shot([17.5, 2.4, 4.6], [0, 1.9, 4.6], 38),
    };
  }, { look });
  const save = (name, s) => { writeFileSync(`${outDir}/${name}`, png(out.w, out.h, new Uint8Array(Buffer.from(s.px, 'base64')))); console.log(`${outDir}/${name} (${out.w}x${out.h}, ${s.horses} horses drawn)`); };
  save('royal-preview-3q.png', out.threeQuarter);
  save('royal-preview-side.png', out.side);
  console.log(`team ${out.team}, horse rig ${out.rigFailed ?? 'ok'}, GL error ${out.err}`);
} catch (e) {
  fails++;
  console.log('FAIL', e?.message ?? e);
} finally {
  if (errors.length) { console.log('page errors:', errors.join(' | ')); fails++; }
  await browser.close();
  await server.close();
}
process.exit(fails ? 1 : 0);
