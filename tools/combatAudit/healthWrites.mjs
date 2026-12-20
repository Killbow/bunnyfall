#!/usr/bin/env node
// Combat audit (diagnostic only): lists every source line that writes an entity's health, magicka or fatigue
// directly, so bypasses of the damage pipeline (armour, resist, caps, hurtPlayer) can be reviewed.
// Run: node tools/combatAudit/healthWrites.mjs > docs/archive/combat-audit/data/health_writes.csv
import fs from 'node:fs';
import path from 'node:path';

const ROOTS = ['src', 'server/src', 'server-account/src'];
const WRITE = /\b(?:health|currentHealth|hp|magicka|currentMagicka|fatigue|currentFatigue)\s*(?:[-+*/]?=(?!=)|\+\+|--)/;
const CALL = /\b(hurtPlayer|damagePlayer|applyDamage|dealDamage|takeDamage|healPlayer|setHealth|decreaseHealth|increaseHealth|setMagicka|decreaseMagicka|setFatigue|decreaseFatigue)\s*\(/;
const rows = [['file', 'line', 'kind', 'field_or_call', 'code']];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); continue; }
    if (!/\.(m?js)$/.test(e.name)) continue;
    const lines = fs.readFileSync(p, 'utf8').split('\n');
    lines.forEach((ln, i) => {
      const t = ln.trim();
      if (t.startsWith('//') || t.startsWith('*')) return;
      const w = t.match(WRITE), c = t.match(CALL);
      if (!w && !c) return;
      if (/\bfunction\s+\w+\s*\(/.test(t) && c && !w) return; // declarations
      const field = w ? w[0].replace(/\s+/g, '') : c[1];
      rows.push([p.split(path.sep).join('/'), i + 1, w ? 'write' : 'call', field, t.slice(0, 160)]);
    });
  }
}
ROOTS.forEach(walk);
const csv = (v) => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
process.stdout.write(rows.map(r => r.map(csv).join(',')).join('\n') + '\n');
