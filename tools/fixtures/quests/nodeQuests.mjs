// Node helpers for quest tests: the vendored tables loaded once, and a machine that knows the new quest actions.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadQuestTables } from '../../../src/systems/quest/tables.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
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

// A Node machine that runs quest files: the new actions installed, sources from the given files.
import { QuestMachine } from '../../../src/systems/quest/machine.js';
import { installQuestActions } from '../../../src/quests/actions.js';
import { questFileSources } from '../../../src/quests/sources.js';
export function fileMachine(files, deps = {}) {
  loadTables();
  const sources = questFileSources(files);
  const machine = new QuestMachine({ getQuestSourceLines: (name) => sources.get(name) ?? null, nowSeconds: () => 0, ...deps });
  installQuestActions(machine);
  return machine;
}
export function ticks(machine, n = 3) { for (let i = 0; i < n; i++) machine.tick(); }

// Every action the game's machine reads: the questline and vampire actions and the quest files' (questBridge.js),
// then the world's (questsWorld.js): Warm Ashes' Leave Ship and the Roleplay & Realism actions.
import { questlineActionTemplates } from '../../../src/systems/questlines/qlActions.js';
import { vampireActionTemplates } from '../../../src/systems/vampire/vampireActions.js';
import { legendActionTemplates } from '../../../src/systems/legend/legendActions.js';
import { legendWatchTemplates } from '../../../src/systems/legend/legendWatchActions.js';
import '../../../src/systems/embertales/embertalesFoes.js';
import { LeaveShip } from '../../../src/systems/naval/warmAshesShips.js';
import { questActionsExtensionTemplates } from '../../../src/systems/quest/questActionsExtension.js';
import { fortQuestActionTemplates } from '../../../src/mods/forts/quests/fortQuestActions.js';
import { fortMainQuestActionTemplates } from '../../../src/mods/forts/quests/fortMainQuestActions.js';
export function installGameActions(machine) {
  for (const template of questlineActionTemplates()) machine.registerAction(template);
  for (const template of vampireActionTemplates()) machine.registerAction(template);
  for (const template of legendActionTemplates()) machine.registerAction(template);
  for (const template of legendWatchTemplates()) machine.registerAction(template);
  installQuestActions(machine);
  machine.registerAction(new LeaveShip(null));
  for (const template of questActionsExtensionTemplates()) machine.registerAction(template);
  for (const template of fortQuestActionTemplates()) machine.registerAction(template);
  for (const template of fortMainQuestActionTemplates()) machine.registerAction(template);
}
