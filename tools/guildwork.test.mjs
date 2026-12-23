// The guild jobs written for this game (src/quests/guildwork/, src/quests/files/GW*.js): the list joins the classic
// guilds' pools at the right ranks, every script is a quest file behind quests.guildwork, every message it says exists,
// and each quest's tasks lead from start to its payout (or its fail) when the world's events are set by hand.
// Run: node --test tools/guildwork.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { QUEST_FILES } from '../src/quests/index.js';
import { questFileSources, sourceName } from '../src/quests/sources.js';
import { QuestMachine } from '../src/systems/quest/machine.js';
import { QuestListsManager } from '../src/systems/quest/questLists.js';
import { Symbol as QuestSymbol } from '../src/systems/quest/symbol.js';
import { GUILD_GROUPS } from '../src/formats/factionFile.js';
import { CONTENT } from '../src/mods/contentOff.js';
import * as Actions from '../src/systems/quest/actions.js';
import { loadTables, repoPath, installGameActions } from './fixtures/quests/nodeQuests.mjs';

const DIR = repoPath('src/quests/guildwork');
const LIST = fs.readFileSync(`${DIR}/QuestList-Guildwork.txt`, 'utf8');
const ROWS = LIST.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('-') && !/^schema/i.test(l))
  .map((l) => { const [name, group, membership, minReq, flag] = l.split(',').map((s) => s.trim()); return { name, group, membership, minReq: Number(minReq), flag }; });
const SCRIPTS = fs.readdirSync(DIR).filter((f) => /^GW.*\.txt$/.test(f)).map((f) => f.replace(/\.txt$/, '')).sort();
const FILES = QUEST_FILES.filter((f) => String(f.slug).startsWith('GW'));

test('every script is listed once, in a guild group, at a rank from 0 to 9', () => {
  assert.equal(SCRIPTS.length, 30);
  assert.deepEqual(ROWS.map((r) => r.name).sort(), SCRIPTS);
  for (const r of ROWS) {
    assert.ok(Object.hasOwn(GUILD_GROUPS, r.group), `${r.name}: ${r.group}`);
    assert.equal(r.membership, 'M', r.name);
    assert.ok(Number.isInteger(r.minReq) && r.minReq >= 0 && r.minReq <= 9, r.name);
    assert.equal(r.flag, '0', r.name);
  }
});

test('every script is a quest file behind quests.guildwork, and the switch is on', () => {
  assert.equal(CONTENT['quests.guildwork'], true);
  assert.deepEqual(FILES.map((f) => f.slug).sort(), SCRIPTS);
  for (const f of FILES) {
    assert.equal(f.switch, 'quests.guildwork', f.slug);
    assert.equal(f.from, `src/quests/guildwork/${f.slug}.txt`, f.slug);
  }
});

test('the list joins the guild pools: a job is offered from its rank, not before', () => {
  loadTables();
  const tables = { Guildwork: LIST, Classic: '', DFU: '' };
  const lists = new QuestListsManager({ readListTable: (n) => tables[n] ?? null });
  lists._loadQuestList('Guildwork');
  const names = (group, rank) => (lists.getGuildQuestPool(GUILD_GROUPS[group], 'M', 0, 0, rank) ?? []).map((q) => q.name);
  for (const r of ROWS) {
    assert.ok(names(r.group, r.minReq).includes(r.name), `${r.name} at rank ${r.minReq}`);
    if (r.minReq > 0) assert.ok(!names(r.group, r.minReq - 1).includes(r.name), `${r.name} below rank ${r.minReq}`);
  }
  // A temple member asks by the deity's letter; the Holy Order's pool reads that as a member.
  assert.ok((lists.getGuildQuestPool(GUILD_GROUPS.HolyOrder, 'K', 0, 0, 9) ?? []).some((q) => q.name === 'GWHO05'));
});

