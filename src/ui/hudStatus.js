// @ts-check
import { DISEASE_NAMES, diseaseIncubating } from '../afflictions/diseases.js';
import { HUD_NEED_WORDS, levelSaid } from '../systems/survival/status.js';
import { t } from './textManager.js';
import { roundsShort } from '../world/clockRate.js';

export const STAT_TILE = 36;
export const STAT_PIC = 32;
export const STAT_GAP = 8;
export const STAT_AIR = 8;
export const STAT_LIFT = 8;
export const STAT_TIGHT_ROWS = 3;
export const STAT_WIDE_COLUMNS = 2;
export const STAT_SHORT_QUERY = '(max-height: 500px)';
/** @typedef {{ tile: number, pic: number, gap: number, colGap: number }} StatMetrics */
/** @type {Readonly<{ full: StatMetrics, short: StatMetrics }>} */
export const STAT_METRICS = Object.freeze({
  full: Object.freeze({ tile: STAT_TILE, pic: STAT_PIC, gap: STAT_GAP, colGap: 14 }),
  short: Object.freeze({ tile: 28, pic: 24, gap: 6, colGap: 10 }),
});
export const STAT_MIDDLE_CLEAR = 24;
export const STAT_NAME_MAX = 120;
export const STAT_NAME_GAP = 8;

