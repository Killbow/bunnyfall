// Tiny CSV query helper for the audit datasets: node tools/combatAudit/csvq.mjs <file> <col,col,...> [filterCol=value ...]
import fs from 'node:fs';
const [file, cols, ...filters] = process.argv.slice(2);
const parse = (l) => { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; } else if (ch === '"') q = true; else if (ch === ',') { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
const [h, ...rows] = fs.readFileSync(file, 'utf8').trim().split('\n');
const head = parse(h);
const want = cols === '*' ? head : cols.split(',');
console.log(want.join(' | '));
for (const r of rows) {
  const v = parse(r); const o = Object.fromEntries(head.map((c, i) => [c, v[i]]));
  if (filters.every(f => { const [k, val] = f.split('='); return val.split('|').includes(o[k]); })) console.log(want.map(k => o[k]).join(' | '));
}
