// @ts-check
import { FRAME_TONES, FRAME_HEX, frameCss, scopeRules } from './enhancedFrame.js';
import { PIXEL_FONT_CSS, PIXELIFY_FIVE_FACE } from './pixelifyFive.js';
import { stepGhost, chunkFrame } from './barLoss.js';
import { injectEnhancedFonts } from './enhancedStyle.js';
import { READY_FLASH_S } from '../systems/naval/navalGunnery.js';
import { PARTY_GREEN_CSS } from '../net/social.js';
import { spellIconPicture } from './enhancedArt.js';
import { showFitted } from './textureCanvas.js';
import { clampDpr, screenDpr } from './iconFit.js';
import { t } from './textManager.js';
import { partyFxKey, partyFxAbbrev } from '../net/partyBuffs.js';

export const NAVAL_HUD_STYLE_ID = 'dagger-naval-hud-style';
export const NAVAL_KIT_STYLE_ID = 'dagger-naval-kit-style';
export const NAVAL_FOE_STEP = 46;
export const NAVAL_BLADE_STEP = 76;
export const NAVAL_CARD_TOP = 'calc(18px + 28px * var(--hud-scale, 1) + 12px)';
export const NAVAL_CARD_TOP_FOE = `calc(18px + 28px * var(--hud-scale, 1) + 12px + ${NAVAL_FOE_STEP}px * var(--hud-scale, 1))`;
export const NAVAL_CARD_TOP_BLADE = `calc(18px + 28px * var(--hud-scale, 1) + 12px + ${NAVAL_BLADE_STEP}px * var(--hud-scale, 1))`;
export const cardTopPx = (scale, foe = 0) => 18 + 28 * scale + 12 + foe * scale;
export const NAVAL_CARD_GAP = 8;
export const NAVAL_CARD_W = 400;
export function cardCentreUnder(helm, W, kc) {
  const c = helm.left + helm.width / 2;
  if (!(W > 0)) return c;
  const half = Math.min(NAVAL_CARD_W * kc, 0.86 * W) / 2;
  return Math.max(half, Math.min(W - half, c));
}
export const NAVAL_PLATE_W = 272;
export const NAVAL_PLATE_TOUCH_BOTTOM = 16 + 48 + 12;
export const NAVAL_BRACE_H = 48;
export const NAVAL_BRACE_W = 96;
export const CARD_CHUNK_MIN_LOSS = 1;
export const CARD_HIT_S = 0.24;
export const NAVAL_TAG_BAR_W = 44;
export const CREW_BAR_W = 30;
export const MATE_BAR_W = 52;
export const MATE_FX_MAX = 6;
export const MATE_FX_BOX = 16;
export const CREW_GREEN = PARTY_GREEN_CSS;
export const CREW_BAR_RANGE = 45;
export const CREW_BAR_LIFT = 0.3;
export const CREW_BAR_UNDER_CEILING = 0.25;
export const CREW_BAR_FROM = 0.2;
export function crewBarPoint(feet, height, collider) {
  const want = feet[1] + height + CREW_BAR_LIFT, from = feet[1] + CREW_BAR_FROM;
  const up = collider?.raycast?.([feet[0], from, feet[2]], [0, 1, 0], want - from);
  return [feet[0], Number.isFinite(up) ? Math.max(from, Math.min(want, from + up - CREW_BAR_UNDER_CEILING)) : want, feet[2]];
}
export const CREW_FADE_FROM = 15;
export const CREW_SAY_RANGE = 32;
export const CREW_SAY_FADE_FROM = 12;
export const CREW_SAY_MAX = 6;
export const CREW_SAY_W = 190;
export const CREW_SAY_LIFT = 26;
export const CREW_SAY_GAP = 3;
export const CREW_SAY_CHAR_W = 6.2;
export const CREW_SAY_LINE_H = 11 * 1.3;
export const CREW_SAY_PAD_W = 14, CREW_SAY_PAD_H = 5, CREW_SAY_RING = 1;
const CREW_SAY_WRAP_SLACK = 0.85;
export function crewSayBox(text, scale = 1) {
  const run = String(text ?? '').length * CREW_SAY_CHAR_W;
  const lines = Math.max(1, Math.ceil(run / (CREW_SAY_W * CREW_SAY_WRAP_SLACK)));
  return { w: (Math.min(CREW_SAY_W, run) + CREW_SAY_PAD_W + 2 * CREW_SAY_RING) * scale, h: (lines * CREW_SAY_LINE_H + CREW_SAY_PAD_H + 2 * CREW_SAY_RING) * scale };
}
export const CREW_SAY_EASE = 160;
export const crewSayMemory = () => ({ seq: 0, bubbles: new Map() });
export function layoutCrewLines(points, { scale = 1, memory = null, dt = 0, top = -Infinity } = {}) {
  const said = new Map();
  for (const p of [...(points ?? [])].filter(Boolean).sort((a, b) => a.distance - b.distance)) {
    const together = p.kind === 'sing' || p.kind === 'shout';
    const key = together ? `${p.kind}|${p.text}` : `${p.who ?? p.name ?? ''}|${p.text}`;
    const g = said.get(key);
    if (g) g.n++; else said.set(key, { key, p, n: 1, at: said.size });
  }
  const chosen = [...said.values()].slice(0, CREW_SAY_MAX);
  for (const g of chosen) g.born = memory?.bubbles.get(g.key)?.born ?? (memory ? ++memory.seq : g.at);
  const out = [], placed = [];
  for (const g of [...chosen].sort((a, b) => a.born - b.born)) {
    const { p, n } = g;
    const text = n === 1 && p.name ? `${p.name}: ${p.text}` : p.text;
    const { w, h } = crewSayBox(text, scale);
    const foot = p.y - CREW_SAY_LIFT * scale;
    let bottom = foot;
    for (let k = 0; k <= placed.length; k++) {
      const under = placed.find((q) => Math.abs(q.x - p.x) < (q.w + w) / 2 && bottom > q.top && bottom - h < q.bottom);
      if (!under) break;
      bottom = under.top - CREW_SAY_GAP * scale;
    }
    let lift = Math.max(0, Math.ceil(foot - bottom - 1e-9));
    const was = memory?.bubbles.get(g.key);
    if (was && was.lift > lift) {
      const clear = (l) => !placed.some((q) => Math.abs(q.x - p.x) < (q.w + w) / 2 && foot - l > q.top - CREW_SAY_GAP * scale && foot - l - h < q.bottom + CREW_SAY_GAP * scale);
      const eased = Math.max(lift, was.lift - (dt > 0 ? Math.max(1, Math.floor(CREW_SAY_EASE * scale * dt)) : 0));
      if (clear(eased)) lift = eased;
      else if (clear(was.lift)) lift = was.lift;
    }
    if (lift > 0 && foot - lift - h < top) continue;
    placed.push({ x: p.x, w, top: foot - lift - h, bottom: foot - lift });
    out.push({ x: p.x, y: p.y, text, kind: p.kind, distance: p.distance, lift, key: g.key, born: g.born });
  }
  if (memory) {
    const keep = new Map();
    for (const b of out) keep.set(b.key, { born: b.born, lift: b.lift });
    memory.bubbles = keep;
  }
  return out.sort((a, b) => a.distance - b.distance).map(({ key, born, ...b }) => b);
}
export const TAG_FADE_FROM = 150;
export const TAG_FADE_TO = 0.55;
export const NAVAL_PLATE_BOTTOM = 22;
export const PLATE_GAP = 12;
export const PLATE_SCALE_MIN = 0.5;
export const PLATE_LAYOUT_S = 0.5;
export const NAVAL_SHORT_H = 500;
export const NAVAL_CARD_H = 95;
export const CARD_SCALE_MIN = 0.75;
export const NAVAL_WARN_UP = 62;
export const NAVAL_WARN_UP_SHORT = 48;
export const NAVAL_AIM_DOWN = 34;
export const NAVAL_AIM_DOWN_SHORT = 20;
export const NAVAL_CROSS_R = 16;
export const NAVAL_CARD_ASIDE_H = 60;
export const NAVAL_STACK_H = 64;
export const NAVAL_STACK_HALF = 60;
export const NAVAL_WARN_H = 30;
export const NAVAL_WARN_HALF = 152;
export const NAVAL_WARN_HALF_TOUCH = 112;
export function platePlace({ scale = 1, W, H, plateW, plateH, bottom = NAVAL_PLATE_BOTTOM, right = 18, vitals = null, over = [], bands = [] }) {
  let foot = bottom;
  if (vitals && H - foot > vitals.top && W - right - plateW * scale < vitals.right + PLATE_GAP) foot = Math.max(foot, Math.ceil(H - vitals.top) + PLATE_GAP);
  let k = Math.max(0, scale);
  const left = W - right - plateW * k;
  const ceil = Math.max(0, ...(over ?? []).filter((r) => r && r.right > left && r.left < W - right).map((r) => r.bottom));
  if (plateH > 0) k = Math.min(k, (H - foot - ceil - PLATE_GAP) / plateH);
  for (const b of bands ?? []) {
    if (plateH > 0 && H - foot - plateH * k < b.bottom && W - right - plateW * k < W / 2 + b.half) {
      k = Math.min(k, Math.max((W / 2 - right - b.half) / plateW, (H - foot - b.bottom - PLATE_GAP) / plateH));
    }
  }
  return { scale: Math.max(PLATE_SCALE_MIN, Math.min(scale, k)), bottom: foot };
}
export function cardScale({ scale = 1, H, top, warn = true }) {
  const floor = H / 2 - (warn ? NAVAL_WARN_UP * scale : NAVAL_CROSS_R) - PLATE_GAP;
  const k = Math.min(scale, (floor - top) / NAVAL_CARD_H);
  return k >= Math.min(scale, CARD_SCALE_MIN) ? k : null;
}

const OUTLINED = '-1px 0 0 #050608, 1px 0 0 #050608, 0 -1px 0 #050608, 0 1px 0 #050608, 2px 2px 0 rgba(0,0,0,0.7)';
const CLASP = 'linear-gradient(180deg, #f3cf86 0 2px, transparent 2px), linear-gradient(90deg, #e2b064 0 2px, #c08a3e 2px 4px, #7a5424 4px 6px)';
const T = FRAME_TONES;

