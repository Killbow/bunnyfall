// @ts-check
// THE DECOY'S LOOK: a blue charmed wisp (pixelfx critters/decoy-wisp, MIT, public/art/bunnyfall-decoy/LICENSE-pixelfx.txt)
// holding its ground inside a ring of charm motes, drawn by the sprite pass where the Decoy stands.
import { APP_ROOT } from '../platform/appRoot.js';

const SHEET = Object.freeze({ file: 'decoy-wisp', cell: [128, 104], cols: 9, frames: 96, fps: 30, pivot: [64, 96], m: 0.035 });

export const decoyFxUrl = (root = APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/') => new URL(`art/bunnyfall-decoy/${SHEET.file}.png`, root).href;

/** The sprite-pass entry for a decoy standing at the world point `at`, or none. @param {number[] | null | undefined} at */
export function decoyFxSprite(at, now = performance.now() / 1000) {
  if (!at) return null;
  const frame = Math.floor(now * SHEET.fps) % SHEET.frames;
  return { url: decoyFxUrl(), cell: SHEET.cell, cols: SHEET.cols, rows: Math.ceil(SHEET.frames / SHEET.cols), frame, pivot: SHEET.pivot, m: SHEET.m, at, flip: false };
}
