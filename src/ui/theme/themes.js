// The interface themes. A theme is data: a value for every design token (tokens.js), the tokens a control's
// lettering takes when it differs from the page's (onControl), which decoration it wears and what the picker says
// about it. A theme holds no window, no handler and no rule of play: adding one is adding an entry here.

import { TOKEN_NAMES } from './tokens.js';
import { THEME_IDS } from './themeIds.js';
import { PIXEL_STACK } from '../pixelifyFive.js';
import { FRAME_HEX, frameImage, GRAIN, MARBLE, GRIT } from './frameArt.js';

const READ = `var(--dfo-text-font, ${PIXEL_STACK})`;

// What the themes share: sizes, shape, motion and the colours that carry a meaning in play.
const BASE = Object.freeze({
  '--ui-health': '#c8483a', '--ui-magicka': '#4f6fd4', '--ui-fatigue': '#3fa162',
  '--ui-hostile': '#e0584a', '--ui-friendly': '#6fbf8a',
  '--ui-rarity-common': '#e9e4d9', '--ui-rarity-magic': '#6f9ee8', '--ui-rarity-rare': '#e4c34f',
  '--ui-rarity-legendary': '#e07a2e', '--ui-rarity-aetheric': '#bfe8ff', '--ui-rarity-artifact': '#b57bee',
  '--ui-rarity-gilded': '#ff3b4a',
  '--ui-font': READ, '--ui-font-title': READ, '--ui-font-data': READ,
  '--ui-fs-xs': '12px', '--ui-fs-sm': '14px', '--ui-fs-md': '16px', '--ui-fs-lg': '19px', '--ui-fs-xl': '24px',
  '--ui-lh': '1.4', '--ui-title-case': 'uppercase', '--ui-title-track': '0.08em',
  '--ui-radius': '0px', '--ui-pad': '16px', '--ui-gap': '8px', '--ui-row': '34px', '--ui-control': '36px',
  '--ui-frame-width': '12px',
  '--ui-dur-fast': '90ms', '--ui-dur': '180ms', '--ui-dur-slow': '420ms',
  '--ui-ease': 'cubic-bezier(0.2, 0.8, 0.2, 1)', '--ui-ease-out': 'cubic-bezier(0.4, 0, 1, 1)',
  '--ui-tone-keep': '100%', '--ui-tone-base': '#000000', '--ui-wash-keep': '100%',
});

// Stone's ground: grit and marble under the grain.
const STONE_TEXTURE = `${GRIT(0.55)} 0 0 / 96px 96px, ${MARBLE(1, 0.2)}, ${GRAIN}`;
// The window frames, cut from each theme's own tones (frameArt.js).
const CLASSIC_FRAME = Object.freeze({ outline: '#0c0c0b', stoneHi: '#d2d2c6', stoneLit: '#a8a89c', stoneMid: '#84847a', stoneLo: '#62625b',
  stoneDim: '#3a3a36', stoneDark: '#222220', brassHi: '#f3ef2c', brass: '#c9b82e', brassLo: '#8a7d1c', brassDark: '#4a430e' });
const WOOD_FRAME = Object.freeze({ outline: '#140b04', stoneHi: '#a87a4a', stoneLit: '#7a5230', stoneMid: '#53351d', stoneLo: '#3a2414',
  stoneDim: '#2a1a0e', stoneDark: '#1c1108', brassHi: '#f4e04c', brass: '#c8a52a', brassLo: '#7a5a12', brassDark: '#3d2a08' });