export const NAVAL_HUD_CSS = `
${PIXELIFY_FIVE_FACE}
.dfnaval-hud { position: fixed; inset: 0; pointer-events: none; z-index: 5; ${PIXEL_FONT_CSS} color: #d8cfae; --nc-top: ${NAVAL_CARD_TOP}; }
body:has(.hud-foe.on) .dfnaval-hud { --nc-top: ${NAVAL_CARD_TOP_FOE}; }
body:has(.hud-foe.on.blade) .dfnaval-hud { --nc-top: ${NAVAL_CARD_TOP_BLADE}; }
.dfnaval-hud.touch .dfnaval-plate { right: calc(18px + env(safe-area-inset-right, 0px)); bottom: calc(var(--nc-foot, ${NAVAL_PLATE_TOUCH_BOTTOM}px) + env(safe-area-inset-bottom, 0px)); }
.dfnaval-plate { position: absolute; right: 18px; bottom: var(--nc-foot, ${NAVAL_PLATE_BOTTOM}px); width: ${NAVAL_PLATE_W}px; padding: 10px 12px 9px;
  background: ${T.groundPanel}; border: 2px solid ${T.stoneLit}; transform: scale(var(--nc-plate-scale, var(--hud-scale, 1))); transform-origin: bottom right; }
.dfnaval-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: -10px -12px 8px; padding: 6px 12px 5px;
  font-size: var(--ui-fs-sm, 14px); letter-spacing: 0.12em; text-transform: uppercase; color: var(--ui-text); text-shadow: ${OUTLINED}; }
.dfnaval-waters { font-size: 11px; letter-spacing: 0.06em; color: #b3a684; text-transform: none; white-space: nowrap; }
.dfnaval-anchors { display: inline-flex; gap: 3px; margin-left: 5px; vertical-align: middle; }
.dfnaval-anchor { width: 7px; height: 7px; background: #2a241b; box-shadow: 0 0 0 1px var(--ui-outline); }
.dfnaval-anchor.on { background: #b83a2e; box-shadow: 0 0 0 1px var(--ui-outline), inset 1px 1px 0 rgba(255,255,255,0.3); }
.dfnaval-bar { display: grid; grid-template-columns: 44px 1fr; align-items: center; gap: 8px; margin: 0 6px 5px; }
.dfnaval-bar-label { font-size: 11px; letter-spacing: 0.08em; color: #c9bfa4; text-shadow: 1px 1px 0 var(--ui-text-edge); }
.dfnaval-track { position: relative; height: 12px; border: 2px solid; border-color: var(--ui-edge-lit) var(--ui-edge-dim) var(--ui-edge-dark) #6e6755; isolation: isolate;
  background: linear-gradient(180deg, rgba(0,0,0,0.6) 0 2px, transparent 2px), #140d0a; box-shadow: 0 0 0 1px var(--ui-outline), 2px 2px 0 1px rgba(0,0,0,0.45); }
.dfnaval-track::before, .dfnaval-track::after { content: ''; position: absolute; top: -2px; bottom: -2px; width: 6px; z-index: 2; box-shadow: 0 0 0 1px var(--ui-outline); background: ${CLASP}; }
.dfnaval-track::before { left: -6px; }
.dfnaval-track::after { right: -6px; }
.dfnaval-fill { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; transition: width 160ms linear; }
.dfnaval-fill::after { content: ''; position: absolute; top: 0; bottom: 0; right: 0; width: min(2px, 100%); opacity: 0.85; background: #fff; }
.dfnaval-track.hull .dfnaval-fill { background: linear-gradient(180deg, #f2a597 0 2px, #d8685a 2px 4px, #b53a2e 4px 8px, #8a2820 8px 10px, #5c1812 10px); }
.dfnaval-track.sail .dfnaval-fill { background: linear-gradient(180deg, #fbf6e4 0 2px, #e9e0c4 2px 4px, #c9bd98 4px 8px, #9c916f 8px 10px, #6b6249 10px); }
.dfnaval-track.crew .dfnaval-fill { background: linear-gradient(180deg, #b9f0c4 0 2px, #5fc27c 2px 4px, #2f9152 4px 8px, #216b3b 8px 10px, #134526 10px); }
.dfnaval-track.low { animation: dfnaval-low 0.9s steps(1) infinite; }
@keyframes dfnaval-low { 50% { border-color: #e0584a #5a130f #3d0d0a #b83a2e; } }
.dfnaval-chips { display: flex; gap: 6px; justify-content: flex-end; min-height: 0; margin: 2px 6px 0; }
.dfnaval-chip { padding: 1px 6px; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; background: ${T.groundChip}; border: 2px solid ${T.stoneDim}; color: var(--ui-text); text-shadow: 1px 1px 0 var(--ui-text-edge); }
.dfnaval-chip.fire { border-color: #e0584a #5a130f #3d0d0a #b83a2e; color: #ffd9a8; }
.dfnaval-chip.brace { border-color: ${T.brassHi} ${T.brassLo} #5c3f1a ${T.brass}; color: ${T.brassHi}; }
.dfnaval-chip.wreck { border-color: #e0584a #5a130f #3d0d0a #b83a2e; color: #ffc4bb; }
.dfnaval-chip.mend, .dfnaval-chip.repair { border-color: #9fd6a8 #2f6b3b #1f4a28 #5fa36c; color: #cdf0d2; }
.dfnaval-rose { display: grid; grid-template-columns: 1fr 1fr 1fr; grid-template-rows: auto auto auto; gap: 4px; margin: 8px 3px 2px; align-items: stretch; }   /* AUDIT FONT3 L1: 3px a side, not 6 - the batteries' words at the 11px floor need it */
.dfnaval-gun { position: relative; overflow: hidden; padding: 3px 1px 4px; min-height: 30px; text-align: center; background: ${T.groundButton};
  border: 2px solid; border-color: ${T.stoneLit} ${T.stoneDim} ${T.stoneDark} ${T.stoneMid}; box-shadow: 0 0 0 1px var(--ui-outline); }
.dfnaval-gun.bow { grid-column: 2; grid-row: 1; }
.dfnaval-gun.port { grid-column: 1; grid-row: 2; }
.dfnaval-gun.starboard { grid-column: 3; grid-row: 2; }
.dfnaval-gun.stern { grid-column: 2; grid-row: 3; }
.dfnaval-ship { grid-column: 2; grid-row: 2; align-self: center; justify-self: center; width: 16px; height: 34px;
  background: linear-gradient(180deg, ${T.stoneLit}, ${T.stoneMid}); clip-path: polygon(50% 0, 100% 30%, 100% 100%, 0 100%, 0 30%); box-shadow: 0 0 0 1px var(--ui-outline); }
.dfnaval-gun-fill { position: absolute; left: 0; right: 0; bottom: 0; height: 0; z-index: 0;
  background: linear-gradient(180deg, ${T.brassHi} 0 2px, rgba(192,138,62,0.6) 2px); }
.dfnaval-gun-side, .dfnaval-gun-count { position: relative; z-index: 1; display: block; line-height: 1.15; text-shadow: 1px 1px 0 var(--ui-text-edge); }
/* AUDIT FONT3 L1: at the 11px floor "STARBOARD" at 0.12em clipped in its box and "12 great guns" wrapped, growing the
   plate a third (256 -> 292px; 161 -> 180px on a 740x360 phone) - the side word tracks 0.04em, the count none */
.dfnaval-gun-side { font-size: 11px; letter-spacing: 0.04em; color: var(--ui-text); text-transform: uppercase; }
.dfnaval-gun-count { font-size: 11px; letter-spacing: 0; word-spacing: -2px; font-weight: 400; color: #d8cfae; }   /* the spaces give the 2.6px "12 great guns" lacked in a 70.7px battery - the letters keep theirs */
.dfnaval-gun.ready { border-color: ${T.brassHi} ${T.brassLo} #5c3f1a ${T.brass}; }
.dfnaval-gun.ready .dfnaval-gun-count { color: ${T.brassHi}; }
/* SHOT-KINDS: each battery's load under its count, a colour a load - the grape's lead, the chain's iron, the heated shot's glow */
.dfnaval-gun-load { position: relative; z-index: 1; display: block; line-height: 1.15; font-size: 11px; letter-spacing: 0.04em; color: #b9b29c; text-shadow: 1px 1px 0 var(--ui-text-edge); }
.dfnaval-gun-load:empty, .dfnaval-hud.short .dfnaval-gun-load { display: none; }   /* a short screen's chips keep two lines - the aim's line names the load */
.dfnaval-gun-load.shot-grape { color: #c9d3d8; }
.dfnaval-gun-load.shot-chain { color: #9fb7c9; }
.dfnaval-gun-load.shot-heated { color: #ff9a4a; text-shadow: 1px 1px 0 var(--ui-text-edge), 0 0 4px rgba(255,120,40,0.55); }
.dfnaval-gun.active { background: #2c2413; box-shadow: 0 0 0 1px var(--ui-outline), 0 0 8px rgba(243,207,134,0.45); }
.dfnaval-gun.active .dfnaval-gun-side { color: ${T.gold}; text-shadow: 1px 1px 0 rgb(93,77,12); }
.dfnaval-gun.gun-empty { opacity: 0.5; }   /* HUD-CLASS (AUDIT 2026-10-05): its own word - as the bare 'empty' it took the enhanced sheet's .empty component, 16px under the plate (its row 36 -> 52px) */
/* HULL-BLOW (COMBAT-FEEL): the side she was struck from - its battery's frame and that side of her little ship red a moment */
.dfnaval-gun.struck { border-color: #ff8a76 #5a130f #3d0d0a #b83a2e; box-shadow: 0 0 0 1px var(--ui-outline), 0 0 10px rgba(224,88,74,0.75); }
.dfnaval-rose.blow-bow .dfnaval-ship { background: linear-gradient(180deg, #ff8a76 0 34%, ${T.stoneLit} 34%, ${T.stoneMid}); }   /* her shape is clipped (clip-path): the side is painted inside it */
.dfnaval-rose.blow-stern .dfnaval-ship { background: linear-gradient(180deg, ${T.stoneLit}, ${T.stoneMid} 70%, #e0584a 70%); }
.dfnaval-rose.blow-port .dfnaval-ship { background: linear-gradient(90deg, #e0584a 0 45%, transparent 45%), linear-gradient(180deg, ${T.stoneLit}, ${T.stoneMid}); }
.dfnaval-rose.blow-starboard .dfnaval-ship { background: linear-gradient(270deg, #e0584a 0 45%, transparent 45%), linear-gradient(180deg, ${T.stoneLit}, ${T.stoneMid}); }
.dfnaval-hint { margin: 7px 6px 0; font-size: 11px; letter-spacing: 0.05em; color: #b3a684; text-align: center; text-shadow: 1px 1px 0 var(--ui-text-edge); }
.dfnaval-brace { position: absolute; right: calc(18px + var(--nc-plate-w, ${NAVAL_PLATE_W}px) + 8px + env(safe-area-inset-right, 0px));
  bottom: calc(var(--nc-foot, ${NAVAL_PLATE_TOUCH_BOTTOM}px) + env(safe-area-inset-bottom, 0px)); box-sizing: border-box; width: ${NAVAL_BRACE_W}px;
  height: ${NAVAL_BRACE_H}px; line-height: ${NAVAL_BRACE_H - 4}px; text-align: center; pointer-events: auto; touch-action: none;
  user-select: none; -webkit-user-select: none; font-size: var(--ui-fs-sm, 14px); letter-spacing: 0.16em; text-transform: uppercase; color: var(--ui-text); text-shadow: ${OUTLINED};
  background: ${T.groundButton}; border: 2px solid; border-color: ${T.stoneLit} ${T.stoneDim} ${T.stoneDark} ${T.stoneMid}; box-shadow: 0 0 0 1px var(--ui-outline); }
.dfnaval-brace.down { background: #2c2413; border-color: ${T.brassHi} ${T.brassLo} #5c3f1a ${T.brass}; color: ${T.gold}; }
/* SPYGLASS: the plate's Glass under a finger, over the Brace - a tap raises the captain's glass, the next lowers it */
.dfnaval-glassbtn { position: absolute; right: calc(18px + var(--nc-plate-w, ${NAVAL_PLATE_W}px) + 8px + env(safe-area-inset-right, 0px));
  bottom: calc(var(--nc-foot, ${NAVAL_PLATE_TOUCH_BOTTOM}px) + ${NAVAL_BRACE_H + 8}px + env(safe-area-inset-bottom, 0px)); box-sizing: border-box; width: ${NAVAL_BRACE_W}px;
  height: ${NAVAL_BRACE_H}px; line-height: ${NAVAL_BRACE_H - 4}px; text-align: center; pointer-events: auto; touch-action: none;
  user-select: none; -webkit-user-select: none; font-size: var(--ui-fs-sm, 14px); letter-spacing: 0.16em; text-transform: uppercase; color: var(--ui-text); text-shadow: ${OUTLINED};
  background: ${T.groundButton}; border: 2px solid; border-color: ${T.stoneLit} ${T.stoneDim} ${T.stoneDark} ${T.stoneMid}; box-shadow: 0 0 0 1px var(--ui-outline); }
.dfnaval-glassbtn.down { background: #2c2413; border-color: ${T.brassHi} ${T.brassLo} #5c3f1a ${T.brass}; color: ${T.gold}; }
.dfnaval-stack { position: absolute; left: 50%; top: calc(50% + ${NAVAL_AIM_DOWN}px * var(--hud-scale, 1)); transform: translateX(-50%) scale(var(--hud-scale, 1));
  transform-origin: 50% 0; display: flex; flex-direction: column; align-items: center; gap: 4px; width: max-content; text-align: center;
  max-width: var(--nc-stack-max, calc((100vw - 2 * (${NAVAL_PLATE_W}px + 30px)) / var(--hud-scale, 1))); }
.dfnaval-hud.short .dfnaval-stack { top: calc(50% + ${NAVAL_AIM_DOWN_SHORT}px * var(--hud-scale, 1)); }
.dfnaval-aim { font-size: 13px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--ui-text); text-shadow: ${OUTLINED}; text-wrap: balance; }
.dfnaval-aim-range { white-space: nowrap; }
.dfnaval-aim .dfnaval-aim-range { color: ${T.brassHi}; }
.dfnaval-aim.hot { color: #ffb4a6; }
.dfnaval-aim.hot .dfnaval-aim-range { color: #ff8a76; }
.dfnaval-aim.dim { color: #a39a86; }
.dfnaval-aim.dim .dfnaval-aim-range { color: #8f8670; }
.dfnaval-card { position: absolute; left: 50%; top: var(--nc-top); transform: translateX(-50%) scale(var(--nc-card-scale, var(--hud-scale, 1))); transform-origin: 50% 0;
  width: 400px; max-width: calc(86vw / var(--nc-card-scale, var(--hud-scale, 1))); padding: 7px 14px 8px;
  text-align: center; background: ${T.groundPanel}; border: 2px solid ${T.stoneLit}; }
.dfnaval-card-name { font-size: 15px; letter-spacing: 0.14em; text-transform: uppercase; color: var(--ui-text); text-shadow: ${OUTLINED}; }
.dfnaval-card.unknown .dfnaval-card-name { color: #b8c2ca; }   /* SPYGLASS: a hull whose colours are not made out */
.dfnaval-card.navy .dfnaval-card-name { color: #f1d0c6; }
.dfnaval-card.merchant .dfnaval-card-name { color: #f6e3a6; }
.dfnaval-card.hostile .dfnaval-card-name { color: #ffb4a6; }
.dfnaval-card.friendly .dfnaval-track.hull .dfnaval-fill { background: linear-gradient(180deg, #b9f0c4 0 2px, #5fc27c 2px 4px, #2f9152 4px 8px, #216b3b 8px 10px, #134526 10px); }
.dfnaval-card-sub { margin: 2px 0 6px; font-size: 11px; letter-spacing: 0.05em; color: #c9bfa4; text-shadow: 1px 1px 0 var(--ui-text-edge); }
.dfnaval-card .dfnaval-track { margin: 0 8px 4px; height: 10px; }
.dfnaval-card .dfnaval-track.sail { height: 5px; }
.dfnaval-card .dfnaval-track.crew { height: 5px; }   /* CARD-CREW: her men, as thin as her canvas */
.dfnaval-ghost { position: absolute; top: 0; bottom: 0; left: 0; width: 0; display: block; z-index: -1;
  background: linear-gradient(180deg, #fff6e4 0 1px, #f2a597 1px); opacity: 0.6; }
.dfnaval-chunk { position: absolute; top: 0; bottom: 0; display: none; z-index: 0; pointer-events: none; }
.dfnaval-chunk.fa, .dfnaval-chunk.fb { display: block; }
.dfnaval-chunk::before, .dfnaval-chunk::after { content: ''; position: absolute; top: 0; bottom: 0; opacity: 0;
  background: linear-gradient(180deg, #fff6e4 0 2px, #d8685a 2px calc(100% - 3px), #8a2820 calc(100% - 3px)); box-shadow: 0 0 0 1px var(--ui-outline); }
.dfnaval-chunk::before { left: 0; width: 55%; }
.dfnaval-chunk::after { left: 55%; right: 0; }
@media (prefers-reduced-motion: reduce) { .dfnaval-chunk { display: none !important; } }
.dfnaval-card-state { min-height: 14px; margin-top: 4px; font-size: var(--ui-fs-xs, 12px); letter-spacing: 0.1em; text-transform: uppercase; color: ${T.brassHi}; text-shadow: ${OUTLINED};
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* AUDIT BAY A10: one line, cut at the card's edge - the aside card's state ("friendly - patrolling off Copperhold
   Orchard") wrapped to a second and the card stood taller under the player's plate */
.dfnaval-card-state.board { color: ${T.gold}; }
.dfnaval-card-state.sinking { color: #ff8a76; }
.dfnaval-card-state.friendly { color: #9fe0a8; }
.dfnaval-card-state.hostile { color: #ff9c8a; }
.dfnaval-hud.aside .dfnaval-card { top: auto; left: auto; right: var(--nc-card-right, ${18 + NAVAL_PLATE_W + PLATE_GAP}px); bottom: var(--nc-foot, ${NAVAL_PLATE_BOTTOM}px);
  transform: scale(var(--hud-scale, 1)); transform-origin: 100% 100%; box-sizing: border-box; width: 300px; max-width: var(--nc-card-max, 300px); padding: 4px 10px 5px; }
.dfnaval-hud.touch.aside .dfnaval-card { right: calc(var(--nc-card-right, ${18 + NAVAL_PLATE_W + PLATE_GAP}px) + env(safe-area-inset-right, 0px));
  bottom: calc(var(--nc-foot, ${NAVAL_PLATE_TOUCH_BOTTOM}px) + env(safe-area-inset-bottom, 0px)); }
.dfnaval-hud.aside .dfnaval-card-name { font-size: var(--ui-fs-xs, 12px); letter-spacing: 0.1em; }
.dfnaval-hud.aside .dfnaval-card-sub { display: none; }
.dfnaval-hud.aside .dfnaval-card .dfnaval-track { height: 7px; margin-bottom: 3px; }
.dfnaval-hud.aside .dfnaval-card .dfnaval-track.sail, .dfnaval-hud.aside .dfnaval-card .dfnaval-track.crew { height: 4px; }
.dfnaval-hud.aside .dfnaval-card-state { font-size: 11px; min-height: 0; margin-top: 2px; }
.dfnaval-hud.short .dfnaval-plate { display: grid; grid-template-columns: repeat(3, 1fr); column-gap: 6px; }
.dfnaval-hud.short .dfnaval-plate > :not(.dfnaval-bar) { grid-column: 1 / -1; }
.dfnaval-hud.short .dfnaval-head { margin-bottom: 5px; }
.dfnaval-hud.short .dfnaval-bar { grid-template-columns: 1fr; gap: 2px; margin: 0 0 5px; }
.dfnaval-hud.short .dfnaval-bar-label { font-size: 11px; }
.dfnaval-hud.short .dfnaval-rose { grid-template-rows: auto auto; margin-top: 5px; }
.dfnaval-hud.short .dfnaval-gun.port, .dfnaval-hud.short .dfnaval-gun.starboard { grid-row: 1 / span 2; display: flex; flex-direction: column; justify-content: center; }
.dfnaval-hud.short .dfnaval-gun.stern { grid-row: 2; }
.dfnaval-hud.short .dfnaval-ship { display: none; }
.dfnaval-warn { position: absolute; left: 50%; top: calc(50% - ${NAVAL_WARN_UP}px * var(--hud-scale, 1)); transform: translateX(-50%) scale(var(--hud-scale, 1)); transform-origin: 50% 0; white-space: nowrap; padding: 3px 12px 4px;
  font-size: 15px; letter-spacing: 0.16em; text-transform: uppercase; color: #ffd9cf; text-shadow: ${OUTLINED};
  background: rgba(60, 12, 8, 0.72); border: 2px solid; border-color: #e0584a #5a130f #3d0d0a #b83a2e; box-shadow: 0 0 0 1px var(--ui-outline);
  animation: dfnaval-warn 0.5s steps(1) infinite; }
.dfnaval-warn .dfnaval-warn-key { color: ${T.brassHi}; }
.dfnaval-hud.short .dfnaval-warn { top: calc(50% - ${NAVAL_WARN_UP_SHORT}px * var(--hud-scale, 1)); }
@keyframes dfnaval-warn { 50% { color: #ff9c8a; border-color: #ff8a76 #7a1a12 #52110c #e0584a; } }
.dfnaval-tally { font-size: var(--ui-fs-xs, 12px); letter-spacing: 0.1em; text-transform: uppercase; color: var(--ui-text); text-shadow: ${OUTLINED}; text-wrap: balance; }
.dfnaval-tally .dfnaval-tally-hits { color: ${T.brassHi}; }
.dfnaval-hud.short .dfnaval-tally-rest { display: none; }
.dfnaval-tags { position: fixed; inset: 0; pointer-events: none; z-index: 3; overflow: hidden; ${PIXEL_FONT_CSS} }   /* AUDIT CAPTAIN'S SEA S17: under the glass (4), with the world's other labels */
.dfnaval-tag { position: absolute; left: 0; top: 0; display: flex; flex-direction: column; align-items: center; gap: 2px; white-space: nowrap;
  transform-origin: 0 0; will-change: transform, opacity; }
.dfnaval-tag-name { font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ui-text); text-shadow: ${OUTLINED}; }
.dfnaval-tag.navy .dfnaval-tag-name { color: #f1d0c6; }
.dfnaval-tag.merchant .dfnaval-tag-name { color: #f6e3a6; }
.dfnaval-tag.hostile .dfnaval-tag-name { color: #ffb4a6; }
.dfnaval-tag-bar { position: relative; width: ${NAVAL_TAG_BAR_W}px; height: 4px; background: #140d0a; box-shadow: 0 0 0 1px var(--ui-outline); }
.dfnaval-tag-bar > i { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(180deg, #f2a597 0 1px, #b53a2e 1px); }
.dfnaval-tag.target .dfnaval-tag-bar { box-shadow: 0 0 0 1px var(--ui-outline), 0 0 0 2px ${T.brassHi}; }
.dfnaval-tag.friendly .dfnaval-tag-bar > i { background: linear-gradient(180deg, #b8ffb8 0 1px, ${CREW_GREEN} 1px); }
.dfnaval-tag-line { font-size: 11px; letter-spacing: 0.06em; color: #c9bfa4; text-shadow: ${OUTLINED}; }
.dfnaval-tag-line:empty { display: none; }
.dfnaval-tag.friendly .dfnaval-tag-line { color: #bfe6c3; }
.dfnaval-tag.hostile .dfnaval-tag-line { color: #f0b9ae; }
.dfnaval-tag-state { font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: ${T.brassHi}; text-shadow: ${OUTLINED}; }
.dfnaval-tag-state:empty { display: none; }
.dfnaval-crew { position: absolute; left: 0; top: 0; width: ${CREW_BAR_W}px; height: 4px; background: #0b1409; box-shadow: 0 0 0 1px var(--ui-outline);
  transform-origin: 0 0; will-change: transform, opacity; }
.dfnaval-crew > i { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(180deg, #b8ffb8 0 1px, ${CREW_GREEN} 1px); }
.dfnaval-crew.mate { width: ${MATE_BAR_W}px; height: 5px; }
.dfnaval-crew-name { position: absolute; left: 50%; bottom: calc(100% + 2px); transform: translateX(-50%); white-space: nowrap; font-size: 11px;
  line-height: 1; color: ${CREW_GREEN}; text-shadow: ${OUTLINED}; }
.dfnaval-crew-name:empty, .dfnaval-crew-fx:empty { display: none; }
.dfnaval-crew-hp { margin-left: 4px; color: #e8f6e2; font-size: 11px; }
.dfnaval-crew-hp:empty { display: none; }
.dfnaval-crew-fx { position: absolute; left: 50%; top: calc(100% + 2px); transform: translateX(-50%); display: flex; gap: 1px; }
.dfnaval-crew-fxe { position: relative; width: ${MATE_FX_BOX}px; height: ${MATE_FX_BOX}px; box-shadow: 0 0 0 1px var(--ui-outline); background: #1b2618; overflow: hidden;
  display: grid; place-items: center; font-size: 7px; line-height: ${MATE_FX_BOX}px; text-align: center; color: #e8f6e2; }
/* AUDIT WK-U9: a debuff's ring in the party card's own red (.dfparty-fxe.debuff), 5.4:1 against a buff's black ring -
   #6b1d14 was 1.75:1, a debuff told from a buff by its hue alone */
.dfnaval-crew-fxe.debuff { box-shadow: 0 0 0 1px #e2554c; }
/* AUDIT WK-U8: THE FIT LAW (ui/iconFit.js) - the picture is made at the device size it is drawn at (drawCrewBars,
   spellIconPicture) and sized by its own numbers (showFitted), so it is copied pixel for pixel; never the 2x cut forced
   into a box under pixelated rendering */
.dfnaval-crew-fxe > img { image-rendering: pixelated; display: block; }
.dfnaval-tally.miss .dfnaval-tally-hits { color: #b3a684; }
.dfnaval-say { position: absolute; left: 0; top: 0; max-width: ${CREW_SAY_W}px; padding: 2px 7px 3px; font-size: 11px; line-height: 1.3;
  color: var(--ui-text); text-shadow: ${OUTLINED}; text-align: center; white-space: normal; text-wrap: balance;
  background: rgba(8, 10, 12, 0.62); box-shadow: 0 0 0 1px color-mix(in srgb, var(--ui-outline) 80%, transparent); transform-origin: 0 0; will-change: transform, opacity; }
.dfnaval-say::after { content: ''; position: absolute; left: 50%; bottom: -5px; margin-left: -4px; border: 4px solid transparent; border-bottom: 0; border-top-color: rgba(8, 10, 12, 0.62); }
.dfnaval-say.sing { color: ${T.brassHi}; font-style: italic; }
.dfnaval-say.shout { color: #ffc6b8; letter-spacing: 0.04em; }
`;