export const STATUS_GLYPHS = Object.freeze({
  rested: Object.freeze({ pal: { f: '#ffb02a', y: '#fff0a0', w: '#9a6a3a', d: '#5a3a1e' }, rows: [
    '................', '......kkkk......', '......kffk......', '.....kkffkk.....',
    '.....kffffk.....', '....kkfyyfkk....', '....kfyyyyfk....', '...kkfyyyyfkk...',
    '...kfffyyfffk...', '..kkkffffffkkk..', '.kkwwkkkkkkwwkk.', 'kkwwwddkkddwwwkk',
    'kwwkkwwddwwkkwwk', 'kkkkkkkwwkkkkkkk', '......kkkk......', '................',
  ] }),
  hunger: Object.freeze({ pal: { a: '#c8763a', b: '#e8a060', c: '#8a4a22', w: '#efe6cf' }, rows: [
    '................', '......kkkkkkk...', '.....kkbbbaakk..', '....kkbbbaaaakk.',
    '....kbbbaaaaaak.', '....kbbaaaaaaak.', '....kbaaaaaaack.', '....kaaaaaaacck.',
    '....kaaaaaaccck.', '...kkaaaaaccckk.', '.kkkwaaaacckkk..', 'kkwwwwkkkkkk....',
    'kwwwwkk.........', 'kwwwwk..........', 'kkwwwk..........', '.kkkkk..........',
  ] }),
  thirst: Object.freeze({ pal: { a: '#5d8fe0', b: '#b7d3ff', c: '#2f5cab' }, rows: [
    '................', '......kkkk......', '......kaak......', '.....kkaakk.....',
    '.....kaaaak.....', '....kkaaaakk....', '....kbaaaaak....', '...kkbaaaaakk...',
    '..kkabaaaaaakk..', '..kaabaaaaacck..', '..kaabaaaaccck..', '..kkabaaaccckk..',
    '...kaaaacccck...', '...kkkaccckkk...', '.....kkkkkk.....', '................',
  ] }),
  sleep: Object.freeze({ pal: { a: '#e8dfa8', c: '#b8a860', z: '#b7c8ff' }, rows: [
    '.........kkkkkkk', '.........kzzzzzk', '.........kkkkzkk', '...kkkk...kkzkk.',
    '..kkaak..kkzkkkk', '.kkaaak..kzzzzzk', 'kkaaakk..kkkkkkk', 'kaaaak..........',
    'kaaaakk.........', 'kaaaaakk........', 'kaaaaackk.kkk...', 'kaaaaccckkkck...',
    'kkaaccccccckk...', '.kkcccccccck....', '..kkccccckkk....', '...kkkkkkk......',
  ] }),
  wet: Object.freeze({ pal: { a: '#aab4c4', b: '#dde4ee', c: '#7a8496', r: '#7fc7ff' }, rows: [
    '................', '......kkkkkkk...', '.....kkbbbbbk...', '..kkkkbbbbbbkk..',
    '.kkaaaaaaaaaakk.', '.kaaaaaaaaaaaak.', '.kaaaaaaaaaaaak.', '.kkaaaaaaaaaaak.',
    '..kccccccccccck.', '..kkkkkkkkkcckk.', '...krrkkrkkkrk..', '...krkkkrkkkrk..',
    '..kkrkkrrkkrkk..', '..krkkkrkkkrk...', '..kkk.kkk.kkk...', '................',
  ] }),
  hot: Object.freeze({ pal: { a: '#ffb02a', b: '#fff0a0', r: '#ff7a2a' }, rows: [
    '......kkkk......', '......krrk......', '..kkkkkrrkkkkk..', '..krrkkkkkkrrk..',
    '..krrkkkkkkrrk..', '..kkkkbbaakkkk..', 'kkkkkbbaaaakkkkk', 'krrkkbaaaaakkrrk',
    'krrkkaaaaaakkrrk', 'kkkkkaaaaaakkkkk', '..kkkkaaaakkkk..', '..krrkkkkkkrrk..',
    '..krrkkkkkkrrk..', '..kkkkkrrkkkkk..', '......krrk......', '......kkkk......',
  ] }),
  cold: Object.freeze({ pal: { a: '#cfeeff', b: '#ffffff' }, rows: [
    '................', '.....kkkkkk.....', '..kkkkaaaakkkk..', '..kakkkaakkkak..',
    '..kkakkaakkakk..', '.kkkkakaakakkkk.', '.kakkkabbakkkak.', '.kaaaabbbbaaaak.',
    '.kaaaabbbbaaaak.', '.kakkkabbakkkak.', '.kkkkakaakakkkk.', '..kkakkaakkakk..',
    '..kakkkaakkkak..', '..kkkkaaaakkkk..', '.....kkkkkk.....', '................',
  ] }),
  stiff: Object.freeze({ pal: { w: '#efe6cf', c: '#b8ab8c', r: '#e0584a' }, rows: [
    '.........kkkk...', '.........kcckk..', '.........kccckk.', '...kkk...kcckckk',
    '...krkk.kkccccck', '..kkkrkkkcccccck', '..krkkkkccckkkkk', '..kkkkkwwckk....',
    '....kkwwwkk.....', 'kkkkkwwwkkkkk...', 'kwwwwwwkkkkrk...', 'kwwwwwkk.krkkk..',
    'kkwkwwk..kkkrk..', '.kkwwck....kkk..', '..kkcck.........', '...kkkk.........',
  ] }),
  drunk: Object.freeze({ pal: { a: '#c8963a', b: '#e8c070', c: '#7a5424', f: '#fff8e8' }, rows: [
    '......kkk.......', '..kkkkkfkk......', '.kkffffffkkk....', '.kfffffffffkk...',
    '.kffffffffffk...', '.kkfffffaffkk...', '..kbbaaaaaakkkk.', '..kccccccccaaak.',
    '..kbbaaaaaaakak.', '..kbbaaaaaaakak.', '..kbbaaaaaaakak.', '..kbbaaaaaaaaak.',
    '..kcccccccckkkk.', '..kbbaaaaaak....', '..kbbaaaaaak....', '..kkkkkkkkkk....',
  ] }),
  thermo: Object.freeze({ pal: { g: '#cfd4dc', w: '#eef2f6', r: '#b8ab8c', h: '#efe6cf', t: '#a8b0bc' }, rows: [
    '......kkkk......', '......kggk......', '.....kkwwkk.....', '.....kgwwgkk....',
    '.....kgwwgtk....', '.....kgwwgkk....', '.....kgrrgtk....', '.....kgrrgkk....',
    '.....kgrrgtk....', '.....kgrrgkk....', '....kkrrrrkk....', '....krhrrrrk....',
    '....krrrrrrk....', '....kkrrrrkk....', '.....kkrrkk.....', '......kkkk......',
  ] }),
  hearth: Object.freeze({ pal: { o: '#ff7a2a', y: '#ffc84a', w: '#fff6c8' }, rows: [
    '................', '......kkk.......', '.....kkok.......', '.....kookk......',
    '....kkoookkkk...', '....kooookkokk..', '...kkoooookookk.', '...kooooyoooook.',
    '..kkoooyyyooook.', '..koooyyyyyoook.', '..kooyyywyyyook.', '..kooyywwwyyook.',
    '..kkoyywwwyyokk.', '...kkoyyyyyokk..', '....kkoooookk...', '.....kkkkkkk....',
  ] }),
  thriving: Object.freeze({ pal: { a: '#ffd24a', b: '#fff6c8', c: '#c8902a' }, rows: [
    '................', '................', '......kkkk......', '......kaak......',
    '......kaak......', '.....kkaakk.....', '..kkkkaaaakkkk..', '..kaaaabbaccck..',
    '..kaaaabbcccck..', '..kkkkaacckkkk..', '.....kkcckk.....', '......kcck......',
    '......kcck......', '......kkkk......', '................', '................',
  ] }),
  poison: Object.freeze({ pal: { a: '#8fd46a', b: '#d4ffc0', c: '#4f9a3a' }, rows: [
    '......kkkk......', '....kkkbbkkk....', '...kkbbbaaakk...', '..kkbbbaaaaakk..',
    '..kbbbaaaaaaak..', '.kkbbaaaaaaaakk.', '.kbbkkaaaakkaak.', '.kbakkkaakkkaak.',
    '.kkaaaaaaaaaakk.', '..kaaaakkaaack..', '..kkaaaaaaackk..', '...kkaaaaackk...',
    '....kakaakck....', '....kaaaccck....', '....kkkkkkkk....', '................',
  ] }),
  bleed: Object.freeze({ pal: { a: '#c8202a', b: '#ff7a6a', c: '#7a0e14' }, rows: [
    '....kkkk........', '....kaak........', '...kkaakk.......', '...kaaaak.......',
    '..kkbaaakk......', '..kbaaaaak......', '.kkbaaaaakk.....', '.kbaaaaaaak.....',
    '.kbaaaaaaak.kkk.', '.kbaaaaaackkkakk', '.kaaaaaaackkaaak', '.kkaaaaacckkaaak',
    '..kkaaacckkkbaak', '...kkkkkkk.kacck', '...........kkkkk', '................',
  ] }),
  skillup: Object.freeze({ pal: { a: '#ffd24a', b: '#fff6c8', c: '#c8902a' }, rows: [
    '................', '......kkkk......', '.....kkbckk.....', '....kkbbackk....',
    '...kkbbaacckk...', '..kkbbaaaacckk..', '.kkbbaaaaaacckk.', '.kbbaaaaaaaacck.',
    '.kkkkbbaacckkkk.', '....kbbaacck....', '....kbbaacck....', '....kbbaacck....',
    '....kbbaacck....', '....kcccccck....', '....kkkkkkkk....', '................',
  ] }),
  firmstar: Object.freeze({ pal: { a: '#bcd4ff', b: '#ffffff', c: '#6f8fd0' }, rows: [
    '......kkk.......', '.....kkbkk......', '.....kbbak......', '....kkbbakk.....',
    'kkkkkbbbaakkkkk.', 'kbbbbbbbaaaaaak.', 'kkbbbbbbaaaaakk.', '.kkaaaabaccckk..',
    '..kkaaabccckk...', '..kkaaabccckk...', '..kaaaaacccck...', '.kkaaaakcccckk..',
    '.kaaaakkkcccck..', '.kaakkk.kkkcck..', '.kkkk.....kkkk..', '................',
  ] }),
  disease: Object.freeze({ pal: { a: '#c8d24a', b: '#eef59a', c: '#6e7a18' }, rows: [
    '....kkkkkkkk....', '...kkaakkaakk...', '...kaaakkaaak...', '.kkkkaakkaakkkk.',
    'kkakkkabbakkkakk', 'kaaakbbbbaakaaak', 'kaaaabbbaaaaaaak', 'kkkkbbbcaaaakkkk',
    'kkkkbbaaacaakkkk', 'kaaaaaacaaaaaaak', 'kaaakaaaaaakaaak', 'kkakkkaaaakkkakk',
    '.kkkkaakkaakkkk.', '...kaaakkaaak...', '...kkaakkaakk...', '....kkkkkkkk....',
  ] }),
  rules: Object.freeze({ pal: { a: '#c8323a', b: '#ff8a8a', g: '#dfe3e8', c: '#8a9098' }, rows: [
    '................', '..kkkk...kkkk...', '.kkbbkk.kkaakk..', '.kbbaakkkaaaakk.',
    '.kbaaaakaaaaaak.', '.kaaaaaaaaaaaak.', 'kkaaaaaaaaaaaakk', 'kggggggggggggggk',
    'kcccccccccccccck', 'kkkaaaaaaaaaakkk', '..kkaaaaaaaakk..', '...kkaaaaaakk...',
    '....kkaaaakk....', '.....kkaakk.....', '......kkkk......', '................',
  ] }),
  wild: Object.freeze({ pal: { a: '#cfd4dc', b: '#ffffff', g: '#c08a3e', c: '#a8241a' }, rows: [
    'kkk..........kkk', 'kbkk........kkbk', 'kabkk......kkbak', 'kkabkk....kkbakk',
    '.kkabkk..kkbakk.', '..kkabkkkkbakk..', '...kkabkkbakk...', '....kkabbakk....',
    '....kkabbakk....', '...kkabkkbakk...', '.kkkabkkkkbakkk.', '.kgggkk..kkgggk.',
    '.kkckk....kkckk.', '.kcck......kcck.', '.kkkk......kkkk.', '................',
  ] }),
  // The five spell elements, for the icon under an enemy's bar. These are 32 by 32; the others are 16 by 16.
  elementFire: Object.freeze({ pal: { w: '#fffbe6', h: '#fff0a8', l: '#ffd24a', m: '#ffae38', a: '#ff8c3c', s: '#e65322', d: '#a82414' }, rows: [
    '................................', '.................kkkkk..kkkkkk..',
    '...............kkksaskkkkssask..', '.............kkkammskssaamaskk..',
    '...........kkkammmsaaammmadkk...', '.........kkkalllmaammmmmakkk....',
    '........kkamlllmmmmllmmakk......', '.......kkamlhlmmllllmmakk..kkkk.',
    '......kkmllhhllllhllmakkkkkkddk.', '.....kkmlhhhllhhhllmaksssaaaadk.',
    '....kkmlhwwhhhhhhlmaaammmmaskkk.', '....kslhwwhhhhhhlmmmmllmmaskk...',
    '...kkalhwwhwwwhlllllllmmadkk....', '...ksamlhhwwwhhhhhhllmaskkk.....',
    '...ksamlhwwwwhhhhhllmasddsk.....', '...kamlhwwwwwwwhhllmaaaaask.....',
    '...ksamlhwwhwwwhllllmmaskkk.....', '...ksamllhhwwwhhhllmmskkk.......',
    '...kkaammlhwwhhllllskkk.........', '....ksaaamlhhmmmaskkk...........',
    '....kkdssammmmakkkk.............', '.....kkkdddddkkk................',
    '.......kkkkkkk..................', '................................',
    '................................', '................................',
    '................................', '................................',
    '................................', '................................',
    '................................', '................................',
  ] }),
  elementFrost: Object.freeze({ pal: { w: '#ffffff', h: '#e4f9ff', l: '#bcefff', a: '#96e6ff', m: '#66c7f0', s: '#3d98cc', d: '#216496' }, rows: [
    '....kkkkkkkkkkkkkkkkkkkkkkkk....', '..kkkwwwwwwwwwwwwwwwwwwwwwhkkk..',
    '..kwwwwwwhhhhhhhhhhhhhhhhhlhhk..', '..khhhhhhlllllllllllllllllallk..',
    '..klllllllaaaaaaaaammmaaaammmk..', '..kkwwhassdkwwhhassdkkwhasskkk..',
    '...kwwhassdkwwhhassdkkwhasdk....', '...kkwhasdkkwwhhassdkkwhasdk....',
    '....kwwssdkkkwwllsdkkkwwssdk....', '....kwwasdk.kwhhasdk.kkwaskk....',
    '....kwwasdk.kwhhasdk..kwask.....', '....kkwaskk.kwwhasdk..kwwdk.....',
    '.....kwwdk..kwwllsdk..kklkk.....', '.....kwmdk..kwwhasdk...kmk......',
    '.....khmdk..kkwhaskk...kmk......', '.....kkmkk...kwhask....kkk......',
    '......kmk....kwwhdk.............', '......kkk....kwhsdk.............',
    '.............kkhskk.............', '..............khsk..............',
    '..............khsk..............', '..............kkkk..............',
    '................................', '................................',
    '................................', '................................',
    '................................', '................................',
    '................................', '................................',
    '................................', '................................',
  ] }),
  elementPoison: Object.freeze({ pal: { w: '#f2ffe8', h: '#d6ffbe', l: '#b2f298', a: '#8fe27f', m: '#63c458', s: '#3c9638', d: '#206322' }, rows: [
    '................................', '....................kkkkkk......',
    '...................kkhhlakk.....', '..................kkhwhllakk....',
    '..................khwwhllamk....', '.................kkhwwhlaamkk...',
    '........kkkkk....klhhhllamldk...', '......kkkhllkkk..kalllaammldk...',
    '.....kkhhhhllakk.kkaaaammsakk...', '....kkhwwhhllamkk.kmmmmsladk....',
    '....khwwwwhllamsk.kkssaaddkk....', '...kkhwwwhllaamskk.kkkkkkkk.....',
    '...klhhhhhllaamadk..............', '...klhhhlllaammldk..............',
    '...kllllllaammsadk.kkkkkk.......', '...kklllaaammslakkkkhhlakk......',
    '....kaaaaammssldk.khwhlask......', '....kkmmmmmslldkk.khwhlask......',
    '.....kkssalaadkk..klllamlk......', '......kkkdddkkk...kaaamsak......',
    '........kkkkk.....kkmmlakk......', '...................kkkkkk.......',
    '................................', '................................',
    '................................', '................................',
    '................................', '................................',
    '................................', '................................',
    '................................', '................................',
  ] }),
  elementShock: Object.freeze({ pal: { w: '#ffffff', h: '#ffffcc', l: '#fff096', a: '#ffe46a', m: '#f7c236', s: '#d9921c', d: '#965810' }, rows: [
    '................................', '................kkkkkkkkkkkkk...',
    '...............kklalhwwhlmsdk...', '..............kklalhwwwhsddkk...',
    '.............kklalhwwwhsddkk....', '............kklalhwwhhsdkkk.....',
    '...........kklalhwwhlsdkk.......', '..........kklalhwwhssdkk........',
    '.........kklalhwwhsddkk.........', '........kklahhwwhsddkkkkkkkk....',
    '.......kklahwwwhlhhhhlmmsddk....', '......kklmhwwwwwwwwwwhsddkkk....',
    '.....kkssshwwwwwwwwwwhdkkk......', '.....kdddddhhhhhhwwwhdkk........',
    '.....kkkkkkkkkhhwwhhkkk.........', '...........kkhwwwhkkk...........',
    '..........kkhwwwkkk.............', '.........kkwwwhkk...............',
    '........kkwwwkkk................', '.......kkwwkkk..................',
    '......kkwkkk....................', '......kwkk......................',
    '......kkk.......................', '................................',
    '................................', '................................',
    '................................', '................................',
    '................................', '................................',
    '................................', '................................',
  ] }),
  elementMagic: Object.freeze({ pal: { w: '#fcf2ff', h: '#ead4ff', l: '#ce9eff', a: '#b078ff', m: '#9155e6', s: '#6c35bd', d: '#471e87' }, rows: [
    '................................', '.......................kkk......',
    '..........kkk..........khk......', '..........khk..........khk......',
    '..........khk.........kkwkk.....', '..........khk......kkkklwlkkkk..',
    '.........kkhkk.....khhwwwwlmmk..', '.........klwlk.....kkkkawskkkk..',
    '........kklwlkk.......kklkk.....', '.......kkllwllkk.......kmk......',
    '.....kkklhhwhhakkk.....kmk......', '.kkkkklllhwwwhaaakkkkk.kkk......',
    '.khhhhwwwwwwwwwlllmmmk..........', '.kkkkkaaahwwwhsddkkkkk..........',
    '.....kkkahhwhhdkkk..............', '.......kkmmwsdkk................',
    '........kkmldkk.................', '.........kmldk..................',
    '.........kklkk..................', '..........kmk...................',
    '..........kmk...................', '..........kmk...................',
    '..........kkk...................', '................................',
    '................................', '................................',
    '................................', '................................',
    '................................', '................................',
    '................................', '................................',
  ] }),
});
const OUTLINE = '#050608';