const SLATE = Object.freeze({
  ...BASE,
  '--ui-page': '#0e1013', '--ui-surface': 'rgba(12,14,18,0.93)', '--ui-surface-raised': 'rgba(15,17,22,0.92)',
  '--ui-surface-sunk': 'rgba(5,6,8,0.55)', '--ui-surface-hover': 'rgba(192,138,62,0.12)',
  '--ui-surface-selected': 'rgba(192,138,62,0.22)', '--ui-chip': 'rgba(12,14,18,0.84)',
  '--ui-rail': '#171b21', '--ui-track': 'rgba(8,9,12,0.85)',
  '--ui-overlay': 'rgba(4,5,7,0.62)', '--ui-texture': GRAIN,
  '--ui-text': '#e9e4d9', '--ui-text-dim': '#9a9486', '--ui-text-mute': '#8a8372', '--ui-title': '#f3cf86',
  '--ui-heading': '#d9a85a', '--ui-mark': 'rgb(243,239,44)', '--ui-text-edge': '#050608', '--ui-text-shadow': '1px 1px 0 #050608',
  '--ui-accent': '#c08a3e', '--ui-accent-hi': '#f3cf86', '--ui-accent-lo': '#7a5424', '--ui-accent-dark': '#3d2a12',
  '--ui-on-accent': '#14100a',
  '--ui-line': '#2b323b', '--ui-line-soft': 'rgba(163,152,128,0.26)', '--ui-line-strong': '#7a7260',
  '--ui-outline': '#050608', '--ui-edge-hi': '#c2b79a', '--ui-edge-lit': '#9a9079', '--ui-edge-mid': '#7a7260',
  '--ui-edge-lo': '#5a5446', '--ui-edge-dim': '#3a352a', '--ui-edge-dark': '#25221b', '--ui-frame': frameImage(FRAME_HEX),
  '--ui-btn': '#1c1f26', '--ui-btn-hi': '#262a33', '--ui-btn-text': '#e9e4d9',
  '--ui-btn-primary': '#2a2217', '--ui-btn-primary-hi': '#3a2e1c', '--ui-btn-primary-text': '#f3cf86',
  '--ui-btn-danger': '#241514', '--ui-btn-danger-hi': '#321b19', '--ui-btn-danger-text': '#f4dfd8',
  '--ui-btn-disabled': 'rgba(12,14,18,0.6)',
  '--ui-input': 'rgba(4,5,7,0.7)', '--ui-input-line': '#3a352a', '--ui-input-text': '#e9e4d9',
  '--ui-scroll-track': 'rgba(5,6,8,0.5)', '--ui-scroll-thumb': '#5a5446',
  '--ui-tip': 'rgba(12,14,18,0.96)', '--ui-tip-line': '#7a7260', '--ui-tip-text': '#e9e4d9',
  '--ui-focus': '#f3cf86', '--ui-shadow': '4px 4px 0 6px rgba(0,0,0,0.42)',
  '--ui-shadow-soft': '3px 3px 0 1px rgba(0,0,0,0.4)',
  '--ui-ok': '#6fbf8a', '--ui-warn': '#e0b050', '--ui-danger': '#e0705c', '--ui-info': '#7fb4e6',
});

