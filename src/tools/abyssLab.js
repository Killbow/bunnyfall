import { Renderer, WORLD_FRAME, INTERIOR_CLEAR } from '../render/renderer.js';
import { EL_LANE, dungeonFog, dungeonTrilight, dungeonAmbient, exposureFor } from '../render/enhancedLighting.js';
import { applyFog, DUNGEON_FOG } from '../render/underwaterFog.js';
import { skyGain } from '../render/deadlands.js';
import { SdSkyRenderer, SD_SKY_STEPS, SD_SKY_MODE } from '../render/sdSky.js';
import { SdMotesRenderer } from '../render/sdMotes.js';
import { SD_HOUR_GRADE } from '../world/sdLook.js';
import { SdVeilRenderer, SD_VEIL_MODE } from '../render/sdVeil.js';
import { SdArenaGlowRenderer, sdArenaGlowAt, sdHourClockOf } from '../render/sdArenaGlow.js';
import { SdStompWallRenderer, sdStompWalls, sdStompWallRecords, SD_HOLD_WALL, sdHomeBeacon } from '../render/sdStompWall.js';
import { SdPillarPassRenderer } from '../render/sdPillarPass.js';
import { sdPillarLookAt, sdPillarLook, sdArenaMarksAt, sdLampDimInto } from '../worldEvents/sdArenaWatch.js';
import { GateTelegraphRenderer } from '../render/gateTelegraph.js';
import { SD_ARENA_CENTRE, SD_TELEGRAPH_FLOOR } from '../worldEvents/sdRemnantBlows.js';
import { SD_BLOWS, SD_REM_START, SD_ECHO_SPOTS } from '../net/sdRemnant.js';
import { SD_FIGHT_EMPTY } from '../net/sdFightLink.js';
import { veilAt, VEIL_OPEN_S } from '../render/gateVeil.js';
import { buildRealmModel, realmLighting, realmLightsWith, realmColliderTris, packRealmFaces, SD_REALM_ARCHIVE, SD_REALM_BRASS_RECORD, SD_REALM_FOG, SD_WAY_BACK_Z, SD_WAY_BACK_SIZE, SD_ARRIVE_Z, SD_THRESHOLD_RIM } from '../world/sdRealm.js';
import { realmArt } from '../world/sdRealmArt.js';
import { faces } from '../world/gateModel.js';
import { createSdHall, sdStoneKey, SD_CONCORD_MS, SD_BRIDGE_LAY_MS } from '../worldEvents/sdHall.js';
import { hallSolidTris, stoneFrame, SD_BANNER } from '../world/sdHall.js';
import { createSdSteps } from '../worldEvents/sdSteps.js';
import { createSdFx } from '../worldEvents/sdFx.js';
import { SD_COURSE, SD_BEAT_CYCLE } from '../world/sdSteps.js';
import { createSdRemnant } from '../worldEvents/sdRemnant.js';
import { createSdEnd, SD_RETURN_KEY } from '../worldEvents/sdEnd.js';
import { createSdHang } from '../worldEvents/sdHang.js';
import { sdRiftFace, SD_RIFT_OPEN_LOOK, SD_RIFT_NOT_YET, SD_RIFT_CLOSED, SD_RIFT_REFUSED } from '../world/sdDungeon.js';
import { SdRiftRenderer } from '../render/sdRiftPass.js';
import { SdHaloRenderer, SD_HALO_GAIN } from '../render/sdHalo.js';
import { realmToDungeon, SD_ORRERY, SD_ARENA, SD_STONE_POS, orreryOf, orreryLit, orreryTurn } from '../net/sdBrain.js';
import { sdMarksOf, SD_ENDINGS } from '../net/sdMarks.js';
import { DUNGEON_AMBIENT } from '../world/dungeonLights.js';
import { INTERIOR_LIGHT_DIR } from '../world/interiorLights.js';
import { perspective, lookAt, identity, mirrorProjectionX } from '../world/mat4.js';
import { lightList, packLight } from '../render/lightId.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('c');
const $ = (id) => document.getElementById(id);
if (params.has('nopanel')) $('panel').style.display = 'none';
if (params.has('grey')) canvas.style.filter = 'grayscale(1)';
// Created before the renderer so its getContext returns this context; preserveDrawingBuffer lets a probe read
// pixels.
canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
const renderer = new Renderer(canvas);
const gl = renderer.gl;

