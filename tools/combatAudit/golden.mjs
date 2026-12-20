#!/usr/bin/env node
// Combat audit (diagnostic only): golden baseline of every deterministic probe that imports the combat core.
// Runs each probe with its committed arguments, hashes what it prints and every dataset it writes (line endings and
// path separators normalised), and stores { probe: { stdout, files: { path: sha256 } } } in
// docs/archive/combat-audit/data/golden.json. A combat change that is meant to keep numbers identical (fix plan R2) must leave
// `--check` passing; a change that moves numbers shows exactly which probes and files moved.
//
// Run:  node tools/combatAudit/golden.mjs            write golden.json from the current tree
//       node tools/combatAudit/golden.mjs --check    recompute and list the probes/files that differ (exit 1 if any)
//       node tools/combatAudit/golden.mjs --only benchmarks,rangedCore [--check]
// healthWrites is not in the set: it records file:line, so any source edit moves it without moving a number.
// Probes rewrite their own datasets as they always do; on an unchanged tree that is a byte-identical rewrite.
// ARENA2 comes from $ARENA2_PATH, else ../bunnyfall-data/ARENA2 (the probes resolve it the same way).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
const DATA = 'docs/archive/combat-audit/data';
const GOLDEN = path.join(ROOT, DATA, 'golden.json');

export const PROBES = [
  { name: 'meleeCore', args: [], files: ['melee_core.csv', 'melee_core_speed.csv', 'melee_enemy_to_player.csv', 'melee_core_probes.json'] },
  { name: 'rangedCore', args: [], files: ['ranged.csv'] },
  { name: 'magicSustain', args: [], files: ['mage_sustain.csv'] },
  { name: 'magicSpellmaker', args: [], files: ['spellmaker_best.csv'] },
  { name: 'benchmarks', args: ['--n', '100'], files: ['benchmarks.csv'] },
  { name: 'abilityDps', args: [], files: ['ability_dps.csv', 'rotation_dps.csv'] },
  { name: 'staEhp', args: [], files: ['sta_ehp_physical.csv', 'sta_ehp_magic.csv'] },
  { name: 'bossDatasets', args: [], files: ['bosses.csv'] },
  { name: 'maxHitChain', args: ['--online'], files: [] },
  { name: 'enemyDatasets', args: [], files: ['enemies.csv', 'enemy_variants.csv'] },
  { name: 'enemyDatasetsVanilla', script: 'enemyDatasets', args: ['--vanilla'], files: ['enemies_vanilla.csv', 'enemy_variants_vanilla.csv'] },
  { name: 'gapAllies', args: [], files: ['gap_allies.csv'] },
];

const norm = (text) => text.replace(/\r\n/g, '\n').replace(/\\/g, '/');
const sha = (text) => crypto.createHash('sha256').update(norm(text)).digest('hex');

function runProbe(p) {
  const script = path.join(ROOT, 'tools/combatAudit', `${p.script ?? p.name}.mjs`);
  const r = spawnSync(process.execPath, [script, ...p.args], { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${p.name} exited ${r.status}: ${(r.stderr || '').slice(0, 400)}`);
  const files = {};
  for (const f of p.files) {
    const full = path.join(ROOT, DATA, f);
    files[`${DATA}/${f}`] = fs.existsSync(full) ? sha(fs.readFileSync(full, 'utf8')) : 'missing';
  }
  return { stdout: sha(r.stdout), files };
}

const check = process.argv.includes('--check');
const onlyArg = process.argv[process.argv.indexOf('--only') + 1];
const only = process.argv.includes('--only') && onlyArg ? new Set(onlyArg.split(',')) : null;
const chosen = PROBES.filter(p => !only || only.has(p.name));
if (only && chosen.length !== only.size) throw new Error(`unknown probe in --only; known: ${PROBES.map(p => p.name).join(', ')}`);

const stored = fs.existsSync(GOLDEN) ? JSON.parse(fs.readFileSync(GOLDEN, 'utf8')) : {};
const now = {};
const moved = [];
for (const p of chosen) {
  const t0 = Date.now();
  now[p.name] = runProbe(p);
  const was = stored[p.name];
  const diffs = [];
  if (!was) diffs.push('no baseline');
  else {
    if (was.stdout !== now[p.name].stdout) diffs.push('stdout');
    for (const [f, h] of Object.entries(now[p.name].files)) if (was.files?.[f] !== h) diffs.push(f);
  }
  if (diffs.length) moved.push(`${p.name}: ${diffs.join(', ')}`);
  console.log(`${p.name.padEnd(22)} ${((Date.now() - t0) / 1000).toFixed(1).padStart(6)} s  ${diffs.length ? 'DIFFERS (' + diffs.join(', ') + ')' : 'same'}`);
}

if (check) {
  if (moved.length) { console.log(`\n${moved.length} probe(s) differ from golden.json:\n  ${moved.join('\n  ')}`); process.exit(1); }
  console.log('\ngolden.json: every probe identical');
} else {
  const merged = { ...stored, ...now };
  const ordered = Object.fromEntries(PROBES.filter(p => merged[p.name]).map(p => [p.name, merged[p.name]]));
  fs.writeFileSync(GOLDEN, JSON.stringify(ordered, null, 2) + '\n');
  console.log(`\nwrote ${path.relative(ROOT, GOLDEN)} (${Object.keys(ordered).length} probes)`);
}