// Classic: the original game's carved stone and its yellow lettering.
const STONE = Object.freeze({
  ...SLATE,
  '--ui-page': '#1c1c1a', '--ui-surface': '#51514c', '--ui-surface-raised': '#5a5a54',
  '--ui-surface-sunk': '#2f2f2c', '--ui-surface-hover': 'rgba(243,239,44,0.12)',
  '--ui-surface-selected': 'rgba(243,239,44,0.24)', '--ui-chip': 'rgba(60,60,56,0.9)',
  '--ui-rail': '#4a4a45', '--ui-track': 'rgba(24,24,22,0.85)',
  '--ui-overlay': 'rgba(0,0,0,0.55)', '--ui-texture': STONE_TEXTURE, '--ui-frame': frameImage(CLASSIC_FRAME),
  '--ui-text': '#f4efc8', '--ui-text-dim': '#d0caa6', '--ui-text-mute': '#a39e80', '--ui-title': '#f3ef2c',
  '--ui-heading': '#f3ef2c', '--ui-mark': '#f3ef2c', '--ui-text-edge': '#16160e',
  '--ui-text-shadow': '1px 1px 0 #16160e, 2px 2px 0 rgba(0,0,0,0.35)',
  '--ui-accent': '#e6d23a', '--ui-accent-hi': '#f3ef2c', '--ui-accent-lo': '#8a7d1c', '--ui-accent-dark': '#4a430e',
  '--ui-on-accent': '#1c1a08',
  '--ui-line': '#2a2a27', '--ui-line-soft': 'rgba(0,0,0,0.3)', '--ui-line-strong': '#b4b4a8',
  '--ui-outline': '#0c0c0b', '--ui-edge-hi': '#d2d2c6', '--ui-edge-lit': '#a8a89c', '--ui-edge-mid': '#84847a',
  '--ui-edge-lo': '#62625b', '--ui-edge-dim': '#3a3a36', '--ui-edge-dark': '#222220',
  '--ui-btn': '#4a4a45', '--ui-btn-hi': '#5f5f58', '--ui-btn-text': '#f3ef2c',
  '--ui-btn-primary': '#7d6f1c', '--ui-btn-primary-hi': '#9a8a26', '--ui-btn-primary-text': '#fffbc0',
  '--ui-btn-danger': '#7a1612', '--ui-btn-danger-hi': '#9a1f18', '--ui-btn-danger-text': '#f3ef2c',
  '--ui-btn-disabled': 'rgba(40,40,38,0.7)',
  '--ui-input': 'rgba(30,30,28,0.75)', '--ui-input-line': '#1a1a18', '--ui-input-text': '#f4efc8',
  '--ui-scroll-track': '#2f2f2c', '--ui-scroll-thumb': '#84847a',
  '--ui-tip': '#3c3c38', '--ui-tip-line': '#b4b4a8', '--ui-tip-text': '#f4efc8',
  '--ui-focus': '#f3ef2c',
  '--ui-font': PIXEL_STACK, '--ui-font-title': PIXEL_STACK, '--ui-font-data': PIXEL_STACK,
  '--ui-title-track': '0.04em',
});

// The two Grimoire themes: ink on parchment, gold on wood.
const PARCHMENT = Object.freeze({
  ...BASE,
  '--ui-page': '#1c1108', '--ui-surface': '#cca568', '--ui-surface-raised': 'rgba(92,56,24,0.1)',
  '--ui-surface-sunk': 'rgba(43,26,12,0.14)', '--ui-surface-hover': 'rgba(142,26,16,0.1)',
  '--ui-surface-selected': 'rgba(142,26,16,0.2)', '--ui-chip': '#53351d',
  '--ui-rail': 'rgba(92,56,24,0.1)', '--ui-track': 'rgba(43,26,12,0.28)',
  '--ui-overlay': 'rgba(20,11,4,0.6)', '--ui-texture': 'none',
  '--ui-text': '#2b1a0c', '--ui-text-dim': '#5b3b1f', '--ui-text-mute': '#80603e', '--ui-title': '#8e1a10',
  '--ui-heading': '#8e1a10', '--ui-mark': '#8e1a10', '--ui-text-edge': 'transparent', '--ui-text-shadow': 'none',
  '--ui-accent': '#8e1a10', '--ui-accent-hi': '#8e1a10', '--ui-accent-lo': '#5a0a06', '--ui-accent-dark': '#3a0603',
  '--ui-on-accent': '#f4e04c',
  '--ui-line': 'rgba(43,26,12,0.45)', '--ui-line-soft': 'rgba(43,26,12,0.22)', '--ui-line-strong': '#2b1a0c',
  '--ui-outline': 'rgba(65,38,22,0.45)', '--ui-edge-hi': '#a87a4a', '--ui-edge-lit': '#7a5230', '--ui-edge-mid': '#53351d',
  '--ui-edge-lo': '#3a2414', '--ui-edge-dim': '#2a1a0e', '--ui-edge-dark': '#1c1108', '--ui-frame': frameImage(WOOD_FRAME),
  '--ui-btn': '#53351d', '--ui-btn-hi': '#7a5230', '--ui-btn-text': '#f4e04c',
  '--ui-btn-primary': '#8e1a10', '--ui-btn-primary-hi': '#b52418', '--ui-btn-primary-text': '#f4e04c',
  '--ui-btn-danger': '#5a0a06', '--ui-btn-danger-hi': '#8e1a10', '--ui-btn-danger-text': '#f4e04c',
  '--ui-btn-disabled': 'rgba(58,36,20,0.45)',
  '--ui-input': 'rgba(255,245,215,0.38)', '--ui-input-line': 'rgba(43,26,12,0.55)', '--ui-input-text': '#2b1a0c',
  '--ui-scroll-track': 'rgba(43,26,12,0.15)', '--ui-scroll-thumb': '#53351d',
  '--ui-tip': '#d7b47a', '--ui-tip-line': '#2b1a0c', '--ui-tip-text': '#2b1a0c',
  '--ui-focus': '#b52418', '--ui-shadow': '6px 8px 0 rgba(0,0,0,0.4)', '--ui-shadow-soft': '2px 3px 0 rgba(0,0,0,0.35)',
  '--ui-ok': '#2c6a3a', '--ui-warn': '#7a4a00', '--ui-danger': '#8e1a10', '--ui-info': '#1f4f9e',
  '--ui-health': '#a3122e', '--ui-magicka': '#1f4f9e', '--ui-fatigue': '#2c6a3a',
  '--ui-hostile': '#8e1a10', '--ui-friendly': '#2c6a3a',
  '--ui-rarity-common': '#2b1a0c', '--ui-rarity-magic': '#1f4f9e', '--ui-rarity-rare': '#5c4600',
  '--ui-rarity-legendary': '#9a4210', '--ui-rarity-aetheric': '#1d6a86', '--ui-rarity-artifact': '#5e2a96',
  '--ui-rarity-gilded': '#a3122e',
  '--ui-title-track': '0.06em',
  '--ui-tone-keep': '42%', '--ui-tone-base': '#120a04', '--ui-wash-keep': '28%',
});