const VIEWS = {
  threshold: { at: [0, 1.7, SD_ARRIVE_Z], yaw: 0, pitch: -4 },
  back: { at: [0, 1.7, SD_ARRIVE_Z], yaw: 180, pitch: 2 },
  orrery: { at: [-12, 3.2, SD_ORRERY.z - 14], yaw: 40, pitch: -12 },
  steps: { at: [0, 2.2, SD_ORRERY.z + SD_ORRERY.r - 2], yaw: 0, pitch: -6 },
  arena: { at: [0, 4.5, SD_ARENA.z - SD_ARENA.r + 3], yaw: 0, pitch: -6 },
  overview: { at: [70, 60, 60], yaw: -60, pitch: -28 },
  sky: { at: [0, 1.7, SD_ARRIVE_Z], yaw: 20, pitch: 45 },
  hollow: { at: [0, 1.7, -7.5], yaw: 0, pitch: 0, hollow: true },
  'hollow-side': { at: [-4.6, 1.7, 3.6], yaw: 50, pitch: 4, hollow: true },
  'hollow-ret': { at: [2.2, 1.7, 5.0], yaw: 20, pitch: 6, hollow: true },
  'hollow-close': { at: [0, 2.6, 2.6], yaw: 0, pitch: 8, hollow: true },
  pendulums: { at: [-11, 9, 70], yaw: 28, pitch: 16 },
  beat: { at: [3.2, 4.2, 123.5], yaw: -14, pitch: -24 },
  'beat-far': { at: [0, 5.5, 102], yaw: 0, pitch: -7 },
  gust: { at: [-1.4, 6.3, 168.6], yaw: 30, pitch: 2 },
  crumble: { at: [3.4, 7.4, 173.5], yaw: -12, pitch: -22 },
  remnant: { at: [0, 4.2, SD_ARENA.z + SD_REM_START[1] - 13], yaw: 0, pitch: 6 },
  'remnant-back': { at: [0, 6, SD_ARENA.z + SD_REM_START[1] + 11], yaw: 180, pitch: 2 },
  'remnant-side': { at: [-12, 4.5, SD_ARENA.z + SD_REM_START[1] - 4], yaw: 70, pitch: 4 },
  works: { at: [0, 1.7, 80], yaw: 0, pitch: -60 },
  hang: { at: [-30, -4, 18], yaw: 50, pitch: 4 },
  'hang-far': { at: [-6, 1.7, 3], yaw: -110, pitch: -12 },
  pillar: { at: [-1, 1.7, SD_ARENA.z - 19], yaw: -52, pitch: 30 },
  capitals: { at: [0, 6, SD_ARENA.z - 22], yaw: 0, pitch: 8 },
  'arena-far': { at: [0, 4.5, SD_ARENA.z + SD_ARENA.r - 3], yaw: 180, pitch: -6 },
};
const viewSel = $('view');
for (const k of Object.keys(VIEWS)) { const o = document.createElement('option'); o.value = o.textContent = k; viewSel.append(o); }
viewSel.value = VIEWS[params.get('view')] ? params.get('view') : 'threshold';
if (params.has('t')) $('t').value = params.get('t');
if (params.get('lane') === 'off') $('lane').checked = false;
if (params.has('still')) $('still').checked = true;

let clock = Number($('t').value);
if (params.has('beat')) { clock = 10 * SD_BEAT_CYCLE + Number(params.get('beat')); $('t').value = String(clock); }
const cam = { pos: [0, 0, 0], yaw: 0, pitch: 0, hollow: false };
function setView(name) {
  const v = VIEWS[name] ?? VIEWS.threshold;
  cam.hollow = !!v.hollow;
  cam.pos = v.hollow ? [...v.at] : realmToDungeon(v.at[0], v.at[1], v.at[2]);
  cam.yaw = v.yaw * Math.PI / 180; cam.pitch = v.pitch * Math.PI / 180;
}
setView(viewSel.value);
if (params.has('x')) cam.pos = [Number(params.get('x')), Number(params.get('y') ?? 1.7), Number(params.get('z') ?? 0)];
if (params.has('rx')) cam.pos = realmToDungeon(Number(params.get('rx')), Number(params.get('ry') ?? 1.7), Number(params.get('rz') ?? 0));
if (params.has('yaw')) cam.yaw = Number(params.get('yaw')) * Math.PI / 180;
if (params.has('pitch')) cam.pitch = Number(params.get('pitch')) * Math.PI / 180;
viewSel.addEventListener('change', () => setView(viewSel.value));

let laneOn = null;
function syncLane() {
  const on = $('lane').checked;
  if (on === laneOn) return;
  laneOn = on;
  renderer.setLightingLane(on ? EL_LANE : null);
  if (on) { renderer.setExposure?.(exposureFor('')); renderer.setAir?.(true); }
}

