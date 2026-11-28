// @ts-check
import { shDisc, shLane, egWindupFloorMs, egWidthOk, egInShape } from './egShape.js';
import { EG_MOON_EVERY_S, EG_DRUM_MPS, EG_SPAN_RUN_MPS, EG_SLAG_TELL_S, EG_SLAG_MOLTEN_S, EG_SLAG_CRUST_S, EG_SLAG_CYCLE_S, EG_SLAG_SPOUTS } from './egSpanLaw.js';
import { EG_PEND_REACH, EG_PEND_HALF, EG_SINK_GONE_M } from './egSpanLaw.js';
import { EG_SET_MARGIN, EG_HAMMER_LINE, EG_SOLVE_LAW, EG_GAP_MIN_CM, EG_GAP_MAX_CM } from './egSpanLaw.js';

// A change to a fragment law is a relay version.
export const EG_FRAG_V = 1;

export const EG_FRAGS = Object.freeze({
  caverns: Object.freeze({ band: 0, name: 'the Oblivion Caverns', classes: Object.freeze(['passage', 'chamber', 'shaft']), reverb: 'cave', light: Object.freeze([1.0, 0.45, 0.12]), engine: 'sluice', sign: 'Fire falls across the passage. Run between the burnings.' }),
  stacks: Object.freeze({ band: 0, name: 'the Fallen Stacks', classes: Object.freeze(['passage', 'chamber']), reverb: 'stoneroom', light: Object.freeze([1.0, 0.82, 0.5]), engine: 'shelf', sign: 'The shelves topple one after another. Run the gap between the falls.' }),
  colonnade: Object.freeze({ band: 0, name: 'the Broken Colonnade', classes: Object.freeze(['passage']), reverb: 'quarry', light: Object.freeze([1.0, 0.85, 0.6]), engine: null, sign: 'The drums roll along the course. Ride them.' }),
  ossuary: Object.freeze({ band: 1, name: 'the Ossuary', classes: Object.freeze(['passage', 'chamber']), reverb: 'stoneroom', light: Object.freeze([0.6, 0.75, 1.0]), engine: 'soulbell', sign: 'The bone bridges crumble underfoot. Soul-wisps drain anyone who stands still.' }),
  mist: Object.freeze({ band: 1, name: 'the Mist Stair', classes: Object.freeze(['shaft', 'passage']), reverb: 'cave', light: Object.freeze([0.7, 0.8, 0.95]), engine: null, sign: 'The mist rises. Your footing never hides.' }),
  gloam: Object.freeze({ band: 2, name: 'the Gloam Thicket', classes: Object.freeze(['passage', 'chamber', 'shaft']), reverb: 'quarry', light: Object.freeze([0.62, 0.7, 1.0]), engine: 'mirror', sign: 'The branches hold only under the moon. Follow the light.' }),
  eclipse: Object.freeze({ band: 2, name: 'the Eclipse Vault', classes: Object.freeze(['chamber']), reverb: 'stoneroom', light: Object.freeze([0.55, 0.6, 1.0]), engine: 'mirror', sign: 'The Eclipse comes. Stand in the moonlight.' }),
  forge: Object.freeze({ band: 3, name: 'the Forge Gut', classes: Object.freeze(['passage', 'chamber', 'shaft']), reverb: 'cave', light: Object.freeze([1.0, 0.5, 0.15]), engine: 'hammer', sign: 'The hammers fall where they are told. The belts carry you.' }),
  clanpit: Object.freeze({ band: 3, name: 'the Clan Pit', classes: Object.freeze(['chamber']), reverb: 'quarry', light: Object.freeze([1.0, 0.55, 0.2]), engine: null, sign: 'The Honor Horn calls one of you. Answer alone.' }),
  deep: Object.freeze({ band: 3, name: 'the Oblivion Caverns, deep', classes: Object.freeze(['passage', 'chamber', 'shaft']), reverb: 'cave', light: Object.freeze([1.0, 0.4, 0.1]), engine: 'sluice', sign: 'The magma tide rises. Take the high floors.' }),
});
export const EG_PASSAGE_KITS = Object.freeze([Object.freeze(['caverns', 'stacks', 'colonnade']), Object.freeze(['ossuary', 'mist']), Object.freeze(['gloam']), Object.freeze(['forge', 'deep'])]);
export const EG_CHAMBER_KITS = Object.freeze([Object.freeze(['caverns', 'stacks']), Object.freeze(['ossuary']), Object.freeze(['gloam', 'eclipse']), Object.freeze(['forge', 'clanpit', 'deep'])]);
export const EG_SET_PIECES = Object.freeze(['tube', 'sinking', 'moonpath', 'forgeline']);
export const EG_SET_PIECE_NAMES = Object.freeze({ tube: 'the Collapsing Tube', sinking: 'the Sinking Stair', moonpath: 'the Moon Path', forgeline: 'the Forge Line' });
export const EG_FRAG_PIECES = Object.freeze({
  caverns: Object.freeze(['ledge']), stacks: Object.freeze(['ledge']), colonnade: Object.freeze(['still', 'drum']), ossuary: Object.freeze(['bone']), mist: Object.freeze(['ledge']),
  gloam: Object.freeze(['moon']), forge: Object.freeze(['rail', 'slag']), deep: Object.freeze(['ledge']), sinking: Object.freeze(['sink']), moonpath: Object.freeze(['moon']), forgeline: Object.freeze(['rail']),
});
export const EG_PLAYS = Object.freeze(['balcony', 'arch', 'surge', 'engine']);
export const EG_BALCONY_OUT_CM = 250;
export const EG_BALCONY_R_CM = 450;