// GrimoireUI as its author drew it: the darker scroll for a page, and titles in the book's own mixed case.
const SCROLL = Object.freeze({ ...PARCHMENT, '--ui-surface': '#bd8f52', '--ui-title-case': 'none', '--ui-title-track': '0.02em' });

// On wood (a button, a tab, a chip, a title bar) the lettering is gold and cream, and coloured words keep their own
// colour again.
const ON_WOOD = Object.freeze({
  '--ui-text': '#f3e2b0', '--ui-text-dim': '#d7b47a', '--ui-text-mute': '#a88a5a', '--ui-title': '#f4e04c',
  '--ui-heading': '#f4e04c', '--ui-mark': '#f4e04c', '--ui-text-edge': '#1c1108', '--ui-outline': '#140b04',
  '--ui-accent': '#d9a85a', '--ui-accent-hi': '#f3cf86', '--ui-accent-lo': '#7a5424', '--ui-accent-dark': '#3d2a12',
  '--ui-line': 'rgba(244,224,76,0.35)', '--ui-line-soft': 'rgba(244,224,76,0.18)', '--ui-focus': '#f4e04c',
  '--ui-ok': '#8fd6a0', '--ui-warn': '#f0c060', '--ui-danger': '#ff9a86', '--ui-info': '#9cc8f2',
  '--ui-rarity-common': '#f3e2b0', '--ui-rarity-magic': '#8fb6f2', '--ui-rarity-rare': '#f0d468',
  '--ui-rarity-legendary': '#f09a52', '--ui-rarity-aetheric': '#cdeeff', '--ui-rarity-artifact': '#c99af4',
  '--ui-rarity-gilded': '#ff6a76',
  '--ui-tone-keep': '100%', '--ui-wash-keep': '100%',
});