const pct = (v) => Math.max(0, Math.min(100, Math.round((Number(v) || 0) * 100)));
export const etherWatersWords = (e) => (e.veil ? t('naval.hud.veil', 'The Veil') : `${String(e.bandName ?? '').replace(/^./, (c) => c.toUpperCase())}, ${Math.max(0, Math.round(Number(e.depth) || 0))} ${Math.round(Number(e.depth) || 0) === 1 ? 'league' : 'leagues'} past the Veil`);
const SIDE_WORDS = Object.freeze({ bow: 'Bow', port: 'Port', starboard: 'Starboard', stern: 'Stern' });
const GUN_WORDS = Object.freeze({ long: 'long guns', swivel: 'swivels', heavy: 'great guns', chain: 'chasers', barrel: 'fire barrels' });
const SHOT_CHIP = Object.freeze({
  round: () => t('naval.shot.chip.round', 'round'), grape: () => t('naval.shot.chip.grape', 'grape'),
  chain: () => t('naval.shot.chip.chain', 'chain'), heated: () => t('naval.shot.chip.heated', 'heated'),
});
const SHOT_LINE = Object.freeze({
  round: () => t('naval.shot.line.round', 'round shot'), grape: () => t('naval.shot.line.grape', 'grapeshot'),
  chain: () => t('naval.shot.line.chain', 'chain shot'), heated: () => t('naval.shot.line.heated', 'heated shot'),
});
export const shotChipWord = (shot) => SHOT_CHIP[shot]?.() ?? '';
export const shotLineWord = (shot) => SHOT_LINE[shot]?.() ?? '';