export const EG_HAZARDS = Object.freeze({
  fall: Object.freeze({ tell: 1000, live: 2000, period: 5000, pct: 0.15, el: 'fire', aim: 'trav', name: 'Fire Fall' }),
  surge: Object.freeze({ tell: 1000, live: 1000, period: 8000, pct: 0.2, el: 'fire', aim: 'fight', name: 'Magma Surge' }),
  basalt: Object.freeze({ tell: 1200, live: 300, period: 7000, pct: 0.2, el: null, aim: 'fight', name: 'Falling Basalt' }),
  cascade: Object.freeze({ tell: 1200, live: 400, period: 0, every: 1500, rest: 4000, pct: 0.2, el: null, aim: 'fight', name: 'The Cascade' }),
  wisp: Object.freeze({ tell: 0, live: 4000, period: 0, pct: 0.03, el: null, aim: 'fight', name: 'Soul-Wisp', r: 3, brk: 6 }),
  mist: Object.freeze({ tell: 1000, live: 3000, period: 12000, pct: 0, el: null, aim: 'sight', name: 'Mist Surge' }),
  hammer: Object.freeze({ tell: 1400, live: 300, period: 6000, pct: 0.2, el: null, aim: 'fight', name: 'Hammer Drop' }),
  slag: Object.freeze({ tell: EG_SLAG_TELL_S * 1000, live: EG_SLAG_MOLTEN_S * 1000, period: EG_SLAG_CYCLE_S * 1000, crust: EG_SLAG_CRUST_S * 1000, pct: 0.2, el: 'fire', aim: 'fight', name: 'Slag Spill' }),
  tide: Object.freeze({ tell: 5000, live: 15000, period: 60000, pct: 0.1, el: 'fire', aim: 'fight', name: 'Magma Tide' }),
  eclipse: Object.freeze({ tell: 6000, live: 500, period: 40000, pct: 0.3, el: 'shock', aim: 'check', name: 'The Eclipse', r: 3, mps: 1.5 }),
  hammerline: Object.freeze({ tell: EG_HAMMER_LINE.tell, live: EG_HAMMER_LINE.live, period: EG_HAMMER_LINE.period, pct: 0.2, el: null, aim: 'trav', name: 'Forge Hammer' }),
});
export const EG_ECLIPSE_RING_M = 9;
export const EG_ECLIPSE_REACH_CM = 2000;
export const egEclipseHolds = (D, ring = EG_ECLIPSE_RING_M * 100) => {
  const reach = EG_ECLIPSE_REACH_CM + EG_HAZARDS.eclipse.r * 100;
  return D * D + ring * ring - D * ring <= reach * reach;
};
export const EG_TUBE_MPS = 4.0;
export const EG_TUBE_LEN_CM = Object.freeze([6000, 8000]);
export const EG_TUBE_START_MS = 18_000;
export const EG_NICHE_HEAL = 0.15;
export const EG_ENGINE_REACH_M = 2;
export const EG_ENGINE_CD_MS = 30_000;
export const EG_ENGINE_PCT = 0.2;
export const EG_ENGINE_TELL_MS = 1500;
export const EG_ENGINES = Object.freeze({
  sluice: Object.freeze({ name: 'the Sluice', what: 'floods a channel for 6 s, and lesser foes caught in it lose 40% of their health', sh: 'lane', pct: 0.4, flood: 6000 }),
  shelf: Object.freeze({ name: 'the Shelf', what: 'topples once onto the lesser foes', sh: 'lane', pct: 0.5, once: true }),
  soulbell: Object.freeze({ name: 'the Soul-Bell', what: 'stuns Wraiths and Binders for 4 s', sh: 'disc', pct: 0, stun: 4000 }),
  mirror: Object.freeze({ name: 'the Moon-Mirror', what: 'lights a branch for 6 s and blinds the Divers for 4 s', sh: 'disc', pct: 0, stun: 4000, lit: 6000 }),
  hammer: Object.freeze({ name: 'the Drop-Hammer', what: 'crushes lesser foes within 3 m, and stuns the lord once each phase', sh: 'disc', pct: 0.5, lordStun: 2000 }),
});
export const EG_SLAG_LAW = 5;
// Equal to EG_BROKEN_LAW in src/net/eliteGates/egAscent.js.
export const EG_FRAG_BROKEN_LAW = 10;
export const EG_SLAG_STEP = Object.freeze({ w: 400, d: 300 });
export const EG_SLAG_LANE_CM = 205;
export const EG_SLAG_LIP_CM = 150;
export const EG_SHAFT_KITS = Object.freeze([Object.freeze(['caverns']), Object.freeze(['mist']), Object.freeze(['gloam']), Object.freeze(['forge', 'deep'])]);
export const EG_SHAFT_NAMES = Object.freeze({ gloam: 'the Hollow Trunk', forge: 'the Slag Chute' });
export const EG_SHAFT_PIECES = Object.freeze({
  caverns: Object.freeze(['ledge', 'drop']), mist: Object.freeze(['ledge', 'drop']), gloam: Object.freeze(['moon', 'drop']), forge: Object.freeze(['ledge', 'drop', 'slag']), deep: Object.freeze(['ledge', 'drop']),
});
export const EG_SHAFT_RIM_CM = 300;
export const EG_SHAFT_FOOT_CM = 300;
export const EG_SHAFT_FLIGHT_CM = 90;
export const EG_SHAFT_DROP_CM = Object.freeze([300, 450]);
export const EG_SHAFT_HEIGHT_CM = 650;
const slagLanes = (x, zS, zE, y, phase) => Array.from({ length: EG_SLAG_SPOUTS }, (_, k) => {
  const lx = x + (k === 0 ? -EG_SLAG_LANE_CM : EG_SLAG_LANE_CM);
  return { kind: 'slag', sh: [lx, zS, lx, zE + EG_SLAG_LIP_CM], w: EG_SLAG_STEP.w, y, phase: phase + (k * EG_SLAG_CYCLE_S * 1000) / EG_SLAG_SPOUTS, period: 0 };
});
const slagItem = (gap, phase) => ({ k: 'slag', gap, x: 0, dy: 0, amp: EG_SLAG_LANE_CM, period: EG_SLAG_CYCLE_S * 1000, phase });
export const EG_MIRROR_REACH_M = 30;
export const EG_MIRROR_LIT_R = 1.8;
export const EG_ALCOVE_REACH_M = 2;
export const EG_ALCOVE_HOLDS = Object.freeze(['lumen', 'shard', 'page']);
export const EG_ALCOVE_LUMEN = 40;
export const EG_VIGNETTES = Object.freeze({
  caverns: Object.freeze(['barricade', 'staves']), stacks: Object.freeze(['barricade', 'shelf']), colonnade: Object.freeze(['staves', 'shrine']),
  ossuary: Object.freeze(['shrine', 'barricade']), mist: Object.freeze(['staves']), gloam: Object.freeze(['shrine', 'staves']), eclipse: Object.freeze(['shrine']),
  forge: Object.freeze(['rack', 'barricade']), clanpit: Object.freeze(['shrine', 'rack']), deep: Object.freeze(['barricade', 'rack']),
});

const between = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pick = (r, a) => a[Math.floor(r() * a.length)];
const isqrt = (n) => { const m = Math.trunc(n); if (!(m > 0)) return 0; let q = m, r = Math.trunc((q + 1) / 2); while (r < q) { q = r; r = Math.trunc((q + Math.trunc(m / q)) / 2); } return q; };
const wrapT = (t, p) => ((t % p) + p) % p;

/**
 * @param {string} kit
 * @param {() => number} r
 * @param {{ c?: number, deep?: number, law?: number }} [o]
 */