// The palettes Enhanced Plus may be recoloured with. Each is a handful of token overrides over Slate.
export const PALETTES = Object.freeze({
  slate: Object.freeze({ name: 'Slate', swatch: '#171b21', tokens: Object.freeze({}) }),
  stone: Object.freeze({ name: 'Stone', swatch: '#6a6a64', tokens: Object.freeze({
    '--ui-rail': '#4a4a45', '--ui-texture': STONE_TEXTURE, '--ui-page': '#3c3c38', '--ui-surface': '#51514c', '--ui-surface-raised': '#5a5a54', '--ui-line': '#77776f',
    '--ui-btn': '#4a4a45', '--ui-btn-hi': '#5f5f58', '--ui-chip': 'rgba(60,60,56,0.9)', '--ui-input': 'rgba(30,30,28,0.75)' }) }),
  iron: Object.freeze({ name: 'Iron', swatch: '#2f3844', tokens: Object.freeze({
    '--ui-rail': '#1f262f', '--ui-page': '#161b22', '--ui-surface': '#232a33', '--ui-surface-raised': '#28303a', '--ui-line': '#3a4552',
    '--ui-btn': '#2c3440', '--ui-btn-hi': '#36404d', '--ui-chip': 'rgba(28,34,42,0.9)', '--ui-input': 'rgba(8,10,14,0.75)' }) }),
  ember: Object.freeze({ name: 'Ember', swatch: '#3a1a14', tokens: Object.freeze({
    '--ui-rail': '#24110d', '--ui-page': '#1a0d0a', '--ui-surface': '#2a1510', '--ui-surface-raised': '#301914', '--ui-line': '#4a2a22',
    '--ui-btn': '#3a1d16', '--ui-btn-hi': '#4a261c', '--ui-chip': 'rgba(40,20,15,0.9)', '--ui-input': 'rgba(14,6,4,0.75)' }) }),
  forest: Object.freeze({ name: 'Forest', swatch: '#1c2e22', tokens: Object.freeze({
    '--ui-rail': '#122018', '--ui-page': '#0c140f', '--ui-surface': '#15231a', '--ui-surface-raised': '#1a2b20', '--ui-line': '#2c4234',
    '--ui-btn': '#1f3226', '--ui-btn-hi': '#284030', '--ui-chip': 'rgba(20,34,25,0.9)', '--ui-input': 'rgba(5,10,7,0.75)' }) }),
  night: Object.freeze({ name: 'Night', swatch: '#18203a', tokens: Object.freeze({
    '--ui-rail': '#121831', '--ui-page': '#0b0f1c', '--ui-surface': '#131a30', '--ui-surface-raised': '#182038', '--ui-line': '#2c3656',
    '--ui-btn': '#1c2542', '--ui-btn-hi': '#263052', '--ui-chip': 'rgba(20,26,48,0.9)', '--ui-input': 'rgba(5,7,14,0.75)' }) }),
});
export const DEFAULT_PALETTE = 'slate';

// Over the world, where no page lies under a piece (a HUD chip, a feed, a tracker), a parchment theme letters in
// cream and gold on dark wood, and the colours that carry a meaning are the bright ones again.
const pick = (from, keys) => Object.fromEntries(keys.map((k) => [k, from[k]]));
const OVER_WORLD = Object.freeze({
  ...ON_WOOD,
  ...pick(SLATE, ['--ui-health', '--ui-magicka', '--ui-fatigue', '--ui-hostile', '--ui-friendly']),
  '--ui-surface': 'rgba(28,17,8,0.93)', '--ui-surface-raised': 'rgba(38,23,11,0.92)', '--ui-surface-sunk': 'rgba(10,6,2,0.6)',
  '--ui-surface-hover': 'rgba(244,224,76,0.12)', '--ui-surface-selected': 'rgba(244,224,76,0.2)',
  '--ui-chip': 'rgba(28,17,8,0.86)', '--ui-rail': '#1c1108', '--ui-track': 'rgba(10,6,2,0.8)',
  '--ui-input': 'rgba(10,6,2,0.7)', '--ui-input-line': '#53351d', '--ui-input-text': '#f3e2b0',
  '--ui-text-shadow': '1px 1px 0 #1c1108', '--ui-line-strong': '#a87a4a',
});

