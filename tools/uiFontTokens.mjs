// UX-09: moves CSS font sizes that equal a type token onto it, with the size as the fallback, so nothing changes on
// screen (the tokens are the same in every theme, src/ui/theme/themes.js) and a page without the tokens keeps the size.
//   node tools/uiFontTokens.mjs           lists what would move
//   node tools/uiFontTokens.mjs --write   moves it
import fs from 'node:fs';
import path from 'node:path';
import { THEMES } from '../src/ui/theme/themes.js';

const WRITE = process.argv.includes('--write');
const ROOT = 'src/ui';
const SKIP = [/^src\/ui\/(kit|theme)\//];

// px -> token, read from the themes so a theme that changes a size stops the move for it.
const sizes = new Map();
for (const name of ['--ui-fs-xs', '--ui-fs-sm', '--ui-fs-md', '--ui-fs-lg', '--ui-fs-xl']) {
  const values = new Set(Object.values(THEMES).map((th) => th.tokens?.[name]));
  if (values.size === 1) sizes.set([...values][0], name);
}

const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p.split(path.sep).join('/'));
  }
})(ROOT);

let moved = 0, touched = 0;
for (const f of files) {
  if (SKIP.some((re) => re.test(f))) continue;
  const text = fs.readFileSync(f, 'utf8');
  let n = 0;
  const out = text.replace(/font-size(\s*):(\s*)([0-9.]+px)\b(?![^;{}\n]*var\()/g, (m, a, b, px) => {
    const tok = sizes.get(px);
    if (!tok) return m;
    n++;
    return `font-size${a}:${b}var(${tok}, ${px})`;
  });
  if (n) { moved += n; touched++; if (WRITE) fs.writeFileSync(f, out); else console.log(`${f}: ${n}`); }
}
console.log(`uiFontTokens: ${moved} sizes in ${touched} files ${WRITE ? 'moved' : 'would move'} (${[...sizes].map(([px, t]) => `${px} ${t}`).join(', ')})`);