export function statusGlyphSvg(name) {
  const g = Object.hasOwn(STATUS_GLYPHS, name) ? STATUS_GLYPHS[name] : null;
  if (!g) return null;
  let body = '';
  g.rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (ch !== '.') body += `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${ch === 'k' ? OUTLINE : g.pal[ch]}"/>`;
      x = end;
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${g.rows[0].length} ${g.rows.length}" shape-rendering="crispEdges">${body}</svg>`;
}
export function statusGlyphColor32(name) {
  const g = Object.hasOwn(STATUS_GLYPHS, name) ? STATUS_GLYPHS[name] : null;
  if (!g) return null;
  const width = g.rows[0].length, height = g.rows.length;
  const colors = new Uint32Array(width * height);
  const u8 = new Uint8Array(colors.buffer);
  g.rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      const hex = ch === 'k' ? OUTLINE : g.pal[ch];
      const n = parseInt(hex.slice(1), 16), o = (y * width + x) * 4;
      u8[o] = n >> 16; u8[o + 1] = (n >> 8) & 255; u8[o + 2] = n & 255; u8[o + 3] = 255;
    }
  });
  return { width, height, colors };
}
const _srcs = new Map();
export function statusGlyphSrc(name) {
  if (!_srcs.has(name)) {
    const svg = statusGlyphSvg(name);
    _srcs.set(name, svg ? `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` : null);
  }
  return _srcs.get(name);
}