function aimTail(a) {
  switch (a.state) {
    case 'reloading': return ` · reloading ${(Number(a.left) || 0).toFixed(1)}\u00a0s`;
    case 'braced': return t('naval.hud.tailBraced', ' · braced');
    case 'crippled': return t('naval.hud.tailSilent', ' · guns silent');
    case 'empty': return t('naval.hud.tailNoBarrels', ' · no barrels');
    default: return a.hot ? t('naval.hud.tailOnTarget', ' · on target') : '';
  }
}

function fightCard(b) {
  if (b.kind === 'board') {
    if (b.phase !== 'fight') return { name: `Grappling ${b.name}`, sub: t('naval.hud.hauling', 'Hauling alongside'), state: '', kind: '' };
    return {
      name: `Boarding ${b.name}`, sub: b.captain ? `Captain ${b.captain} · ${b.captainDown ? 'down' : 'standing'}` : '',
      state: `${b.down} of ${b.total} down - ${b.captainDown ? `they yield at ${b.yieldAt}` : t('naval.hud.defeatCaptain', 'defeat their captain')}`, kind: 'board',
    };
  }
  if (b.phase !== 'fight') return { name: `${b.name} grapples you`, sub: t('naval.hud.standBy', 'Stand by to repel boarders'), state: '', kind: 'sinking' };
  return { name: t('naval.hud.repel', 'Repel the boarders'), sub: `From ${b.name}`, state: b.raid ? t('naval.hud.holdDeck', 'Hold your deck') : `${b.down} of ${b.total} down`, kind: 'sinking' };
}

function cardState(t, board, key) {
  const mine = board != null && board.name === t.name;
  if (t.state === 'sinking') return { text: 'Going down', kind: 'sinking' };
  if (t.state === 'prize') return mine && board.kind === 'hold' ? { text: `Taken. ${key}: open hold`, kind: 'board' } : { text: 'Taken', kind: '' };
  if (t.boarded) return { text: 'Boarded', kind: '' };
  if (t.state === 'struck') {
    if (mine && board.kind === 'board') return { text: `Colors struck. ${key}: board`, kind: 'board' };
    return { text: 'Colors struck', kind: '' };
  }
  if (t.faction === 'unknown') return { text: 'Colors unknown', kind: '' };
  const stance = t.hostile ? 'Hostile' : t.friendly ? 'Friendly' : '';
  return { text: [stance, t.bound].filter(Boolean).join(' · '), kind: t.hostile ? 'hostile' : t.friendly ? 'friendly' : '' };
}