for (const [rec, art] of realmArt()) { renderer.uploadTexture(SD_REALM_ARCHIVE, rec, art.albedo); renderer.uploadEmissionTexture?.(SD_REALM_ARCHIVE, rec, art.emission, { white: true }); }
const realmMesh = renderer.createMesh(buildRealmModel());
const dynamicDraws = [];
const LAB_SLOT = Number(params.get('slot') ?? 1);
const HALL_T0 = 100_000;
let hallMs = HALL_T0;
const hall = createSdHall({ renderer, s: LAB_SLOT, now: () => hallMs, clock: () => clock, onTurn: () => true });
hall.stand({ dynamicDraws, collider: null });
(function hallKnobs() {
  const o = orreryOf(LAB_SLOT), st0 = params.has('hours') ? params.get('hours').split(',').map(Number) : [...o.start];
  const w0 = { k: 'pz', s: LAB_SLOT, st: st0, f: Number(params.get('fray') ?? 0), lit: Number(params.get('lit') ?? orreryLit(o, st0)), ok: false };
  hall.frame(0, null, w0);
  const at = (i) => { const { n } = stoneFrame(i), p = SD_STONE_POS[i]; return realmToDungeon(p.x + n[0] * 1.5, 0, p.z + n[2] * 1.5); };
  if (params.has('turn')) {
    const i = Number(params.get('turn')), st1 = orreryTurn(o, st0, i, 1), tt = Number(params.get('tt') ?? 0.15);
    hallMs += 1000;
    hall.frame(0, null, { ...w0, st: st1, f: w0.f + 1, lit: orreryLit(o, st1), i, a: 1, id: 'lab', q: 1 });
    hallMs += tt * 1000;
    hall.frame(tt, null, null);
  }
  if (params.has('refuse')) {
    const i = Number(params.get('refuse'));
    hallMs += 1000;
    hall.frame(0, at(i), null);
    hall.press(sdStoneKey(i, 1));
    hallMs += 50;
    hall.frame(0, at(i), { ...w0, w: 1 });
    hallMs += 200;
    hall.frame(0, at(i), null);
  }
  if (params.has('snap')) {
    const sa = Number(params.get('sa') ?? 0.3);
    hallMs += 1000;
    hall.frame(0, null, { ...w0, st: [...o.start], f: 0, lit: orreryLit(o, o.start), i: 0, a: 1, id: 'lab', q: 2, x: 1 });
    hallMs += sa * 1000;
    hall.frame(sa, null, null);
  }
  if (params.has('concord') || params.has('cs')) {
    const k = Number(params.get('concord') ?? 0), ms = params.has('cs') ? Number(params.get('cs')) * 1000 : k >= 1 ? SD_CONCORD_MS.bridgeFrom + SD_BRIDGE_LAY_MS + SD_BANNER.wind * 1000 : k * SD_CONCORD_MS.rings;
    hallMs += 1000;
    hall.frame(0, null, { ...w0, st: [...o.truth], f: w0.f + 1, lit: 6, ok: true, i: 0, a: 1, id: 'lab', q: 3 });
    hallMs += ms;
    hall.frame(ms / 1000, null, null);
  }
})();
const lawMesh = params.has('law') ? (() => {
  const hallTris = hallSolidTris(), realmTris = realmColliderTris(), tris = new Float32Array(hallTris.length + realmTris.length);
  tris.set(hallTris); tris.set(realmTris, hallTris.length);
  const n = tris.length / 3;
  return renderer.createMesh({ positions: tris, normals: new Float32Array(n * 3).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), uvs: new Float32Array(n * 2), indices: Uint32Array.from({ length: n }, (_, i) => i), subMeshes: [{ textureArchive: SD_REALM_ARCHIVE, textureRecord: SD_REALM_BRASS_RECORD, startIndex: 0, primitiveCount: n / 3 }] });
})() : null;
const steps = createSdSteps({ renderer, ending: sdMarksOf(LAB_SLOT)[0] });
const hang = createSdHang({ renderer, clock: () => clock });
hang.stand({ dynamicDraws });
steps.stand({ dynamicDraws, collider: null });
const CRUMBLES = SD_COURSE.steps.filter((s) => s.kind === 'crumble').map((s) => s.i);
const labFx = createSdFx({ link: { state: () => null, now: () => clock * 1000 } });
if (params.has('rewind')) labFx.rewind(Number(params.get('on') ?? 1), (clock - Number(params.get('rewind'))) * 1000);
const labLink = { state: () => labFight() ?? SD_FIGHT_EMPTY, now: () => clock * 1000, inDue: () => false, sentIn() {}, joined: () => false };
const remnant = createSdRemnant({ renderer, link: () => labLink, ending: sdMarksOf(LAB_SLOT)[0] });
remnant.stand({ dynamicDraws });
const arenaGlow = new SdArenaGlowRenderer(gl);
const stompWall = new SdStompWallRenderer(gl), _walls = sdStompWallRecords(), HELD = [SD_HOLD_WALL];
const pillarPass = new SdPillarPassRenderer(gl), _pillarLook = sdPillarLook(), _labDim = new Float64Array(1), telegraph = new GateTelegraphRenderer(gl);
const ARENA_MODEL = (() => { const m = identity(), c = realmToDungeon(SD_ARENA.x, 0, SD_ARENA.z); m[12] = c[0]; m[13] = c[1]; m[14] = c[2]; return m; })();
const wayBack = createSdEnd({ renderer, riftTo: 'To the Abyss Dungeon', clock: () => clock, now: () => clock * 1000 });
wayBack.stand({ rift: { at: realmToDungeon(0, 0, SD_WAY_BACK_Z), size: SD_WAY_BACK_SIZE }, retAt: null, dynamicDraws, hollow: !params.has('nohollow'), probe: SD_THRESHOLD_RIM });
if (params.get('fight') === 'fell') wayBack.standReturn(realmToDungeon(SD_ARENA.x, 0, SD_ARENA.z - 8), Number(params.get('age') ?? 3) * 1000, { dynamicDraws });
if (params.has('arrive')) { const at = (clock - Number(params.get('arrive') || 0)) * 1000; labFx.exhale(at); wayBack.pulse('exhale', at); }
const sky = new SdSkyRenderer(gl);
const motes = new SdMotesRenderer(gl);