export const UNWELL_TILE_TEXT = 'Unwell';
export const unwellTileText = () => t('hud.status.unwell', UNWELL_TILE_TEXT);

/** @param {any} entity
 * @returns {{ key: string, name: string, glyph: string, foot?: string, blink?: boolean }[]} */
export function afflictionRows(entity) {
  const out = [];
  let poisoned = false, unwell = false;
  for (const a of entity?.activeEffects ?? []) {
    if (!a || a.ended) continue;
    if (a.kind === 'poison' && a.state !== 'waiting') poisoned = true;
    else if (a.kind === 'disease' && a.incubationOver && a.disease != null && DISEASE_NAMES[a.disease]) {
      out.push({ key: `disease:${a.disease}`, name: DISEASE_NAMES[a.disease], glyph: 'disease' });
    } else if (!unwell && diseaseIncubating(a)) {
      unwell = true;
      out.push({ key: 'unwell', name: unwellTileText(), glyph: 'disease' });
    }
  }
  if (poisoned) out.unshift({ key: 'poison', name: 'Poisoned', glyph: 'poison' });
  const bleed = entity?.bleed;
  if (bleed && bleed.left > 0) out.push({ key: 'bleed', name: 'Bleeding', glyph: 'bleed', foot: String(bleed.left), blink: bleed.left < 2 });
  return out;
}