export function egFragPassage(kit, r, o = {}) {
  const F = EG_FRAGS[kit] ?? EG_FRAGS.caverns, H = EG_HAZARDS;
  /** @type {any[]} */
  const course = [], hazards = [], alcoves = [], vignettes = [], lights = [];
  const anchors = { lurker: [], caster: [], niche: [] };
  let halfW = 300, height = 520, len = 2800, chasm = 1000, yB = 0, open = 0;
  const lava = 'lava', lamp = 'band';
  const env = (n, d, lo = EG_GAP_MIN_CM, hi = EG_GAP_MAX_CM) => { if ((o.law ?? 0) >= EG_FRAG_BROKEN_LAW) chasm = n * d + (n + 1) * between(r, lo, hi); };
  const across = (k, n, d, extra = /** @type {(q: number, g: number) => any} */ ((q, g) => ({}))) => {
    const g = Math.floor((chasm - n * d) / (n + 1));
    for (let q = 0; q < n; q++) course.push({ k, gap: g, x: 0, dy: 0, ...extra(q, g) });
    return g;
  };
  if (kit === 'stacks') {
    halfW = 350; height = 600; chasm = 1000;
    env(3, 200);
    across('ledge', 3, 200, (q) => ({ x: (q % 2 === 0 ? -1 : 1) * 80 }));
    const zA0 = Math.floor((len - chasm) / 2);
    hazards.push({ kind: 'cascade', lanes: [[-halfW, 250, halfW, 250], [-halfW, zA0 - 250, halfW, zA0 - 250]].map((q) => [...q]), w: 400, y: 0, phase: between(r, 0, 29) * 100 });
    hazards.push({ kind: 'cascade', lanes: [[-halfW, zA0 + chasm + 250, halfW, zA0 + chasm + 250], [-halfW, len - 250, halfW, len - 250]].map((q) => [...q]), w: 400, y: 0, phase: between(r, 0, 29) * 100 });
    lights.push([0, 300, 400, lamp], [0, 300, len - 400, lamp]);
  } else if (kit === 'colonnade') {
    halfW = 250; height = 0; open = 1; chasm = 1400;
    const g = 320, amp = 150, period = Math.trunc((4 * amp * 1000) / (EG_DRUM_MPS * 100));
    course.push({ k: 'still', gap: 260, x: 0, dy: 0 });
    course.push({ k: 'drum', gap: g, x: 0, dy: 0, amp: Math.min(amp, g - 40), period, phase: between(r, 0, 9) * 100 });
    course.push({ k: 'drum', gap: g, x: 0, dy: 0, amp: Math.min(amp, g - 40), period, phase: between(r, 0, 9) * 100 + 1500 });
    chasm = 260 + 260 + 2 * (g + 300) + 260;
    lights.push([0, 250, 300, lamp], [0, 250, len - 300, lamp]);
  } else if (kit === 'ossuary') {
    halfW = 300; height = 560; chasm = 1000;
    env(3, 260);
    across('bone', 3, 260);
    const zA0 = Math.floor((len - chasm) / 2);
    hazards.push({ kind: 'wisp', path: [0, Math.floor(zA0 / 2), halfW - 100, Math.floor(zA0 / 2) - 150], y: 120, period: 9000, phase: between(r, 0, 89) * 100 });
    hazards.push({ kind: 'wisp', path: [0, zA0 + chasm + Math.floor((len - zA0 - chasm) / 2), halfW - 100, 150], y: 120, period: 11000, phase: between(r, 0, 109) * 100 });
    lights.push([0, 260, 300, lamp], [0, 260, len - 300, lamp]);
  } else if (kit === 'mist') {
    halfW = 300; height = 700; chasm = 1200;
    env(4, 200, EG_GAP_MIN_CM, EG_GAP_MIN_CM);
    let y = 0;
    const g = Math.floor((chasm - 4 * 200) / 5);
    for (let q = 0; q < 4; q++) { y -= 90; course.push({ k: 'ledge', gap: g, x: (q % 2 === 0 ? -1 : 1) * 70, dy: -90 }); }
    yB = y;
    hazards.push({ kind: 'mist', y: yB - 300, phase: between(r, 0, 119) * 100 });
    lights.push([0, 300, 300, lamp], [0, 300 + yB, len - 300, lamp]);
  } else if (kit === 'gloam') {
    halfW = 350; height = 650; chasm = 1300;
    const n = 4, d = 220, g = Math.floor((chasm - n * d) / (n + 1));
    const zA0 = Math.floor((len - chasm) / 2), period = EG_MOON_EVERY_S * 1000, phase = between(r, 0, period / 100 - 1) * 100;
    for (let q = 0; q < n; q++) course.push({ k: 'moon', gap: g, x: (q % 2 === 0 ? -1 : 1) * 60, dy: 0, amp: 0, period, phase, beat: zA0 });
    lights.push([0, 400, zA0 + Math.floor(chasm / 2), 'moon']);
  } else if (kit === 'forge') {
    const slag = (o.law ?? Infinity) >= EG_SLAG_LAW;
    halfW = slag ? 420 : 350; height = 650; chasm = 1300; len = slag ? len + EG_SLAG_STEP.d : len;
    const g = 320;
    if ((o.law ?? 0) >= EG_FRAG_BROKEN_LAW) { const P = between(r, 60, 80) * 100, ph = between(r, 0, 9) * 100; for (let q = 0; q < 2; q++) course.push({ k: 'rail', gap: g, x: 0, dy: 0, amp: 200, period: P, phase: ph }); }
    else {
      course.push({ k: 'rail', gap: g, x: 0, dy: 0, amp: 200, period: between(r, 60, 80) * 100, phase: between(r, 0, 9) * 100 });
      course.push({ k: 'rail', gap: g, x: 0, dy: 0, amp: 200, period: between(r, 60, 80) * 100, phase: between(r, 0, 9) * 100 + 2000 });
    }
    chasm = 3 * g + 2 * 300;
    if (slag) {
      const ph = between(r, 0, 199) * 100;
      course.push(slagItem(g, ph));
      chasm += EG_SLAG_STEP.d;
      const zE = Math.floor((len - chasm) / 2) + chasm;
      hazards.push(...slagLanes(0, zE - EG_SLAG_STEP.d, zE, 0, ph));
    }
    const zA0 = Math.floor((len - chasm) / 2);
    hazards.push({ kind: 'hammer', spots: [[-100, 300], [150, 650], [-50, zA0 - 250]], r: 300, y: 0, phase: between(r, 0, 59) * 100 });
    hazards.push({ kind: 'hammer', spots: [[100, zA0 + chasm + 300], [-150, len - 650], [50, len - 300]], r: 300, y: 0, phase: between(r, 0, 59) * 100 });
    lights.push([0, 200, 300, lava], [0, 200, len - 300, lava]);
  } else if (kit === 'deep') {
    halfW = 400; height = 600; chasm = 1000;
    env(3, 200);
    across('ledge', 3, 200, (q) => ({ x: (q % 2 === 0 ? -1 : 1) * 90 }));
    const zA0 = Math.floor((len - chasm) / 2);
    hazards.push({ kind: 'fall', sh: [-halfW, zA0 - 120, halfW, zA0 - 120], w: 120, y: 0, phase: between(r, 0, 49) * 100 });
    hazards.push({ kind: 'fall', sh: [-halfW, zA0 + chasm + 120, halfW, zA0 + chasm + 120], w: 120, y: 0, phase: between(r, 0, 49) * 100 });
    hazards.push({ kind: 'surge', sh: [-200, 150, -200, zA0 - 300], w: 400, y: 0, phase: between(r, 0, 79) * 100 });
    hazards.push({ kind: 'surge', sh: [200, zA0 + chasm + 300, 200, len - 150], w: 400, y: 0, phase: between(r, 0, 79) * 100 });
    lights.push([0, 160, 300, lava], [0, 160, zA0 - 120, lava], [0, 160, len - 300, lava]);
  } else {
    env(3, 200);
    const zA0 = Math.floor((len - chasm) / 2);
    across('ledge', 3, 200, (q) => ({ x: (q % 2 === 0 ? -1 : 1) * 60 }));
    hazards.push({ kind: 'fall', sh: [-halfW, zA0 - 120, halfW, zA0 - 120], w: 120, y: 0, phase: between(r, 0, 49) * 100 });
    hazards.push({ kind: 'surge', sh: [-100, zA0 + chasm + 150, -100, len - 150], w: 400, y: 0, phase: between(r, 0, 79) * 100 });
    hazards.push({ kind: 'basalt', spots: [[100, 300], [-100, 650]], r: 250, y: 0, phase: between(r, 0, 69) * 100 });
    lights.push([0, 160, 300, lava], [0, 160, zA0 - 120, lava], [0, 160, len - 300, lava]);
  }
  const zA = Math.floor((len - chasm) / 2), zB = zA + chasm;
  anchors.lurker.push([halfW - 80, Math.floor(zA / 2)], [-(halfW - 80), zB + Math.floor((len - zB) / 2)]);
  const nAlc = (o.deep ?? 0) > 0 ? between(r, 0, 2) : between(r, 0, 1);
  if (!open) for (let q = 0; q < nAlc; q++) {
    const side = q % 2 === 0 ? 1 : -1, z = q === 0 ? Math.floor(zA / 2) + 100 : zB + Math.floor((len - zB) / 2) - 100;
    alcoves.push({ seal: 'seam', side, x: side * (halfW + 120), z, y: q === 0 ? 0 : yB, holds: pick(r, EG_ALCOVE_HOLDS) });
  }
  const vs = EG_VIGNETTES[kit] ?? EG_VIGNETTES.caverns;
  for (let q = 0, n = between(r, 1, 2); q < n; q++) vignettes.push({ t: vs[q % vs.length], x: (q % 2 === 0 ? -1 : 1) * (halfW - 90), z: q === 0 ? 200 : len - 200, y: q === 0 ? 0 : yB, yaw: q % 2 === 0 ? 90 : 270 });
  return { kit, cls: 'passage', name: F.name, halfW, height, len, zA, zB, yB, open, course, hazards, anchors, alcoves, vignettes, lights, reverb: F.reverb, engine: null };
}

