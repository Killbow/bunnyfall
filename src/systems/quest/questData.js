// Loads the vendored quest pack and preloads every source once, so the quest machine's reads stay synchronous.
// Browser only: `import.meta.glob` is a Vite compile-time macro, so Node tests never import this module.

import { loadQuestTables } from './tables.js';
import { applyForageFix } from '../../professions/foragingLaw.js';
import { applyQuestPatches, QUEST_PATCHES } from './questPatches.js';
import { questlineLines } from '../questlines/qlPatches.js';
// BUNNYFALL: every quest is a quest file (src/quests/files/), compiled to the script lines the machine reads. The
// scripts stay in vendor/ (and src/systems/questlines/quests/) for licence and reference, and are no longer loaded.
import { compiledQuestSources, questFileFor } from '../../quests/index.js';

const tableFiles = import.meta.glob('../../../vendor/dfu-quests/Tables/*.txt', { query: '?raw', import: 'default' });
// The mods' quest lists are tables the quest pack reads; their scripts are quest files like the rest.
const modListFiles = {
  ...import.meta.glob('../../../vendor/roleplay-realism/Quests/QuestList-*.txt', { query: '?raw', import: 'default' }),
  ...import.meta.glob('../../../vendor/warm-ashes-ships/Quests/QuestList-*.txt', { query: '?raw', import: 'default' }),
  ...import.meta.glob('../../../vendor/foraging/Quests/QuestList-*.txt', { query: '?raw', import: 'default' }),
  ...import.meta.glob('../../../vendor/fortsofdaggerfall/QuestList-*.txt', { query: '?raw', import: 'default' }),
  // Bunnyfall's own guild jobs (src/quests/guildwork/).
  ...import.meta.glob('../../quests/guildwork/QuestList-*.txt', { query: '?raw', import: 'default' }),
};

const stripBom = (s) => s.replace(/^\uFEFF/, '');
const baseName = (path) => path.split('/').pop().replace(/\.txt$/, '');

let _pack = null;

// Patches apply on every read because their entry text follows the player's current language.
const _patchWarned = new Set();
function patchedLines(name, text) {
  try { return applyQuestPatches(name, text).split(/\r?\n/); } catch (e) {
    if (!_patchWarned.has(name)) { _patchWarned.add(name); console.warn(`[questData] ${e.message} - loaded as shipped`); }
    return null;
  }
}

export async function loadQuestPack() {
  if (_pack) return _pack;
  _pack = (async () => {
    const tables = new Map();
    await Promise.all(Object.entries(tableFiles).map(async ([path, load]) => {
      tables.set(baseName(path), stripBom(await load()));
    }));
    await Promise.all(Object.entries(modListFiles).map(async ([path, load]) => {
      const name = baseName(path);
      const text = stripBom(await load());
      let fixed = text;
      if (path.includes('/vendor/foraging/')) {
        try { fixed = applyForageFix(name, text); } catch (e) { console.warn(`[questData] ${e.message} - loaded as shipped`); }
      }
      tables.set(name, fixed);
    }));
    // The quest files whose switch is on, each patched from its compiled text as its script was.
    const quests = new Map();
    const patchable = new Map();
    try {
      for (const [name, lines] of compiledQuestSources()) {
        let text = lines.join('\n');
        if (String(questFileFor(name)?.from ?? '').includes('/foraging/')) {
          try { text = applyForageFix(name, text); } catch (e) { console.warn(`[questData] ${e.message} - loaded as shipped`); }
        }
        quests.set(name, text.split('\n'));
        if (QUEST_PATCHES[name]) patchable.set(name, text);
      }
    } catch (e) { console.error(`[questData] quest files not loaded: ${e?.message ?? e}`); }
    loadQuestTables(Object.fromEntries(tables));
    return {
      readListTable: (name) => tables.get(`QuestList-${name}`) ?? null,
      // `questlines` is the switch state a saved copy was read with; undefined reads the switch now.
      getQuestSourceLines: (name, questlines) => questlineLines(name, (patchable.has(name) ? patchedLines(name, patchable.get(name)) : null) ?? quests.get(name) ?? null, questlines),
      questCount: quests.size,
    };
  })();
  return _pack;
}