let _coldWords = null;
export function needGlyph(chip) {
  if (typeof chip?.glyph === 'string') return Object.hasOwn(STATUS_GLYPHS, chip.glyph) ? chip.glyph : null;
  if (chip?.key === 'temp') {
    _coldWords ??= new Set(['cold', 'freezing', 'deadly cold'].map((w) => HUD_NEED_WORDS.temp[w]));
    return _coldWords.has(chip.text) ? 'cold' : 'hot';
  }
  return Object.hasOwn(STATUS_GLYPHS, chip?.key) ? chip.key : null;
}

// Effects that work against whoever carries them, whoever cast them: a self-cast Drain or a paralysing trap is a
// debuff although the caster rule (self or ally) would call it a buff (READ-05).
export const HARMFUL_EFFECT_KINDS = Object.freeze(new Set(['paralyze', 'drainAttribute', 'damageHealth', 'damageFatigue',
  'damageSpellPoints', 'continuousDamage', 'continuousDamageFatigue', 'continuousDamageSpellPoints', 'transferHealth',
  'transferFatigue', 'transferAttribute', 'soulTrap', 'silenced', 'slowed']));
export const bundleHarmful = (b) => (b?.entries ?? []).some((a) => HARMFUL_EFFECT_KINDS.has(a?.kind));