/**
 * @param {string} kit
 * @param {() => number} r
 */
export function egFragShaft(kit, r) {
  const F = EG_FRAGS[kit] ?? EG_FRAGS.caverns, moon = kit === 'gloam';
  /** @type {any[]} */
  const course = [], hazards = [], lights = [];
  const halfW = kit === 'forge' ? 420 : kit === 'deep' ? 450 : 400, zA = EG_SHAFT_RIM_CM, n = kit === 'forge' ? 3 : between(r, 3, 4);
  const period = EG_MOON_EVERY_S * 1000, mph = moon ? between(r, 0, period / 100 - 1) * 100 : 0;
  let y = 0, run = 0;
  for (let q = 0; q < n; q++) {
    const side = q % 2 === 0 ? -1 : 1;
    y -= EG_SHAFT_FLIGHT_CM;
    if (moon) { const gap = between(r, 180, 240); course.push({ k: 'moon', gap, x: side * 60, dy: -EG_SHAFT_FLIGHT_CM, amp: 0, period, phase: mph, beat: zA }); run += gap + 220; }
    else { const gap = between(r, 240, 280); course.push({ k: 'ledge', gap, x: side * between(r, 7, 10) * 10, dy: -EG_SHAFT_FLIGHT_CM }); run += gap + 200; }
  }
  const fall = between(r, EG_SHAFT_DROP_CM[0] / 10, EG_SHAFT_DROP_CM[1] / 10) * 10, dg = between(r, 240, 280);
  y -= fall;
  course.push({ k: 'drop', gap: dg, x: 0, dy: -fall });
  run += dg + 600;
  if (kit === 'forge') {
    const ph = between(r, 0, 199) * 100, sg = between(r, 240, 280);
    course.push(slagItem(sg, ph));
    run += sg + EG_SLAG_STEP.d;
    hazards.push(...slagLanes(0, zA + run - EG_SLAG_STEP.d, zA + run, y, ph));
  }
  const zB = zA + run, len = zB + EG_SHAFT_FOOT_CM, yB = y;
  if (kit === 'caverns' || kit === 'deep') hazards.push({ kind: 'fall', sh: [-halfW, zA - 120, halfW, zA - 120], w: 120, y: 0, phase: between(r, 0, 49) * 100 });
  else if (kit === 'mist') hazards.push({ kind: 'mist', y: yB - 300, phase: between(r, 0, 119) * 100 });
  const glow = moon ? 'moon' : kit === 'mist' ? 'band' : 'lava';
  lights.push([0, 300, Math.floor(zA / 2), glow], [0, yB + 300, zB + Math.floor(EG_SHAFT_FOOT_CM / 2), glow]);
  return { kit, cls: 'shaft', name: EG_SHAFT_NAMES[kit] ?? F.name, halfW, height: EG_SHAFT_HEIGHT_CM, len, zA, zB, yB, open: 0, course, hazards, anchors: {}, alcoves: [], vignettes: [], lights, reverb: F.reverb, engine: null };
}

/**
 * @param {string} kind
 * @param {() => number} r
 * @param {{ short?: boolean, law?: number }} [o]
 */
export function egSetPiece(kind, r, o = {}) {
  /** @type {any[]} */
  const course = [], hazards = [];
  if (kind === 'tube') {
    const len = between(r, EG_TUBE_LEN_CM[0] / 100, (o.short ? EG_TUBE_LEN_CM[0] : EG_TUBE_LEN_CM[1]) / 100) * 100;
    return { kind, name: EG_SET_PIECE_NAMES.tube, len, course, hazards, open: 0, halfW: 300, height: 520, yB: 0, tube: { start: EG_TUBE_START_MS, mps: EG_TUBE_MPS } };
  }
  if (kind === 'sinking') {
    let y = 0;
    for (let q = 0; q < 6; q++) { y -= 60; course.push({ k: 'sink', gap: between(r, 240, 280), x: (q % 2 === 0 ? -1 : 1) * 40, dy: -60 }); }
    hazards.push({ kind: 'mist', y: y - 300, phase: between(r, 0, 119) * 100 });
    return { kind, name: EG_SET_PIECE_NAMES.sinking, len: 0, course, hazards, open: 1, halfW: 0, height: 0, yB: y, tube: null };
  }
  if (kind === 'moonpath') {
    const n = 6, period = EG_MOON_EVERY_S * 1000, phase = between(r, 0, period / 100 - 1) * 100;
    for (let q = 0; q < n; q++) course.push({ k: 'moon', gap: between(r, 140, 200), x: (q % 2 === 0 ? -1 : 1) * 50, dy: 0, amp: 0, period, phase, beatRel: 0 });
    return { kind, name: EG_SET_PIECE_NAMES.moonpath, len: 0, course, hazards, open: 1, halfW: 0, height: 0, yB: 0, tube: null };
  }
  const g = (o.law ?? 0) >= EG_SOLVE_LAW ? EG_GAP_MIN_CM : 320;
  if ((o.law ?? 0) >= EG_FRAG_BROKEN_LAW) { const P = between(r, 60, 80) * 100, ph = between(r, 0, 9) * 100; for (let q = 0; q < 3; q++) course.push({ k: 'rail', gap: g, x: 0, dy: 0, amp: 200, period: P, phase: ph, hammer: 1 }); }
  else for (let q = 0; q < 3; q++) course.push({ k: 'rail', gap: g, x: 0, dy: 0, amp: 200, period: between(r, 60, 80) * 100, phase: q * 2000 + between(r, 0, 9) * 100, hammer: 1 });
  return { kind: 'forgeline', name: EG_SET_PIECE_NAMES.forgeline, len: 0, course, hazards, open: 1, halfW: 0, height: 0, yB: 0, tube: null };
}

/**
 * @param {string} kit
 * @param {() => number} r
 * @param {number} R
 * @param {{ play?: string, law?: number }} [o]
 */