// family: which decoration sheet the theme wears ('stone' the carved frame, 'parchment' the Grimoire's book).
// tokens: the values a page (a window, a panel) shows. onControl: what changes on a control. overWorld: what changes
// where no page lies under a piece. palette: a fixed palette, or null where the player picks one. dressOptions: the Grimoire's choices, fixed for a
// theme that is a faithful copy and null where the player sets them. canvasPack: the art pack the few canvas-drawn
// windows load. textFont: the reading face the theme starts with (the player's own Text font choice wins).
const theme = (def) => Object.freeze({ onControl: null, overWorld: null, palette: null, dressOptions: null, canvasPack: null, ...def });

export const THEMES = Object.freeze({
  classic: theme({
    id: 'classic', name: 'Classic', by: 'After the original game',
    blurb: 'Carved grey stone and Daggerfall’s yellow lettering in the pixel face, for the feel of 1996.',
    family: 'stone', palette: 'stone', textFont: 'game', tokens: STONE,
    swatches: ['#51514c', '#a8a89c', '#f3ef2c', '#7a1612'],
  }),
  enhanced: theme({
    id: 'enhanced', name: 'Enhanced Plus', by: 'Embertales',
    blurb: 'Dark slate framed in stone and brass. Easy on the eyes at night, and it can be recoloured.',
    family: 'stone', textFont: 'book', tokens: SLATE,
    swatches: ['#171b21', '#7a7260', '#c08a3e', '#e9e4d9'],
  }),
  grimoire: theme({
    id: 'grimoire', name: 'GrimoireUI', by: 'After GrimoireUI',
    blurb: 'Parchment and wood with the Grimoire’s own lettering, compass and paintings, as its author drew them.',
    family: 'parchment', textFont: 'book', tokens: SCROLL, onControl: ON_WOOD, overWorld: OVER_WORLD, canvasPack: 'grimoire',
    dressOptions: Object.freeze({ pages: 'scroll', backdrop: 'desk', vitals: 'row', spellbook: 'pack', dial: 'pack', text: 'pack', compass: 'pack' }),
    swatches: ['#b57e40', '#53351d', '#8e1a10', '#f4e04c'],
  }),
  'bunnyfall-grimoire': theme({
    id: 'bunnyfall-grimoire', name: 'Embertales Grimoire', by: 'Embertales, in GrimoireUI’s art',
    blurb: 'An open book on a desk: cream pages, readable ink and red-and-gold buttons. Your vitals show as glass vials.',
    family: 'parchment', textFont: 'book', tokens: PARCHMENT, onControl: ON_WOOD, overWorld: OVER_WORLD,
    swatches: ['#d7b47a', '#3a2414', '#8e1a10', '#f4e04c'],
  }),
});

export const themeById = (id) => THEMES[id] ?? null;
export const themeList = () => THEME_IDS.map((id) => THEMES[id]);

// Every theme must give every token a value. Returns the gaps: [] when the themes are whole.
export function themeGaps(themes = THEMES, names = TOKEN_NAMES) {
  const gaps = [];
  for (const id of THEME_IDS) {
    const th = themes[id];
    if (!th) { gaps.push(`${id}: no such theme`); continue; }
    for (const n of names) if (th.tokens[n] === undefined || th.tokens[n] === '') gaps.push(`${id}: ${n}`);
    for (const n of Object.keys(th.tokens)) if (!names.includes(n)) gaps.push(`${id}: ${n} is not a token`);
    for (const n of Object.keys(th.onControl ?? {})) if (!names.includes(n)) gaps.push(`${id} onControl: ${n} is not a token`);
    for (const n of Object.keys(th.overWorld ?? {})) if (!names.includes(n)) gaps.push(`${id} overWorld: ${n} is not a token`);
  }
  for (const [pid, p] of Object.entries(PALETTES)) for (const n of Object.keys(p.tokens)) if (!names.includes(n)) gaps.push(`palette ${pid}: ${n} is not a token`);
  return gaps;
}