export function navalPadPrompts(model, codes = {}) {
  if (!model?.armed) return [];
  const rows = [];
  if (codes.aim) rows.push([[codes.aim], model.aiming ? t('naval.hud.padFire', 'Let go: fire') : t('naval.hud.padLay', 'Hold: lay the guns')]);
  if (codes.brace) rows.push([[codes.brace], t('naval.hud.padBrace', 'Hold: brace')]);
  const b = model.board;
  if (codes.board && model.aiming) rows.push([[codes.board], t('naval.hud.padHoldFire', 'Hold fire')]);
  else if (codes.board && b) rows.push([[codes.board], b.kind === 'hold' ? `Open ${b.name}'s hold` : b.kind === 'yard' ? t('naval.hud.shipwright', 'The shipwright') : `Board ${b.name}`]);
  return rows;
}

export function navalHudText(model, keys = {}, { touch = false } = {}) {
  if (!model) return null;
  const aimKey = keys.aim ?? t('naval.hud.keyAttack', 'Attack'), boardKey = touch ? t('naval.hud.keyTap', 'Tap') : (keys.board ?? t('naval.hud.keyActivate', 'Activate')), braceKey = keys.brace ?? t('naval.hud.keyBrace', 'Brace');
  const bracePress = touch ? t('naval.hud.holdBrace', 'hold Brace') : `${braceKey}: brace`;
  const batteries = (model.batteries ?? []).map((b) => ({
    side: b.side, word: SIDE_WORDS[b.side],
    count: b.gun === 'barrel' ? `${b.barrels ?? 0} barrel${b.barrels === 1 ? '' : 's'}` : `${b.guns} ${b.guns === 1 ? GUN_WORDS[b.gun].replace(/s$/, '') : GUN_WORDS[b.gun]}`,
    fill: pct((b.loaded ?? b.ready) ? 1 : b.progress), ready: !!b.ready, fresh: !!b.fresh, active: !!b.active, empty: b.gun === 'barrel' && !(b.barrels > 0),
    load: b.gun === 'barrel' ? '' : shotChipWord(b.shot), shot: b.gun === 'barrel' ? null : b.shot ?? null,
    secs: b.gun === 'barrel' || (b.loaded ?? b.ready) || !(b.left > 0) ? '' : t('naval.gun.secs', '{n}s', { n: Math.ceil(b.left) }),
  }));
  const a = model.aim;
  const aim = a ? {
    text: a.barrel ? `${SIDE_WORDS[a.side]} · roll a fire barrel` : `${SIDE_WORDS[a.side]} ${a.side === 'bow' || a.side === 'stern' ? 'chasers' : 'broadside'}${a.shot ? `, ${shotLineWord(a.shot)}` : ''} - `,
    range: a.barrel ? '' : `${a.range} m${a.range >= a.max - 1 ? ' (longest)' : ''}`,
    hot: !!a.hot && (a.state ?? 'ready') === 'ready', dim: !!a.state && a.state !== 'ready', target: aimTail(a),
  } : null;
  const tgt = model.target;
  const st = tgt ? cardState(tgt, model.board, boardKey) : null;
  const card = tgt ? {
    id: tgt.id ?? tgt.name, name: tgt.name, faction: tgt.faction, hostile: !!tgt.hostile, friendly: !!tgt.friendly && !tgt.hostile,
    sub: [tgt.classLine, tgt.captain ? `Captain ${tgt.captain}` : null, `${tgt.distance} m`].filter(Boolean).join(' · '),
    hull: tgt.hull == null ? null : pct(tgt.hull), sail: tgt.sail == null ? null : pct(tgt.sail),
    crew: tgt.crew == null ? null : pct(tgt.crew),
    state: st.text, stateKind: st.kind,
  } : null;
  const ship = model.ship;
  const plate = ship ? {
    id: ship.id ?? null, name: ship.name, waters: [model.ether ? etherWatersWords(model.ether) : `${model.notoriety.crown} waters${model.waters === 'deep' ? t('naval.hud.deep', ', deep') : ''}`, ship.spirits ? `crew ${ship.spirits.toLowerCase()}` : null, ship.order ?? null].filter(Boolean).join(' · '), anchors: model.ether ? 0 : model.notoriety.level,
    hull: pct(ship.hull), sail: ship.sail == null ? null : pct(ship.sail), crew: ship.crew == null ? null : pct(ship.crew),
    chips: [ship.wrecked ? 'wreck' : null, ship.fire ? 'fire' : null, ship.braced ? 'brace' : null, ship.repairing ? 'repair' : ship.mending ? 'mend' : null].filter(Boolean),
    batteries,
    blow: ship.blow ?? null,
    hint: model.aiming && model.armed && !ship.wrecked ? `${touch ? t('naval.hud.lift', 'Lift') : t('naval.hud.letGo', 'Let go')} to fire · ${boardKey}: hold fire`
      : model.board ? `${boardKey}: ${model.board.kind === 'hold' ? `open ${model.board.name}'s hold` : model.board.kind === 'yard' ? model.board.name : `board ${model.board.name}`}`
      : ship.wrecked ? (ship.repairing ? t('naval.hud.crippledCrew', 'Crippled, crew repairing') : ship.repairOrdered ? t('naval.hud.crippledOrdered', 'Crippled, repairs ordered') : ship.stores > 0 ? t('naval.hud.crippledOrder', 'Crippled. Order repairs, or make for port') : t('naval.hud.crippledPort', 'Crippled. Make for port and a shipwright'))
      : !model.armed ? t('naval.hud.noGuns', 'No guns aboard')
      : `${touch ? t('naval.hud.holdDrag', 'Hold and drag') : `Hold ${aimKey}`} to aim · ${bracePress}`,
    brace: touch && !!model.armed,
  } : null;
  const warn = model.incoming ? { text: 'Broadside', key: touch ? t('naval.hud.keyBrace', 'Brace') : bracePress } : null;
  const tl = model.tally;
  const tally = tl ? {
    hits: `${tl.hits} of ${tl.balls} ${tl.balls === 1 ? 'ball' : 'balls'} struck`, miss: tl.hits === 0,
    rest: [tl.holed ? `${tl.holed} below the waterline` : null, tl.rig ? `${tl.rig} in the rigging` : null, tl.men ? t('naval.tally.men', '{n, plural, one {# crew down} other {# crew down}}', { n: tl.men }) : null].filter(Boolean).map((x) => ` - ${x}`).join(''),
  } : null;
  const fight = model.boarding?.name ? fightCard(model.boarding) : null;
  return { plate, aim, card, warn, tally, fight };
}
const CHIP_WORDS = Object.freeze({ wreck: 'Crippled', fire: 'On fire', brace: 'Braced', mend: 'Mending', repair: 'Repairing' });

let root = null, parts = null;
let shown = {};
let touchBrace = false;
let touchGlass = 0;

export function navalTouchBrace() { return touchBrace; }
export function navalTouchGlass() { const tapped = touchGlass > 0; touchGlass = 0; return tapped; }

function el(doc, tag, cls, text = null) {
  const n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
const addSheet = (doc, id, text) => {
  if (doc.getElementById?.(id)) return false;
  const st = doc.createElement('style');
  st.id = id;
  st.textContent = text;
  (doc.head ?? doc.body)?.append(st);
  return true;
};
export const navalKitCss = () => scopeRules(frameCss(), (sel) => sel.includes('dfnaval'));
export function injectNavalKit(doc = globalThis.document) {
  return false;
  return addSheet(doc, NAVAL_KIT_STYLE_ID, navalKitCss());
}
function injectSheets(doc) {
  addSheet(doc, NAVAL_HUD_STYLE_ID, NAVAL_HUD_CSS);
  injectNavalKit(doc);
  if (doc.head) injectEnhancedFonts(doc);
}

function bar(doc, kind, label) {
  const row = el(doc, 'div', 'dfnaval-bar');
  const track = el(doc, 'div', `dfnaval-track ${kind}`);
  const fill = el(doc, 'i', 'dfnaval-fill');
  track.append(fill);
  row.append(el(doc, 'span', 'dfnaval-bar-label', label), track);
  return { row, track, fill };
}

function build(doc) {
  injectSheets(doc);
  root = el(doc, 'div', 'dfnaval-hud');
  root.setAttribute?.('aria-hidden', 'true');
  const card = el(doc, 'div', 'dfnaval-card');
  const cardName = el(doc, 'div', 'dfnaval-card-name');
  const cardSub = el(doc, 'div', 'dfnaval-card-sub');
  const cardHull = el(doc, 'div', 'dfnaval-track hull'); const cardHullFill = el(doc, 'i', 'dfnaval-fill');
  const cardGhost = el(doc, 'i', 'dfnaval-ghost'), cardChunks = [el(doc, 'i', 'dfnaval-chunk'), el(doc, 'i', 'dfnaval-chunk')];
  cardHull.append(cardGhost, cardHullFill, ...cardChunks);
  const cardSail = el(doc, 'div', 'dfnaval-track sail'); const cardSailFill = el(doc, 'i', 'dfnaval-fill'); cardSail.append(cardSailFill);
  const cardState = el(doc, 'div', 'dfnaval-card-state');
  const cardCrew = el(doc, 'div', 'dfnaval-track crew'); const cardCrewFill = el(doc, 'i', 'dfnaval-fill'); cardCrew.append(cardCrewFill);
  card.append(cardName, cardSub, cardHull, cardSail, cardCrew, cardState);
  const aim = el(doc, 'div', 'dfnaval-aim');
  const aimText = el(doc, 'span', 'dfnaval-aim-text'), aimRange = el(doc, 'span', 'dfnaval-aim-range'), aimTarget = el(doc, 'span', 'dfnaval-aim-target');
  aim.append(aimText, aimRange, aimTarget);
  const warn = el(doc, 'div', 'dfnaval-warn');
  const warnText = el(doc, 'span', 'dfnaval-warn-text'), warnKey = el(doc, 'span', 'dfnaval-warn-key');
  warn.append(warnText, el(doc, 'span', null, ' · '), warnKey);
  const tallyEl = el(doc, 'div', 'dfnaval-tally');
  const tallyHits = el(doc, 'span', 'dfnaval-tally-hits'), tallyRest = el(doc, 'span', 'dfnaval-tally-rest');
  tallyEl.append(tallyHits, tallyRest);
  const stack = el(doc, 'div', 'dfnaval-stack');
  stack.append(aim, tallyEl);
  const plate = el(doc, 'div', 'dfnaval-plate');
  const head = el(doc, 'div', 'dfnaval-head');
  const name = el(doc, 'span', 'dfnaval-name');
  const waters = el(doc, 'span', 'dfnaval-waters');
  const watersWord = el(doc, 'span', 'dfnaval-waters-word');
  const anchorsBox = el(doc, 'span', 'dfnaval-anchors');
  const anchors = [0, 1, 2, 3].map(() => { const a = el(doc, 'i', 'dfnaval-anchor'); anchorsBox.append(a); return a; });
  waters.append(watersWord, anchorsBox);
  head.append(name, waters);
  const hull = bar(doc, 'hull', 'Hull'), sail = bar(doc, 'sail', 'Sails'), crew = bar(doc, 'crew', 'Crew');
  const plateGhost = el(doc, 'i', 'dfnaval-ghost'), plateChunks = [el(doc, 'i', 'dfnaval-chunk'), el(doc, 'i', 'dfnaval-chunk')];
  hull.track.prepend(plateGhost);
  hull.track.append(...plateChunks);
  const chips = el(doc, 'div', 'dfnaval-chips');
  const rose = el(doc, 'div', 'dfnaval-rose');
  const guns = {};
  for (const side of ['bow', 'port', 'starboard', 'stern']) {
    const g = el(doc, 'div', `dfnaval-gun ${side}`);
    const fill = el(doc, 'i', 'dfnaval-gun-fill');
    const word = el(doc, 'span', 'dfnaval-gun-side', SIDE_WORDS[side]);
    const count = el(doc, 'span', 'dfnaval-gun-count');
    const load = el(doc, 'span', 'dfnaval-gun-load');
    g.append(fill, word, count, load);
    guns[side] = { g, fill, count, load };
    rose.append(g);
  }
  rose.append(el(doc, 'i', 'dfnaval-ship'));
  const hint = el(doc, 'div', 'dfnaval-hint');
  const brace = el(doc, 'div', 'dfnaval-brace', t('naval.hud.keyBrace', 'Brace'));
  const hold = (on) => (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); touchBrace = on; };
  brace.addEventListener?.('touchstart', hold(true), { passive: false });
  brace.addEventListener?.('touchend', hold(false), { passive: false });
  brace.addEventListener?.('touchcancel', hold(false));
  const glassBtn = el(doc, 'div', 'dfnaval-glassbtn', t('naval.hud.glass', 'Glass'));
  glassBtn.addEventListener?.('touchstart', (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); touchGlass++; }, { passive: false });
  plate.append(head, hull.row, sail.row, crew.row, chips, rose, hint);
  root.append(card, warn, stack, plate, brace, glassBtn);
  (doc.body ?? doc.documentElement)?.append(root);
  parts = { card, cardName, cardSub, cardHull, cardHullFill, cardGhost, cardChunks, cardSail, cardSailFill, cardCrew, cardCrewFill, plateGhost, plateChunks, cardState, aim, aimText, aimRange, aimTarget, warn, warnText, warnKey, tally: tallyEl, tallyHits, tallyRest, stack, plate, name, watersWord, anchors, hull, sail, crew, chips, rose, guns, hint, brace, glassBtn };
  shown = {};
  touchBrace = false; touchGlass = 0;
}