export function egFragChamber(kit, r, R, o = {}) {
  const F = EG_FRAGS[kit] ?? EG_FRAGS.caverns;
  /** @type {any[]} */
  const hazards = [], floors = [], ramps = [], alcoves = [], vignettes = [], lights = [];
  const anchors = { caster: [], lurker: [], rift: [] };
  let play = o.play ?? pick(r, kit === 'stacks' ? ['balcony'] : kit === 'deep' ? ['balcony'] : EG_PLAYS);
  if (kit === 'deep') play = 'balcony';
  if (kit === 'eclipse' && play === 'balcony' && (o.law ?? 0) >= EG_SOLVE_LAW && !egEclipseHolds(R + EG_BALCONY_OUT_CM + EG_BALCONY_R_CM)) play = 'arch';
  let arch = null, engine = null;
  const BEAR = [[[10000, 0]], [[10000, 0], [-10000, 0]], [[10000, 0], [-5000, -8660], [-5000, 8660]]];
  const L10 = (o.law ?? 0) >= EG_FRAG_BROKEN_LAW;
  const balconies = (n, up) => {
    for (const [sn, cs] of BEAR[n - 1]) {
      const at = (rr) => [Math.trunc((rr * sn) / 10000), Math.trunc((rr * cs) / 10000)];
      const [bx, bz] = at(R + EG_BALCONY_OUT_CM), br = EG_BALCONY_R_CM;
      floors.push({ x: bx, z: bz, r: br, y: up, fight: 1 });
      const [x0, z0] = at(L10 ? R - 950 : R - 750), [x1, z1] = at(R - 200);
      ramps.push({ ax: x0, az: z0, bx: x1, bz: z1, hw: 150, y0: 0, y1: up });
      anchors.caster.push([bx, bz]);
    }
  };
  if (play === 'balcony') balconies(kit === 'stacks' ? 2 : kit === 'deep' ? 3 : 1, kit === 'deep' ? (L10 ? 400 : 250) : between(r, L10 ? 40 : 30, L10 ? 45 : 40) * 10);
  else if (play === 'arch') arch = { z: 0, w: 600, h: 650 };
  else if (play === 'surge') {
    for (let k = 0; k < 3; k++) hazards.push({ kind: 'surge', sh: [-R, Math.floor(((k - 1) * R * 2) / 3), R, Math.floor(((k - 1) * R * 2) / 3)], w: 400, y: 0, phase: k * 6000, period: 20000 });
  } else if (F.engine) engine = { kind: F.engine, x: 0, z: Math.floor(R / 2) };
  else play = 'arch', arch = { z: 0, w: 600, h: 650 };
  if (kit === 'caverns') hazards.push({ kind: 'basalt', spots: [[Math.floor(R / 3), Math.floor(R / 3)], [-Math.floor(R / 3), -Math.floor(R / 4)], [0, -Math.floor(R / 2)]], r: 250, y: 0, phase: between(r, 0, 69) * 100 });
  else if (kit === 'ossuary') hazards.push({ kind: 'wisp', path: [0, 0, R - 300, R - 300], y: 120, period: 14000, phase: between(r, 0, 139) * 100 });
  else if (kit === 'forge') hazards.push({ kind: 'hammer', spots: [[Math.floor(R / 2), 0], [-Math.floor(R / 2), Math.floor(R / 3)], [0, -Math.floor(R / 2)]], r: 300, y: 0, phase: between(r, 0, 59) * 100 });
  else if (kit === 'eclipse') hazards.push({ kind: 'eclipse', ring: EG_ECLIPSE_RING_M * 100, y: 0, phase: between(r, 0, 399) * 100 });
  else if (kit === 'deep') hazards.push({ kind: 'tide', r: R, y: 0, phase: between(r, 0, 599) * 100 });
  else if (kit === 'stacks') engine ??= { kind: 'shelf', x: 0, z: -Math.floor(R / 2) };
  else if (kit === 'gloam') engine ??= { kind: 'mirror', x: 0, z: -Math.floor(R / 2) };
  for (const [sn, cs] of [[8660, 5000], [0, -10000], [-8660, 5000]]) anchors.lurker.push([Math.trunc(((R - 150) * sn) / 10000), Math.trunc(((R - 150) * cs) / 10000)]);
  if (between(r, 0, 1)) { const side = between(r, 0, 1) ? 1 : -1, z = -Math.floor(R / 3); alcoves.push({ seal: 'seam', side, x: side * (L10 ? isqrt(R * R - z * z) + 120 : R + 280), z, y: 0, holds: pick(r, EG_ALCOVE_HOLDS) }); }
  const vs = EG_VIGNETTES[kit] ?? EG_VIGNETTES.caverns;
  vignettes.push({ t: vs[0], x: -Math.floor(R * 0.7), z: Math.floor(R * 0.55), y: 0, yaw: 135 });
  lights.push([0, 500, 0, kit === 'eclipse' || kit === 'gloam' ? 'moon' : kit === 'caverns' || kit === 'forge' || kit === 'deep' || kit === 'clanpit' ? 'lava' : 'band']);
  return { kit, cls: 'chamber', name: F.name, play, hazards, floors, ramps, arch, engine, anchors, alcoves, vignettes, lights, reverb: F.reverb, horn: kit === 'clanpit' ? 1 : 0 };
}

export function egSetPieceOf(c, kind, band, tubeC = 3) {
  if (kind === 'brink' && band >= 1) return EG_SET_PIECES[band];
  if (band === 0 && c === tubeC && kind === 'span') return 'tube';
  return null;
}

const laneSh = (q, w) => shLane(q[0], q[1], q[2], q[3], w);
/**
 * @param {any} hz
 * @param {number} t
 * @returns {{ sh: any[], st: 'tell'|'live', k: number, key: string, pct: number, el: string|null, aim: string }[]}
 */
