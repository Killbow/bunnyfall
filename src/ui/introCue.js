import { t } from './textManager.js';
import { tamrielCentre, tamrielSpan } from './introTamriel.js';

// Landmarks are sample / 12000 Hz in the shipped score; tools/introAudioCheck.mjs measures each.
export const CLOUD_REVEAL_TIME = 11.712;
export const CREST_TIME = 230016 / 12000;
export const DISTRICTS_TIME = 320512 / 12000;
export const ASCENT_TIME = 410880 / 12000;
export const MAP_TIME = 546816 / 12000;
export const TITLE_IMPACT_TIME = 592128 / 12000;
export const TITLE_ENTER_TIME = TITLE_IMPACT_TIME - 0.78;
export const TITLE_READY_TIME = TITLE_IMPACT_TIME + 1.35;
export const MENU_FADE_SECONDS = 1.1;
export const INTRO_HOLD_TIME = TITLE_IMPACT_TIME + 2.4;
export const LANDSCAPE_HOLD_TIME = TITLE_ENTER_TIME - 0.85;

const unit = (x) => Math.max(0, Math.min(1, x));
export const introEase = (x) => { const k = unit(x); return k * k * k * (k * (k * 6 - 15) + 10); };
const between = (t, a, b) => introEase((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const rad = (d) => (d * Math.PI) / 180;

export const INTRO_CREDITS = Object.freeze([
  Object.freeze({ key: 'interkarma', get caption() { return t('menu.intro.creditInterkarma', 'Built on the work of'); }, start: 1.25, up: 2.25, out: 4.55, end: 5.3 }),
  Object.freeze({ key: 'nexus', get caption() { return t('menu.intro.creditNexus', 'With the modding community of'); }, start: 5.65, up: 6.6, out: 8.5, end: 9.3 }),
]);

export function introCreditOpacity(credit, time) {
  return between(time, credit.start, credit.up) * (1 - between(time, credit.out, credit.end));
}

export const INTRO_NARRATION = Object.freeze([
  Object.freeze({ key: 'narration1', get text() { return t('menu.intro.narration1', 'It is the year 405 of the Third Era, in the reign of Uriel Septim VII.'); }, start: 12.25, up: 12.95, out: 17.65, end: 18.4 }),
  Object.freeze({ key: 'narration2', get text() { return t('menu.intro.narration2', 'In the city of Daggerfall, the ghost of the murdered King Lysandus walks the streets at night.'); }, start: 20.05, up: 20.75, out: 25.35, end: 26.1 }),
  Object.freeze({ key: 'narration3', get text() { return t('menu.intro.narration3', 'Across the Iliac Bay, kingdoms that called each other friends are counting their soldiers.'); }, start: 27.05, up: 27.75, out: 33.05, end: 33.8 }),
  Object.freeze({ key: 'narration4', get text() { return t('menu.intro.narration4', 'Somewhere here lies the Mantella, heart of the brass god that won Tiber Septim his Empire.'); }, start: 35.0, up: 35.7, out: 40.1, end: 40.85 }),
  Object.freeze({ key: 'narration5', get text() { return t('menu.intro.narration5', 'The Emperor has sent you to lay the king’s ghost to rest. Your ship never makes it to port.'); }, start: 41.6, up: 42.3, out: 46.85, end: 47.6 }),
]);

export function introNarrationOpacity(line, time) {
  return between(time, line.start, line.up) * (1 - between(time, line.out, line.end));
}

export const TITLE_DEPTH = 5.5;
export const TITLE_BLUR = 7;
export function introTitleAt(time, reducedMotion = false) {
  if (reducedMotion) return { opacity: time < TITLE_IMPACT_TIME ? 0 : 1, y: 0, scale: 1, blur: 0, impact: 0 };
  if (time < TITLE_ENTER_TIME) return { opacity: 0, y: 0, scale: 1 / TITLE_DEPTH, blur: TITLE_BLUR, impact: 0 };
  if (time < TITLE_IMPACT_TIME) {
    const k = unit((time - TITLE_ENTER_TIME) / (TITLE_IMPACT_TIME - TITLE_ENTER_TIME));
    const z = TITLE_DEPTH - (TITLE_DEPTH - 1) * k;
    return { opacity: between(k, 0, 0.16), y: 0, scale: 1 / z, blur: TITLE_BLUR * (z - 1) / (TITLE_DEPTH - 1), impact: 0 };
  }
  return { opacity: 1, y: 0, scale: 1, blur: 0, impact: Math.exp(-(time - TITLE_IMPACT_TIME) * 8) };
}

const at = (b, r, y) => [r * Math.sin(rad(b)), y, -r * Math.cos(rad(b))];

export const INTRO_KEYS = Object.freeze([
  [0, [-3060, 34, -96], [0, 430, 0], 0.98],
  [4.07, [-2862, 24, -92], [0, 520, 0], 0.98],
  [8.0, [-2584, 17, -88], [0, 560, 0], 0.96],
  [CLOUD_REVEAL_TIME, [-2330, 19, -86], [0, 600, 0], 0.95],
  [12.6, [-2205, 36, -86], [0, 660, 0], 0.96],
  [14.0, [-1985, 112, -84], [0, 760, 0], 0.98],
  [16.6, [-1180, 420, -34], [0, 980, 0], 1.02],
  [CREST_TIME, [-560, 1290, -170], [0, 1060, 0], 1.06],
  [21.5, at(298, 800, 1240), [0, 960, 0], 1.1],
  [24.0, at(342, 1000, 1330), [0, 620, 0], 1.12],
  [DISTRICTS_TIME, at(40, 1120, 1330), [0, 300, 0], 1.12],
  [29.1, at(64, 1180, 860), [1390, 30, 0], 1.1],
  [31.3, at(82, 1270, 330), at(96, 1850, 20), 1.08],
  [33.0, at(88, 1720, 190), at(80, 2600, 40), 1.08],
  [ASCENT_TIME, at(85, 2060, 175), at(75, 2900, 60), 1.1],
]);

function keyed(time, field) {
  const K = INTRO_KEYS;
  let i = 0;
  while (i < K.length - 2 && time > K[i + 1][0]) i++;
  const t0 = K[i][0], t1 = K[i + 1][0], h = t1 - t0, s = unit((time - t0) / h);
  const v = (k) => K[k][field];
  const tangent = (k) => {
    const a = Math.max(0, k - 1), b = Math.min(K.length - 1, k + 1);
    const pa = v(a), pb = v(b), dt = K[b][0] - K[a][0];
    return Array.isArray(pa) ? pa.map((q, j) => (pb[j] - q) / dt) : (pb - pa) / dt;
  };
  const h00 = 2 * s ** 3 - 3 * s ** 2 + 1, h10 = s ** 3 - 2 * s ** 2 + s, h01 = -2 * s ** 3 + 3 * s ** 2, h11 = s ** 3 - s ** 2;
  const p0 = v(i), p1 = v(i + 1), m0 = tangent(i), m1 = tangent(i + 1);
  if (!Array.isArray(p0)) return h00 * p0 + h10 * h * m0 + h01 * p1 + h11 * h * m1;
  return p0.map((q, j) => h00 * q + h10 * h * m0[j] + h01 * p1[j] + h11 * h * m1[j]);
}

export const MAP_PITCH = rad(-78);
export const MAP_FOV = 1.04;
export function mapDistance(aspect = 16 / 9) {
  const [w, h] = tamrielSpan();
  const halfV = Math.tan(MAP_FOV / 2) / Math.max(0.45, aspect);
  return 0.93 * Math.max((w * 0.56) / Math.tan(MAP_FOV / 2), (h * 0.62) / (halfV * 0.89));
}

const forward = (yaw, pitch) => [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
const dirOf = (eye, aim) => { const d = aim.map((q, j) => q - eye[j]), l = Math.hypot(...d); return d.map((q) => q / l); };

function ascent(time, aspect) {
  const T0 = ASCENT_TIME, T1 = LANDSCAPE_HOLD_TIME, u = unit((time - T0) / (T1 - T0)), dt = Math.max(0, time - T0);
  const K = INTRO_KEYS[INTRO_KEYS.length - 1], K1 = INTRO_KEYS[INTRO_KEYS.length - 2];
  const eye0 = K[1], dir0 = dirOf(eye0, K[2]);
  const yaw0 = Math.atan2(dir0[0], -dir0[2]), pitch0 = Math.asin(dir0[1]);
  const D0 = eye0[1] / Math.sin(-pitch0), D1 = mapDistance(aspect);
  const ground0 = eye0.map((q, j) => q + dir0[j] * D0);
  const v0 = eye0.map((q, j) => (q - K1[1][j]) / (K[0] - K1[0])), tau = 1.5, coast = tau * (1 - Math.exp(-dt / tau));
  const climb = introEase(u);
  const D = Math.exp(lerp(Math.log(D0), Math.log(D1), climb));
  const yaw = lerp(yaw0, 0, introEase(u / 0.62));
  const pitch = lerp(pitch0, rad(-64), introEase(u / 0.5)) + (MAP_PITCH - rad(-64)) * introEase((u - 0.4) / 0.6);
  const [cx, cz] = tamrielCentre();
  const toCity = introEase(u / 0.42), toLand = introEase((climb - 0.55) / 0.42);
  const aim = [lerp(lerp(ground0[0], 0, toCity), cx, toLand) + v0[0] * coast, 0, lerp(lerp(ground0[2], 0, toCity), cz, toLand) + v0[2] * coast];
  const f = forward(yaw, pitch);
  const eye = aim.map((q, j) => q - f[j] * D);
  return { eye, aim, hfov: lerp(K[3], MAP_FOV, introEase(u)) };
}

export function introCameraAt(time, aspect = 16 / 9, reducedMotion = false) {
  const tt = reducedMotion ? LANDSCAPE_HOLD_TIME : Math.max(0, Math.min(LANDSCAPE_HOLD_TIME, time));
  let eye, aim, hfov;
  if (tt < ASCENT_TIME) { eye = keyed(tt, 1); aim = keyed(tt, 2); hfov = keyed(tt, 3); }
  else ({ eye, aim, hfov } = ascent(tt, aspect));
  const fov = 2 * Math.atan(Math.tan(hfov / 2) / Math.max(0.45, aspect));
  return { eye, aim, fov };
}

export function introSunAt(time) {
  const tt = Math.max(0, Math.min(LANDSCAPE_HOLD_TIME, time));
  const rise = unit((tt - CLOUD_REVEAL_TIME) / (ASCENT_TIME - CLOUD_REVEAL_TIME));
  const elevation = rad(-7 + 7.4 * unit(tt / CLOUD_REVEAL_TIME) ** 1.6 + 9.5 * (1 - (1 - rise) ** 2) + lerp(0, 14, introEase((tt - ASCENT_TIME) / (LANDSCAPE_HOLD_TIME - ASCENT_TIME))));
  return { elevation, bearing: rad(lerp(84, 96, tt / LANDSCAPE_HOLD_TIME)) };
}

export const CLOUD_DECK = Object.freeze([2600, 3700]);

const smoothRange = (a, b, v) => { const k = unit((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix3 = (a, b, k) => a.map((q, j) => q + (b[j] - q) * k);

export function introAtmosphereAt(time) {
  const tt = Math.max(0, Math.min(LANDSCAPE_HOLD_TIME, time));
  const { elevation, bearing } = introSunAt(tt);
  const e = Math.sin(elevation);
  const sun = [Math.sin(bearing) * Math.cos(elevation), e, -Math.cos(bearing) * Math.cos(elevation)];
  const tint = mix3([1.0, 0.36, 0.13], [1.0, 0.82, 0.63], smoothRange(0.0, 0.34, e));
  const sunCol = tint.map((q) => q * 2.35 * smoothRange(-0.03, 0.12, e));
  const day = smoothRange(-0.16, 0.3, e);
  return {
    sun, sunCol,
    skyAmb: mix3([0.01, 0.014, 0.032], [0.19, 0.25, 0.35], day),
    groundAmb: mix3([0.004, 0.004, 0.006], [0.08, 0.07, 0.05], day),
    night: 1 - between(tt, 9.5, 22),
    mist: 0.1 + 0.9 * (1 - between(tt, 11.9, 17.5)),
    fogA: lerp(1 / 14000, 1 / 32000, day),
    fogH: 1700,
    cirrus: 0.8,
    deck: 0.55,
    clouds: 0.6 - 0.42 * between(tt, MAP_TIME - 3.5, MAP_TIME + 1),
    borders: between(tt, MAP_TIME - 0.6, MAP_TIME + 1.4),
    marker: between(tt, MAP_TIME, MAP_TIME + 1.2),
    warm: 0.8 * between(tt, MAP_TIME - 1.5, MAP_TIME + 2),
    flare: Math.exp(-(((tt - CREST_TIME) / 0.45) ** 2)),
  };
}

export function introFrameAt(time, reducedMotion = false) {
  const tt = Math.max(0, time);
  const held = reducedMotion ? LANDSCAPE_HOLD_TIME : Math.min(tt, LANDSCAPE_HOLD_TIME);
  const eyeY = introCameraAt(held, 16 / 9, reducedMotion).eye[1];
  const inDeck = between(eyeY, CLOUD_DECK[0] - 500, CLOUD_DECK[0] + 300) * (1 - between(eyeY, CLOUD_DECK[1] - 300, CLOUD_DECK[1] + 900));
  return {
    time: tt,
    landscapeTime: held,
    opening: between(tt, 0, 1.5),
    cloud: Math.max(between(tt, 10.25, 11.35) * (1 - between(tt, CLOUD_REVEAL_TIME, 12.35)), reducedMotion ? 0 : inDeck * 0.55),
    shade: 0.1 + 0.52 * between(tt, LANDSCAPE_HOLD_TIME, TITLE_IMPACT_TIME + 0.25),
    labels: reducedMotion ? 1 : between(tt, MAP_TIME, MAP_TIME + 1.6),
    borders: reducedMotion ? 1 : between(tt, MAP_TIME - 0.6, MAP_TIME + 1.4),
    title: introTitleAt(tt, reducedMotion),
    credits: INTRO_CREDITS.map((credit) => ({ ...credit, opacity: introCreditOpacity(credit, tt) })),
    narration: INTRO_NARRATION.map((line) => ({ key: line.key, opacity: introNarrationOpacity(line, tt) })),
    ready: tt >= TITLE_READY_TIME,
    prompt: between(tt, TITLE_READY_TIME, TITLE_READY_TIME + 0.65),
  };
}