const LAB_ARCHIVE = 38990, WALL = 0, FLOOR = 1;
function stoneArt(seed, { course = 16, block = 24, base = [104, 84, 62], mortar = [40, 32, 25] } = {}) {
  const N = 64, out = new Uint8ClampedArray(N * N * 4);
  let r = seed >>> 0;
  const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296; };
  const shade = new Float32Array(64);
  for (let i = 0; i < 64; i++) shade[i] = 0.8 + 0.35 * rnd();
  for (let y = 0; y < N; y++) {
    const row = Math.floor(y / course), off = (row & 1) * (block / 2);
    for (let x = 0; x < N; x++) {
      const col = Math.floor((x + off) / block), bx = (x + off) % block, by = y % course;
      const edge = bx === 0 || by === 0;
      const k = shade[(row * 7 + col * 3) & 63] * (0.88 + 0.24 * rnd()) * (bx === 1 || by === 1 ? 1.12 : 1) * (bx === block - 1 || by === course - 1 ? 0.8 : 1);
      const c = edge ? mortar : base;
      const o = (y * N + x) * 4;
      out[o] = c[0] * (edge ? 1 : k); out[o + 1] = c[1] * (edge ? 1 : k); out[o + 2] = c[2] * (edge ? 1 : k); out[o + 3] = 255;
    }
  }
  return { width: N, height: N, colors: out };
}
renderer.uploadTexture(LAB_ARCHIVE, WALL, stoneArt(7));
renderer.uploadTexture(LAB_ARCHIVE, FLOOR, stoneArt(11, { course: 32, block: 32, base: [88, 76, 62], mortar: [34, 29, 24] }));
const ROOM = { halfW: 6, len: 22, h: 7.5 };
function buildRoom() {
  const f = faces();
  const { halfW: w, len: L, h } = ROOM;
  const z0 = -L / 2, z1 = L / 2;
  const both = (rec, a, b, c, d, s, t) => { f.quad(rec, a, b, c, d, [0, 0], [0, t], [s, t], [s, 0]); f.quad(rec, d, c, b, a, [s, 0], [s, t], [0, t], [0, 0]); };
  both(FLOOR, [-w, 0, z0], [-w, 0, z1], [w, 0, z1], [w, 0, z0], 4, 7);
  both(WALL, [-w, h, z0], [w, h, z0], [w, h, z1], [-w, h, z1], 4, 7);
  both(WALL, [-w, 0, z0], [-w, h, z0], [-w, h, z1], [-w, 0, z1], 2.5, 7);
  both(WALL, [w, 0, z1], [w, h, z1], [w, h, z0], [w, 0, z0], 2.5, 7);
  both(WALL, [-w, 0, z1], [-w, h, z1], [w, h, z1], [w, 0, z1], 4, 2.5);
  both(WALL, [w, 0, z0], [w, h, z0], [-w, h, z0], [-w, 0, z0], 4, 2.5);
  const m = packRealmFaces(f);
  for (const sm of m.subMeshes) sm.textureArchive = LAB_ARCHIVE;
  return m;
}
const roomMesh = renderer.createMesh(buildRoom());
const RIFT_AT = [0, 0, ROOM.len / 2 - 3.2];
const roomProbe = {
  floor: () => 0,
  ray: (o, d, max) => {
    let t = Infinity;
    const planes = [[0, -ROOM.halfW], [0, ROOM.halfW], [2, -ROOM.len / 2], [2, ROOM.len / 2], [1, 0], [1, ROOM.h]];
    for (const [ax, at] of planes) { if (Math.abs(d[ax]) < 1e-9) continue; const k = (at - o[ax]) / d[ax]; if (k > 1e-6) t = Math.min(t, k); }
    return t <= max ? t : null;
  },
};
const RIFT_LOOKS = { open: SD_RIFT_OPEN_LOOK, notyet: SD_RIFT_NOT_YET, closed: SD_RIFT_CLOSED, refused: SD_RIFT_REFUSED };
function labRiftLook() {
  const st = params.get('rift') ?? 'open';
  if (st === 'collapse') { const left = Number(params.get('left') ?? 0.5), lit = Math.ceil(left * 24); return { state: 'collapse', aperture: params.has('newcomer') ? 0 : 1 / 3 + (2 / 3) * left, tickHz: 2, studs: lit, ember: 24 - lit, tone: params.has('newcomer') ? 'ember' : 'gold', light: 0.5 + 0.5 * left }; }
  return RIFT_LOOKS[st] ?? SD_RIFT_OPEN_LOOK;
}
const RIFT_SIZE = Number(params.get('riftSize') ?? 7);
const hollowDraws = [];
const hollowEnd = createSdEnd({ renderer, riftCount: () => 'Fades in 1d 20h', look: labRiftLook, clock: () => clock });
hollowEnd.stand({ rift: { at: RIFT_AT, size: RIFT_SIZE, face: sdRiftFace(RIFT_AT, RIFT_SIZE, roomProbe) }, retAt: [3.4, 0, RIFT_AT[2] + 0.6], dynamicDraws: hollowDraws, probe: roomProbe });
const riftPass = new SdRiftRenderer(gl);
const halo = new SdHaloRenderer(gl);
const TORCHES = [[-ROOM.halfW + 0.4, 3, -4], [ROOM.halfW - 0.4, 3, -4], [-ROOM.halfW + 0.4, 3, 4], [ROOM.halfW - 0.4, 3, 4]];