let hudClock = 0;
const cardBar = { s: null };
const plateBar = { s: null };
function stowChunk(c) { stopFlash(c); if (c && c.className !== 'dfnaval-chunk') c.className = 'dfnaval-chunk'; }
const running = new WeakMap();
const stillMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
function stopFlash(node) { for (const a of running.get(node) ?? []) a.cancel(); running.delete(node); }
/**
 * @param {any} node
 * @param {Keyframe[]} frames
 * @param {number} ms
 * @param {{ pseudo?: string, fill?: FillMode, then?: () => void, settle?: boolean }} [o]
 */
function flash(node, frames, ms, { pseudo, fill, then, settle } = {}) {
  if (!node?.animate || stillMotion()) return;
  if (settle) void node.ownerDocument?.defaultView?.getComputedStyle?.(node)?.boxShadow;
  const a = node.animate(frames, { duration: ms, ...(pseudo ? { pseudoElement: pseudo } : {}), ...(fill ? { fill } : {}) });
  if (then) a.onfinish = then;
  running.set(node, [...(running.get(node) ?? []), a]);
}
const READY_FLASH = [{ boxShadow: '0 0 0 1px #050608, 0 0 12px 2px rgba(243,207,134,0.95)', easing: 'steps(7, end)' }, { boxShadow: '0 0 0 1px #050608, 0 0 0 0 rgba(243,207,134,0)' }];
const BAR_HIT = [{ boxShadow: '0 0 10px rgba(255,138,118,0.85)', easing: 'steps(3, end)' }, { boxShadow: 'none' }];
const CARD_HIT = [{ borderColor: '#fff6e4', boxShadow: '0 0 10px rgba(255,138,118,0.85)', easing: 'steps(3, end)' }, { borderColor: FRAME_HEX.stoneLit, boxShadow: 'none' }];
const CHUNK_L = [{ opacity: 1, transform: 'translate(0, 0)', easing: 'steps(8, end)' }, { offset: 0.25, opacity: 1, transform: 'translate(-1px, 3px)', easing: 'steps(8, end)' }, { opacity: 0, transform: 'translate(-4px, 22px)' }];
const CHUNK_R = [{ opacity: 1, transform: 'translate(0, 0)', easing: 'steps(8, end)' }, { offset: 0.35, opacity: 1, transform: 'translate(2px, 5px)', easing: 'steps(8, end)' }, { opacity: 0, transform: 'translate(5px, 28px)' }];
function barLoss(bar, id, pct, dt, key, ghost, chunks, hit, hitFrames) {
  let state = bar.s;
  if (!state || state.id !== id) {
    for (const c of chunks) stowChunk(c);
    stopFlash(hit);
    state = bar.s = { id, g: stepGhost(null, pct, 0), n: -1 };
  }
  const prev = state.g;
  const g = stepGhost(prev, pct, dt);
  state.g = g;
  width(key, ghost, Math.round(g.at * 10) / 10);
  if (prev.pct - g.pct >= CARD_CHUNK_MIN_LOSS) {
    const { index, cls: frame } = chunkFrame(++state.n);
    const c = chunks[index];
    c.style.left = `${g.pct.toFixed(1)}%`;
    c.style.width = `${(prev.pct - g.pct).toFixed(1)}%`;
    c.className = `dfnaval-chunk ${frame}`;
    stopFlash(c);
    flash(c, CHUNK_L, 560, { pseudo: '::before', fill: 'forwards' });
    flash(c, CHUNK_R, 640, { pseudo: '::after', fill: 'forwards', then: () => stowChunk(c) });
    stopFlash(hit);
    flash(hit, hitFrames, CARD_HIT_S * 1000);
  }
}
const put = (key, node, text) => { if (shown[key] !== text) { shown[key] = text; node.textContent = text; } };
const cls = (key, node, name) => { if (shown[key] !== name) { shown[key] = name; node.className = name; } };
const show = (key, node, on) => { if (shown[key] !== on) { shown[key] = on; node.style.display = on ? '' : 'none'; } };
const width = (key, node, v) => { if (shown[key] !== v) { shown[key] = v; node.style.width = `${v}%`; } };

const rectOf = (n) => { const r = n?.getBoundingClientRect?.(); return r && (r.width || r.height) ? r : null; };
const standing = (n) => { try { return (n.ownerDocument?.defaultView ?? globalThis).getComputedStyle?.(n)?.visibility !== 'hidden'; } catch { return true; } };
const foeStep = (doc) => (doc.querySelector?.('.hud-foe.on.blade') ? NAVAL_BLADE_STEP : doc.querySelector?.('.hud-foe.on') ? NAVAL_FOE_STEP : 0);
const setVar = (name, v) => { if (shown[name] !== v) { shown[name] = v; root.style.setProperty?.(name, v); } };

function placeParts({ key, W, H, scale, short, touch, bottom, vitals, quick, helm, p, braceOn, kc, colTop }) {
  shown.layoutKey = key; shown.layoutAt = hudClock;
  const plateW = parts.plate.offsetWidth || NAVAL_PLATE_W, plateH = parts.plate.offsetHeight || 0;
  const cw = kc != null ? Math.min(NAVAL_CARD_W * kc, 0.86 * W) : 0;
  const band = cw > 0 ? { left: (W - cw) / 2, right: (W + cw) / 2, bottom: colTop + NAVAL_CARD_H * kc } : null;
  const head = H / 2 + (short ? NAVAL_AIM_DOWN_SHORT : NAVAL_AIM_DOWN) * scale, sf = head + NAVAL_STACK_H * scale;
  const warn = { bottom: H / 2 - ((short ? NAVAL_WARN_UP_SHORT : NAVAL_WARN_UP) - NAVAL_WARN_H) * scale, half: (touch ? NAVAL_WARN_HALF_TOUCH : NAVAL_WARN_HALF) * scale + PLATE_GAP };
  const at = p && W > 0 && H > 0
    ? platePlace({ scale, W, H, plateW, plateH, bottom, vitals: rectOf(vitals), over: [helm, band], bands: [warn, { bottom: sf, half: NAVAL_STACK_HALF * scale + PLATE_GAP }] })
    : { scale, bottom };
  const pw = p ? Math.round(plateW * at.scale) : 0;
  const right = 18 + (p ? pw + (braceOn ? 8 + NAVAL_BRACE_W : 0) + PLATE_GAP : 0);
  const q = rectOf(quick);
  const rows = [H - at.bottom - NAVAL_CARD_ASIDE_H * scale, H - at.bottom];
  const from = q && q.bottom > rows[0] && q.top < rows[1] ? q.right + PLATE_GAP : 18;
  let half = W / 2 - 18;
  if (p && H - at.bottom - plateH * at.scale < sf) half = Math.min(half, W / 2 - 18 - pw - PLATE_GAP);
  if (q && q.top < sf && q.bottom > head) half = Math.min(half, W / 2 - q.right - PLATE_GAP);
  setVar('--nc-plate-scale', String(Math.round(at.scale * 1000) / 1000));
  setVar('--nc-plate-w', `${pw}px`);
  setVar('--nc-foot', `${at.bottom}px`);
  setVar('--nc-card-right', `${right}px`);
  if (W > 0) {
    setVar('--nc-card-max', `${Math.max(0, Math.floor((W - right - from) / Math.max(scale, 0.01)))}px`);
    setVar('--nc-stack-max', `${Math.max(0, Math.floor((2 * half) / Math.max(scale, 0.01)))}px`);
  }
}

