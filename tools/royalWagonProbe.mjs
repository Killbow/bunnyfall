// Draws the Royal Caravan's baked model through the game's renderer, its dome glass translucent, hitched to its four 3D
// horses (wagonModels.js teamLayoutOf) on the one pole, over a plain sky gradient (phase A ruling R2: only the room
// shots use the game's own sky, tools/royalCaravanShots.mjs). It saves, for the owner to judge the look:
// - ext-34-day.png, ext-side-day.png, ext-34-night.png: the rig hitched and level;
// - ext-rest-leg.png: unhitched, pitched forward by restPitchOf('royal') onto its support leg;
// - team-top.png: the four horses and the pole from above;
// - reader-t0.png, reader-t3.png: the Star Reader alone, its rings at 0 s and 3 s (royalRoomDraw.js's ring matrix).
// Run: node tools/royalWagonProbe.mjs [outDir] [look 0-5]. Default outDir: .superpowers/sdd/royal-shots.
// CHROMIUM=<path> picks the browser when the installed Playwright's own is missing.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const outDir = process.argv[2] || '.superpowers/sdd/royal-shots';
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
    const [{ Renderer }, W, A, M, { dfLook, lookSeed }, { toColor32 }, { horseRigFor }, { WAGON_KINDS }, { WAGON_OUTSIDE_LOOKS }, SR, { ROYAL_GLASS_ALPHA }] = await Promise.all([
      import('/src/render/renderer.js'), import('/src/world/wagonModels.js'), import('/src/world/wagonArt.js'), import('/src/world/mat4.js'),
      import('/src/world/dfLook.js'), import('/src/formats/color32Order.js'), import('/src/world/horseRig.js'), import('/src/travel/wagonKinds.js'),
      import('/src/travel/wagonLooks.js'), import('/src/world/starReaderModel.js'), import('/src/systems/royalWagon/royalRoomDraw.js'),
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
    const gpu = { body: up(parts.body), glass: up(parts.glass), bogie: up(parts.bogie?.model), wheels: parts.wheels.map((w) => ({ gpu: up(w.model), pivot: w.pivot })) };
    for (const [rec, pic] of A.wagonArt()) r.uploadTexture(A.WAGON_ARCHIVE, rec, toColor32(dfLook(pic, lookSeed(A.WAGON_ARCHIVE, rec))), { opaque: true });
    let remap = null;
    if (look > 0) {
      const names = WAGON_OUTSIDE_LOOKS.royal;
      remap = new Map();
      for (const [rec, pic] of A.wagonLookArt('royal', look, names[look])) r.uploadTexture(A.WAGON_ARCHIVE, rec, toColor32(dfLook(pic, lookSeed(A.WAGON_ARCHIVE, rec % A.LOOK_RECORD_STRIDE))), { opaque: true });
      for (const rec of A.LOOK_RECORDS.royal) remap.set(`${A.WAGON_ARCHIVE}_${rec}`, `${A.WAGON_ARCHIVE}_${A.lookRecord(rec, look)}`);
    }
    const reader = SR.starReaderParts();
    const rgpu = { base: up(reader.base), rings: reader.rings.map(up), core: up(reader.core) };
    // Ground: a grass-and-dirt picture on an 80 m square.
    const G = 64, grass = new Uint8ClampedArray(G * G * 4);
    for (let i = 0; i < G * G; i++) { const n = ((i * 2654435761) >>> 24) / 255; grass[i * 4] = 92 + 24 * n; grass[i * 4 + 1] = 104 + 22 * n; grass[i * 4 + 2] = 62 + 12 * n; grass[i * 4 + 3] = 255; }
    r.uploadTexture(4242, 'ground', { colors: grass, width: G, height: G }, { opaque: true });
    const S2 = 40, ground = r.createMesh({
      name: 'ground', positions: new Float32Array([-S2, 0, -S2, S2, 0, -S2, S2, 0, S2, -S2, 0, S2]), normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
      uvs: new Float32Array([0, 0, 16, 0, 16, 16, 0, 16]), indices: new Uint32Array([0, 2, 1, 0, 3, 2]),
      subMeshes: [{ startIndex: 0, primitiveCount: 2, textureArchive: 4242, textureRecord: 'ground' }], doors: [],
    });
    const rig = horseRigFor(r);
    await rig.load();
    // The four horses stand where teamLayoutOf puts them: `back` metres behind the rear pair's hitch.
    const team = [];
    if (rig.ready?.()) {
      for (const t of W.teamLayoutOf('royal')) { const h = rig.horse(7 + team.length); if (h) team.push({ h, feet: [t.x, 0, WAGON_KINDS.royal.hitch - t.back] }); }
      for (let i = 0; i < 64; i++) rig.tick?.();
    }
    const at = M.trs(0, W.LIFT, 0, 0, 0, 0);
    // Resting on the leg: the pitch about the axle, as pitchedPoint turns a point (its rest is the negative pitch), as a matrix.
    const rest = -W.restPitchOf('royal');
    const o = W.pitchedPoint(parts, [0, 0, 0], rest), col = (e) => W.pitchedPoint(parts, e, rest).map((v, k) => v - o[k]);
    const [ex, ey, ez] = [col([1, 0, 0]), col([0, 1, 0]), col([0, 0, 1])];
    const atRest = M.multiply(at, new Float32Array([...ex, 0, ...ey, 0, ...ez, 0, ...o, 1]));
    const I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    // A rotation of `a` radians about the unit axis `u`, about the point `c` (royalRoomDraw.js's ring matrix).
    const turnAbout = (u, a, c) => {
      const l = Math.hypot(u[0], u[1], u[2]) || 1, x = u[0] / l, y = u[1] / l, z = u[2] / l, co = Math.cos(a), si = Math.sin(a), t = 1 - co;
      const q = [t * x * x + co, t * x * y + si * z, t * x * z - si * y, t * x * y - si * z, t * y * y + co, t * y * z + si * x, t * x * z + si * y, t * y * z - si * x, t * z * z + co];
      const m = new Float32Array([q[0], q[1], q[2], 0, q[3], q[4], q[5], 0, q[6], q[7], q[8], 0, 0, 0, 0, 1]);
      for (let k = 0; k < 3; k++) m[12 + k] = c[k] - (q[k] * c[0] + q[3 + k] * c[1] + q[6 + k] * c[2]);
      return m;
    };
    const SKY = {
      day: { top: [0.36, 0.56, 0.86], low: [0.8, 0.87, 0.94], ambient: [0.62, 0.62, 0.66], sun: 1, sunColor: [1, 0.95, 0.86] },
      night: { top: [0.01, 0.02, 0.06], low: [0.08, 0.1, 0.2], ambient: [0.2, 0.22, 0.32], sun: 0.35, sunColor: [0.55, 0.65, 1] },
      room: { top: [0.1, 0.07, 0.15], low: [0.16, 0.11, 0.08], ambient: [0.5, 0.45, 0.42], sun: 0.8, sunColor: [1, 0.85, 0.65] },
    };
    // A vertical sky gradient: the buffer cleared band by band, top colour to horizon colour.
    const sky = (gl, s) => {
      const bands = 48, h = cv.height;
      gl.enable(gl.SCISSOR_TEST);
      for (let b = 0; b < bands; b++) {
        const f = b / (bands - 1), c = s.low.map((v, k) => v + (s.top[k] - v) * f);
        gl.scissor(0, Math.floor((b * h) / bands), cv.width, Math.ceil(h / bands) + 1);
        gl.clearColor(c[0], c[1], c[2], 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
    };
    const shot = (eye, centre, fovDeg, { when = 'day', hitched = true, resting = false, readerAt = null, upV = [0, 1, 0] } = {}) => {
      const s = SKY[when];
      const proj = M.mirrorProjectionX(M.perspective((fovDeg * Math.PI) / 180, cw / ch, 0.3, 200)), view = M.lookAt(eye, centre, upV);
      if (hitched) for (const t of team) rig.step(t.h, { feet: t.feet, yaw: 0, speed: 0, dt: 0, look: 0 });
      r.setLighting(new Float32Array(s.ambient), s.sun, new Float32Array(s.sunColor));
      r.beginFrame(proj, view, new Float32Array([0.45, 0.8, 0.35]));
      const gl = r.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, cv.width, cv.height);
      sky(gl, s);
      let horses = 0;
      if (readerAt != null) {
        // The Star Reader alone, at the origin, its rings at `readerAt` seconds.
        const turns = SR.ringTurns(readerAt);
        r.drawMesh(rgpu.base, I);
        rgpu.rings.forEach((m, i) => r.drawMesh(m, turnAbout(SR.RING_AXES[i].axis, turns[i], SR.STAR_READER_CENTRE)));
        r.drawMesh(rgpu.core, I);
      } else {
        const m = resting ? atRest : at;
        r.drawMesh(ground, I);
        r.drawMesh(gpu.body, m, remap);
        if (gpu.bogie) r.drawMesh(gpu.bogie, m, remap);
        for (const w of gpu.wheels) r.drawMesh(w.gpu, M.multiply(m, M.trs(w.pivot[0], w.pivot[1], w.pivot[2], 0, 0, 0)), remap);
        if (hitched) for (const t of team) if (rig.draw(t.h, cv, { proj, view, eye, fresh: true })) horses++;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, cv.width, cv.height);
        // The dome's glass last, blended over what is behind it.
        if (gpu.glass) r.drawMesh(gpu.glass, m, remap, { translucent: ROYAL_GLASS_ALPHA });
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      const px = new Uint8Array(cv.width * cv.height * 4);
      gl.readPixels(0, 0, cv.width, cv.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let bin = '';
      for (let i = 0; i < px.length; i += 0x8000) bin += String.fromCharCode.apply(null, px.subarray(i, i + 0x8000));
      return { px: btoa(bin), horses };
    };
    const q34 = [[15.5, 6.2, 22.5], [0, 1.9, 7.2], 42], side = [[27, 2.6, 7.6], [0, 2.1, 7.6], 44];
    return {
      w: cv.width, h: cv.height, team: team.length, rigFailed: rig.failure?.() ?? null, err: r.gl.getError(), restPitch: -rest,
      shots: {
        'ext-34-day.png': shot(...q34),
        'ext-side-day.png': shot(...side),
        'ext-34-night.png': shot(...q34, { when: 'night' }),
        'ext-rest-leg.png': shot([8.5, 0.9, 10.5], [0, 0.9, 4.6], 44, { hitched: false, resting: true }),
        'team-top.png': shot([-4, 26, 8.2], [0, 0, 8.2], 44),
        'reader-t0.png': shot([3.1, 2.1, 3.4], [0, 1.2, 0], 44, { when: 'room', hitched: false, readerAt: 0 }),
        'reader-t3.png': shot([3.1, 2.1, 3.4], [0, 1.2, 0], 44, { when: 'room', hitched: false, readerAt: 3 }),
      },
    };
  }, { look });
  const save = (name, s) => { writeFileSync(`${outDir}/${name}`, png(out.w, out.h, new Uint8Array(Buffer.from(s.px, 'base64')))); console.log(`${outDir}/${name} (${out.w}x${out.h}, ${s.horses} horses drawn)`); };
  for (const [name, s] of Object.entries(out.shots)) save(name, s);
  console.log(`rest pitch ${out.restPitch.toFixed(2)} deg`);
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
