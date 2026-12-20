#!/usr/bin/env node
// Combat audit (diagnostic only): gathers every finding from docs/archive/combat-audit/work/*.md into one register.
// Writes docs/archive/combat-audit/data/findings.csv and docs/archive/combat-audit/12-BUG-AND-EXPLOIT-REGISTER.md.
// The per-area notes stay the source; re-run after editing them. Run: node tools/combatAudit/buildRegister.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
const WORK = path.join(ROOT, 'docs/archive/combat-audit/work');
const OUT_CSV = path.join(ROOT, 'docs/archive/combat-audit/data/findings.csv');
const OUT_MD = path.join(ROOT, 'docs/archive/combat-audit/12-BUG-AND-EXPLOIT-REGISTER.md');
const AREAS = ['MEL', 'ABL', 'RNG', 'MAG', 'EQP', 'STA', 'ENM', 'NET', 'GAP', 'SIM'];
const AREA_NAME = { MEL: 'Core melee', ABL: 'Abilities, techniques, martial paths', RNG: 'Ranged', MAG: 'Magic',
  EQP: 'Equipment and enchantments', STA: 'Stats, buffs and defense', ENM: 'Enemies and encounters', NET: 'Multiplayer', GAP: 'Peripheral systems', SIM: 'Cross-system simulation' };
const SEV_ORDER = ['critical', 'high', 'medium', 'low', 'info'];

// Findings that several investigators reported from different sides: one root cause, one fix.
// Key = the canonical ID the reconstruction plan uses; values = the duplicates folded into it.
export const SAME_ROOT = {
  'STA-01': ['EQP-03'],
  'ENM-06': ['NET-03'],
  'MEL-03': ['ABL-03', 'RNG-09'],
  'MEL-04': ['EQP-04', 'ABL-02', 'MAG-10'],
  'STA-05': ['ABL-06'],
  'STA-06': ['NET-07'],
  'STA-10': ['EQP-07'],
  'MEL-05': ['STA-11'],
  'SIM-01': ['ENM-07', 'ENM-08'],
  'MAG-01': ['SIM-02'],
};

