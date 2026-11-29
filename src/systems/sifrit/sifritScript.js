// @ts-check
// SIFRIT'S SCRIPT: her fight as a timeline of mechanics. Pure logic, no renderer and no host: a mechanic is built from where the
// room, she and the players stand, and answers zones (a shape on the floor, when it shows, when it lands, how hard) and the words
// and cues that go with it. systems/sifrit/sifritDirector.js plays it. Times are seconds from the mechanic's own start.
import { ARENA_CENTRE, ARENA_R } from './sifritArenaLaw.js';

/** The share of a player's health a zone takes when it lands (the damage that counts, not a hit's own number). */
export const ZONE_DAMAGE = Object.freeze({ raidwide: 0.07, tendril: 0.3, donut: 0.3, line: 0.3, raid: 0.35, breeze: 0.25, twist: 0.25, spray: 0.25, iron: 0.08 });
const CARDINALS = Object.freeze([[0, -1], [1, 0], [0, 1], [-1, 0]]);
const rad = (/** @type {number} */ d) => (d * Math.PI) / 180;

/**
 * @typedef {{ id: string, shape: 'circle'|'donut'|'cone'|'line'|'arena', at: number[], yaw?: number, r?: number, rIn?: number, rOut?: number, halfArc?: number, len?: number, halfW?: number,
 *   safe?: number[][], show: number, land: number, dmg: number, hidden?: boolean, color?: number[], fx?: string, magic?: boolean, knock?: number, R?: number }} Zone
 * @typedef {{ zones: Zone[], says: { at: number, text: string }[], cues: { at: number, kind: string, at2: number[], yaw?: number }[], dur: number }} Mechanic
 * @typedef {{ boss: number[], me: number[], others: number[][], rng: () => number, hurt: boolean, c?: number[], R?: number }} Scene
 */

/** Does the point (x, z) stand in the zone? @param {Zone} z */
export function inZone(z, x, zz) {
  const dx = x - z.at[0], dz = zz - z.at[1], d = Math.hypot(dx, dz);
  if (z.shape === 'circle') return d <= (z.r ?? 0);
  if (z.shape === 'donut') return d >= (z.rIn ?? 0) && d <= (z.rOut ?? Infinity);
  if (z.shape === 'cone') {
    if (d > (z.r ?? 0)) return false;
    if (d < 0.5) return true;
    const along = (dx * Math.sin(z.yaw ?? 0) + dz * Math.cos(z.yaw ?? 0)) / d;
    return Math.acos(Math.max(-1, Math.min(1, along))) <= (z.halfArc ?? 0);
  }
  if (z.shape === 'line') {
    const fx = Math.sin(z.yaw ?? 0), fz = Math.cos(z.yaw ?? 0), along = dx * fx + dz * fz, across = -dx * fz + dz * fx;
    return along >= -0.3 && along <= (z.len ?? 0) && Math.abs(across) <= (z.halfW ?? 0);
  }
  if (z.shape === 'arena') {
    if (Math.hypot(x - z.at[0], zz - z.at[1]) > (z.R ?? ARENA_R) + 1) return false;
    return !(z.safe ?? []).some((s) => Math.hypot(x - s[0], zz - s[1]) <= s[2]);
  }
  return false;
}

