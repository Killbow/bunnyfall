// @ts-check
// R8 ABILITY PIXEL EFFECTS: each ability family's wind-up, impact and proc sheets (pixelfx effects baked by
// tools/abilityFxBake.mjs into public/art/bunnyfall-abilities/) played as billboards where the ability happens.
// Loaded on the first ability event (combat/abilities/abilityArt.js imports it lazily); drawn each frame through the
// sprite pass (render/spriteFxPass.js) beside the melee hit sparks (combat/meleeHitFx.js registerSpriteFxLayer).
// Purely local: nothing here goes on the wire, and only the local player's own casts call it.
import { APP_ROOT } from '../platform/appRoot.js';
import { ABILITY_SHEETS } from './abilityPixelSheets.js';
import { registerSpriteFxLayer } from '../combat/meleeHitFx.js';

/**
 * Where and how big each moment plays. `m` metres per art pixel; `ahead` metres in front of the caster for the moments
 * drawn at the caster (first person looks through them, so they sit low, a little to the weapon side, and small);
 * `lift` metres added to the given height. Tuned without a playtest: adjust here.
 */
const PLACE = Object.freeze({
  windup: { m: 0.009, ahead: 1.0, side: 0.22, lift: -0.15 },
  self: { m: 0.01, ahead: 1.1, side: 0, lift: -0.95 },
  utility: { m: 0.012, ahead: 0, side: 0, lift: -1.35 },
  impact: { m: 0.03, ahead: 0, side: 0, lift: 0 },
  capstone: { m: 0.034, ahead: 0, side: 0, lift: 0.1 },
  opening: { m: 0.026, ahead: 0, side: 0, lift: 0.35 },
  rider: { m: 0.024, ahead: 0, side: 0, lift: 0.05 },
  shield: { m: 0.009, ahead: 1.3, side: 0, lift: -0.2 },
  buff: { m: 0.01, ahead: 1.1, side: 0, lift: -0.95 },
});
const GATHER_S = 0.36;            // the wind-up sheet's gather lasts this long before its sign flashes (tools/abilityFx/windup.js)
const MAX_LIVE = 24, SAME_GAP_S = 0.12;

/** @type {{ name: string, at: number[], t0: number, rate: number, m: number, flip: boolean }[]} */
const live = [];
/** @type {string[]} */
const warm = [];
const warmed = new Set();
/** @type {Map<string, number>} */
const lastAt = new Map();
let flipper = 0;

const clock = () => performance.now() / 1000;
const url = (/** @type {string} */ name) => new URL(`art/bunnyfall-abilities/${name}.png`, APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/').href;

/** Load a group's sheets before they are needed: the sprite pass loads a picture the first time it is asked to draw it. @param {string} group */
function warmGroup(group) {
  for (const name of Object.keys(ABILITY_SHEETS)) if ((name.startsWith(group + '-') || name.startsWith('capstone-')) && !warmed.has(name)) { warmed.add(name); warm.push(name); }
}

/** @param {string} name @param {number[]} at @param {{ rate?: number, m: number }} o */
function spawn(name, at, { rate = 1, m }) {
  if (!ABILITY_SHEETS[name] || !at?.every(Number.isFinite)) return;
  const now = clock(), key = name + ':' + at.map((v) => Math.round(v * 2)).join(',');
  if (now - (lastAt.get(key) ?? -1) < SAME_GAP_S) return;   // one sweep through a crowd, or a hit and its finish: one sheet per spot
  lastAt.set(key, now);
  if (lastAt.size > 64) lastAt.clear();
  if (live.length >= MAX_LIVE) live.shift();
  live.push({ name, at: [...at], t0: now, rate, m, flip: (flipper++ & 1) === 1 });
}

/** @param {number[]} at @param {keyof typeof PLACE} kind @param {number | undefined} yaw */
function placed(at, kind, yaw) {
  const p = PLACE[kind], fx = Math.sin(yaw ?? 0), fz = Math.cos(yaw ?? 0);
  return [at[0] + fx * p.ahead + fz * p.side, at[1] + p.lift, at[2] + fz * p.ahead - fx * p.side];
}

/**
 * One ability moment, already mapped to its look group (combat/abilities/abilityLook.js).
 * phase: 'wind-up' | 'self' | 'impact' (from showAbilityArt) or a proc: 'opening' | 'rider' | 'shield' | 'buff'.
 * @param {{ group: string, capstone: boolean }} look @param {string} phase @param {number[]} at
 * @param {{ yaw?: number, windUpMs?: number }} [options]
 */
export function abilityPixelEvent(look, phase, at, options = {}) {
  const { group, capstone } = look, yaw = options.yaw;
  warmGroup(group);
  if (phase === 'wind-up') {
    const rate = Math.max(0.7, Math.min(1.8, GATHER_S / Math.max(0.05, (options.windUpMs ?? 360) / 1000)));
    const where = placed(at, 'windup', yaw);
    spawn(`${group}-windup`, where, { rate, m: PLACE.windup.m });
    if (capstone) spawn('capstone-windup', where, { rate, m: PLACE.windup.m * 1.2 });
  } else if (phase === 'self') {
    if (group === 'utility') spawn('utility-impact', placed(at, 'utility', yaw), { m: PLACE.utility.m });
    else spawn(`${group}-buff`, placed(at, 'self', yaw), { m: PLACE.self.m });
  } else if (phase === 'impact') {
    spawn(`${group}-impact`, placed(at, 'impact', yaw), { m: PLACE.impact.m });
    if (capstone) spawn('capstone-impact', placed(at, 'capstone', yaw), { m: PLACE.capstone.m });
  } else if (phase === 'opening' || phase === 'rider') {
    spawn(`${group}-${phase}`, placed(at, phase, yaw), { m: PLACE[phase].m });
  } else if (phase === 'shield' || phase === 'buff') {
    spawn(`${group}-${phase}`, placed(at, phase, yaw), { m: PLACE[phase].m });
  }
}

/** Every live sheet, to the renderer's sprite pass. @param {any} renderer */
function draw(renderer) {
  if (!live.length && !warm.length) return;
  const now = clock(), out = [];
  for (const name of warm.splice(0)) {   // size 0: nothing shows, but the pass starts loading the picture
    const d = ABILITY_SHEETS[name];
    out.push({ url: url(name), cell: d.cell, cols: d.cols, frame: 0, pivot: d.pivot, m: 0, at: [0, -1e4, 0], flip: false });
  }
  for (let i = live.length - 1; i >= 0; i--) {
    const e = live[i], d = ABILITY_SHEETS[e.name], frame = Math.floor((now - e.t0) * d.fps * e.rate);
    if (frame >= d.frames) { live.splice(i, 1); continue; }
    out.push({ url: url(e.name), cell: d.cell, cols: d.cols, frame: Math.max(0, frame), pivot: d.pivot, m: e.m, at: e.at, flip: e.flip });
  }
  if (out.length) renderer?.drawSpriteFx?.(out);
}

registerSpriteFxLayer(draw);