function severityOf(text) {
  const t = text.toLowerCase();
  if (t.includes('resolved')) return 'info';
  let best = '', at = Infinity;
  for (const s of SEV_ORDER) { const m = t.match(new RegExp('(^|[^a-z])' + s + '([^a-z]|$)')); if (m && m.index < at) { at = m.index; best = s; } }
  if (best) return best;
  if (t.includes('low-med') || t.includes('low/med')) return 'medium';
  if (t.includes('positive')) return 'info';
  return '';
}
function statusOf(body) {
  const t = body.toLowerCase();
  if (/verified-by-script|confirmed by probe|confirmed by script|reproduces|verified \(production|verified by probe|probe-verified|\bverified\b.*(script|probe|tool)/.test(t)) return 'verified-by-script';
  if (/verified: (script|sim)|reproduced \(node\)|verified \(multipliers|verified: arithmetic|eqpprobes|pass \(reproduces\)|reproduced in node|node probe|stepped in node|verification: simulation|geometric simulation|pure functions \+ simulated|verified \(bosses|verified \(enemies|verified for classic|ladder script|production `camtoward/.test(t)) return 'verified-by-script';
  if (/verification: static|verification: grep|against the dll/.test(t)) return 'verified-by-reading';
  if (/verified-by-reading|verified: code read|verification: code read|code-read|verified by reading|read, not run/.test(t)) return 'verified-by-reading';
  if (/suspected/.test(t)) return 'suspected';
  if (/computed from production/.test(t)) return 'computed';
  return 'see notes';
}

const findings = [];
for (const area of AREAS) {
  const file = area === 'SIM' ? '../11-NUMERICAL-BENCHMARKS.md' : fs.readdirSync(WORK).find(f => f.startsWith(area + '-') && f.endsWith('.md'));
  if (!file) continue;
  const lines = fs.readFileSync(path.join(WORK, file), 'utf8').split(/\r?\n/);
  const starts = [];
  const head = new RegExp(`^(?:#{2,4}\\s+|\\*\\*)(${area}-\\d+[a-z]?)\\b(.*)$`);
  lines.forEach((ln, i) => { const m = ln.match(head); if (m) starts.push({ i, id: m[1], rest: m[2] }); });
  starts.forEach((s, k) => {
    let end = k + 1 < starts.length ? starts[k + 1].i : lines.length;
    for (let j = s.i + 1; j < end; j++) if (/^#{1,3}\s/.test(lines[j]) && !lines[j].includes(area + '-')) { end = j; break; }
    const body = lines.slice(s.i + 1, end).join('\n').trim();
    const bold = lines[s.i].startsWith('**');
    const rest = bold ? s.rest.split('**')[0] : s.rest;     // **ID (Sev) - Title.** body...
    const title = rest.replace(/\*\*/g, '').replace(/^[\s:\-–—]+/, '').replace(/^\([^)]*\)\s*[-:–—]?\s*/, '')
      .replace(/^\(?(critical|high|medium|low|info)(\)|\s*:|\s+-\s)\s*/i, '').replace(/^-\s*(critical|high|medium|low|info)\s*-\s*/i, '')
      .replace(/\s*\((critical|high|medium|low|info)[^)]*\)\s*$/i, '').replace(/^(.)/, (c) => c.toUpperCase()).trim();
    const sevLine = body.match(/Severity:\s*\**([A-Za-z\-\/ ]+)/);
    const severity = severityOf(s.rest) || (sevLine ? severityOf(sevLine[1]) : '') || severityOf(body.split('\n')[0] ?? '') || 'info';
    if (findings.some(f => f.id === s.id)) return;
    findings.push({ id: s.id, area, severity, title, status: statusOf(body), file: area === 'SIM' ? '11-NUMERICAL-BENCHMARKS.md' : `work/${file}`, line: s.i + 1, body });
  });
}

const dupOf = new Map();
for (const [canon, dups] of Object.entries(SAME_ROOT)) for (const d of dups) dupOf.set(d, canon);
const rank = f => SEV_ORDER.indexOf(f.severity);
findings.sort((a, b) => rank(a) - rank(b) || AREAS.indexOf(a.area) - AREAS.indexOf(b.area) || a.id.localeCompare(b.id, 'en', { numeric: true }));

const csv = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
fs.writeFileSync(OUT_CSV, [['id', 'area', 'severity', 'status', 'same_root_as', 'title', 'notes_file', 'notes_line'],
  ...findings.map(f => [f.id, f.area, f.severity, f.status, dupOf.get(f.id) ?? '', f.title, f.file, f.line])]
  .map(r => r.map(csv).join(',')).join('\n') + '\n');

const count = s => findings.filter(f => f.severity === s).length;
const md = [];
md.push('# 12 - Bug and exploit register', '');
md.push('Generated by `node tools/combatAudit/buildRegister.mjs` from the investigator notes in `docs/archive/combat-audit/work/`.',
  'Do not edit this file by hand: edit the notes and re-run. Machine-readable copy: `data/findings.csv`.', '');
md.push(`Audited tree: \`main\` @ 66b316864. ${findings.length} findings: ` + SEV_ORDER.map(s => `${count(s)} ${s}`).join(', ') + '.', '');
md.push('Every entry below carries, in its notes: severity, affected systems, source file and function, root cause, expected',
  'and actual behaviour, reproduction (usually a `tools/combatAudit/` script), numerical evidence, recommended fix,',
  'regression risk and verification status. Status values: `verified-by-script` (reproduced by running production code),',
  '`verified-by-reading` (traced in code, not executed), `computed` (derived from production measurements), `suspected`.', '');
md.push('## Same root cause, reported from several sides', '',
  'Fix these once, under the canonical ID; the others close with it.', '', '| Canonical | Also reported as |', '|---|---|');
for (const [canon, dups] of Object.entries(SAME_ROOT)) if (dups.length) md.push(`| ${canon} | ${dups.join(', ')} |`);
md.push('', '## Index (most severe first)', '', '| ID | Severity | Area | Status | Title |', '|---|---|---|---|---|');
for (const f of findings) md.push(`| [${f.id}](#${f.id.toLowerCase()}) | ${f.severity} | ${AREA_NAME[f.area]} | ${f.status}${dupOf.has(f.id) ? ` (see ${dupOf.get(f.id)})` : ''} | ${f.title.replace(/\|/g, '\\|')} |`);
md.push('', '## Full entries', '');
for (const f of findings) {
  md.push(`### ${f.id}`, '', `**${f.title}** - severity **${f.severity}**, ${AREA_NAME[f.area]}, status ${f.status}. Source notes: \`${f.file}:${f.line}\`.` +
    (dupOf.has(f.id) ? ` Same root cause as **${dupOf.get(f.id)}**.` : ''), '', f.body.replace(/^#{2,4}\s/gm, '#### '), '');
}
fs.writeFileSync(OUT_MD, md.join('\n'));
console.log(`${findings.length} findings -> ${path.relative(ROOT, OUT_MD)}, ${path.relative(ROOT, OUT_CSV)}`);
console.log(SEV_ORDER.map(s => `${s}: ${count(s)}`).join('  '));
