// introRender: renders the intro film from baked scenes of the real game and cuts it to the theme's beats.
//
//   node tools/introRender.mjs sheet [shot,...]   four stills a shot in one contact sheet (scratch/introRender/sheet.png)
//   node tools/introRender.mjs film [shot,...]    render the frames, then assemble src/assets/intro/film.webm
//   node tools/introRender.mjs assemble           assemble again from the frames already rendered
//   node tools/introRender.mjs map <scene> [cx,cz,size]  a top-down planning map of a baked scene (streets, roofs,
//                                                 doors; taverns red), 50 m grid: scratch/introRender/<scene>-map.png
//
// Scenes are baked first with `node tools/cinema.mjs bake` (src/scenes/capture.js) into scratch/bake/<name>.scene.bin:
// the game's own meshes, ground, trees and pictures round a place. They stay out of git; only the film ships.
//
// tools/introFilm.json lists the shots. Each names the beat it starts on (`from`, a cue in src/ui/introCue.js) and plays
// until the next shot's beat, the last until FILM_HOLD_TIME. `keys` are [t, x, agl, z, yaw, pitch] with t from 0 to 1
// over the shot, x and z in the scene's metres (its capture camera at 0), agl metres over the ground: the page plans the
// flight over the exact ground (clear of it by `clear` m) before a frame is drawn, and refuses a shot that cannot clear.
// `sky` is [t, sun elevation, sun bearing, window lights, violet tint] keys over the same 0 to 1.
// Shots render in parallel, one browser page each, at RW x RH and are scaled to the film's size.

import { chromium } from 'playwright';
import { createServer } from 'vite';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import * as cue from '../src/ui/introCue.js';

const film = JSON.parse(readFileSync('tools/introFilm.json', 'utf8'));
const OUT = 'src/assets/intro/film.webm', WORK = 'scratch/introRender';
const [mode = 'sheet', pick] = process.argv.slice(2);
const FPS = film.fps ?? 30, [W, H] = film.size ?? [1920, 1080];
const RW = Number(process.env.RW || W * 1.5), RH = Number(process.env.RH || H * 1.5);
const PAGES = Number(process.env.PAGES || 4);
mkdirSync(WORK, { recursive: true });

// A shot starts on a cue, or a cue plus seconds ('MELODY_TIME+4.16'), so a beat's segment can hold more than one cut.
const at = (name) => { const [c, plus = '0'] = String(name).split('+'); const v = c === 'START' ? 0 : cue[c]; if (!Number.isFinite(v)) throw new Error(`no cue ${name}`); return v + Number(plus); };
const slots = film.shots.map((s, i) => ({ s, from: at(s.from), to: i + 1 < film.shots.length ? at(film.shots[i + 1].from) : cue.FILM_HOLD_TIME + 0.2 }));
const todo = slots.filter(({ s }) => !pick || pick.split(',').includes(s.name));

// The sky's keys, linear between them: [sun, bearing, lights, tint].
const skyAt = (sky, u) => {
  const K = sky ?? [[0, 20, 90, 0, 0]];
  let i = 0;
  while (i < K.length - 2 && u > K[i + 1][0]) i++;
  const a = K[i], b = K[Math.min(i + 1, K.length - 1)], k = b[0] > a[0] ? Math.max(0, Math.min(1, (u - a[0]) / (b[0] - a[0]))) : 0;
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k);
};

