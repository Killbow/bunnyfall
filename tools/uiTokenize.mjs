// Moves the old interface sheets' literal colours onto the design tokens (src/ui/theme/tokens.js), by property:
// a colour means something different as a word, a border, a ground or a shadow. It reads only CSS written in
// template strings and changes only the exact tones of the Enhanced Plus palette, so that theme draws as before.
//
//   node tools/uiTokenize.mjs            report what would change
//   node tools/uiTokenize.mjs --write    change the files
//
// Run it again after adding a sheet written with the old tones. tools/uiCheck.mjs counts what is left.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRITE = process.argv.includes('--write');

// Sheets that keep literal tones on purpose: the tokens' own home, the Grimoire's art, the frame's literal copy for
// the website and for canvases.
export const TOKENIZE_SKIP = [/^src\/ui\/theme\//, /^src\/ui\/kit\//, /^src\/ui\/grimoire/, /^src\/ui\/enhancedFrame\.js$/,
  /^src\/ui\/pixelifyFive\.js$/, /^src\/tools\/staff/, /\.test\.js$/];

const v = (name) => `var(--ui-${name})`;
const mix = (name, a) => (a >= 1 ? v(name) : `color-mix(in srgb, ${v(name)} ${Math.round(a * 1000) / 10}%, transparent)`);

const TEXT = { '#e9e4d9': 'text', '#efe8d6': 'text', '#e8e2d0': 'text', '#9a9486': 'text-dim', '#9c937d': 'text-dim',
  'rgb(243,239,44)': 'mark', '#f3cf86': 'accent-hi', '#c08a3e': 'accent' };
const LINE = { '#2b323b': 'line', '#c08a3e': 'accent', '#f3cf86': 'accent-hi', '#7a5424': 'accent-lo', '#7d7460': 'edge-mid',
  '#7a7260': 'edge-mid', '#3a352a': 'edge-dim', '#5a5446': 'edge-lo', '#25221b': 'edge-dark', '#9a9079': 'edge-lit',
  '#c2b79a': 'edge-hi', 'rgb(243,239,44)': 'mark', '#050608': 'outline' };
const GROUND = { '#c08a3e': 'accent', '#f3cf86': 'accent-hi', '#2b323b': 'line', '#171b21': 'rail' };
const SHADOW = { '#050608': 'outline' };
const TEXT_SHADOW = { '#050608': 'text-edge' };
// rgb triplets written with an alpha.
const ALPHA = {
  text: { '233,228,217': 'text' },
  line: { '125,116,96': 'edge-mid', '192,138,62': 'accent', '243,207,134': 'accent-hi', '5,6,8': 'outline' },
  ground: { '192,138,62': 'accent', '243,207,134': 'accent-hi' },
  shadow: { '5,6,8': 'outline', '192,138,62': 'accent' },
  tshadow: { '5,6,8': 'text-edge' },
};
const KINDS = [
  [/^(color|caret-color)$/, 'text', TEXT],
  [/^(border(-(top|right|bottom|left))?(-color)?|outline(-color)?)$/, 'line', LINE],
  [/^background(-color)?$/, 'ground', GROUND],
  [/^box-shadow$/, 'shadow', SHADOW],
  [/^text-shadow$/, 'tshadow', TEXT_SHADOW],
];

const COLOUR = /#[0-9a-fA-F]{3,8}\b|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(?:,\s*[\d.]+\s*)?\)/g;
const DECL = /(^|[;{\s])([a-z-]+)(\s*:\s*)([^;{}]*)/g;

export function tokenizeValue(prop, value) {
  const kind = KINDS.find(([re]) => re.test(prop));
  if (!kind || value.includes('url(')) return value;
  const [, name, exact] = kind;
  return value.replace(COLOUR, (c) => {
    const k = c.toLowerCase().replace(/\s+/g, '');
    if (exact[k]) return v(exact[k]);
    const m = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(k);
    const to = m && ALPHA[name][`${m[1]},${m[2]},${m[3]}`];
    return to ? mix(to, Number(m[4])) : c;
  });
}

// An image written as markup or as a data address cannot read a variable: what lies inside one is left alone.
const SEALED = /url\((["']?)data:[\s\S]*?\1\)|<svg[\s\S]*?<\/svg>|<svg[\s\S]*$/g;

export function tokenizeCss(css) {
  let n = 0;
  const sealed = [...css.matchAll(SEALED)].map((m) => [m.index, m.index + m[0].length]);
  const out = css.replace(DECL, (all, lead, prop, sep, value, at) => {
    if (sealed.some(([a, b]) => at >= a && at < b)) return all;
    const next = tokenizeValue(prop, value);
    if (next === value) return all;
    n++;
    return `${lead}${prop}${sep}${next}`;
  });
  return { css: out, n };
}

function walk(node, visit) {
  if (!node || typeof node.type !== 'string') return;
  visit(node);
  for (const key of Object.keys(node)) {
    const c = node[key];
    if (Array.isArray(c)) for (const x of c) walk(x, visit);
    else if (c && typeof c.type === 'string') walk(c, visit);
  }
}

export function tokenizeSource(src) {
  let ast;
  try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' }); } catch { return { src, n: 0 }; }
  const edits = [];
  walk(ast, (node) => {
    if (node.type !== 'TemplateLiteral') return;
    const whole = src.slice(node.start, node.end);
    // The legacy names' own block keeps its values: the website reads it without the token sheet.
    if (/--ink:\s*#/.test(whole)) return;
    for (const q of node.quasis) {
      const text = src.slice(q.start, q.end);
      if (!text.includes(':') || !/#|rgb/.test(text)) continue;
      const { css, n } = tokenizeCss(text);
      if (n) edits.push({ start: q.start, end: q.end, css, n });
    }
  });
  if (!edits.length) return { src, n: 0 };
  edits.sort((a, b) => b.start - a.start);
  let out = src, n = 0;
  for (const e of edits) { out = out.slice(0, e.start) + e.css + out.slice(e.end); n += e.n; }
  return { src: out, n };
}

function files(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) files(p, out);
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let total = 0, touched = 0;
  const rows = [];
  for (const f of files(path.join(ROOT, 'src'))) {
    const rel = path.relative(ROOT, f).split(path.sep).join('/');
    if (TOKENIZE_SKIP.some((re) => re.test(rel))) continue;
    const raw = fs.readFileSync(f, 'utf8');
    const { src, n } = tokenizeSource(raw);
    if (!n) continue;
    total += n; touched++;
    rows.push([n, rel]);
    if (WRITE) fs.writeFileSync(f, src);
  }
  rows.sort((a, b) => b[0] - a[0]);
  for (const [n, rel] of rows.slice(0, 25)) console.log(String(n).padStart(5), rel);
  console.log(`${WRITE ? 'moved' : 'would move'} ${total} declarations in ${touched} files onto the tokens`);
}