export function egHazardParts(hz, t) {
  const L = EG_HAZARDS[hz.kind];
  if (!L) return [];
  const out = [], ms = t * 1000, ph = (hz.phase ?? 0) * 1000;
  const cyc = (period, tell, live) => {
    const u = wrapT(ms + ph, period), n = Math.floor((ms + ph) / period);
    if (u >= period - live) return { st: 'live', k: 1, n, u };
    if (u >= period - live - tell) return { st: 'tell', k: (u - (period - live - tell)) / tell, n, u };
    return null;
  };
  const part = (sh, c, key) => out.push({ sh, st: c.st, k: c.k, key, pct: L.pct, el: L.el, aim: L.aim });
  const period = (hz.period ?? 0) > 0 ? hz.period * 1000 : L.period;
  if (hz.kind === 'cascade') {
    const lanes = hz.lanes ?? [], P = lanes.length * L.every + L.rest, u = wrapT(ms + ph, P), n = Math.floor((ms + ph) / P);
    for (let j = 0; j < lanes.length; j++) {
      const s0 = j * L.every;
      if (u >= s0 && u < s0 + L.tell) part(laneSh(lanes[j], hz.w), { st: 'tell', k: (u - s0) / L.tell }, `${hz.i}:${j}:${n}`);
      else if (u >= s0 + L.tell && u < s0 + L.tell + L.live) part(laneSh(lanes[j], hz.w), { st: 'live', k: 1 }, `${hz.i}:${j}:${n}`);
    }
    return out;
  }
  if (hz.kind === 'wisp') {
    const p = egWispAt(hz, t);
    out.push({ sh: shDisc(p[0], p[1], L.r), st: 'live', k: 1, key: `${hz.i}`, pct: L.pct, el: L.el, aim: L.aim });
    return out;
  }
  if (hz.kind === 'eclipse') {
    const c = cyc(period, L.tell, L.live);
    if (c) { const hv = egEclipseShafts(hz, t); part(['h', ...hv.flatMap((q) => [q[0], q[1], L.r])], c, `${hz.i}:${c.n}`); }
    return out;
  }
  if (hz.kind === 'tide') {
    const c = cyc(period, L.tell, L.live);
    if (c) part(shDisc(hz.x, hz.z, hz.r), c, c.st === 'live' ? `${hz.i}:${c.n}:${Math.floor((c.u - (period - L.live)) / 1000)}` : `${hz.i}:${c.n}`);
    return out;
  }
  if (hz.kind === 'slag') {
    const u = wrapT(ms + ph, period), n = Math.floor((ms + ph) / period);
    if (u < L.tell) part(laneSh(hz.sh, hz.w), { st: 'tell', k: u / L.tell }, `${hz.i}:${n}`);
    else if (u < L.tell + L.live) part(laneSh(hz.sh, hz.w), { st: 'live', k: 1 }, `${hz.i}:${n}:${Math.floor((u - L.tell) / 1000)}`);
    return out;
  }
  const c = cyc(period, L.tell, L.live);
  if (!c) return out;
  if (hz.spots?.length) { const s = hz.spots[c.n % hz.spots.length]; part(shDisc(s[0], s[1], hz.r), c, `${hz.i}:${c.n}`); }
  else if (hz.sh) part(laneSh(hz.sh, hz.w), c, `${hz.i}:${c.n}`);
  return out;
}
export function egHazardBites(hz, part, x, y, z) {
  if (part.st !== 'live' || !(part.pct > 0)) return false;
  if (hz.kind !== 'eclipse' && Math.abs(y - (hz.y ?? 0)) > (hz.kind === 'fall' ? 2.5 : 1.5)) return false;
  return egInShape(part.sh, x, z);
}
export function egWispAt(hz, t) {
  const [cx, cz, ax, az] = hz.path, w = (2 * Math.PI * (t + (hz.phase ?? 0))) / (hz.period || 10);
  return [cx + ax * Math.sin(w), cz + az * Math.sin(2 * w)];
}
export function egEclipseShafts(hz, t) {
  const R = hz.ring ?? EG_ECLIPSE_RING_M, w = EG_HAZARDS.eclipse.mps / R;
  return [0, 1, 2].map((k) => [hz.x + R * Math.sin(t * w + (k * 2 * Math.PI) / 3), hz.z + R * Math.cos(t * w + (k * 2 * Math.PI) / 3)]);
}
export function egMistAt(hz, t) {
  const L = EG_HAZARDS.mist, u = wrapT(t * 1000 + (hz.phase ?? 0) * 1000, L.period);
  if (u < L.tell) return 3 * (u / L.tell);
  if (u < L.tell + L.live) return 3;
  if (u < 2 * L.tell + L.live) return 3 * (1 - (u - L.tell - L.live) / L.tell);
  return 0;
}
export function egTubeEdge(tube, sinceWakeMs) {
  if (!tube || sinceWakeMs < tube.start * 1000) return -Infinity;
  return tube.z0 + tube.mps * (sinceWakeMs / 1000 - tube.start);
}
export const egTubeFair = (tube) => !!tube && EG_SPAN_RUN_MPS >= EG_SET_MARGIN * tube.mps;

/** @param {any} hz */
export function egHazardLawful(hz) {
  const L = EG_HAZARDS[hz.kind], why = [];
  if (!L) return { ok: false, why: [`${hz.kind}: no such hazard`] };
  if (L.aim === 'fight' && hz.kind !== 'wisp' && hz.kind !== 'tide') {
    const shapes = hz.kind === 'cascade' ? (hz.lanes ?? []).map((q) => laneSh(q, hz.w)) : hz.spots?.length ? hz.spots.map((s) => shDisc(s[0], s[1], hz.r)) : hz.sh ? [laneSh(hz.sh, hz.w)] : [];
    for (const sh of shapes) {
      if (!egWidthOk(sh)) why.push(`${hz.kind}: narrower than 4 m`);
      if (L.tell < egWindupFloorMs(sh)) why.push(`${hz.kind}: told ${L.tell} ms under its floor ${egWindupFloorMs(sh)} ms`);
    }
  }
  return { ok: why.length === 0, why };
}

export const EG_FRAG_APART_CM = 200;
export const EG_FRAG_HEADROOM_CM = Object.freeze({ passage: 350, chamber: 600, shaft: 350, course: 450 });
export const EG_FRAG_SOCKET_TOL_CM = 10;
export const EG_FRAG_NODE_ON_CM = 50;
export const EG_FRAG_BUDGET = Object.freeze({ tris: 12000, collider: 3000, lights: 4, draws: 12 });
export const EG_FRAG_ANCHORS = Object.freeze(['rift', 'caster', 'lurker', 'niche', 'engine', 'hazard']);
export const EG_FRAG_LIGHTS = Object.freeze(['band', 'lava', 'moon']);
export const EG_FRAG_SEALS = Object.freeze(['seam', 'jump']);
export const EG_HAZARD_SHAPES = Object.freeze({ fall: 'sh', surge: 'sh', slag: 'sh', basalt: 'spots', hammer: 'spots', hammerline: 'spots', cascade: 'lanes', wisp: 'path', mist: 'level', tide: 'disc', eclipse: 'ring' });

export function egFragArea2(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a;
}
export function egFragInPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const ax = poly[j][0], az = poly[j][1], bx = poly[i][0], bz = poly[i][1];
    if ((bx - ax) * (z - az) - (bz - az) * (x - ax) === 0 && x >= Math.min(ax, bx) && x <= Math.max(ax, bx) && z >= Math.min(az, bz) && z <= Math.max(az, bz)) return true;
    if ((az > z) !== (bz > z) && x < ax + ((bx - ax) * (z - az)) / (bz - az)) inside = !inside;
  }
  return inside;
}
export function egFragCeilAt(rec, x, z, y) {
  let best = null;
  for (const c of rec.ceil ?? []) if (c.y > y && (best === null || c.y < best) && egFragInPoly(c.poly, x, z)) best = c.y;
  return best;
}
export const egFragApart = (a, b, margin = EG_FRAG_APART_CM) =>
  a[3] + margin <= b[0] || b[3] + margin <= a[0] || a[4] + margin <= b[1] || b[4] + margin <= a[1] || a[5] + margin <= b[2] || b[5] + margin <= a[2];