if (mode === 'map') {
  const [cx = 0, cz = 0, size = 800] = (process.argv[4] ?? '').split(',').filter(Boolean).map(Number);
  const server = await createServer({ server: { port: Number(process.env.PORT || 5266), strictPort: true }, logLevel: 'error' });
  await server.listen();
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${server.config.server.port}/tools/introRender/index.html`, { timeout: 300000 });
    await page.waitForFunction(() => window.__ready, null, { timeout: 300000 });
    await page.evaluate((sc) => window.__load({ [sc]: `/scratch/bake/${sc}.scene.bin` }), pick);
    const doorsFile = `scratch/bake/${pick}.doors.json`;
    const doors = existsSync(doorsFile) ? JSON.parse(readFileSync(doorsFile, 'utf8')) : [];
    const marks = doors.map((d) => [d.pos[0], d.pos[2], d.type === 15 ? '#ff3030' : 'rgba(255,220,120,0.6)', d.type === 15 ? `tavern ${d.pos[0].toFixed(0)},${d.pos[2].toFixed(0)}` : '']);
    marks.push([0, 0, '#30a0ff', 'capture camera']);
    const png = await page.evaluate(([sc, x, z, w, m]) => window.__map(sc, x, z, w, m), [pick, cx, cz, size, marks]);
    writeFileSync(`${WORK}/${pick}-map.png`, Buffer.from(png.slice(png.indexOf(',') + 1), 'base64'));
    console.log(`${WORK}/${pick}-map.png`, doors.filter((d) => d.type === 15).map((d) => ({ pos: d.pos, normal: d.normal })));
  } finally { await browser.close(); await server.close(); }
  process.exit(0);
}

if (mode !== 'assemble') {
  const server = await createServer({ server: { port: Number(process.env.PORT || 5266), strictPort: true }, logLevel: 'error' });
  await server.listen();
  const base = `http://localhost:${server.config.server.port}`;
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--use-angle=d3d11', '--enable-gpu'] });
  const queue = [...todo];
  const sheet = [];
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const { s, from, to } = job;
      const page = await browser.newPage({ viewport: { width: Math.min(RW, 1920), height: Math.min(RH, 1080) } });
      page.on('pageerror', (e) => console.log(`[${s.name}] pageerror ${e.message}`));
      await page.goto(`${base}/tools/introRender/index.html`, { timeout: 300000 });
      await page.waitForFunction(() => window.__ready, null, { timeout: 300000 });
      await page.evaluate(([w, h]) => window.__size(w, h), mode === 'sheet' ? [960, 540] : [RW, RH]);
      await page.evaluate((sc) => window.__load({ [sc]: `/scratch/bake/${sc}.scene.bin` }), s.scene);
      if (s.walkers) await page.evaluate(() => window.__walkers());
      const seconds = to - from;
      const keys = s.keys.map(([t, ...r]) => [t * seconds, ...r]);
      const plan = await page.evaluate(([sc, k, o]) => window.__plan(sc, k, o), [s.scene, keys, { clear: s.clear ?? 2.5, roofs: s.roofs ?? true }]);
      console.log(`${s.name}: ${seconds.toFixed(2)} s, lowest clearance ${plan.low.toFixed(1)} m${plan.blind ? `, ${plan.blind} samples off the ground` : ''}`);
      if (plan.low < (s.clear ?? 2.5) - 0.01) throw new Error(`${s.name}: the flight dips to ${plan.low.toFixed(2)} m`);
      const folk = await page.evaluate(([sc, c, p]) => window.__crowd(sc, c, p), [s.scene, s.crowd ?? {}, plan.keys]);
      if (s.crowd) console.log(`${s.name}: ${folk} townsfolk placed`);
      const frames = mode === 'sheet' ? [0.02, 0.35, 0.68, 0.98].map((u) => Math.round(u * seconds * FPS)) : [...Array(Math.ceil(seconds * FPS)).keys()];
      const dir = `${WORK}/${s.name}`;
      if (mode === 'film') { rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); }
      for (const f of frames) {
        const t = f / FPS, u = t / seconds, k = plan.keys[Math.min(plan.keys.length - 1, Math.round(t * 30))];
        const [sun, bearing, lights, tintK] = skyAt(s.sky, u);
        const jpg = await page.evaluate((v) => { window.__frame(v); return document.getElementById('c').toDataURL('image/jpeg', 0.95); },
          { scene: s.scene, eye: [k[1], k[2], k[3]], yaw: k[4], pitch: k[5], fov: s.fov ?? 55, sun, bearing, lights, tint: s.tint ?? [0.78, 0.6, 1.0], tintK, haze: s.haze ?? 1 / 12000, time: from + t, shotTime: t, walkers: s.walkers ?? [] });
        const bytes = Buffer.from(jpg.slice(jpg.indexOf(',') + 1), 'base64');
        if (mode === 'sheet') sheet.push({ name: `${s.name}-${f}`, order: slots.indexOf(job) * 10 + frames.indexOf(f), bytes });
        else writeFileSync(`${dir}/${String(f).padStart(5, '0')}.jpg`, bytes);
      }
      console.log(`ok   ${s.name}`);
      await page.close();
    }
  };
  try { await Promise.all(Array.from({ length: Math.min(PAGES, todo.length) }, worker)); } finally { await browser.close(); await server.close(); }
  if (mode === 'sheet') {
    sheet.sort((a, b) => a.order - b.order);
    sheet.forEach((x, i) => writeFileSync(`${WORK}/s${String(i).padStart(3, '0')}.jpg`, x.bytes));
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${WORK}/s%03d.jpg`, '-vf', `scale=480:-1,tile=4x${Math.ceil(sheet.length / 4)}`, '-frames:v', '1', `${WORK}/sheet.png`]);
    sheet.forEach((_, i) => rmSync(`${WORK}/s${String(i).padStart(3, '0')}.jpg`));
    console.log(`${WORK}/sheet.png`);
    process.exit(0);
  }
}

// Assemble: every shot's frames in beat order, scaled to the film's size, one VP9 file without sound. The JPEG frames
// are full range; the film is written limited range (tv), which Chrome's hardware VP9 decoder needs to play it at all.
const inputs = [], chains = [];
slots.forEach(({ s, from, to }, i) => {
  if (!existsSync(`${WORK}/${s.name}/00000.jpg`)) throw new Error(`no frames for ${s.name}: render it first`);
  inputs.push('-framerate', String(FPS), '-i', `${WORK}/${s.name}/%05d.jpg`);
  chains.push(`[${i}:v]trim=duration=${(to - from).toFixed(3)},setpts=PTS-STARTPTS,scale=${W}:${H}:flags=lanczos,setsar=1[v${i}]`);
});
const graph = `${chains.join(';')};${slots.map((_, i) => `[v${i}]`).join('')}concat=n=${slots.length}:v=1:a=0,scale=out_range=tv,format=yuv420p[out]`;
execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', graph, '-map', '[out]', '-an', '-r', String(FPS),
  '-color_range', 'tv', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', String(film.crf ?? 34), '-row-mt', '1', '-threads', '16', '-tile-columns', '2', '-deadline', 'good', '-cpu-used', '2', OUT], { stdio: 'inherit' });
const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', OUT]).toString());
console.log(`${OUT}: ${seconds.toFixed(2)} s, ${(readFileSync(OUT).length / 1048576).toFixed(1)} MB`);
