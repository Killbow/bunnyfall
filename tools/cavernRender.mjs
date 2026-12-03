// Builds a mine's cavern with the game's own code and renders the cave shell from outside (WebGL, Playwright): iso, side, top.
// Run: node tools/cavernRender.mjs <out-dir>   (SEED=<n> picks the random mine; no ARENA2 needed)
import { chromium } from 'playwright';
import { mineLayout } from '../src/net/mine/mineLayout.js';
import { mineAt, mineIdOf } from '../src/net/mine/mineSites.js';
import { mineFirstReset } from '../src/net/mine/mineResets.js';
import { buildCavernNow } from '../src/world/mine/cavernBuild.js';
const OUT = process.argv[2];
let seed = Number(process.env.SEED ?? Date.now() % 100000), px, py;
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
do { px = Math.floor(rnd() * 1000); py = Math.floor(rnd() * 500); } while (!mineAt({ px, py, climate: 226, occupied: false }));
const reset = mineFirstReset(true), L = mineLayout(mineIdOf(px, py), reset);
const t0 = Date.now(); const built = buildCavernNow(L); const ms = Date.now() - t0;
const tris = built.collider.length / 9;
const tunnelM = L.tunnels.reduce((a, t) => a + t.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - t.pts[i][0], p[1] - t.pts[i][1], p[2] - t.pts[i][2]), 0), 0);
const info = { px, py, mineId: mineIdOf(px, py), reset, halls: L.halls.length, tunnels: L.tunnels.length, tunnelM: Math.round(tunnelM), rocks: L.rocks.length, tris, ms };
console.log(JSON.stringify(info));
const b64 = Buffer.from(built.collider.buffer, built.collider.byteOffset, built.collider.byteLength).toString('base64');
const marks = { mouth: L.mouth.at, halls: L.halls.map((h) => h.at), rocks: L.rocks.map((r) => r.at) };
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => console.log('[page]', m.text()));
await page.setContent(`<!doctype html><html><body style="margin:0;background:#101318;overflow:hidden;font-family:Georgia,serif">
<canvas id="c" width="2800" height="1800" style="width:1400px;height:900px;display:block"></canvas>
<div id="lab" style="position:absolute;inset:0;pointer-events:none"></div>
<div id="cap" style="position:absolute;left:24px;top:20px;color:#e8dcc4;font-size:15px;line-height:1.5;text-shadow:0 1px 3px #000"></div>
</body></html>`);
const views = [['iso', 0.75, 0.55], ['side', 0.2, 0.12], ['top', 0.0, 1.45]];
for (const [name, yaw, pitch] of views) {
  await page.evaluate(([b64, marks, info, yaw, pitch, name]) => {
    const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const P = new Float32Array(u8.buffer), n = P.length / 3;
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i * 3 + k]); hi[k] = Math.max(hi[k], P[i * 3 + k]); }
    const N = new Float32Array(P.length);
    for (let t = 0; t < n / 3; t++) {
      const a = t * 9, ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[a + 6] - P[a], vy = P[a + 7] - P[a + 1], vz = P[a + 8] - P[a + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      for (let j = 0; j < 3; j++) { N[a + j * 3] = nx; N[a + j * 3 + 1] = ny; N[a + j * 3 + 2] = nz; }
    }
    const c = document.getElementById('c'), gl = c.getContext('webgl', { antialias: true });
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, `attribute vec3 p; attribute vec3 nr; uniform mat4 M; uniform vec2 yr; varying vec3 vn; varying float d;
      void main(){ vn = nr; d = (p.y - yr.x) / (yr.y - yr.x); gl_Position = M * vec4(p, 1.0); }`));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `precision mediump float; varying vec3 vn; varying float d; uniform vec3 L;
      void main(){ vec3 shallow = vec3(0.86, 0.66, 0.42), mid = vec3(0.62, 0.42, 0.52), deep = vec3(0.24, 0.34, 0.62);
        vec3 col = d > 0.5 ? mix(mid, shallow, (d - 0.5) * 2.0) : mix(deep, mid, d * 2.0);
        float l = 0.32 + 0.68 * abs(dot(normalize(vn), L)); gl_FragColor = vec4(col * l, 1.0); }`));
    gl.linkProgram(prog); gl.useProgram(prog);
    const buf = (data, attr) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); const loc = gl.getAttribLocation(prog, attr); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0); };
    buf(P, 'p'); buf(N, 'nr');
    const ctr = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], R = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    // view: rotate about y by yaw, then about x by pitch; orthographic fit
    const view = (q) => { const x = q[0] - ctr[0], y = q[1] - ctr[1], z = q[2] - ctr[2]; const x1 = cy * x - sy * z, z1 = sy * x + cy * z; const y2 = cp * y - sp * z1, z2 = sp * y + cp * z1; return [x1, y2, z2]; };
    const asp = c.width / c.height, s = 1 / (R * 0.98);
    const M = new Float32Array([cy * s / asp, -sy * sp * s, sy * cp * s * -0.5 / 1, 0,  0, cp * s, sp * s * -0.5, 0,  -sy * s / asp, -cy * sp * s, cy * cp * s * -0.5, 0,  0, 0, 0, 1]);
    // translate centre (column-major: last column)
    const t = [-ctr[0], -ctr[1], -ctr[2]];
    M[12] = M[0] * t[0] + M[4] * t[1] + M[8] * t[2]; M[13] = M[1] * t[0] + M[5] * t[1] + M[9] * t[2]; M[14] = M[2] * t[0] + M[6] * t[1] + M[10] * t[2];
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'M'), false, M);
    gl.uniform2f(gl.getUniformLocation(prog, 'yr'), lo[1], hi[1]);
    const Lv = [0.4, 0.8, 0.45], ll = Math.hypot(...Lv); gl.uniform3f(gl.getUniformLocation(prog, 'L'), Lv[0] / ll, Lv[1] / ll, Lv[2] / ll);
    gl.viewport(0, 0, c.width, c.height); gl.clearColor(0.063, 0.075, 0.094, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLES, 0, n);
    const toScreen = (q) => { const v = view(q); return [(v[0] * s / asp * 0.5 + 0.5) * 1400, (0.5 - v[1] * s * 0.5) * 900]; };
    const lab = document.getElementById('lab'); lab.innerHTML = '';
    const dot = (q, color, text) => { const [x, y] = toScreen(q); const e = document.createElement('div'); e.style.cssText = `position:absolute;left:${x}px;top:${y}px;transform:translate(-50%,-50%);display:flex;align-items:center;gap:4px;color:${color};font:600 12px system-ui;text-shadow:0 0 3px #000,0 0 2px #000`; e.innerHTML = `<span style="width:9px;height:9px;border-radius:50%;background:${color};border:1.5px solid #111;display:inline-block"></span>${text}`; lab.appendChild(e); };
    dot(marks.mouth, '#7ee07e', 'mouth');
    marks.halls.forEach((h, i) => dot(h, '#ffffff', 'hall ' + (i + 1)));
    marks.rocks.forEach((r) => dot(r, '#ff6a5a', ''));
    const depth = Math.round(marks.mouth[1] - lo[1]);
    document.getElementById('cap').innerHTML = `<b style="font-size:19px">Random mine at pixel (${info.px}, ${info.py})</b> &middot; ${name} view<br>${info.halls} halls &middot; ${info.tunnels} tunnels (${info.tunnelM} m) &middot; ${info.rocks} rock walls (red) &middot; ${depth} m deep<br><span style="opacity:.75">${Math.round(hi[0] - lo[0])} &times; ${Math.round(hi[2] - lo[2])} m footprint &middot; ${info.tris.toLocaleString()} triangles &middot; built in ${info.ms} ms &middot; colour: sand near the surface, blue at the bottom</span>`;
  }, [b64, marks, info, yaw, pitch, name]);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/mine-${name}.png` });
}
await browser.close();