export const egFragBoxAt = (rec, x, y, z) => [rec.box[0] + x, rec.box[1] + y, rec.box[2] + z, rec.box[3] + x, rec.box[4] + y, rec.box[5] + z];
export function egFragSwept(c) {
  const ax = c.kind === 'drift' || c.kind === 'slag' ? c.amp : c.kind === 'pend' ? Math.round((EG_PEND_REACH + EG_PEND_HALF) * 100) : 0;
  const az = c.kind === 'rail' || c.kind === 'drum' ? c.amp : 0;
  return [c.x - c.w / 2 - ax, c.y - (c.kind === 'sink' ? EG_SINK_GONE_M * 100 : 0), c.z - c.d / 2 - az - (c.kind === 'pend' ? c.gap : 0), c.x + c.w / 2 + ax, c.y, c.z + c.d / 2 + az];
}
export function egFragHazardPlan(h) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const take = (x, z, r) => { box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], z - r); box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], z + r); };
  if (h.sh) { take(h.sh[0], h.sh[1], h.w / 2); take(h.sh[2], h.sh[3], h.w / 2); }
  for (const s of h.spots ?? []) take(s[0], s[1], h.r);
  for (const q of h.lanes ?? []) { take(q[0], q[1], h.w / 2); take(q[2], q[3], h.w / 2); }
  if (h.path) { take(h.path[0] - h.path[2], h.path[1] - h.path[3], 0); take(h.path[0] + h.path[2], h.path[1] + h.path[3], 0); }
  if (h.kind === 'tide') take(h.x, h.z, h.r);
  if (h.kind === 'eclipse') take(h.x, h.z, h.ring + EG_HAZARDS.eclipse.r * 100);
  return box[0] === Infinity ? null : box;
}
export function egFragSteps(rec, x0 = 0, y0 = 0, z0 = 0) {
  return (rec.course ?? []).map((c, i) => ({ i, kind: c.kind, span: 0, x: x0 + c.x / 100, y: y0 + c.y / 100, z: z0 + c.z / 100, w: c.w / 100, d: c.d / 100, amp: c.amp / 100, period: c.period / 1000, phase: c.phase / 1000,
    beat: c.kind === 'moon' ? z0 + c.beat / 100 : c.beat / 1000, gap: c.gap / 100, road: 0, kit: rec.kit, after: c.after / 100 }));
}
export function egFragHazards(rec, x0 = 0, y0 = 0, z0 = 0) {
  const at = (p) => [x0 + p[0] / 100, z0 + p[1] / 100];
  return (rec.hazards ?? []).map((h, i) => ({ kind: h.kind, i, x: x0 + h.x / 100, z: z0 + h.z / 100, y: y0 + h.y / 100, period: h.period / 1000, phase: h.phase / 1000, w: h.w / 100, r: h.r / 100, ring: h.ring / 100,
    sh: h.sh ? [...at([h.sh[0], h.sh[1]]), ...at([h.sh[2], h.sh[3]])] : null, spots: h.spots ? h.spots.map(at) : null,
    lanes: h.lanes ? h.lanes.map((q) => [...at([q[0], q[1]]), ...at([q[2], q[3]])]) : null, path: h.path ? [...at([h.path[0], h.path[1]]), h.path[2] / 100, h.path[3] / 100] : null }));
}

/**
 * @param {any} rec
 * @returns {string[]}
 */