// Placing people, foes and items needs the world; these stand-ins only note that the line ran.
const placed = [];
for (const name of ['PlaceNpc', 'PlaceFoe', 'PlaceItem', 'CreateFoe', 'GiveItem', 'RevealLocation', 'HideNpc', 'AddFace',
  'DropFace', 'DialogLink', 'RestrainFoe', 'UnrestrainFoe', 'RemoveFoe', 'GetItem', 'TakeItem', 'PayMoney']) {
  /** @type {any} */ (Actions)[name].prototype.update = function update() { placed.push(name); this.setComplete(); };
}
// Where the player stands and the hour are set by the walk, not read from a world.
/** @type {any} */ (Actions.PcAt).prototype.update = function update() {};
let night = false;
/** @type {any} */ (Actions.DailyFrom).prototype.checkTrigger = function checkTrigger() { return night; };
// `pick one of` takes the walk's `pick:<task>` when it is among its choices, else its first.
let pick = '';
/** @type {any} */ (Actions.PickOneOf).prototype.update = function update() {
  const chosen = this.taskSymbols.find((s) => s.name === pick) ?? this.taskSymbols[0];
  this.parentQuest.getTask(chosen)?.start();
  this.setComplete();
};

const sources = questFileSources(FILES);
function run(slug) {
  loadTables();
  const clock = { now: 100000 };
  const warnings = [];
  const machine = new QuestMachine({ getQuestSourceLines: (n) => sources.get(n) ?? null, nowSeconds: () => clock.now });
  installGameActions(machine);
  const warn = console.warn;
  console.warn = (...a) => { const t = a.join(' '); if (!/travel-time arm|BOOKS prices/.test(t)) warnings.push(t); };
  try {
    assert.ok(machine.startQuestByName(slug), `${slug} did not start`);
  } finally { console.warn = warn; }
  const quest = /** @type {any} */ ([...machine.quests.values()][0]);
  const tick = (n = 3) => {
    console.warn = (...a) => { const t = a.join(' '); if (!/travel-time arm|BOOKS prices/.test(t)) warnings.push(t); };
    try { for (let i = 0; i < n; i++) { clock.now += 60; machine.tick(); } } finally { console.warn = warn; }
  };
  return { machine, quest, tick, warnings };
}

test('every message a script says, logs or asks is in the script, and the offer messages are there', () => {
  for (const slug of SCRIPTS) {
    const { quest } = run(slug);
    for (const id of [1000, 1001, 1002, 1003, 1004, 1010]) assert.ok(quest.getMessage(id), `${slug}: message ${id}`);
    const text = sources.get(slug).join('\n');
    const ids = [...text.matchAll(/\b(?:say|log|saying|ask|choices?)\s+(\d{4})/g), ...text.matchAll(/\s(\d{4})\s+_[A-Za-z0-9.]+_/g)].map((m) => Number(m[1]));
    for (const id of ids) assert.ok(quest.getMessage(id), `${slug}: message ${id}`);
  }
});