/** @typedef {{ key: string, kind: 'buff'|'debuff'|'set'|'warn'|'danger'|'more', name: string, foot: string|null, blink: boolean, item: boolean, recovering: boolean, spell: number|null, glyph: string|null, set: string|null, tier?: number|null, bundle: number|null, endable: boolean, say: string|null, cost: boolean, level?: string }} StatusTile */
/** @param {{ spells?: any[], powers?: any[], afflictions?: any[], needs?: any[], rested?: { minutes: number }|null, zone?: { name: string, foot?: string|null }|null, rules?: { level: string, name: string, foot?: string|null }|null, noMercy?: boolean }} lists
 * @returns {StatusTile[]} */
export function statusTiles({ spells = [], powers = [], afflictions = [], needs = [], rested = null, zone = null, rules = null, noMercy = false } = {}) {
  /** @type {StatusTile[]} */
  const out = [];
  const tile = (t) => out.push({ foot: null, blink: false, item: false, recovering: false, spell: null, glyph: null, set: null, bundle: null, endable: false, say: null, cost: false, ...t });
  if (zone) tile({ key: 'wild', kind: 'danger', name: String(zone.name ?? ''), glyph: 'wild', foot: zone.foot ?? null });
  if (rules) tile({ key: 'rules', kind: 'warn', name: String(rules.name ?? ''), glyph: 'rules', foot: rules.foot ?? null, level: String(rules.level ?? '') });
  // BUNNYFALL (2026-12-09): No Mercy on (combat/noMercy.js): the crossed blades, as a warning tile; its tip
  // (ui/statusTips.js) says what it does
  if (noMercy) tile({ key: 'nomercy', kind: 'warn', name: t('hud.status.noMercy', 'No Mercy'), glyph: 'wild' });
  spells.forEach((e, i) => tile({
    key: `spell${i}`, kind: e.harmful || !(e.self || e.ally) ? 'debuff' : 'buff', name: String(e.name ?? ''),
    foot: Number.isFinite(e.rounds) && !e.item ? roundsShort(e.rounds) : null,
    blink: !!e.expiring && !e.item,
    item: !!e.item, spell: Number.isInteger(e.icon) && e.icon >= 0 ? e.icon : null,
    bundle: e.bundleId ?? null, endable: !!e.endable && e.bundleId != null,
  }));
  for (const c of powers) tile({ key: `set:${c.key}`, kind: 'set', name: String(c.name ?? ''), foot: c.text ? String(c.text) : null, recovering: c.state === 'recovering', set: c.set ?? null, tier: Number.isInteger(c.tier) ? c.tier : null, spell: Number.isInteger(c.icon) && c.icon >= 0 ? c.icon : null });
  for (const a of afflictions) tile({ key: a.key, kind: 'debuff', name: a.name, glyph: a.glyph, foot: a.foot ?? null, blink: !!a.blink });
  for (const c of needs) {
    tile({ key: `need:${c.key}`, kind: c.level === 'boon' ? 'buff' : c.level === 'danger' ? 'danger' : 'warn', name: String(c.text ?? ''), glyph: needGlyph(c), foot: c.foot != null ? String(c.foot) : c.tier ? `${c.tier}/${c.of}` : null,
      say: c.level === 'boon' ? null : levelSaid(String(c.text ?? ''), c.level), cost: c.level === 'danger' });
  }
  if (rested?.minutes > 0) tile({ key: 'rested', kind: 'buff', name: t('hud.status.nextNight', 'Next night'), foot: `${rested.minutes}m`, glyph: 'rested' });
  return out;
}