export function egFragRecordFault(rec) {
  if (!rec || rec.v !== EG_FRAG_V) return [`not a fragment record of version ${EG_FRAG_V}`];
  /** @type {string[]} */
  const why = [];
  const whole = (v, at) => {
    if (typeof v === 'number') { if (!Number.isInteger(v)) why.push(`${at}: ${v} is not whole`); } else if (Array.isArray(v)) v.forEach((x, i) => whole(x, `${at}[${i}]`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) whole(x, `${at}.${k}`);
  };
  whole(rec, 'record');
  const F = EG_FRAGS[rec.kit];
  if (!F) why.push(`kit ${rec.kit}: no such fragment`);
  else {
    if (rec.band !== F.band) why.push(`band ${rec.band}: ${rec.kit} is band ${F.band}'s`);
    if (!F.classes.includes(rec.class)) why.push(`class ${rec.class}: ${rec.kit} is ${F.classes.join(', ')}`);
    if (rec.reverb !== F.reverb) why.push(`reverb ${rec.reverb}: ${rec.kit}'s is ${F.reverb}`);
  }
  if (!Array.isArray(rec.play) || rec.play.some((p) => !EG_PLAYS.includes(p))) why.push(`play ${JSON.stringify(rec.play)}: not among ${EG_PLAYS.join(', ')}`);
  else if (rec.class === 'chamber' && !rec.play.length) why.push('a chamber names its play (section 11.4 - never a disc with walls)');
  const B = rec.box;
  if (!Array.isArray(B) || B.length !== 6 || !(B[0] < B[3] && B[1] < B[4] && B[2] < B[5])) return [...why, 'box: not a volume'];
  const holds = (x, y, z, at) => { if (x < B[0] || x > B[3] || y < B[1] || y > B[4] || z < B[2] || z > B[5]) why.push(`${at} stands outside the fragment's box`); };
  const S = rec.sockets ?? {};
  if (!S.in || S.in.x !== 0 || S.in.y !== 0 || S.in.z !== 0 || S.in.yaw !== 180) why.push('sockets.in: the mouth stands at the origin facing -Z');
  if (B[2] < -EG_FRAG_SOCKET_TOL_CM) why.push(`the mouth is not the box's -Z face (the box runs ${-B[2]} cm behind it)`);
  if (!Array.isArray(S.out) || !S.out.length) why.push('sockets.out: no exit');
  for (const [k, o] of (S.out ?? []).entries()) {
    if (o.yaw !== 0) why.push(`sockets.out[${k}]: an exit faces +Z`);
    if (Math.abs(o.z - B[5]) > EG_FRAG_SOCKET_TOL_CM) why.push(`sockets.out[${k}]: not on the box's +Z face (${B[5] - o.z} cm short of it)`);
  }
  for (const [k, o] of [['in', S.in], ...(S.out ?? []).map((o, i) => [`out[${i}]`, o])]) {
    if (!o) continue;
    if (!(o.w > 0) || !(o.h >= EG_FRAG_HEADROOM_CM.passage)) why.push(`sockets.${k}: ${o.w} by ${o.h} cm - an opening at least ${EG_FRAG_HEADROOM_CM.passage} cm high (no fragment asks for a crouch)`);
    holds(o.x - o.w / 2, o.y, o.z, `sockets.${k}`); holds(o.x + o.w / 2, o.y + o.h, o.z, `sockets.${k}`);
  }
  const floors = rec.floors ?? [], ramps = rec.ramps ?? [];
  if (!floors.length) why.push('no floor');
  if (rec.class === 'chamber' && !floors.some((f) => f.fight)) why.push('a chamber with no fight floor');
  for (const [i, f] of floors.entries()) {
    if (!(f.poly?.length >= 3) || !(egFragArea2(f.poly) > 0)) why.push(`floors[${i}]: not a counter-clockwise polygon`);
    for (const p of f.poly ?? []) holds(p[0], f.y, p[1], `floors[${i}]`);
  }
  for (const [i, q] of ramps.entries()) {
    if (!(q.poly?.length >= 3) || !(egFragArea2(q.poly.map((p) => [p[0], p[2]])) > 0)) why.push(`ramps[${i}]: not a counter-clockwise polygon`);
    else if (!(q.y1 > q.y0) || Math.min(...q.poly.map((p) => p[1])) !== q.y0 || Math.max(...q.poly.map((p) => p[1])) !== q.y1) why.push(`ramps[${i}]: rises from ${q.y0} to ${q.y1} over corners that say otherwise`);
    for (const p of q.poly ?? []) holds(p[0], p[1], p[2], `ramps[${i}]`);
  }
  for (const [i, oe] of (rec.open ?? []).entries()) if (!floors[oe[0]] || !(oe[1] >= 0 && oe[1] < floors[oe[0]].poly.length)) why.push(`open[${i}]: floor ${oe[0]} has no edge ${oe[1]}`);
  for (const c of rec.ceil ?? []) { if (!(c.poly?.length >= 3) || !(egFragArea2(c.poly) > 0)) why.push('a ceiling is not a counter-clockwise polygon'); for (const p of c.poly ?? []) holds(p[0], c.y, p[1], 'a ceiling'); }
  const room = EG_FRAG_HEADROOM_CM[rec.class] ?? EG_FRAG_HEADROOM_CM.passage;
  for (const [i, f] of floors.entries()) {
    const n = f.poly?.length ?? 0, pts = [];
    for (let k = 0; k < n; k++) { const p = f.poly[k], q = f.poly[(k + 1) % n]; pts.push(p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); }
    const over = pts.map((p) => egFragCeilAt(rec, p[0], p[1], f.y)), under = over.filter((c) => c !== null);
    if (under.length && under.length < over.length) why.push(`floors[${i}] stands half under a ceiling - a floor is clamped to one ceiling or open to the sky`);
    else if (under.length && Math.min(...under) - f.y < room) why.push(`floors[${i}]: ${Math.min(...under) - f.y} cm of headroom where a ${rec.class} keeps ${room}`);
  }
  for (const [i, q] of ramps.entries()) for (const p of q.poly ?? []) {
    const c = egFragCeilAt(rec, p[0], p[2], p[1]);
    if (c !== null && c - p[1] < EG_FRAG_HEADROOM_CM.passage) { why.push(`ramps[${i}]: ${c - p[1]} cm of headroom at a corner, under ${EG_FRAG_HEADROOM_CM.passage}`); break; }
  }
  for (const [i, c] of (rec.course ?? []).entries()) {
    const s = egFragSwept(c), low = [[s[0], s[2]], [s[3], s[2]], [s[3], s[5]], [s[0], s[5]], [c.x, c.z]].map((p) => egFragCeilAt(rec, p[0], p[1], c.y)).filter((y) => y !== null);
    if (low.length && Math.min(...low) - c.y < EG_FRAG_HEADROOM_CM.course) why.push(`course[${i}] (${c.kind}): the ceiling ${Math.min(...low) - c.y} cm over its top - the clamp would cut a proven flight short (sections 10.5, 11.8)`);
  }
  const nodes = rec.graph?.nodes ?? [], edges = rec.graph?.edges ?? [];
  for (const [i, nd] of nodes.entries()) {
    const [x, y, z, r] = nd;
    if (!(r > 0)) why.push(`graph.nodes[${i}]: no reach`);
    const on = floors.some((f) => Math.abs(y - f.y) <= EG_FRAG_NODE_ON_CM && egFragInPoly(f.poly, x, z)) || ramps.some((q) => egFragInPoly(q.poly.map((p) => [p[0], p[2]]), x, z) && y >= q.y0 - EG_FRAG_NODE_ON_CM && y <= q.y1 + EG_FRAG_NODE_ON_CM);
    if (!on) why.push(`graph.nodes[${i}] stands on no floor and no ramp - the legion walks the ground (section 11.7)`);
    holds(x, y, z, `graph.nodes[${i}]`);
  }
  const seen = new Set();
  for (const [i, e] of edges.entries()) {
    if (!(e[0] < e[1]) || !nodes[e[0]] || !nodes[e[1]]) why.push(`graph.edges[${i}]: ${JSON.stringify(e)} is not two nodes, lowest first`);
    else if (seen.has(`${e[0]}:${e[1]}`)) why.push(`graph.edges[${i}]: twice`);
    seen.add(`${e[0]}:${e[1]}`);
  }
  for (const [k, list] of Object.entries(rec.anchors ?? {})) {
    if (!EG_FRAG_ANCHORS.includes(k)) why.push(`anchors.${k}: no such place`);
    for (const p of list) holds(p[0], p[1], p[2], `anchors.${k}`);
  }
  const laid = egFragHazards(rec);
  for (const [i, h] of (rec.hazards ?? []).entries()) {
    const shape = EG_HAZARD_SHAPES[h.kind];
    if (!shape) { why.push(`hazards[${i}]: no hazard ${h.kind}`); continue; }
    const says = { sh: !!h.sh, spots: !!h.spots?.length, lanes: !!h.lanes?.length, path: !!h.path };
    if (Object.entries(says).some(([k, v]) => v !== (k === shape)) || (shape === 'disc' && !(h.r > 0)) || (shape === 'ring' && !(h.ring > 0))) why.push(`hazards[${i}] (${h.kind}): not said as its ${shape}`);
    const L = egHazardLawful(laid[i]);
    if (!L.ok) why.push(`hazards[${i}]: ${L.why.join(', ')}`);
    const plan = egFragHazardPlan(h);
    if (plan) { holds(plan[0], h.y, plan[1], `hazards[${i}] (${h.kind})`); holds(plan[2], h.y, plan[3], `hazards[${i}] (${h.kind})`); } else holds(B[0], h.y, B[2], `hazards[${i}] (${h.kind})`);
  }
  let edge = -Infinity;
  for (const [i, c] of (rec.course ?? []).entries()) {
    if (!(c.w > 0 && c.d > 0) || !(c.gap >= 0) || !(c.after >= 0)) why.push(`course[${i}] (${c.kind}): its size, gap or ground after it`);
    if (c.z - c.d / 2 < edge) why.push(`course[${i}] (${c.kind}): stands over the piece before it - the course runs along +Z`);
    edge = c.z + c.d / 2;
    const s = egFragSwept(c);
    holds(s[0], s[1], s[2], `course[${i}] (${c.kind})`); holds(s[3], s[4], s[5], `course[${i}] (${c.kind})`);
  }
  for (const [i, a] of (rec.alcoves ?? []).entries()) {
    if (!EG_FRAG_SEALS.includes(a.seal) || !EG_ALCOVE_HOLDS.includes(a.holds) || (a.side !== 1 && a.side !== -1)) why.push(`alcoves[${i}]: a ${a.seal} seal holding ${a.holds} on side ${a.side}`);
    holds(a.x, a.y, a.z, `alcoves[${i}]`);
  }
  for (const [i, l] of (rec.lights ?? []).entries()) {
    if (!EG_FRAG_LIGHTS.includes(l[3])) why.push(`lights[${i}]: no light ${l[3]}`);
    holds(l[0], l[1], l[2], `lights[${i}]`);
  }
  for (const [k, max] of Object.entries(EG_FRAG_BUDGET)) if (!(rec.cost?.[k] >= 0) || rec.cost[k] > max) why.push(`cost.${k}: ${rec.cost?.[k]} past the fragment's budget of ${max}`);
  if (rec.cost && rec.cost.lights !== (rec.lights ?? []).length) why.push(`cost.lights: ${rec.cost.lights} where it carries ${(rec.lights ?? []).length}`);
  const P = rec.proof;
  if (!P || !(P.moves >= 0) || !(P.crossFast >= 0) || !(P.crossSlow >= P.crossFast) || (P.moves === 0) !== !(rec.course ?? []).length) why.push(`proof: ${JSON.stringify(P)} is not a crossing's bounds`);
  return why;
}
