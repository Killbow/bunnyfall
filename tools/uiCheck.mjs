// Keeps the interface on one architecture (docs/UI.md). Exits 1 when a rule is broken or a count has risen.
//
//   node tools/uiCheck.mjs            check
//   node tools/uiCheck.mjs --update   write the counts as the new baseline (after lowering one)
//
// Rules, which must hold outright:
//   - every theme defines every token, and nothing that is not a token;
//   - the kit's own files (src/ui/kit, the theme picker) hold no literal colour;
//   - nothing reads the old look prefs (skin, uiPack, plusDress) but their migration, and nothing calls isEnhanced();
//   - no sheet still writes a tone tools/uiTokenize.mjs can move onto a token;
//   - every var(--ui-*) names something that exists; every kit role is in the frame's role table.
// Counts, which may fall and may not rise (tools/uiCheck.baseline.json): literal colours in the old sheets (inline
// style.cssText and setAttribute('style') strings included), style elements made by hand, the pre-token colour
// names, z-index written as a number, Escape listeners outside the close stack, rounded corners, and the
// selectors listed by hand in the frame's role table.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as acorn from 'acorn';
import { tokenizeSource, TOKENIZE_SKIP } from './uiTokenize.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = path.join(ROOT, 'tools', 'uiCheck.baseline.json');
const UPDATE = process.argv.includes('--update');
const rel = (f) => path.relative(ROOT, f).split(path.sep).join('/');
const read = (f) => fs.readFileSync(f, 'utf8');

function files(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) files(p, out);
    else if (e.name.endsWith('.js') && !e.name.endsWith('.test.js')) out.push(p);
  }
  return out;
}

const { THEME_IDS, DEFAULT_THEME } = await import('../src/ui/theme/themeIds.js');
const { THEMES, themeGaps } = await import('../src/ui/theme/themes.js');
const { TOKEN_NAMES } = await import('../src/ui/theme/tokens.js');
const { KIT_ROLES } = await import('../src/ui/kit/roles.js');
const { Z } = await import('../src/ui/kit/layers.js');
const { FRAME_ROLES } = await import('../src/ui/enhancedFrame.js');

const SRC = files(path.join(ROOT, 'src')).map((f) => ({ f: rel(f), text: read(f) }));
const PAGES = ['staff.html'].map((f) => ({ f, text: read(path.join(ROOT, f)) }));
const broken = [];
const rule = (ok, text) => { if (!ok) broken.push(text); };

// ── Rules ──

for (const gap of themeGaps()) rule(false, `theme gap: ${gap}`);
rule(THEME_IDS.includes(DEFAULT_THEME), `the default theme ${DEFAULT_THEME} is not a theme`);
for (const id of THEME_IDS) {
  const th = THEMES[id];
  rule(th.name && th.blurb && th.by, `${id}: a theme needs a name, a blurb and an author for the picker`);
  rule(th.family === 'stone' || th.family === 'parchment', `${id}: family is ${th.family}`);
  rule(Array.isArray(th.swatches) && th.swatches.length >= 3, `${id}: the picker shows at least three swatches`);
}

const COLOUR = /#[0-9a-fA-F]{3,8}\b|rgba?\(\s*[\d.]+\s*,/g;
const KIT_FILES = SRC.filter(({ f }) => f.startsWith('src/ui/kit/') || f === 'src/ui/theme/themePicker.js');
for (const { f, text } of KIT_FILES) {
  const hits = text.match(COLOUR) ?? [];
  rule(!hits.length, `${f}: a kit file writes a literal colour (${hits.slice(0, 3).join(', ')}); use a token`);
}