export function statRoom({ captionTop, above = 0, scale = 1 }) {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const room = Math.floor((captionTop - Math.max(0, Number(above) || 0) - STAT_AIR) / s - STAT_LIFT);
  return Number.isFinite(room) ? room : 0;
}
export const statRows = (room, m = STAT_METRICS.full) => Math.max(1, Math.floor((room + m.gap) / (m.tile + m.gap)));

export function statSide({ captionTop, diamondBottom, above = 0, scale = 1 }) {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
  if (!Number.isFinite(diamondBottom) || !Number.isFinite(captionTop) || diamondBottom <= captionTop) return { room: 0, offset: 0 };
  const top = Math.max(captionTop, Math.max(0, Number(above) || 0) + STAT_AIR);
  return { room: Math.max(0, Math.floor((diamondBottom - top) / s)), offset: Math.round((top - captionTop) / s) };
}

export const statColumns = (width, m = STAT_METRICS.full) => Math.max(1, Math.floor((width + m.colGap) / (m.tile + m.colGap)));

/** @param {{ room: number, sideRoom?: number, count: number, metrics?: { tile: number, pic: number, gap: number, colGap: number }, aboveWidth?: number, sideWidth?: number }} band
 * @returns {{ side: boolean, rows: number, columns: number, tight: boolean, none: boolean }} */