const NO_SHADOW = Object.freeze({ noShadow: true }), WITH_SHADOW = Object.freeze({ noShadow: false });
const skyLook = (lane) => { const i = SD_ENDINGS.findIndex((E) => E.id === sdMarksOf(LAB_SLOT)[0]); return { steps: lane ? SD_SKY_STEPS.lane : SD_SKY_STEPS.classic, ending: SD_ENDINGS[i]?.light ?? null, endingIdx: i }; };
const _labClock = new Float32Array(4);
function labFight() {
  const f = params.get('fight'), t = clock * 1000, op = t - 300_000, ends = op + 900_000;
  if (!f) return null;
  const s = { fi: 1, op, ends, ph: 1, rem: { atk: null }, ec: [], clk: null, su: -Infinity, fell: null, lost: null };
  if (f === 'stomp') s.rem.atk = { a: SD_BLOWS.stomp.id, at: t - Number(params.get('st') ?? 0.3) * 1000, x: 0, z: 0, i: 6 };
  else if (f === 'pulse') s.clk = { a: SD_BLOWS.pulse.id, at: t - Number(params.get('pt') ?? 0.2) * 1000, i: 7 };
  else if (f === 'reset') s.rem.atk = { a: SD_BLOWS.reset.id, at: t - Number(params.get('rt') ?? 4) * 1000 + SD_BLOWS.reset.windup, i: 8 };
  else if (f === 'end') s.clk = { a: SD_BLOWS.end.id, at: t + 1000, i: 9 };
  else if (f === 'break') s.ec = [{ h: 100 }, { h: 100 }];
  else if (f === 'live') { s.op = t - Number(params.get('ft') ?? 0.4) * 900_000; s.ends = s.op + 900_000; }
  labRemnantFight(s, f, t);
  return s;
}
function labRemnantFight(s, f, t) {
  const R = s.rem, wt = params.has('wt') ? Number(params.get('wt')) : null, into = (A) => t + (1 - wt) * A.windup;
  Object.assign(s, { h: 900, m: 1000, ou: 0, cx: null, mk: null, n: 0 });
  Object.assign(R, { x: SD_REM_START[0], z: SD_REM_START[1], yw: Math.PI, mv: null });
  const atk = (A, extra = {}) => ({ a: A.id, at: wt != null ? into(A) : t + 400, x: R.x, z: R.z, yw: R.yw, i: 6, ...extra });
  if (f === 'stomp' && wt != null) R.atk = atk(SD_BLOWS.stomp);
  else if (f === 'hand') R.atk = atk(SD_BLOWS.hand, { sw: 1 });
  else if (f === 'volley') R.atk = atk(SD_BLOWS.volley, { tg: [[-6, -4], [0, -8], [7, -3]] });
  else if (f === 'pulse' && wt != null) s.clk = { a: SD_BLOWS.pulse.id, at: into(SD_BLOWS.pulse), i: 7 };
  else if (f === 'reset') {
    s.ph = 3;
    if (wt != null) R.atk.at = into(SD_BLOWS.reset);
    const n = Number(params.get('hearts') ?? 5), broke = Number(params.get('broke') ?? 0);
    s.cx = { i: R.atk.i, m: 60, c: Array.from({ length: n }, (_, k) => [Math.sin((k / n) * Math.PI * 2) * 10, Math.cos((k / n) * Math.PI * 2) * 10, k < broke ? 0 : 60]) };
  } else if (f === 'stun') { s.ph = 3; s.su = t + (8 - Number(params.get('st') ?? 4)) * 1000; }
  else if (f === 'fell') s.fell = { at: t - Number(params.get('age') ?? 0.6) * 1000, top: [], n: 0 };
  else if (f === 'break') {
    s.ph = 2;
    s.ec = SD_ECHO_SPOTS.map(([x, z]) => ({ x, z, yw: Math.PI, mv: null, atk: null, h: 100, m: 100, up: t - 5000, dn: 0 }));
    if (params.has('down')) { const E = s.ec[Number(params.get('down'))]; E.h = 0; E.dn = t - Number(params.get('et') ?? 5) * 1000; }
  }
}
const _glowMemo = { flood: -1, floodK: 0, reset: -1, end: 0, pulseAt: -Infinity };
function labClock() {
  const f = params.get('fight'), c = params.get('collapse');
  _labClock.fill(0);
  if (f && c == null) return sdHourClockOf(labFight(), clock * 1000, _labClock);
  if (c != null) { _labClock[0] = SD_SKY_MODE.collapse; _labClock[1] = Math.min(1, Number(c) / 180); _labClock[3] = 12 - Math.floor(Number(c) / 15); }
  else if (f === 'reset') { _labClock[0] = SD_SKY_MODE.reset; _labClock[1] = Math.min(1, Number(params.get('rt') ?? 4) / 8); }
  else if (f === 'break') _labClock[0] = SD_SKY_MODE.break;
  else if (f === 'end') _labClock[0] = SD_SKY_MODE.end;
  else if (f === 'live') { _labClock[0] = SD_SKY_MODE.fight; _labClock[1] = Number(params.get('ft') ?? 0.4); _labClock[2] = params.has('last') ? 1 : 0; }
  return _labClock;
}

