#!/usr/bin/env node
// Exits 1 when a bestiary kit file is refused: its law (bestiary/bestiaryLaw.js enemyProblems, with the real move,
// pattern and hook sets), an id, slug or archive given twice or out of range, a picture missing from public/, or a
// hidden boss without its site, waking or a clue, or its show's music or sheets missing from public/. Prints one line per file.
// Run: node tools/bestiaryCheck.mjs [--public <dir>] (the folder the pictures are read from, public/ by default).
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { enemyProblems, KIT_ARCHIVE_MIN, KIT_ARCHIVE_MAX, LEGACY_ARCHIVES } from '../src/bestiary/bestiaryLaw.js';
import { registry } from '../src/bestiary/registry.js';
import { MOVES } from '../src/bestiary/moves.js';
import { PATTERNS } from '../src/bestiary/patterns.js';
import { kitArchiveOf, pictureFrames } from '../src/bestiary/pictures.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const at = process.argv.indexOf('--public');
const publicDir = at > 0 && process.argv[at + 1] ? resolve(process.argv[at + 1]) : join(root, 'public');
const hooksDir = join(root, 'src/bestiary/hooks');
const hooks = new Set(existsSync(hooksDir) ? readdirSync(hooksDir).filter((n) => n.endsWith('.js')).map((n) => n.slice(0, -3)) : []);
const ctx = { moves: new Set(Object.keys(MOVES)), patterns: new Set(Object.keys(PATTERNS)), hooks, slugs: new Set(registry.all().map((f) => f.slug)) };

const problems = [];
const seen = { id: new Map(), slug: new Map(), archive: new Map() };
const once = (kind, key, slug) => {
  const first = seen[kind].get(key);
  if (first) problems.push(`${slug}: ${kind} ${key} is also ${first}'s`);
  else seen[kind].set(key, slug);
};
const range = ([a, b]) => (a === b ? `${a}` : `${a}-${b}`);
const placesOf = (f) => f.appears.map((s) => {
  const p = s.places, where = [];
  if (p.dungeon) where.push(p.dungeon === 'any' ? 'dungeons' : `dungeons ${p.dungeon.join(',')}`);
  if (p.wild) where.push('wild');
  if (p.region) where.push(`regions ${p.region.join(',')}`);
  if (p.climate) where.push(`climates ${p.climate.join(',')}`);
  return `${where.join(' ')} (from ${s.from.join(',')}, lv ${range(s.level)}, ${Math.round(s.chance * 1000) / 10}%${s.night != null ? (s.night ? ', night' : ', day') : ''})`;
}).join('; ') || (f.boss ? 'its site' : 'nowhere');

for (const f of registry.all()) {
  const slug = typeof f?.slug === 'string' ? f.slug : `#${f?.id}`;
  for (const code of enemyProblems(f, ctx)) problems.push(`${slug}: ${code}`);
  once('id', f.id, slug);
  once('slug', slug, slug);
  if (!f.pictures) continue;
  const archive = kitArchiveOf(f);
  if (archive != null) once('archive', archive, slug);
  if (archive != null && !(archive >= KIT_ARCHIVE_MIN && archive <= KIT_ARCHIVE_MAX) && !(f.legacyId && LEGACY_ARCHIVES.includes(archive))) problems.push(`${slug}: archive ${archive} is out of range`);
  for (const [record, frame, path] of pictureFrames(f)) {
    if (!existsSync(join(publicDir, path))) problems.push(`${slug}: record ${record} frame ${frame} has no picture at public/${path}`);
  }
  if (f.boss?.kind === 'hidden') {
    if (!f.boss.site) problems.push(`${slug}: a hidden boss needs a site`);
    if (!f.boss.waking) problems.push(`${slug}: a hidden boss needs a waking`);
    if (!Array.isArray(f.boss.clues) || !f.boss.clues.length) problems.push(`${slug}: a hidden boss needs at least one clue`);
    const theme = f.boss.show?.theme, sheets = Object.values(f.boss.show?.fx ?? {}).flat();
    if (typeof theme === 'string' && !existsSync(join(publicDir, `sfx/bestiary/${theme}.mp3`))) problems.push(`${slug}: its theme has no music at public/sfx/bestiary/${theme}.mp3`);
    for (const n of new Set(sheets)) if (typeof n === 'string' && !existsSync(join(publicDir, `art/bunnyfall-bestiary/fx/${n}.png`))) problems.push(`${slug}: its show has no sheet at public/art/bunnyfall-bestiary/fx/${n}.png`);
  }
  console.log([slug, f.id, f.family, `lv ${range(f.body?.level ?? [0, 0])}`, `${f.fight?.combos?.length ?? 0} combos`, placesOf(f)].join(' · '));
}

if (problems.length) {
  console.error(`\n${problems.length} bestiary problem${problems.length === 1 ? '' : 's'}:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`ok: ${registry.all().length} bestiary file${registry.all().length === 1 ? '' : 's'}`);