for (const { f, text } of SRC) {
  if (f !== 'src/ui/uiPrefs.js' && /getPref\(\s*['"](skin|uiPack|plusDress)['"]\s*\)/.test(text)) rule(false, `${f}: reads an old look pref; read the theme (ui/theme/themeManager.js)`);
  if (/\bisEnhanced\s*\(/.test(text.replace(/\/\/.*$/gm, ''))) rule(false, `${f}: calls isEnhanced(); there is one interface, ask the theme for what differs`);
  if (/\bdocument\.body\.dataset\.skin\b|data-skin=/.test(text)) rule(false, `${f}: keys a rule on the old skin attribute`);
}

let movable = 0;
for (const { f, text } of SRC) {
  if (TOKENIZE_SKIP.some((re) => re.test(f))) continue;
  const { n } = tokenizeSource(text);
  if (n) { movable += n; rule(false, `${f}: ${n} declaration(s) still write a tone that has a token; run node tools/uiTokenize.mjs --write`); }
}

// A knob is a value a piece sets on itself (a bar's fill, a grid's column width): not a token, and not a typo.
const KNOBS = ['--ui-grid-min'];
const defined = new Set([...TOKEN_NAMES, ...KNOBS, ...Object.keys(Z).map((k) => `--ui-z-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`)]);
for (const { text } of [...SRC, ...PAGES]) for (const m of text.matchAll(/(--ui-[a-z0-9-]+)\s*:|setProperty(?:\?\.)?\(\s*['"](--ui-[a-z0-9-]+)['"]/g)) defined.add(m[1] ?? m[2]);
// A property set through a named constant, like setProperty(WINDOW_SCALE_VAR, v) in windowScale.js.
for (const { text } of [...SRC, ...PAGES]) {
  for (const m of text.matchAll(/const\s+([A-Z_][A-Z0-9_]*)\s*=\s*['"](--ui-[a-z0-9-]+)['"]/g)) {
    if (new RegExp(`setProperty(?:\\?\\.)?\\(\\s*${m[1]}\\b`).test(text)) defined.add(m[2]);
  }
}
for (const { f, text } of [...SRC, ...PAGES]) {
  const unknown = new Set();
  for (const m of text.matchAll(/var\(\s*(--ui-[a-z0-9-]+)/g)) if (!defined.has(m[1])) unknown.add(m[1]);
  rule(!unknown.size, `${f}: reads ${[...unknown].join(', ')}, which nothing defines`);
}

for (const [role, sels] of Object.entries(KIT_ROLES)) {
  for (const sel of sels) rule(FRAME_ROLES[role]?.includes(sel), `the kit's ${sel} is missing from FRAME_ROLES.${role}: no theme would paint it`);
}

// ── Counts ──

const SEALED = /url\((["']?)data:[\s\S]*?\1\)|<svg[\s\S]*?<\/svg>/g;
function cssOf(text) {
  let ast;
  try { ast = acorn.parse(text, { ecmaVersion: 'latest', sourceType: 'module' }); } catch { return ''; }
  const out = [];
  (function walk(node) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'TemplateLiteral') for (const q of node.quasis) { const s = text.slice(q.start, q.end); if (/[a-z-]+\s*:/.test(s)) out.push(s.replace(SEALED, '')); }
    // A style written inline (el.style.cssText = '...', el.setAttribute('style', '...')) is a sheet too: its plain
    // strings are read here, as a template's text is above.
    const inline = node.type === 'AssignmentExpression' && node.left?.type === 'MemberExpression' && node.left.property?.name === 'cssText' ? node.right
      : node.type === 'CallExpression' && node.callee?.property?.name === 'setAttribute' && node.arguments?.[0]?.value === 'style' ? node.arguments[1] : null;
    if (inline) (function strings(n) {
      if (!n) return;
      if (n.type === 'Literal' && typeof n.value === 'string') out.push(n.value.replace(SEALED, ''));
      else if (n.type === 'BinaryExpression') { strings(n.left); strings(n.right); }
      else if (n.type === 'ConditionalExpression') { strings(n.consequent); strings(n.alternate); }
    })(inline);
    for (const k of Object.keys(node)) {
      const c = node[k];
      if (Array.isArray(c)) c.forEach(walk); else if (c && typeof c.type === 'string') walk(c);
    }
  })(ast);
  return out.join('\n');
}

const COUNTS = {
  literalColours: { what: 'literal colours in sheets', skip: TOKENIZE_SKIP,
    of: (css) => (css.match(/(?:^|[;{\s])(?:color|background(?:-color)?|border(?:-[a-z]+)*|outline(?:-color)?|box-shadow|text-shadow|fill|stroke)\s*:[^;{}]*?(?:#[0-9a-fA-F]{3,8}\b|rgba?\()/g) ?? []).length },
  styleSites: { what: 'style elements made by hand', raw: true, of: (text) => (text.match(/createElement\(\s*['"]style['"]\s*\)/g) ?? []).length },
  legacyNames: { what: 'pre-token colour names (--ink, --slate, --iron, --bone, --dim, --brass)', of: (css) => (css.match(/var\(\s*--(ink|slate|iron|bone|dim|brass)\b/g) ?? []).length },
  rawZIndex: { what: 'z-index written as a number', skip: [/^src\/ui\/kit\/layers\.js$/], of: (css) => (css.match(/z-index\s*:\s*-?\d+/g) ?? []).length },
  // The look-ahead stands after the colon's spaces, so `border-radius: var(--ui-radius)` reads as the token it is.
  roundCorners: { what: 'rounded corners', of: (css) => (css.match(/border-radius\s*:(?!\s*(?:0\b|0px|var\(--ui-radius|var\(--r\)|inherit))[^;}]+/g) ?? []).length },
  // U4: capture key listeners in files that read Escape decide it for themselves; the close stack decides it for
  // kit layers (ui/kit/layerStack.js), so windows move onto it and this count only falls.
  // UX-09: type in pixels instead of the type tokens (--ui-fs-*); `node tools/uiFontTokens.mjs --write` moves the sizes
  // that equal a token.
  pxFontSizes: { what: 'font sizes written in pixels (use var(--ui-fs-*))', skip: [/^src\/ui\/(kit|theme)\//],
    of: (css) => (css.match(/font-size\s*:\s*[0-9.]+px/g) ?? []).length },
  escapeListeners: { what: 'capture keydown listeners in files that read Escape (move the window onto the close stack)', raw: true,
    of: (text) => (/['"]Escape['"]|overlayAction\(/.test(text) ? (text.match(/addEventListener\(\s*['"]keydown['"][^;\n]*?,\s*(?:true|\{\s*capture:\s*true)/g) ?? []).length : 0) },
};

const now = {};
for (const { f, text } of SRC) {
  const css = cssOf(text);
  const row = Object.entries(COUNTS).map(([, c]) => (c.skip?.some((re) => re.test(f)) ? 0 : c.of(c.raw ? text : css)));
  if (row.some(Boolean)) now[f] = row;
}
const names = Object.keys(COUNTS);
// The frame's hand-kept selector lists (ui/enhancedFrame.js FRAME_ROLES): a new window wears a ui- role class
// instead of being added there.
const kitSels = new Set(Object.values(KIT_ROLES).flat());
const frameSelectors = Object.values(FRAME_ROLES).flat().filter((sel) => !kitSels.has(sel)).length;
const total = (table) => names.map((_, i) => Object.values(table).reduce((a, r) => a + (r[i] ?? 0), 0));

if (UPDATE) {
  const lines = Object.keys(now).sort().map((f) => `    ${JSON.stringify(f)}: ${JSON.stringify(now[f])}`);
  fs.writeFileSync(BASELINE, `{\n  "counts": ${JSON.stringify(names)},\n  "total": ${JSON.stringify(total(now))},\n  "frameSelectors": ${frameSelectors},\n  "files": {\n${lines.join(',\n')}\n  }\n}\n`);
  console.log(`uiCheck: baseline written (${names.map((n, i) => `${n} ${total(now)[i]}`).join(', ')})`);
}
const base = fs.existsSync(BASELINE) ? JSON.parse(read(BASELINE)) : null;
rule(!!base, 'tools/uiCheck.baseline.json is missing; run node tools/uiCheck.mjs --update');

const risen = [], fallen = [];
if (base) {
  const was = base.frameSelectors ?? 0;
  if (frameSelectors > was) risen.push(`selectors listed by hand in FRAME_ROLES: ${was} -> ${frameSelectors}
    give the new piece a ui- role class (src/ui/kit/roles.js) instead`);
  else if (frameSelectors < was) fallen.push(`selectors listed by hand in FRAME_ROLES: ${was} -> ${frameSelectors}`);
  const sum = total(now);
  names.forEach((name, i) => {
    const at = base.counts.indexOf(name);
    const was = at < 0 ? 0 : base.total[at];
    if (sum[i] > was) {
      const where = Object.keys(now).filter((f) => (now[f][i] ?? 0) > (base.files[f]?.[at] ?? 0))
        .map((f) => `    ${f}: ${base.files[f]?.[at] ?? 0} -> ${now[f][i]}`);
      risen.push(`${COUNTS[name].what}: ${was} -> ${sum[i]}\n${where.slice(0, 12).join('\n')}`);
    } else if (sum[i] < was) fallen.push(`${COUNTS[name].what}: ${was} -> ${sum[i]}`);
  });
}

if (broken.length) console.log(`uiCheck: ${broken.length} rule(s) broken:\n  ${broken.join('\n  ')}`);
if (risen.length) console.log(`uiCheck: a count has risen (use a token, the kit, or the ladder; see docs/UI.md):\n  ${risen.join('\n  ')}`);
if (fallen.length && !UPDATE) console.log(`uiCheck: lower than the baseline, well done. Keep it with node tools/uiCheck.mjs --update:\n  ${fallen.join('\n  ')}`);
if (broken.length || risen.length) process.exit(1);
if (!UPDATE) console.log(`uiCheck: ok (${names.map((n, i) => `${n} ${total(now)[i]}`).join(', ')}, frameSelectors ${frameSelectors}; ${movable} movable)`);