const EMPTY_LIT = { data: new Float32Array(0), colors: new Float32Array(0), carried: new Uint8Array(0) };
const NO_LIGHTS = Object.freeze([]);
const UP_Y = new Float32Array([0, 1, 0]);
const _equator = new Float32Array(3);
const fogNow = { mode: 'exp', density: 0, range: 0, color: [0, 0, 0], camPos: [0, 0, 0] };
const courtFogNow = () => { fogNow.mode = renderer._fogMode; fogNow.density = renderer._fogDensity; fogNow.range = renderer._fogRange; fogNow.color = renderer._fogColor; fogNow.camPos = renderer._camPos; return fogNow; };
const keys = new Set();
addEventListener('keydown', (e) => keys.add(e.code));
addEventListener('keyup', (e) => keys.delete(e.code));
let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  cam.yaw -= (e.clientX - drag[0]) * 0.005; cam.pitch = Math.max(-1.5, Math.min(1.5, cam.pitch - (e.clientY - drag[1]) * 0.005));
  drag = [e.clientX, e.clientY];
});
canvas.addEventListener('pointerup', () => { drag = null; });

let last = performance.now();
window.__frame = 0;
window.__labParts = { renderer, sky, riftPass, halo, hollowEnd, wayBack, hang };
window.__lab = {
  view: (name) => { viewSel.value = name; setView(name); },
  eye: (x, y, z, yawDeg, pitchDeg) => { cam.pos = [x, y, z]; cam.yaw = yawDeg * Math.PI / 180; cam.pitch = pitchDeg * Math.PI / 180; },
  clock: (s) => { clock = s; $('t').value = String(s); },
};
$('t').addEventListener('input', () => { clock = Number($('t').value); });

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!$('still').checked && !params.has('t')) { clock += dt; if (clock > 600) clock -= 600; $('t').value = String(clock); }
  $('tV').textContent = clock.toFixed(1);
  syncLane();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.floor(canvas.clientWidth * dpr), h = Math.floor(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const fwd = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];
  const right = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)];
  const sp = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 24 : 6) * dt;
  const mv = (v, s) => { cam.pos[0] += v[0] * s; cam.pos[1] += v[1] * s; cam.pos[2] += v[2] * s; };
  if (keys.has('KeyW')) mv(fwd, sp); if (keys.has('KeyS')) mv(fwd, -sp);
  // Under the mirrored projection, screen-right is (cos, 0, -sin).
  if (keys.has('KeyD')) mv(right, -sp); if (keys.has('KeyA')) mv(right, sp);
  if (keys.has('KeyE')) cam.pos[1] += sp; if (keys.has('KeyQ')) cam.pos[1] -= sp;
  const view = lookAt(cam.pos, [cam.pos[0] + fwd[0], cam.pos[1] + fwd[1], cam.pos[2] + fwd[2]], [0, 1, 0]);
  const proj = mirrorProjectionX(perspective(65 * Math.PI / 180, w / h, 0.1, 2000));
  const camRight = new Float32Array([-view[0], -view[4], -view[8]]);
  const lane = !!renderer.lightingLane;

  if (cam.hollow) {
    renderer.setMoonlight(null);
    renderer.setLighting(new Float32Array(dungeonAmbient(lane, DUNGEON_AMBIENT)), 0);
    applyFog(renderer, dungeonFog(lane, DUNGEON_FOG));
    if (params.has('plate')) hollowEnd.hoverName(SD_RETURN_KEY);
    hollowEnd.frame(null, cam.pos);
    const lit = [...(params.has('torches') ? TORCHES.map((t) => ({ x: t[0], y: t[1], z: t[2], range: 9, color: [1, 0.72, 0.42] })) : []), ...hollowEnd.lights()];
    const data = lightList(lit.length), colors = new Float32Array(Math.max(1, lit.length) * 3);
    lit.forEach((l, i) => { packLight(data, i, l); colors.set(l.color, i * 3); });
    renderer.setPointLights(data, null, colors.subarray(0, lit.length * 3));
    renderer.setClearColor(INTERIOR_CLEAR);
    renderer.beginFrame(proj, view, INTERIOR_LIGHT_DIR, WORLD_FRAME);
    renderer.drawMesh(roomMesh, identity(), null);
    for (const d of hollowDraws) if (!d.hidden) renderer.drawMesh(d.gpu, d.object.matrix, d.texRemap ?? null, d.noShadow ? NO_SHADOW : WITH_SHADOW);
    const vp = renderer.worldViewportPx ?? [0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight];
    sky.paint(clock, { color: SD_REALM_FOG.color }, skyLook(lane), vp);
    const look = hollowEnd.look(cam.pos, { map: sky.map.texture, seconds: clock, gain: 1, clock: labClock() }, Number(params.get('hour') ?? 12));
    if (look && riftPass.draw(proj, view, look, courtFogNow(), lane ? SD_SKY_STEPS.lane : SD_SKY_STEPS.classic)) renderer.markForeignPass();
    if (halo.draw(proj, view, hollowEnd.halos(), courtFogNow(), lane ? SD_HALO_GAIN.lane : SD_HALO_GAIN.classic)) renderer.markForeignPass();
  } else {
    const rl = realmLighting(), rt = dungeonTrilight(lane, rl.tri);
    _equator.set(rt.equator);
    renderer.setLighting(_equator, 0, undefined, rt);
    renderer.setMoonlight(rl.key);
    applyFog(renderer, dungeonFog(lane, SD_REALM_FOG));
    if (!params.has('nograde')) renderer.setSceneGrade(SD_HOUR_GRADE);
    const hour = realmLightsWith(EMPTY_LIT, [...remnant.lights(), ...hall.lights()], cam.pos, sdLampDimInto(labFight() ?? SD_FIGHT_EMPTY, clock * 1000, _labDim));
    renderer.setPointLights(hour.data, null, hour.colors);
    renderer.setClearColor(INTERIOR_CLEAR);
    if (!$('still').checked && !params.has('t')) hallMs += dt * 1000;
    hall.frame($('still').checked || params.has('t') ? 0 : dt, null, null);
    if (params.has('crumble')) for (const i of CRUMBLES) steps.touch(i, clock - Number(params.get('crumble')));
    if (params.has('span')) steps.standOn(Number(params.get('span')));
    steps.ride(clock, dt, null, true);
    remnant.frame(dt, null);
    hang.frame();
    if (params.has('plate')) wayBack.hoverName(SD_RETURN_KEY);
    wayBack.frame(null);
    renderer.beginFrame(proj, view, INTERIOR_LIGHT_DIR, WORLD_FRAME);
    renderer.drawMesh(realmMesh, identity(), null);
    for (const d of dynamicDraws) if (!d.hidden && !d.culled) renderer.drawMesh(d.gpu, d.object.matrix, d.texRemap ?? null, d.noShadow ? NO_SHADOW : WITH_SHADOW);
    if (lawMesh) renderer.drawMeshWire(lawMesh, identity(), null);
    sky.paint(clock, courtFogNow(), skyLook(lane), renderer.worldViewportPx ?? [0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight]);
    if (sky.draw(proj, view, clock, courtFogNow(), skyGain(renderer._fogColor, SD_REALM_FOG.color), labClock())) renderer.markForeignPass();
    const look = wayBack.look(cam.pos, { map: sky.map.texture, seconds: clock, gain: skyGain(renderer._fogColor, SD_REALM_FOG.color), clock: labClock() });
    if (look && riftPass.draw(proj, view, look, courtFogNow(), lane ? SD_SKY_STEPS.lane : SD_SKY_STEPS.classic)) renderer.markForeignPass();
    if (halo.draw(proj, view, [...wayBack.halos(), ...hall.halos()], courtFogNow(), lane ? SD_HALO_GAIN.lane : SD_HALO_GAIN.classic)) renderer.markForeignPass();
    if (arenaGlow.draw(proj, view, ARENA_MODEL, sdArenaGlowAt(labFight(), clock * 1000, _glowMemo), courtFogNow(), lane ? SD_SKY_STEPS.lane : SD_SKY_STEPS.classic)) renderer.markForeignPass();
    const labS = labFight() ?? SD_FIGHT_EMPTY;
    if (pillarPass.draw(proj, view, sdPillarLookAt(labS, clock * 1000, _pillarLook, _glowMemo), courtFogNow(), lane ? SD_SKY_STEPS.lane : SD_SKY_STEPS.classic, lane ? SD_HALO_GAIN.lane : SD_HALO_GAIN.classic)) renderer.markForeignPass();
    for (const m of sdArenaMarksAt(labS, clock * 1000)) { telegraph.draw(m, proj, view, cam.pos, clock, courtFogNow(), SD_ARENA_CENTRE, null, SD_TELEGRAPH_FLOOR); if (telegraph.drawn > 0) renderer.markForeignPass(); }
    if (stompWall.draw(_walls, sdStompWalls(labFight(), clock * 1000, _walls), proj, view, courtFogNow())) renderer.markForeignPass();
    if (params.get('fight') === 'held' && stompWall.draw(HELD, 1, proj, view, courtFogNow())) renderer.markForeignPass();
    if (params.get('fight') === 'fell' && stompWall.draw([Object.assign(sdHomeBeacon((Number(params.get('age') ?? 3) - 1.5) * 1000, {}, 2.3 * 1.5), { x: 0, z: -8 })], 1, proj, view, courtFogNow())) renderer.markForeignPass();
    if (motes.draw(proj, view, clock, courtFogNow(), skyGain(renderer._fogColor, SD_REALM_FOG.color), renderer.worldViewportPx?.[3] ?? h)) renderer.markForeignPass();
    if (steps.drawPass(proj, view, courtFogNow())) renderer.markForeignPass();
    if (labFx.draw(gl, proj, view, cam.pos, clock * 1000, courtFogNow(), renderer.worldViewportPx?.[3] ?? h)) renderer.markForeignPass();
  }
  renderer.resolveFrame();
  drawVeil();
  window.__frame++;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