export function drawNavalHud(model, { covered = false, doc = globalThis.document, keys = {}, scale = 1, under = null, touch = false, dt = 0, vitals = null, quick = null, compass = null, glassUp = false } = {}) {
  const want = !covered && !!model;
  if (!root) {
    if (!want || !doc?.createElement) return;
    build(doc);
  }
  show('root', root, want);
  hudClock += Math.max(0, Number(dt) || 0);
  if (!want) { shown.braceBtn = false; touchBrace = false; for (const c of parts.cardChunks) stowChunk(c); cardBar.s = null; for (const c of parts.plateChunks) stowChunk(c); plateBar.s = null; return; }
  const t = navalHudText(model, keys, { touch });
  const c = t.card ?? t.fight;
  const p = t.plate;
  const braceOn = !!p?.brace;
  const win = doc.defaultView ?? globalThis;
  const W = win.innerWidth ?? 0, H = win.innerHeight ?? 0;
  const short = H > 0 && H <= NAVAL_SHORT_H * scale;
  const bottom = compass ? Math.round(compass.h) + PLATE_GAP : touch ? NAVAL_PLATE_TOUCH_BOTTOM : NAVAL_PLATE_BOTTOM;
  const key = [W, H, scale, touch, bottom, p ? `${p.sail != null}${p.crew != null}${p.batteries.length > 0}${p.chips.length > 0}${braceOn}${p.hint}` : '-'].join('|');
  const due = key !== shown.layoutKey || hudClock - shown.layoutAt >= PLATE_LAYOUT_S;
  const read = !under || !!c || due;
  const helm = under && read && standing(under) ? rectOf(under) : null;
  const foot = helm?.bottom ?? 0;
  if (due) shown.foe = foot > 0 ? 0 : foeStep(doc);
  if (read) {
    const colTop = foot > 0 ? Math.ceil(foot) + NAVAL_CARD_GAP : cardTopPx(scale, shown.foe ?? 0);
    const k = !(H > 0) ? scale : short ? null : cardScale({ scale, H, top: colTop, warn: !!p });
    shown.col = { colTop, kc: k, cx: foot > 0 && k != null ? cardCentreUnder(helm, W, k) : null };
  }
  const { colTop, kc, cx } = shown.col;
  const aside = kc == null;
  if (shown.scale !== scale) { shown.scale = scale; root.style.setProperty?.('--hud-scale', String(scale)); }
  cls('rootc', root, `dfnaval-hud${touch ? ' touch' : ''}${compass ? ' classic' : ''}${short ? ' short' : ''}${aside ? ' aside' : ''}`);
  show('plate', parts.plate, !!p);
  if (shown.braceBtn !== braceOn) { shown.braceBtn = braceOn; parts.brace.style.display = braceOn ? '' : 'none'; if (!braceOn) touchBrace = false; }
  cls('bracec', parts.brace, braceOn && touchBrace ? 'dfnaval-brace down' : 'dfnaval-brace');
  const glassOn = !!p && touch;
  if (shown.glassBtn !== glassOn) { shown.glassBtn = glassOn; parts.glassBtn.style.display = glassOn ? '' : 'none'; if (!glassOn) touchGlass = 0; }
  cls('glassc', parts.glassBtn, glassUp ? 'dfnaval-glassbtn down' : 'dfnaval-glassbtn');
  if (p) {
    put('name', parts.name, p.name);
    put('waters', parts.watersWord, p.waters);
    for (let i = 0; i < 4; i++) cls(`anchor${i}`, parts.anchors[i], i < p.anchors ? 'dfnaval-anchor on' : 'dfnaval-anchor');
    width('hull', parts.hull.fill, p.hull);
    barLoss(plateBar, p.id, p.hull, dt, 'plateg', parts.plateGhost, parts.plateChunks, parts.hull.track, BAR_HIT);
    cls('hullLow', parts.hull.track, p.hull <= 25 ? 'dfnaval-track hull low' : 'dfnaval-track hull');
    cls('rosec', parts.rose, `dfnaval-rose${p.blow ? ` blow-${p.blow}` : ''}`);
    show('sailRow', parts.sail.row, p.sail != null);
    if (p.sail != null) width('sail', parts.sail.fill, p.sail);
    show('crewRow', parts.crew.row, p.crew != null);
    if (p.crew != null) width('crew', parts.crew.fill, p.crew);
    const chipKey = p.chips.join(',');
    if (shown.chips !== chipKey) {
      shown.chips = chipKey;
      parts.chips.textContent = '';
      for (const c of p.chips) parts.chips.append(el(doc, 'span', `dfnaval-chip ${c}`, CHIP_WORDS[c]));
    }
    for (const side of ['bow', 'port', 'starboard', 'stern']) {
      const g = parts.guns[side];
      const b = p.batteries.find((x) => x.side === side);
      show(`gun-${side}`, g.g, !!b);
      if (!b) continue;
      cls(`gunc-${side}`, g.g, `dfnaval-gun ${side}${b.ready ? ' ready' : ''}${b.active ? ' active' : ''}${b.empty ? ' gun-empty' : ''}${p.blow === side ? ' struck' : ''}`);
      if (shown[`gunfr-${side}`] !== b.fresh) { shown[`gunfr-${side}`] = b.fresh; if (b.fresh) { stopFlash(g.g); flash(g.g, READY_FLASH, READY_FLASH_S * 1000, { settle: true }); } }
      put(`gunn-${side}`, g.count, b.count);
      put(`gunl-${side}`, g.load, b.secs ? `${b.load}${b.load ? ' ' : ''}${b.secs}` : b.load);
      cls(`gunlc-${side}`, g.load, `dfnaval-gun-load${b.shot ? ` shot-${b.shot}` : ''}`);
      if (shown[`gunf-${side}`] !== b.fill) { shown[`gunf-${side}`] = b.fill; g.fill.style.height = `${b.fill}%`; }
    }
    show('rose', parts.rose, p.batteries.length > 0);
    put('hint', parts.hint, p.hint);
  }
  if (due) placeParts({ key, W, H, scale, short, touch, bottom, vitals: compass ? null : vitals, quick, helm, p, braceOn, kc, colTop });
  show('aim', parts.aim, !!t.aim);
  if (t.aim) {
    cls('aimc', parts.aim, t.aim.hot ? 'dfnaval-aim hot' : t.aim.dim ? 'dfnaval-aim dim' : 'dfnaval-aim');
    put('aimt', parts.aimText, short && t.aim.range ? '' : t.aim.text);
    put('aimr', parts.aimRange, t.aim.range);
    put('aimg', parts.aimTarget, t.aim.target);
  }
  show('warn', parts.warn, !!t.warn);
  if (t.warn) { put('warnt', parts.warnText, t.warn.text); put('warnk', parts.warnKey, t.warn.key); }
  show('tally', parts.tally, !!t.tally && !(short && t.aim));
  if (t.tally) {
    cls('tallyc', parts.tally, t.tally.miss ? 'dfnaval-tally miss' : 'dfnaval-tally');
    put('tallyh', parts.tallyHits, t.tally.hits);
    put('tallyr', parts.tallyRest, t.tally.rest);
  }
  show('card', parts.card, !!c);
  if (c) {
    const top = !aside && foot > 0 ? `${colTop}px` : '';
    if (shown.cardTop !== top) { shown.cardTop = top; parts.card.style.top = top; }
    const left = top && cx != null ? `${Math.round(cx)}px` : '';
    if (shown.cardLeft !== left) { shown.cardLeft = left; parts.card.style.left = left; }
    setVar('--nc-card-scale', aside ? '' : String(Math.round(kc * 1000) / 1000));
    const bars = t.card?.hull != null;
    if (bars) barLoss(cardBar, t.card.id, t.card.hull, dt, 'cardg', parts.cardGhost, parts.cardChunks, parts.card, CARD_HIT);
    if (!bars) { for (const x of parts.cardChunks) stowChunk(x); stopFlash(parts.card); cardBar.s = null; }
    cls('cardc', parts.card, t.card ? `dfnaval-card ${t.card.faction}${t.card.hostile ? ' hostile' : ''}${t.card.friendly ? ' friendly' : ''}` : 'dfnaval-card fight');
    put('cardn', parts.cardName, c.name);
    put('cards', parts.cardSub, c.sub);
    show('cardhull', parts.cardHull, bars);
    if (bars) width('cardh', parts.cardHullFill, t.card.hull);
    show('cardsail', parts.cardSail, t.card?.sail != null);
    if (t.card?.sail != null) width('cardsl', parts.cardSailFill, t.card.sail);
    show('cardcrew', parts.cardCrew, t.card?.crew != null);
    if (t.card?.crew != null) width('cardcr', parts.cardCrewFill, t.card.crew);
    put('cardst', parts.cardState, t.card ? t.card.state : c.state);
    const kind = t.card ? t.card.stateKind : c.kind;
    cls('cardstc', parts.cardState, `dfnaval-card-state${kind ? ` ${kind}` : ''}`);
  }
}

