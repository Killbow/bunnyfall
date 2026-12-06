// @ts-check
// MELEE HIT EFFECTS: a pixelfx hit spark (impacts/hit-spark) where the player's blow lands, and the critical-hit burst
// (impacts/crit-hit, MIT, public/art/bunnyfall-hits/LICENSE-pixelfx.txt) on a backstab or a critical. Sheets are drawn by
// render/spriteFxPass.js; systems/sifrit/sifritFx.js calls `meleeHitFxDraw` each frame with the renderer.
import { APP_ROOT } from '../platform/appRoot.js';
import { registerAttackResolutionListener } from './formulas.js';
import { playerDoor } from '../player/playerDoor.js';
import { weaponSkillUsed } from '../characters/weapons.js';
import { SKILLS } from '../characters/skills.js';
import './combatFeel.js';   // FEEL1: hit-stop and the camera's punch ride the same landed blow

/** Cell size, grid and `pivot`: the pixel of the flare's centre, which sits on the struck body. `m` metres a pixel stands for. */
const SHEETS = Object.freeze({
  spark: { file: 'hit-spark', cell: [136, 80], cols: 4, frames: 16, fps: 30, pivot: [44, 45], m: 0.03 },
  crit: { file: 'crit-hit', cell: [216, 136], cols: 5, frames: 28, fps: 30, pivot: [84, 80], m: 0.035 },
});
const MAX_LIVE = 16, BODY_M = 1.0;

const url = (/** @type {string} */ file, root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') => new URL(`art/bunnyfall-hits/${file}.png`, root).href;
/** @type {{ kind: keyof typeof SHEETS, at: number[], t0: number, flip: boolean }[]} */
const live = [];
let flipper = 0;

/** @param {keyof typeof SHEETS} kind @param {number[]} at */
export function meleeHitFxSpawn(kind, at) {
  if (live.length >= MAX_LIVE) live.shift();
  live.push({ kind, at: [at[0], at[1], at[2]], t0: performance.now() / 1000, flip: (flipper++ & 1) === 1 });
}

registerAttackResolutionListener('melee-hit-fx', (r) => {
  const att = r?.attacker;
  if (!att?.isPlayer || att.peer || !r.hit || r.ineffective || !(r.damage > 0)) return;
  if (r.weapon && weaponSkillUsed(r.weapon.templateIndex) === SKILLS.Archery) return;   // a loosed arrow is not a blow
  const foe = playerDoor()?.foes?.().find((f) => f.entity === r.target);
  const feet = foe?.ai?.feet;
  if (!feet) return;
  meleeHitFxSpawn(r.critical || r.backstab ? 'crit' : 'spark', [feet[0], feet[1] + BODY_M, feet[2]]);
});

/** @type {((renderer: any) => void)[]} */
const layers = [];
/** Another sheet effect that rides this pass each frame (R8: render/abilityPixelFx.js, loaded on the first ability). @param {(renderer: any) => void} draw */
export function registerSpriteFxLayer(draw) { if (!layers.includes(draw)) layers.push(draw); }

/** Draw the live hit effects. @param {any} renderer */
export function meleeHitFxDraw(renderer) {
  for (const draw of layers) draw(renderer);
  if (!live.length) return;
  const now = performance.now() / 1000, out = [];
  for (let i = live.length - 1; i >= 0; i--) {
    const e = live[i], d = SHEETS[e.kind], frame = Math.floor((now - e.t0) * d.fps);
    if (frame >= d.frames) { live.splice(i, 1); continue; }
    out.push({ url: url(d.file), cell: d.cell, cols: d.cols, rows: Math.ceil(d.frames / d.cols), frame: Math.max(0, frame), pivot: d.pivot, m: d.m, at: e.at, flip: e.flip });
  }
  if (out.length) renderer?.drawSpriteFx?.(out);
}
