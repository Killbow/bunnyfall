// Node helpers for quest tests: the vendored tables loaded once, and a machine that knows the new quest actions.
import fs from 'node:fs';
import path from 'node:path';
import { loadQuestTables } from '../../../src/systems/quest/tables.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
let loaded = false;
export function loadTables() {
  if (loaded) return;
  const dir = path.join(ROOT, 'vendor/dfu-quests/Tables');
  const sources = {};
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.txt')) sources[f.replace(/\.txt$/, '')] = fs.readFileSync(path.join(dir, f), 'utf8').replace(/^﻿/, '');
  loadQuestTables(sources);
  loaded = true;
}
export const repoPath = (...p) => path.join(ROOT, ...p);
export const readLines = (file) => fs.readFileSync(file, 'utf8').replace(/^﻿/, '').split(/\r?\n/);