let tagRoot = null;
/** @type {any[]} */
let tagSlots = [];
let tagHeld = new Set();
export function tagState(t) {
  return t.state === 'afloat' && !t.boarded ? '' : cardState(t, null, '').text;
}
export const TAG_DETAIL_M = 400;
export function tagLine(t) {
  if (!((t.distance ?? Infinity) <= TAG_DETAIL_M)) return '';
  return [t.line, t.bound].filter(Boolean).join(' · ');
}
export const tagAlpha = (d, reach, from = TAG_FADE_FROM) => 1 - (1 - TAG_FADE_TO) * Math.max(0, Math.min(1, ((d ?? 0) - from) / Math.max(1, reach - from)));
export const TAG_FOCUS_PX = 140;
export const TAG_NAME_CHAR_W = 7.6;
export const TAG_LINE_CHAR_W = 7.4;
export const TAG_STATE_CHAR_W = 7.9;
export const TAG_TEXT_H = 13;
export const TAG_ROW_GAP = 2;
export const TAG_BAR_H = 4;
export const TAG_CLEAR = 3;
export const TAG_HOLD = 8;
export function navalTagBox(t, detail = false, scale = 1) {
  const line = detail ? tagLine(t) : '', state = tagState(t);
  const w = Math.max(String(t.name ?? '').length * TAG_NAME_CHAR_W, line.length * TAG_LINE_CHAR_W, state.length * TAG_STATE_CHAR_W, NAVAL_TAG_BAR_W) * scale;
  const rows = 1 + (line ? 1 : 0) + (state ? 1 : 0);
  const h = (rows * (TAG_TEXT_H + TAG_ROW_GAP) + TAG_BAR_H) * scale;
  return { left: t.x - w / 2, right: t.x + w / 2, top: t.y - h, bottom: t.y };
}
export function layoutNavalTags(points, { scale = 1, focus = null, held = null } = {}) {
  const list = (points ?? []).filter(Boolean);
  let lead = list.find((t) => t.target) ?? null;
  if (!lead && focus) {
    let best = TAG_FOCUS_PX * scale;
    for (const t of list) {
      const d = Math.hypot(t.x - focus.x, t.y - focus.y);
      if (d <= best) { best = d; lead = t; }
    }
  } else if (!lead) {
    for (const t of list) if (!lead || (t.distance ?? Infinity) < (lead.distance ?? Infinity)) lead = t;
  }
  const rank = (t) => (t === lead ? 0 : t.hostile ? 1 : 2);
  const order = [...list].sort((a, b) => rank(a) - rank(b) || (a.distance ?? Infinity) - (b.distance ?? Infinity));
  const placed = [], keep = new Map();
  for (const t of order) {
    const detail = t === lead && tagLine(t) !== '';
    const b = navalTagBox(t, detail, scale);
    const pad = (TAG_CLEAR + (held?.has(t.id) ? TAG_HOLD : 0)) * scale;
    if (placed.some((q) => b.left - pad < q.right && b.right + pad > q.left && b.top - pad < q.bottom && b.bottom + pad > q.top)) continue;
    placed.push(b);
    keep.set(t, detail);
  }
  return list.filter((t) => keep.has(t)).map((t) => ({ ...t, detail: keep.get(t) }));
}
export function drawNavalTags(points, { covered = false, doc = globalThis.document, scale = 1, reach = 700, focus = null } = {}) {
  const want = covered ? [] : layoutNavalTags(points, { scale, focus, held: tagHeld });
  const drawn = new Set(want.map((t) => t.id));
  tagHeld = new Set((covered ? [] : points ?? []).filter((t) => t && !drawn.has(t.id)).map((t) => t.id));
  if (!tagRoot) {
    if (!want.length || !doc?.createElement) return;
    injectSheets(doc);
    tagRoot = el(doc, 'div', 'dfnaval-tags');
    tagRoot.setAttribute?.('aria-hidden', 'true');
    (doc.body ?? doc.documentElement)?.append(tagRoot);
  }
  while (tagSlots.length < want.length) {
    const n = el(doc, 'div', 'dfnaval-tag');
    const name = el(doc, 'span', 'dfnaval-tag-name'), line = el(doc, 'span', 'dfnaval-tag-line'), bar = el(doc, 'span', 'dfnaval-tag-bar'), fill = el(doc, 'i'), state = el(doc, 'span', 'dfnaval-tag-state');
    bar.append(fill);
    n.append(name, line, bar, state);
    tagRoot.append(n);
    tagSlots.push({ n, name, line, fill, state, k: {} });
  }
  tagSlots.forEach((slot, i) => {
    const t = want[i];
    const on = !!t;
    if (slot.k.on !== on) { slot.k.on = on; slot.n.style.display = on ? '' : 'none'; }
    if (!t) return;
    const set = (key, v, write) => { if (slot.k[key] !== v) { slot.k[key] = v; write(v); } };
    set('cls', `dfnaval-tag ${t.faction}${t.hostile ? ' hostile' : ''}${t.friendly && !t.hostile ? ' friendly' : ''}${t.target ? ' target' : ''}`, (v) => { slot.n.className = v; });
    set('name', t.name, (v) => { slot.name.textContent = v; });
    set('line', t.detail ? tagLine(t) : '', (v) => { slot.line.textContent = v; });
    set('hull', pct(t.hull), (v) => { slot.fill.style.width = `${v}%`; });
    set('state', tagState(t), (v) => { slot.state.textContent = v; });
    set('at', `translate(${Math.round(t.x)}px, ${Math.round(t.y)}px) scale(${scale}) translate(-50%, -100%)`, (v) => { slot.n.style.transform = v; });
    set('a', String(Math.round(tagAlpha(t.distance, reach) * Math.max(0, Math.min(1, t.fade ?? 1)) * 100) / 100), (v) => { slot.n.style.opacity = v; });
  });
}

let crewSlots = [];
export function drawCrewBars(points, { covered = false, doc = globalThis.document, scale = 1, fxPicture = null } = {}) {
  const want = covered ? [] : points ?? [];
  if (!tagRoot) {
    if (!want.length || !doc?.createElement) return;
    injectSheets(doc);
    tagRoot = el(doc, 'div', 'dfnaval-tags');
    tagRoot.setAttribute?.('aria-hidden', 'true');
    (doc.body ?? doc.documentElement)?.append(tagRoot);
  }
  while (crewSlots.length < want.length) {
    const n = el(doc, 'div', 'dfnaval-crew'), fill = el(doc, 'i');
    const name = el(doc, 'span', 'dfnaval-crew-name'), word = el(doc, 'span'), hp = el(doc, 'span', 'dfnaval-crew-hp'), fx = el(doc, 'div', 'dfnaval-crew-fx');
    name.append(word, hp);
    n.append(fill, name, fx);
    tagRoot.append(n);
    crewSlots.push({ n, fill, word, hp, fx, k: {} });
  }
  const dpr = clampDpr(screenDpr() * scale);
  const iconOf = fxPicture ?? spellIconPicture;
  crewSlots.forEach((slot, i) => {
    const p = want[i];
    const on = !!p;
    if (slot.k.on !== on) { slot.k.on = on; slot.n.style.display = on ? '' : 'none'; }
    if (!p) return;
    const set = (key, v, write) => { if (slot.k[key] !== v) { slot.k[key] = v; write(v); } };
    set('share', pct(p.share), (v) => { slot.fill.style.width = `${v}%`; });
    const mate = typeof p.name === 'string' && p.name.length > 0;
    set('cls', mate ? 'dfnaval-crew mate' : 'dfnaval-crew', (v) => { slot.n.className = v; });
    set('name', mate ? p.name : '', (v) => { slot.word.textContent = v; });
    set('hp', mate && Number.isFinite(p.hp) && Number.isFinite(p.hpMax) && p.hpMax > 0 ? `${Math.max(0, Math.round(p.hp))}/${Math.round(p.hpMax)}` : '', (v) => { slot.hp.textContent = v; });
    const fx = mate && Array.isArray(p.fx) ? p.fx.slice(0, MATE_FX_MAX) : [];
    const pics = fx.map((e) => { try { return iconOf(e.i, { box: MATE_FX_BOX, dpr }); } catch { return null; } });
    set('fx', `${partyFxKey(fx)}#${pics.map((u) => (u ? 1 : 0)).join('')}@${dpr}`, () => {
      slot.fx.replaceChildren?.();
      fx.forEach((e, k) => {
        const tile = el(doc, 'span', `dfnaval-crew-fxe${e.d ? ' debuff' : ''}`);
        if (pics[k]) { const img = el(doc, 'img'); img.alt = ''; tile.append(showFitted(img, pics[k])); } else tile.textContent = partyFxAbbrev(e.n);
        tile.setAttribute?.('title', `${e.n || t('naval.hud.spell', 'Spell')} - ${e.r} rounds`);
        slot.fx.append(tile);
      });
    });
    set('at', `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) scale(${scale}) translate(-50%, -100%)`, (v) => { slot.n.style.transform = v; });
    set('a', String(Math.round(tagAlpha(p.distance, CREW_BAR_RANGE, CREW_FADE_FROM) * 100) / 100), (v) => { slot.n.style.opacity = v; });
  });
}

let saySlots = [];
let sayMemory = crewSayMemory();
export function drawCrewLines(points, { covered = false, doc = globalThis.document, scale = 1, dt = 0 } = {}) {
  const want = covered ? [] : layoutCrewLines(points, { scale, memory: sayMemory, dt, top: 0 });
  if (!tagRoot) {
    if (!want.length || !doc?.createElement) return;
    injectSheets(doc);
    tagRoot = el(doc, 'div', 'dfnaval-tags');
    tagRoot.setAttribute?.('aria-hidden', 'true');
    (doc.body ?? doc.documentElement)?.append(tagRoot);
  }
  while (saySlots.length < want.length) {
    const n = el(doc, 'div', 'dfnaval-say');
    tagRoot.append(n);
    saySlots.push({ n, k: {} });
  }
  saySlots.forEach((slot, i) => {
    const p = want[i];
    const on = !!p;
    if (slot.k.on !== on) { slot.k.on = on; slot.n.style.display = on ? '' : 'none'; }
    if (!p) return;
    const set = (key, v, write) => { if (slot.k[key] !== v) { slot.k[key] = v; write(v); } };
    set('text', p.text, (v) => { slot.n.textContent = v; });
    set('kind', p.kind === 'sing' || p.kind === 'shout' ? `dfnaval-say ${p.kind}` : 'dfnaval-say', (v) => { slot.n.className = v; });
    set('at', `translate(${Math.round(p.x)}px, ${Math.round(p.y - p.lift)}px) scale(${scale}) translate(-50%, calc(-100% - ${CREW_SAY_LIFT}px))`, (v) => { slot.n.style.transform = v; });
    set('a', String(Math.round(tagAlpha(p.distance, CREW_SAY_RANGE, CREW_SAY_FADE_FROM) * 100) / 100), (v) => { slot.n.style.opacity = v; });
    set('z', String(CREW_SAY_MAX - i), (v) => { slot.n.style.zIndex = v; });
  });
}

export function destroyNavalHud() {
  root?.remove?.();
  root = null; parts = null; shown = {}; touchBrace = false; touchGlass = 0; cardBar.s = null; plateBar.s = null; hudClock = 0;
  tagRoot?.remove?.();
  tagRoot = null; tagSlots = []; tagHeld = new Set(); crewSlots = []; saySlots = []; sayMemory = crewSayMemory();
}