// Each walk sets these tasks one after another, as the world would; `night` turns the hour to night. The last entry is
// the ending the walk must reach: 'success', or 'fail' for a quest that closes unpaid. `pick:<task>` picks for the
// next `pick one of`.
const WALKS = {
  GWFG01: [['metmerchant', 'leaderdead', 'banditsdead', 'qgclicked', 'success']],
  GWFG02: [['giantdead', 'paid', 'success']],
  GWFG03: [['found', 'dead', 'paid', 'success']],
  GWFG04: [['inside', 'night', 'dead', 'qgclicked', 'success']],
  GWFG05: [['briefed', 'dead', 'qgclicked', 'success']],
  GWFG06: [['incrypt', 'dead', 'qgclicked', 'success']],
  GWMG01: [['matriarchdead', 'paid', 'success']],
  GWMG02: [['talked', 'home', 'qgclicked', 'success'], ['talked', 'letgo', 'qgclicked', 'success']],
  GWMG03: [['met', 'wait', 'slayerdead', 'bladesdead', 'qgclicked', 'success']],
  GWMG04: [['dead', 'linger', 'paid', 'success']],
  GWMG05: [['inside', 'recorded', 'qgclicked', 'success']],
  GWMG06: [['firstdead', 'seconddead', 'closed', 'qgclicked', 'success']],
  GWTG01: [['ready', 'won', 'qgclicked', 'success']],
  GWTG02: [['taken', 'pay', 'success']],
  GWTG03: [['sold', 'honest', 'qgclicked', 'success'], ['sold', 'skimmed', 'pick:clean', 'qgclicked', 'success'], ['sold', 'skimmed', 'pick:caught', 'qgclicked', 'fail']],
  GWTG04: [['found', 'scared', 'qgclicked', 'success'], ['found', 'bought', 'qgclicked', 'success'], ['found', 'broke', 'qgclicked', 'success']],
  GWTG05: [['taken', 'pay', 'success'], ['night', 'taken', 'pay', 'success']],
  GWTG06: [['taken', 'pay', 'success']],
  GWDB01: [['dead', 'qgclicked', 'success'], ['messy', 'dead', 'qgclicked', 'success']],
  GWDB02: [['begs', 'finish', 'dead', 'qgclicked', 'success'], ['begs', 'spare', 'qgclicked', 'fail']],
  GWDB03: [['firstdead', 'seconddead', 'qgclicked', 'success'], ['firstdead', 'warned', 'fail']],
  GWDB04: [['dead', 'qgclicked', 'success']],
  GWHO01: [['given', 'qgclicked', 'success']],
  GWHO02: [['gathered', 'qgclicked', 'success']],
  GWHO03: [['leaderdead', 'pay', 'success']],
  GWHO04: [['there', 'night', 'risendead', 'shadedead', 'qgclicked', 'success']],
  GWHO05: [['found', 'qgclicked', 'success']],
  GWKO01: [['ambush', 'given', 'qgclicked', 'success']],
  GWKO02: [['dead', 'pay', 'success']],
  GWKO03: [['yields', 'hurt', 'mercy', 'qgclicked', 'success'], ['yields', 'hurt', 'justice', 'dead', 'qgclicked', 'success']],
};

test('every quest has a walk', () => assert.deepEqual(Object.keys(WALKS).sort(), SCRIPTS));

for (const [slug, walks] of Object.entries(WALKS)) {
  test(`${slug}: each walk reaches its ending, and no task reads a name the script lacks`, () => {
    for (const walk of walks) {
      night = false;
      pick = '';
      const { quest, tick, warnings } = run(slug);
      tick();
      assert.ok(!quest.questComplete && !quest.questSuccess, `${slug}: ended before the walk began`);
      const end = walk.at(-1);
      for (const step of walk.slice(0, -1)) {
        assert.ok(!quest.questComplete, `${slug} ${walk.join(' ')}: ended before ${step}`);
        if (step === 'night') night = true;
        else if (step.startsWith('pick:')) pick = step.slice(5);
        else {
          assert.ok(quest.tasks.has(step) || quest.resources?.get?.(step)?.isClock, `${slug}: no task ${step}`);
          quest.startTask(new QuestSymbol(`_${step}_`));
        }
        tick();
      }
      tick(4);
      const ended = quest.questComplete || (quest.ticksToEnd ?? 0) > 0;
      assert.ok(ended, `${slug} ${walk.join(' ')}: the quest did not end`);
      assert.equal(!!quest.questSuccess, end === 'success', `${slug} ${walk.join(' ')}: ended ${quest.questSuccess ? 'paid' : 'unpaid'}`);
      assert.deepEqual(warnings.filter((w) => /not found|exception|Could not/i.test(w)), [], `${slug}: ${warnings.join(' | ')}`);
    }
  });
}

test('a quest with no walk steps stays open: nothing pays or fails on its own at start', () => {
  for (const slug of SCRIPTS) {
    night = false;
    const { quest, tick } = run(slug);
    tick(10);
    assert.ok(!quest.questComplete && !quest.questSuccess, `${slug} ended on its own`);
  }
});

test('sourceName of a guild job is its slug', () => {
  for (const f of FILES) assert.equal(sourceName(f), f.slug);
});