export function statPlace({ room, sideRoom = 0, count, metrics = STAT_METRICS.full, aboveWidth = Infinity, sideWidth = Infinity }) {
  const n = Math.max(1, count);
  const above = room >= metrics.tile ? statRows(room, metrics) : 0;
  const beside = sideRoom >= metrics.tile ? statRows(sideRoom, metrics) : 0;
  if (!above && !beside) return { side: false, rows: 1, columns: 1, tight: true, none: true };
  const side = beside > above && above < Math.min(2, n);
  const rows = side ? beside : above;
  const width = side ? sideWidth : aboveWidth;
  const columns = Number.isFinite(width) ? statColumns(width, metrics) : Math.ceil(n / rows);
  const cols = Math.ceil(n / rows);
  const named = cols * (metrics.tile + STAT_NAME_GAP + STAT_NAME_MAX) + (cols - 1) * metrics.colGap;
  const tight = side || rows < STAT_TIGHT_ROWS || cols > STAT_WIDE_COLUMNS || (Number.isFinite(width) && named > width);
  return { side, rows, columns, tight, none: false };
}

/** @param {StatusTile[]} tiles
 * @returns {StatusTile[]} */
export function statOverflow(tiles, { rows, columns }) {
  const room = Math.max(1, rows) * Math.max(1, columns);
  if (tiles.length <= room) return tiles;
  const shown = tiles.slice(0, room - 1);
  const more = tiles.length - shown.length;
  return [...shown, { key: 'more', kind: 'more', name: `${more} more`, foot: `+${more}`, blink: false, item: false, recovering: false, spell: null, glyph: null, set: null, bundle: null, endable: false, say: null, cost: false }];
}