// The room a fight is in: her court's floor, or, in the open world, a ring of the same size round where she stood when it began.
const centreOf = (/** @type {Scene} */ s) => s.c ?? [ARENA_CENTRE[0], ARENA_CENTRE[2]];
const radiusOf = (/** @type {Scene} */ s) => s.R ?? ARENA_R;
const at = (/** @type {Scene} */ s, /** @type {number} */ k, /** @type {number} */ r) => [centreOf(s)[0] + CARDINALS[k][0] * r, centreOf(s)[1] + CARDINALS[k][1] * r];
const yawTo = (/** @type {number[]} */ a, /** @type {number[]} */ b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const pick = (/** @type {Scene} */ s, /** @type {any[]} */ list) => list[Math.floor(s.rng() * list.length) % list.length];
// A mechanic's pace: slow enough to read the first time through, and quicker once she is hurt.
const speed = (/** @type {Scene} */ s) => (s.hurt ? 1.1 : 1.4);

/** Void: a raidwide of magic, whoever stands where. @param {Scene} s @returns {Mechanic} */
export function mVoid(s) {
  const k = speed(s);
  return { dur: 3 * k, says: [{ at: 0, text: 'Sifrit gathers the void.' }], cues: [{ at: 0, kind: 'void', at2: s.boss }],
    zones: [{ id: 'void', shape: 'arena', at: centreOf(s), R: radiusOf(s), show: 0, land: 2.6 * k, dmg: ZONE_DAMAGE.raidwide, magic: true, color: [0.5, 0.2, 0.9], fx: 'blast' }] };
}

/**
 * Savage Tendrils: a tendril thrown to a cardinal, a large circle there; then, by the spell about her, a donut round her (spinning ring)
 * or a line across the room (flashing half ring).
 * @param {Scene} s @returns {Mechanic}
 */
export function mTendrils(s) {
  const k = speed(s), kc = Math.floor(s.rng() * 4) % 4, p = at(s, kc, radiusOf(s) * 0.55), donut = s.rng() < 0.5;
  const axis = Math.floor(s.rng() * 2) % 2, dir = CARDINALS[axis];   // the line runs along a cardinal axis through the room
  const lineAt = [centreOf(s)[0] - dir[0] * radiusOf(s), centreOf(s)[1] - dir[1] * radiusOf(s)];
  const lineYaw = Math.atan2(dir[0], dir[1]);
  /** @type {Zone[]} */
  const zones = [
    { id: 'tendril', shape: 'circle', at: p, r: 7, show: 0, land: 3.2 * k, dmg: ZONE_DAMAGE.tendril, fx: 'tendrils' },
    donut
      ? { id: 'donut', shape: 'donut', at: [s.boss[0], s.boss[2]], rIn: 6, rOut: radiusOf(s) * 2, show: 1.6 * k, land: 4.6 * k, dmg: ZONE_DAMAGE.donut, fx: 'blast' }
      : { id: 'line', shape: 'line', at: lineAt, yaw: lineYaw, len: radiusOf(s) * 2, halfW: 3.2, show: 1.6 * k, land: 4.6 * k, dmg: ZONE_DAMAGE.line, fx: 'tendrils' },
  ];
  return {
    dur: 5.2 * k, zones,
    says: [{ at: 0, text: 'Savage Tendrils!' }, { at: 0.2, text: donut ? 'A ring of spells spins about her.' : 'A half ring of spells flashes.' }],
    cues: [{ at: 0.2, kind: donut ? 'ring' : 'half', at2: [s.boss[0], s.boss[2]], yaw: lineYaw }],
  };
}

/**
 * Raid: she dashes to the tendril on a wall and cleaves the whole room; the safe spots are at the wall to her left and right of it.
 * @param {Scene} s @returns {Mechanic}
 */
export function mRaid(s) {
  const k = speed(s), kc = Math.floor(s.rng() * 4) % 4, w = at(s, kc, radiusOf(s) - 1.5), t = CARDINALS[kc], side = [-t[1], t[0]];
  const safe = [1, -1].map((m) => [w[0] + side[0] * m * 8, w[1] + side[1] * m * 8, 3.6]);
  return {
    dur: 4.6 * k,
    says: [{ at: 0, text: 'Raid! She dashes to the tendril.' }],
    cues: [{ at: 0, kind: 'tendril', at2: w }],
    zones: [
      { id: 'raid', shape: 'arena', at: centreOf(s), R: radiusOf(s), safe, show: 0.6 * k, land: 3.8 * k, dmg: ZONE_DAMAGE.raid, fx: 'blast' },
      ...safe.map((q, i) => ({ id: `safe${i}`, shape: /** @type {'circle'} */ ('circle'), at: [q[0], q[1]], r: q[2], show: 0.6 * k, land: 3.8 * k, dmg: 0, color: [0.3, 0.9, 0.5] })),
    ],
  };
}

/**
 * Secret Breeze: two sets of cones from her; the second lands in the gaps of the first, so stay close and step into where the first fell.
 * @param {Scene} s @returns {Mechanic}
 */
export function mBreeze(s) {
  const k = speed(s), base = yawTo([s.boss[0], s.boss[2]], s.me), n = 4;
  /** @type {Zone[]} */ const zones = [];
  for (let set = 0; set < 2; set++) for (let i = 0; i < n; i++) {
    zones.push({ id: `breeze${set}${i}`, shape: 'cone', at: [s.boss[0], s.boss[2]], yaw: base + (i / n) * Math.PI * 2 + set * (Math.PI / n), r: 16, halfArc: rad(22), show: 0, land: (2.6 + set * 1.8) * k, dmg: ZONE_DAMAGE.breeze, fx: 'hands' });
  }
  return { dur: 5 * k, zones, says: [{ at: 0, text: 'Secret Breeze. Step into where the first set falls.' }], cues: [] };
}

/** Deadly Twist: no mark on the floor; a lash toward where you stood, fast. @param {Scene} s @returns {Mechanic} */
export function mTwist(s) {
  const bossAt = [s.boss[0], s.boss[2]], yaw = yawTo(bossAt, s.me);
  return { dur: 1.9, says: [{ at: 0, text: 'Deadly Twist!' }], cues: [{ at: 0, kind: 'twist', at2: bossAt, yaw }],
    zones: [{ id: 'twist', shape: 'line', at: bossAt, yaw, len: 30, halfW: 1.4, show: 0.45, land: 0.95, dmg: ZONE_DAMAGE.twist, fx: 'tendrils', magic: true }] };
}

/** Demon Spray: a marked circle on several players, set where each stood when marked. @param {Scene} s @returns {Mechanic} */
export function mSpray(s) {
  const k = speed(s), marked = [s.me, ...s.others.slice(0, 3)];
  return { dur: 4.2 * k, says: [{ at: 0, text: 'Demon Spray marks you. Move it away from the others.' }], cues: [],
    zones: marked.map((m, i) => ({ id: `spray${i}`, shape: /** @type {'circle'} */ ('circle'), at: [m[0], m[1]], r: 4.5, show: 0, land: 3.4 * k, dmg: ZONE_DAMAGE.spray, fx: 'blast', color: [0.9, 0.2, 0.5] })) };
}

/** The order she plays them in, then round again; a hurt Sifrit plays them faster. */
/**
 * Teasing Tangles: every player is stunned and dragged to one of four circles at the room's quarters and tethered there; tangled, they move
 * slowly, and stepping out of the circle drags them back to its middle and burns them. The director plays the tangle itself (`tangle`).
 * @param {Scene} s @returns {Mechanic & { tangle: { cones: number[][], r: number, stunS: number, holdS: number, showAt: number } }}
 */
export function mTangles(s) {
  const k = speed(s), cones = [0, 1, 2, 3].map((q) => at(s, q, radiusOf(s) * 0.62)), holdS = 9 * k, showAt = 1.4 * k, stunS = 1.3;
  return {
    dur: showAt + stunS + holdS + 0.6, says: [{ at: 0, text: 'Teasing Tangles! Four circles rise.' }], cues: [{ at: 0, kind: 'void', at2: s.boss }],
    tangle: { cones, r: 5.5, stunS, holdS, showAt },
    zones: cones.map((c, i) => ({ id: `tcone${i}`, shape: /** @type {'circle'} */ ('circle'), at: c, r: 5.5, show: 0.4 * k, land: showAt + stunS + holdS, dmg: 0, color: [0.35, 0.75, 0.95] })),
  };
}

/**
 * Twisted Iron: a point-blank blast that knocks back anyone standing about her, and a raidwide of magic over the whole room.
 * @param {Scene} s @returns {Mechanic}
 */
export function mIron(s) {
  const k = speed(s), c = [s.boss[0], s.boss[2]];
  return {
    dur: 3.6 * k, says: [{ at: 0, text: 'Twisted Iron! Stand away from her.' }], cues: [{ at: 0, kind: 'void', at2: s.boss }],
    zones: [
      { id: 'iron', shape: 'circle', at: c, r: 9, show: 0, land: 3 * k, dmg: ZONE_DAMAGE.iron, magic: true, knock: 18 },
      { id: 'ironwide', shape: 'arena', at: centreOf(s), R: radiusOf(s), show: 0, land: 3 * k, dmg: ZONE_DAMAGE.raidwide, hidden: true, magic: true },
    ],
  };
}

export const SIFRIT_ORDER = Object.freeze([mVoid, mTendrils, mRaid, mVoid, mTangles, mBreeze, mTwist, mSpray]);
export const SIFRIT_GAP_S = 2.4;
export const scriptStep = (/** @type {number} */ i) => SIFRIT_ORDER[((i % SIFRIT_ORDER.length) + SIFRIT_ORDER.length) % SIFRIT_ORDER.length];