let veilPass = null, veilCanvas = null;
function drawVeil() {
  const mode = SD_VEIL_MODE[params.get('veil') ?? ''];
  if (mode === undefined) return;
  if (!veilCanvas) {
    veilCanvas = document.createElement('canvas');
    veilCanvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;image-rendering:pixelated;';
    document.body.appendChild(veilCanvas);
    veilPass = new SdVeilRenderer(veilCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }));
  }
  const w = Math.round(window.innerWidth / 3), h = Math.round(window.innerHeight / 3);
  if (veilCanvas.width !== w) veilCanvas.width = w;
  if (veilCanvas.height !== h) veilCanvas.height = h;
  const vp = params.get('vp') ?? 'shut', vs = Number(params.get('vs') ?? 1), shut = vp === 'shut' ? vs : vp === 'opening' ? Number(params.get('vshut') ?? 2) : 0;
  const opening = vp === 'opening' ? Math.min(1, vs / VEIL_OPEN_S) : 0;
  veilPass.draw(w, h, vs, veilAt(vp, vs), {
    mode, centre: [Number(params.get('vx') ?? 0), Number(params.get('vy') ?? 0)], shut, opening, reduce: params.has('reduce'),
    mend: mode === SD_VEIL_MODE.home ? Math.min(1, shut / 1.2) : 0, shatter: mode === SD_VEIL_MODE.cast ? opening : 0,
  });
}
