// The new quest system: the file law, the compiler, loading, stages, conversations, party credit and moments.
import assert from 'node:assert/strict';
import test from 'node:test';
import { questProblems, questMoments, isTranslated } from '../src/quests/questLaw.js';
import { tinyQuest } from './fixtures/quests/tinyQuest.mjs';

const codes = (problems) => problems.map((p) => p.split(':')[0]);

test('a minimal two-stage quest passes', () => {
  assert.deepEqual(questProblems(tinyQuest()), []);
});

test('a bad slug and a cast member that is not in the cast are refused', () => {
  const q = tinyQuest();
  q.slug = 'tiny-01';
  q.stages[1].objectives[0].ref = '_nothere_';
  const p = questProblems(q);
  assert.ok(codes(p).includes('slug'), p.join('\n'));
  assert.ok(p.some((x) => x.startsWith('cast:') && x.includes('_nothere_')), p.join('\n'));
});

test('an unreachable stage and a dead-end node are refused', () => {
  const q = tinyQuest();
  q.stages.push({ id: 'lost', objectives: [], ends: [{ when: 'task _x_', to: 'success' }] });
  q.stages[0].talk._keeper_.push({ id: 'orphan', by: '_keeper_', say: 'Nobody hears this.' });
  q.stages.push({ id: 'stuck', objectives: [], ends: [] });
  q.stages[1].ends.push({ when: 'done ring', to: 'stuck' });
  const p = questProblems(q);
  assert.ok(p.some((x) => x.startsWith('stage-unreached:') && x.includes('lost')), p.join('\n'));
  assert.ok(p.some((x) => x.startsWith('node-unreached:') && x.includes('orphan')), p.join('\n'));
  assert.ok(p.some((x) => x.startsWith('dead-end:') && x.includes('stuck')), p.join('\n'));
});

test('a moment setter without an already-set ending is refused', () => {
  const q = tinyQuest();
  q.stages[0].talk._keeper_[1].replies[0].do.push({ moment: ['wayrest.ferry-closed'] });
  assert.ok(codes(questProblems(q)).includes('moment-no-fallback'));
  q.stages[0].talk._keeper_[1].replies[0].do[2] = { moment: ['wayrest.ferry-closed'], already: 'success' };
  assert.deepEqual(questProblems(q), []);
  assert.deepEqual(questMoments(q), ['wayrest.ferry-closed']);
});

test('a moment reader without a fallback is refused', () => {
  const q = tinyQuest();
  q.stages[1].ends = [{ when: 'moment wayrest.ferry-closed', to: 'success' }];
  assert.ok(codes(questProblems(q)).includes('moment-no-fallback'));
  q.stages[1].ends.push({ when: 'not moment wayrest.ferry-closed', to: 'failure' });
  assert.deepEqual(questProblems(q), []);
});

test('an act kind the world never says is refused', () => {
  const q = tinyQuest();
  q.stages[1].objectives.push({ id: 'raid', kind: 'act', ref: 'raid-repelled' });
  assert.deepEqual(questProblems(q), []);
  q.stages[1].objectives[1].ref = 'dragon-hugged';
  assert.ok(codes(questProblems(q)).includes('unknown-act'));
});

test('a skill gate with nowhere to go on failure is refused', () => {
  const q = tinyQuest();
  delete q.stages[0].talk._keeper_[0].replies[1].else;
  assert.ok(questProblems(q).some((p) => p.includes('skill gate needs an else')));
});

// ---- Task 2: the compiler ----
import { compileQuest, normalizeScript } from '../src/quests/compile.js';
import { QuestMachine } from '../src/systems/quest/machine.js';
import { loadTables } from './fixtures/quests/nodeQuests.mjs';

test('tinyQuest compiles to lines the machine parses', () => {
  loadTables();
  const m = new QuestMachine({});
  const lines = compileQuest(tinyQuest());
  const q = m.parseQuestForLists(lines, 0, { headless: true });
  assert.ok(q, lines.join('\n'));
  assert.equal(q.questName, 'TINY01');
  assert.ok(q.tasks.size >= 2);
  assert.ok(q.tasks.has('s.ask') && q.tasks.has('s.find') && q.tasks.has('end.success'));
  assert.ok(q.getMessage(1000));
  assert.ok(q.resources.has('keeper') && q.resources.has('ring'));
});

test('raw lines pass through unchanged, and script tasks come back as their lines', () => {
  const q = tinyQuest();
  q.stages.push({ head: '_clicked_ task:', do: ['clicked npc _keeper_', { raw: 'frobnicate the _ring_' }] });
  q.raw = ['-- kept as it was', '_late_ task:', '\tsay 1000'];
  const lines = compileQuest(q);
  assert.deepEqual(lines.slice(-3), q.raw);
  const at = lines.indexOf('_clicked_ task:');
  assert.deepEqual(lines.slice(at, at + 3), ['_clicked_ task:', '\tclicked npc _keeper_', '\tfrobnicate the _ring_']);
});

test('normalizeScript drops comments and blanks and collapses whitespace, keeping order', () => {
  assert.deepEqual(normalizeScript(['Quest: X', '', '-- note', '\tsay   1000 ', 'QBN:']), ['Quest: X', 'say 1000', 'QBN:']);
});

// ---- Task 3: quest files are the sources ----
import { questFileSources, sourceName } from '../src/quests/sources.js';

test('quest files answer by source name: a translation by its script\'s file name, a new quest by its slug', () => {
  const t = { ...tinyQuest(), slug: 'M0B00Y06', from: 'vendor/dfu-quests/Quests/M0B00Y06.txt' };
  assert.equal(sourceName(t), 'M0B00Y06');
  assert.deepEqual([...questFileSources([tinyQuest(), t]).keys()], ['TINY01', 'M0B00Y06']);
  assert.throws(() => questFileSources([t, { ...t }]), /two files answer/);
});

test('a switched-off file does not load', () => {
  assert.equal(questFileSources([tinyQuest()], () => false).size, 0);
});

// ---- Task 4: stages, objectives, choices and moments in the machine ----
import { fileMachine, ticks } from './fixtures/quests/nodeQuests.mjs';
import { enterStage } from '../src/quests/actions.js';
import { setMomentService } from '../src/quests/moments.js';
import { questStageRow } from '../src/quests/stageRow.js';

const quiet = (fn) => { const w = console.warn; console.warn = () => {}; try { return fn(); } finally { console.warn = w; } };

test('a quest moves stage on its ends, and objectives latch', () => {
  const m = fileMachine([tinyQuest({ placed: false })]);
  const q = quiet(() => m.startQuestByName('TINY01'));
  assert.ok(q);
  quiet(() => ticks(m));
  assert.equal(q.qs.stage, 'ask');
  assert.deepEqual(q.qs.objectives, { hear: 'open' });
  q.qs.talked.push('_keeper_');
  quiet(() => ticks(m));
  assert.equal(q.qs.objectives.hear, 'done');
  q.qs.talked.length = 0;
  quiet(() => ticks(m));
  assert.equal(q.qs.objectives.hear, 'done', 'a done objective stays done');
  q.qs.choices.help = 'yes';
  quiet(() => ticks(m));
  assert.equal(q.qs.stage, 'find');
  assert.deepEqual(q.qs.objectives, { ring: 'open' });
  q.getTask({ name: 'o.find.ring' }).start();
  quiet(() => ticks(m, 6));
  assert.equal(q.qs.objectives.ring, 'done');
  assert.equal(q.qs.ending, 'success');
  assert.equal(q.questSuccess, true);
  assert.ok(q.questComplete || q.ticksToEnd > 0);
});

test('qs survives save and restore', () => {
  const m = fileMachine([tinyQuest({ placed: false })]);
  const q = quiet(() => m.startQuestByName('TINY01'));
  quiet(() => ticks(m));
  q.qs.choices.help = 'yes';
  q.qs.convo['hello:1'] = 'pass';
  quiet(() => ticks(m));
  const saved = JSON.parse(JSON.stringify(m.getSaveData()));
  const m2 = fileMachine([tinyQuest({ placed: false })]);
  quiet(() => m2.restoreSaveData(saved));
  const q2 = m2.getQuest(q.uid);
  assert.deepEqual(q2.qs, q.qs);
  quiet(() => ticks(m2));
  assert.equal(q2.qs.stage, 'find');
  assert.deepEqual(q2.qs.objectives, { ring: 'open' });
});

test('a plain script quest saves no qs', () => {
  const m = fileMachine([tinyQuest({ placed: false })]);
  const q = quiet(() => m.startQuestByName('TINY01'));
  q.qs = null;
  assert.equal('qs' in q.getSaveData(), false);
});

test('the lens row lists the current stage objectives', () => {
  const m = fileMachine([tinyQuest({ placed: false })]);
  const q = quiet(() => m.startQuestByName('TINY01'));
  quiet(() => ticks(m));
  enterStage(q, 'find');
  quiet(() => ticks(m));
  const row = questStageRow(q, tinyQuest({ placed: false }));
  assert.deepEqual(row.objectives.map((o) => [o.id, o.state, o.text]), [['ring', 'open', 'Find the ring']]);
});

test('a moment setter takes its already-set ending when the moment stands', async () => {
  const set = [];
  setMomentService({ list: async () => ({ moments: [] }), set: async (b) => { set.push(b); return { set: false, already: { value: null, at: 1 } }; } });
  try {
    const q0 = tinyQuest({ placed: false });
    q0.stages[1].tasks = [{ do: ['moment wayrest.ferry-closed else ask'] }];
    const m = fileMachine([q0]);
    const q = quiet(() => m.startQuestByName('TINY01'));
    quiet(() => ticks(m));
    enterStage(q, 'find');
    quiet(() => ticks(m));
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(set.length, 1);
    assert.equal(set[0].key, 'wayrest.ferry-closed');
    assert.equal(q.qs.stage, 'ask');
  } finally { setMomentService(null); }
});

// ---- Task 5: the conversation runtime ----
import { openConversation, seededRoll, gateChance } from '../src/quests/conversation.js';

function talkSetup(extra = {}) {
  const file = tinyQuest({ placed: false });
  const m = fileMachine([file]);
  const q = quiet(() => m.startQuestByName('TINY01'));
  quiet(() => ticks(m));
  return { file, m, q, ctx: { file, skill: () => 40, ...extra } };
}

test('a speaker with nothing to say this stage opens nothing', () => {
  const { q, ctx } = talkSetup();
  assert.equal(openConversation(q, '_nobody_', ctx), null);
  enterStage(q, 'find');
  assert.equal(openConversation(q, '_keeper_', ctx), null);
});

test('walking a tree applies its effects to qs through the machine', () => {
  const { m, q, ctx } = talkSetup();
  const c = openConversation(q, '_keeper_', ctx);
  assert.equal(c.line().text, 'You look like someone who finds things.');
  assert.deepEqual(c.replies().map((r) => [r.i, r.gate ?? null, r.shown]), [[0, null, true], [1, 'Streetwise', true], [2, null, true]]);
  assert.deepEqual(c.pick(0), { effects: [], party: false, done: false });
  assert.equal(c.node, 'ring');
  const r = c.pick(0);
  assert.equal(r.done, true);
  assert.deepEqual(r.effects, [{ choose: ['help', 'yes'] }, { stage: 'find' }]);
  assert.ok(q.qs.talked.includes('_keeper_'));
  quiet(() => ticks(m));
  assert.equal(q.qs.choices.help, 'yes');
  assert.equal(q.qs.stage, 'find');
});

test('a skill gate rolls once, seeded by the quest and node, and reopening gives the same result', () => {
  const seed = (uid) => seededRoll(`${uid}|ask.hello.1`);
  assert.equal(seed(7), seed(7));
  assert.equal(gateChance(80, 40), 1);
  assert.equal(gateChance(0, 40), 0);
  const outcomes = new Set();
  for (let k = 0; k < 2; k++) {
    const { q, ctx } = talkSetup();
    const first = openConversation(q, '_keeper_', ctx);
    first.pick(1);
    const went = first.node;
    const again = openConversation(q, '_keeper_', ctx);
    again.pick(1);
    assert.equal(again.node, went, 'reopening rolls the same');
    assert.equal(q.qs.convo['ask.hello.1'], went === 'thief' ? 'pass' : 'fail');
    outcomes.add(went);
  }
  const { q, ctx } = talkSetup({ skill: () => 100 });
  const sure = openConversation(q, '_keeper_', ctx);
  sure.pick(1);
  assert.equal(sure.node, 'thief');
  const { q: q2, ctx: c2 } = talkSetup({ skill: () => 0 });
  const never = openConversation(q2, '_keeper_', c2);
  never.pick(1);
  assert.equal(never.node, 'ring', 'a failed gate goes to its else node');
});

test('standing, item and choice gates hide a reply while unmet', () => {
  const { q, ctx, file } = talkSetup();
  const nodes = file.stages[0].talk._keeper_;
  nodes[0].replies.push({ text: 'For a friend of the guild.', gate: { standing: 'Fighters Guild', at: 20 }, to: 'ring' });
  nodes[0].replies.push({ text: 'Is this it?', gate: { item: '_ring_' }, to: 'ring' });
  nodes[0].replies.push({ text: 'As agreed.', gate: { choice: ['help', 'yes'] }, to: 'ring' });
  const shown = (extra) => openConversation(q, '_keeper_', { ...ctx, ...extra }).replies().slice(3).map((r) => r.shown);
  assert.deepEqual(shown({}), [false, false, false]);
  q.qs.choices.help = 'yes';
  assert.deepEqual(shown({ standing: () => 30, hasItem: () => true }), [true, true, true]);
  assert.equal(openConversation(q, '_keeper_', ctx).pick(3).refused, true);
});

// ---- Task 6: the talk door ----
import { setTalkDoor, questTalkFirst } from '../src/quests/talkDoor.js';

test('questTalkFirst is false for an NPC with nothing to say this stage, and true otherwise', () => {
  const { m, q, file } = talkSetup();
  const opened = [];
  setTalkDoor({ quests: () => m.quests.values(), fileFor: (n) => (n === 'TINY01' ? file : null), ctxFor: () => ({ file }),
    openWindow: (o) => opened.push(o) });
  try {
    const keeper = q.getPerson({ name: 'keeper' });
    const behaviour = { targetQuest: q, targetResource: keeper };
    assert.equal(questTalkFirst({}, { behaviour: { targetQuest: q, targetResource: null } }), false);
    assert.equal(questTalkFirst({}, { behaviour }), true);
    assert.equal(opened.length, 1);
    assert.equal(opened[0].speaker, '_keeper_');
    assert.equal(opened[0].conv.line().text, 'You look like someone who finds things.');
    enterStage(q, 'find');
    assert.equal(questTalkFirst({}, { behaviour }), false, 'nothing to say in this stage: classic talk opens');
    assert.equal(opened.length, 1);
  } finally { setTalkDoor(null); }
});

// --- Task 7: a fixed building, and portraits ---
import { Place, SITE_TYPES } from '../src/systems/quest/place.js';
import { Quest } from '../src/systems/quest/quest.js';
import { Symbol as QuestSymbol } from '../src/systems/quest/symbol.js';
import { parseBuildingAddress, buildingAddress } from '../src/quests/buildingAddress.js';
import { handcraftedPortrait } from '../src/quests/portraits.js';
import { compileQuest as compileForPlace } from '../src/quests/compile.js';

// One town (map id 4242) of one block holding two buildings; the second (record 1, key 1) has a spawn marker.
function fakeTown() {
  const marker = (rec) => ({ textureArchive: 199, textureRecord: rec, xPos: 10, yPos: 0, zPos: 20 });
  const dfBlock = {
    index: 0, name: 'TEST.RMB',
    rmbBlock: {
      fldHeader: { numBlockDataRecords: 2, buildingDataList: [{ buildingType: 17, nameSeed: 1, factionId: 0 }, { buildingType: 17, nameSeed: 2, factionId: 0 }] },
      subRecords: [{ interior: { blockFlatObjectRecords: [] } }, { interior: { blockFlatObjectRecords: [marker(11), marker(18)] } }],
    },
  };
  const location = {
    name: 'Testmoor', regionIndex: 17, regionName: 'Wayrest', locationIndex: 0, mapTableData: { mapId: 4242 },
    exterior: { exteriorData: { width: 1, height: 1, locationId: 9 }, buildings: [] },
  };
  return {
    maps: {
      regionCount: 2,
      getRegion: (r) => (r === 1 ? { mapIdLookup: new Map([[4242, 0]]) } : { mapIdLookup: new Map() }),
      getLocation: (r, i) => (r === 1 && i === 0 ? location : null),
      getRmbBlockName: () => 'TEST.RMB',
    },
    getBlock: (name) => (name === 'TEST.RMB' ? dfBlock : null),
  };
}

test('a building address parses and prints back', () => {
  assert.deepEqual(parseBuildingAddress('4242:1'), { mapId: 4242, buildingKey: 1 });
  assert.equal(buildingAddress(4242, 1), '4242:1');
  assert.equal(parseBuildingAddress('4242'), null);
  assert.equal(parseBuildingAddress('0:1'), null);
});

test('a building place resolves to that building, and a person placed there is found there', () => {
  loadTables();
  const quest = new Quest({ hooks: { world: fakeTown() } });
  const place = new Place(quest, 'Place _inn_ building 4242:1');
  quest.addResource(place);
  const sd = place.siteDetails;
  assert.equal(sd.siteType, SITE_TYPES.Building);
  assert.equal(sd.mapId, 4242);
  assert.equal(sd.buildingKey, 1);
  assert.equal(sd.locationName, 'Testmoor');
  assert.equal(sd.questSpawnMarkers.length, 1);
  assert.equal(place.sitePending, false);
  // A stand-in person: assignQuestResource needs only a resource under the symbol.
  const who = { symbol: new QuestSymbol('_keeper_'), isPerson: true };
  quest.resources.set('keeper', /** @type {any} */ (who));
  place.assignQuestResource(who.symbol);
  // The place keeps the chosen marker as its selected one, holding the keeper.
  assert.ok(sd.selectedMarker.targetResources?.some((s) => s.name === 'keeper'), 'the keeper stands at the building\'s marker');
  assert.throws(() => new Place(new Quest({ hooks: { world: fakeTown() } }), 'Place _x_ building 4242:3'), /no building/);
  assert.throws(() => new Place(new Quest({ hooks: { world: fakeTown() } }), 'Place _x_ building 9999:1'), /no town/);
});

test('a building place compiles from the cast and reads back without a world', () => {
  const file = tinyQuest({ placed: false });
  file.cast._inn_ = { place: 'building 4242:1' };
  assert.ok(compileForPlace(file).includes('Place _inn_ building 4242:1'));
  const place = new Place(new Quest({}), 'Place _inn_ building 4242:1');
  assert.equal(place.name, 'building');
  assert.equal(place.siteDetails, null);
});

test('a handcrafted portrait is read from the quest\'s art folder', () => {
  const file = tinyQuest();
  file.cast._keeper_.portrait = 'keeper.png';
  assert.equal(handcraftedPortrait(file, '_keeper_'), 'art/quests/TINY01/keeper.png');
  assert.equal(handcraftedPortrait(file, '_inn_'), null);
});

// --- Task 8: per-objective party credit ---
import { creditObjective, sharedQs, setCreditSender } from '../src/quests/partyCredit.js';
import { receiveSharedQuest } from '../src/systems/quest/questShare.js';
import { qfBody, validQfFrame } from '../src/net/wire.js';

test('a qo from a party member credits a copy at that stage, and not one at another stage', () => {
  const at = { questName: 'TINY01', qs: { stage: 'find', objectives: { ring: 'open' }, choices: {}, convo: {}, talked: [], acts: {}, ending: null } };
  const behind = { questName: 'TINY01', qs: { stage: 'ask', objectives: {}, choices: {}, convo: {}, talked: [], acts: {}, ending: null } };
  const other = { questName: 'OTHER1', qs: { stage: 'find', objectives: {}, choices: {}, convo: {}, talked: [], acts: {}, ending: null } };
  assert.equal(creditObjective([at, behind, other], { q: 'TINY01', o: 'ring', s: 'find' }), 1);
  assert.equal(at.qs.objectives.ring, 'done');
  assert.deepEqual(behind.qs.objectives, {});
  assert.deepEqual(other.qs.objectives, {});
  const guard = { questName: 'TINY01', qs: { ...at.qs, objectives: { keep: 'open' } } };
  assert.equal(creditObjective([guard], { q: 'TINY01', o: 'keep', s: 'find' }, () => 'protect'), 0, 'a protect objective is never credited from outside');
});

test('a credited objective moves the copy on through the machine, and my own latch is said to the party', () => {
  const said = [];
  setCreditSender((w) => said.push(w));
  try {
    const m = fileMachine([tinyQuest({ placed: false })]);
    const q = quiet(() => m.startQuestByName('TINY01'));
    quiet(() => ticks(m));
    q.qs.talked.push('_keeper_');
    quiet(() => ticks(m));
    assert.deepEqual(said, [{ q: 'TINY01', o: 'hear', s: 'ask' }]);
    q.qs.choices.help = 'yes';
    quiet(() => ticks(m));
    assert.equal(q.qs.stage, 'find');
    creditObjective(m.quests.values(), { q: 'TINY01', o: 'ring', s: 'find' });
    quiet(() => ticks(m, 6));
    assert.equal(q.qs.ending, 'success');
    assert.equal(said.length, 1, 'a credited objective is not said again');
  } finally { setCreditSender(null); }
});

test('a shared quest file starts at the sharer\'s stage with nothing chosen', () => {
  const qs = sharedQs({ stage: 'find', objectives: { ring: 'done' }, choices: { help: 'yes' }, convo: { x: 'pass' }, talked: ['_keeper_'], acts: { kill: 2 }, ending: null });
  assert.deepEqual(qs, { stage: 'find', objectives: {}, choices: {}, convo: {}, talked: [], acts: {}, ending: null });
});

test('a share never overwrites the receiver\'s choices', () => {
  const m = fileMachine([tinyQuest({ placed: false })]);
  const mine = quiet(() => m.startQuestByName('TINY01'));
  quiet(() => ticks(m));
  mine.qs.choices.help = 'no';
  m.markQuestShared('TINY01');
  const theirs = { ...mine.getSaveData(), qs: { ...mine.qs, choices: { help: 'yes' }, stage: 'find' } };
  const lists = { findQuestMeta: () => null };
  const r = quiet(() => receiveSharedQuest(m, lists, 'TINY01', theirs, { online: false }));
  assert.equal(r.ok, true);
  assert.equal(r.held, true);
  assert.equal(mine.qs.choices.help, 'no');
  assert.equal(mine.qs.stage, 'ask');
});

test('the qf frame law takes qo and cv words and refuses the rest', () => {
  assert.deepEqual(qfBody({ k: 'qo', q: 'TINY01', o: 'ring', s: 'find', x: 1 }), { k: 'qo', q: 'TINY01', o: 'ring', s: 'find' });
  assert.equal(qfBody({ k: 'qo', q: 'TINY01', o: 'Ring!', s: 'find' }), null);
  assert.deepEqual(qfBody({ k: 'cv', q: 'TINY01', s: 'ask', w: '_keeper_', n: 'hello', op: 'open' }), { k: 'cv', q: 'TINY01', s: 'ask', w: '_keeper_', n: 'hello', op: 'open' });
  assert.equal(qfBody({ k: 'cv', q: 'TINY01', s: 'ask', w: '_keeper_', n: 'hello', op: 'pick', h: 'acct1' }), null, 'a pick names its reply');
  assert.equal(qfBody({ k: 'cv', q: 'TINY01', s: 'ask', w: '_keeper_', n: 'hello', op: 'shout' }), null);
  assert.equal(validQfFrame({ t: 'qf', f: { k: 'qo', q: 'TINY01', o: 'ring', s: 'find' } }), null, 'the hub names the sender');
});

// --- Task 9: group conversations and party choices ---
import { GroupTalk, HOST_GRACE_S } from '../src/quests/groupTalk.js';
import { CONVERSATION_WAIT_S } from '../src/quests/questLaw.js';

import { partyQuest as partyFile } from './fixtures/quests/partyQuest.mjs';

// One machine per member, each with its own copy; a bus that hands every word to every other member at once.
function party(names) {
  const clock = { t: 0 };
  const file = partyFile();
  const members = {};
  const bus = (from, f) => { for (const [n, m] of Object.entries(members)) if (n !== from && m.g) m.g.hear(from, f); };
  for (const name of names) {
    const machine = fileMachine([file]);
    const quest = quiet(() => machine.startQuestByName('TINY01'));
    quiet(() => ticks(machine));
    const conv = openConversation(quest, '_keeper_', { file });
    members[name] = { machine, quest, conv, g: null };
  }
  for (const name of names) {
    const m = members[name];
    m.g = new GroupTalk({ me: name, host: names[0], conv: m.conv, q: 'TINY01', s: 'ask', w: '_keeper_', say: (f) => bus(name, f), now: () => clock.t * 1000 });
  }
  for (const name of names.slice(1)) members[name].g.open();
  return { members, clock, run: (n = 3) => { for (const m of Object.values(members)) quiet(() => ticks(m.machine, n)); } };
}

test('every member picking moves the conversation on', () => {
  const { members: { A, B } } = party(['A', 'B']);
  assert.deepEqual(A.g.members, ['A', 'B']);
  A.g.pick(0);
  assert.equal(A.conv.node, 'hello', 'the host waits for B');
  assert.deepEqual(B.g.view().map((v) => v.picked), [true, false]);
  B.g.pick(1);
  assert.equal(A.conv.node, 'ring');
  assert.equal(B.conv.node, 'ring');
});

test('a member silent for the wait takes the neutral reply', () => {
  const { members: { A, B }, clock } = party(['A', 'B']);
  A.g.pick(0);
  clock.t += CONVERSATION_WAIT_S - 1;
  A.g.tick();
  assert.equal(A.conv.node, 'hello', 'not yet');
  clock.t += 2;
  A.g.tick();
  assert.equal(B.conv.node, 'ring', 'B took "Go on.", the neutral reply');
  assert.equal(A.conv.node, 'ring');
  // At the party reply: A agrees, B stays silent. At the wait's end it is not agreed, so both take the neutral reply.
  A.g.pick(0);
  clock.t += CONVERSATION_WAIT_S + 1;
  A.g.tick();
  assert.equal(A.conv.node, 'hello');
  assert.equal(B.conv.node, 'hello');
  assert.equal(B.quest.qs.choices.help, undefined);
});

test('a party reply waits for agreement, then every copy records the same choice', () => {
  const { members: { A, B, C }, run } = party(['A', 'B', 'C']);
  for (const m of [A, B, C]) m.g.pick(0);
  assert.equal(A.conv.node, 'ring');
  A.g.pick(0); B.g.pick(0);
  C.g.pick(1);   // C says not yet: the window shows the split, and the wait stays open
  assert.equal(A.conv.node, 'ring');
  assert.deepEqual(A.g.view().map((v) => v.reply), [0, 0, 1]);
  C.g.pick(0);   // C comes round
  assert.equal(A.conv.node, 'thanks');
  assert.equal(B.conv.node, 'thanks');
  assert.equal(C.conv.node, 'thanks');
  run();
  for (const m of [A, B, C]) assert.equal(m.quest.qs.choices.help, 'yes');
});

test('a member who disconnects is dropped from the wait, and a silent host lets the others go on alone', () => {
  const { members: { A, B, C }, clock } = party(['A', 'B', 'C']);
  A.g.pick(0); B.g.pick(0);
  assert.equal(A.conv.node, 'hello');
  A.g.drop('C');
  assert.deepEqual(A.g.members, ['A', 'B']);
  A.g.tick();
  assert.equal(A.conv.node, 'ring');
  // C missed the step, and the host now says nothing to C: past the wait and the grace, C goes on alone.
  clock.t += CONVERSATION_WAIT_S + HOST_GRACE_S + 1;
  C.g.tick();
  assert.equal(C.g.alone, true);
  assert.equal(C.conv.node, 'ring', 'C heard the step');
  C.g.pick(0);
  assert.equal(C.conv.node, 'thanks', 'alone, a pick steps at once');
});

// --- Task 10: the check tool and the walker ---
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import nodeFs from 'node:fs';
import nodePath from 'node:path';

const scratchQuests = (files) => {
  const dir = nodeFs.mkdtempSync(nodePath.join(os.tmpdir(), 'quests-'));
  for (const f of files) nodeFs.writeFileSync(nodePath.join(dir, `${f.slug}.js`), `export default ${JSON.stringify(f)};\n`);
  return dir;
};
const runTool = (tool, args) => spawnSync(process.execPath, [repoPathOf(tool), ...args], { encoding: 'utf8', env: { ...process.env, ARENA2_PATH: '' } });
const repoPathOf = (p) => nodePath.resolve(nodePath.dirname(new URL(import.meta.url).pathname), '..', p);

test('questCheck passes the repo and a sound quest, and refuses a broken one', () => {
  assert.equal(runTool('tools/questCheck.mjs', []).status, 0);
  const good = runTool('tools/questCheck.mjs', [scratchQuests([tinyQuest()])]);
  assert.equal(good.status, 0, good.stderr);
  assert.match(good.stdout, /TINY01 · 2 stages · 3 nodes · 0 moments/);
  const bad = tinyQuest();
  bad.cast._rat_ = { foe: 'NoSuchBeast' };
  bad.cast._inn_ = { place: 'building 12:x' };
  const r = runTool('tools/questCheck.mjs', [scratchQuests([bad])]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /foe: _rat_/);
  assert.match(r.stderr, /place: _inn_/);
  const odd = tinyQuest();
  odd.stages[1].tasks = [{ head: '_clap_ task:', do: ['clap your hands'] }];
  const r2 = runTool('tools/questCheck.mjs', [scratchQuests([odd])]);
  assert.equal(r2.status, 1);
  assert.match(r2.stderr, /no action reads "clap your hands"/);
});

test('questWalk walks both endings of a sound quest, and refuses one that gets stuck', () => {
  const dir = scratchQuests([tinyQuest()]);
  const won = runTool('tools/questWalk.mjs', ['TINY01', `--dir=${dir}`]);
  assert.equal(won.status, 0, won.stdout + won.stderr);
  assert.match(won.stdout, /stage find/);
  assert.match(won.stdout, /ending: success/);
  const lost = runTool('tools/questWalk.mjs', ['TINY01', `--dir=${dir}`, '--choices=3']);
  assert.match(lost.stdout, /ending: failure/);
  const stuck = tinyQuest();
  stuck.stages[1].ends = [{ when: 'choice never is so', to: 'success' }];
  const r = runTool('tools/questWalk.mjs', ['TINY01', `--dir=${scratchQuests([stuck])}`]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /stuck at stage find/);
});

// Task 13: the translator. Every script round-trips, and the machine reads the same quest from both.
import fs from 'node:fs';
import path from 'node:path';
import { translateOne, scriptsIn } from './questTranslate.mjs';
import { repoPath, readLines as readScriptLines, installGameActions } from './fixtures/quests/nodeQuests.mjs';
const SCRIPT_DIRS = ['vendor/dfu-quests/Quests', 'vendor/foraging/Quests', 'vendor/roleplay-realism/Quests', 'vendor/warm-ashes-ships/Quests', 'src/systems/questlines/quests'];

/** What a parsed quest is made of: its messages' text, its resources and its tasks' actions. @param {any} q */
function parsedFace(q) {
  return {
    name: q.questName, displayName: q.displayName ?? null,
    messages: [...q.messages.entries()].sort((a, b) => a[0] - b[0]).map(([id, m]) => [id, JSON.stringify(m.variants)]),
    resources: [...q.resources.entries()].map(([k, r]) => [k, r.constructor.name]),
    // A headless task and an `until ... performed:` one are keyed by a running counter, so only their place says which they are.
    tasks: [...q.tasks.entries()].map(([k, t]) => [t.type === 'headless' || t.type === 'persistUntil' ? t.type : k, t.type, t.globalVarLink, t.actions.map((/** @type {any} */ a) => a.constructor.typeName ?? a.constructor.name), (t.pendingActionLines ?? []).map(String)]),
  };
}
/** @param {string[]} lines @param {string} name */
function parseLines(lines, name) {
  const machine = new QuestMachine({ getQuestSourceLines: (n) => (n === name ? lines : null), nowSeconds: () => 0 });
  installGameActions(machine);
  const warn = console.warn; console.warn = () => {};
  try { return parsedFace(machine.parseQuestShape(name)); } finally { console.warn = warn; }
}

test('five scripts of different shapes translate, round-trip, and parse to the same quest', () => {
  loadTables();
  const picks = ['vendor/dfu-quests/Quests/A0C00Y00.txt', 'vendor/dfu-quests/Quests/B0B00Y00.txt', 'vendor/warm-ashes-ships/Quests/WAQ_SHIP_ATTACK_PIRATE.txt',
    'vendor/foraging/Quests', 'src/systems/questlines/quests'].map((p) => scriptsIn(repoPath(p))[0]);
  for (const f of picks) {
    const text = fs.readFileSync(f, 'utf8');
    const r = translateOne(text, { from: path.basename(f) });
    assert.ok(r.ok, `${f}: ${r.why}`);
    assert.equal(path.basename(String(r.file.from)), path.basename(f));
    assert.deepEqual(questProblems(r.file), [], f);
    const name = r.file.slug;
    assert.deepEqual(parseLines(compileQuest(r.file), name), parseLines(readScriptLines(f), name), f);
  }
});

test('every quest script round-trips through the translator, and the machine reads the same quest from both', () => {
  loadTables();
  const failed = [];
  let n = 0;
  for (const dir of SCRIPT_DIRS) {
    for (const f of scriptsIn(repoPath(dir))) {
      n++;
      const r = translateOne(fs.readFileSync(f, 'utf8'), { from: path.basename(f) });
      if (!r.ok) { failed.push(`${f}: ${r.why}`); continue; }
      let a, b;
      try { a = JSON.stringify(parseLines(compileQuest(r.file), r.file.slug)); } catch (e) { a = `throws ${/** @type {any} */ (e)?.message}`; }
      try { b = JSON.stringify(parseLines(readScriptLines(f), r.file.slug)); } catch (e) { b = `throws ${/** @type {any} */ (e)?.message}`; }
      if (a !== b) failed.push(`${f}: parses differently${a.startsWith('throws') || b.startsWith('throws') ? ` (${a.slice(0, 80)} | ${b.slice(0, 80)})` : ''}`);
    }
  }
  assert.ok(n >= 340, `${n} scripts`);
  assert.deepEqual(failed, []);
});

test('a line no action reads stays raw, and compiles back as it was', () => {
  loadTables();
  const script = ['Quest: TRTEST', 'QRC:', '', 'Message:  1010', 'Hello.', '', 'QBN:', 'Item _x_ letter used 1010', '',
    '_t_ task:', '\tgive pc _x_', '\tfrobnicate the widget', ''].join('\n');
  const r = translateOne(script, { from: 'TRTEST.txt' });
  assert.ok(r.ok, r.why);
  assert.equal(r.raw, 1);
  const t = /** @type {any} */ (r.file.stages.find((s) => /** @type {any} */ (s).head === '_t_ task:'));
  assert.deepEqual(t.do, ['give pc _x_', { raw: 'frobnicate the widget' }]);
});

// Task 14: the questlines are quest files, each with its sheet folded in.
import { FILE_LIST } from '../src/quests/fileList.js';
import { sheetFor } from '../src/systems/questlines/qlSheets.js';
import { questFileSources as fileSources } from '../src/quests/sources.js';

test('the 46 questlines are quest files: the same sheets, and the same quest as their scripts', () => {
  loadTables();
  const before = JSON.parse(fs.readFileSync(repoPath('tools/fixtures/quests/qlSheetsBefore.json'), 'utf8'));
  const ql = FILE_LIST.filter((f) => f.switch === 'quests.questlines');
  assert.equal(ql.length, 46);
  for (const [name, sheet] of Object.entries(before)) assert.deepEqual(sheetFor(name), sheet, name);
  for (const f of ql) {
    assert.deepEqual(questProblems(f), [], f.slug);
    const script = repoPath(/** @type {string} */ (f.from));
    const lines = fileSources([f]).get(f.slug);
    assert.ok(lines, f.slug);
    assert.deepEqual(parseLines(/** @type {string[]} */ (lines), f.slug), parseLines(readScriptLines(script), f.slug), f.slug);
  }
});

test('the file list is the folder', async () => {
  const { fileListStale } = await import('./questFileList.mjs');
  assert.equal(fileListStale(), false);
});

// ---- Task 15: every quest is a quest file ----
import { QUEST_SAVES, questMachine, seeded, tickFor, savePath, sameUids } from './fixtures/questSaves/questSaves.mjs';

test('saves recorded on the script-loaded pack restore and tick identically on the file-loaded one', () => {
  const quiet = console.warn;
  console.warn = () => {};
  try {
    for (const q of QUEST_SAVES) {
      const saved = JSON.parse(fs.readFileSync(savePath(q.name), 'utf8'));
      const run = (/** @type {'script'|'file'} */ from) => seeded(() => {
        const { machine, clock } = questMachine(q, from);
        clock.now = saved.quests[0].questStartTime + 12 * 30 * 60;
        machine.restoreSaveData(structuredClone(saved));
        assert.equal(machine.unrestored.length, 0, `${q.name} from ${from} did not restore`);
        // As JSON, as a save is kept: a restore leaves some fields undefined.
        const restored = JSON.parse(JSON.stringify(machine.getSaveData()));
        tickFor(machine, clock, 48);
        const ticked = JSON.parse(JSON.stringify(machine.getSaveData()));
        // A save holds its quest's parsed actions; the source is read for its shape and when the quest restarts.
        const shape = parsedFace(machine.parseQuestShape(q.name, 0, { questlines: true }));
        const uid = /** @type {any} */ ([...machine.quests.values()][0])?.uid;
        const restart = uid != null ? machine.restartQuest(uid) : { ok: false, reason: 'no quest' };
        tickFor(machine, clock, 6);
        return { restored, ticked, shape, restart: restart.ok ? sameUids(JSON.parse(JSON.stringify(machine.getSaveData()))) : restart.reason };
      });
      const script = run('script'), file = run('file');
      assert.deepEqual(file.restored, script.restored, `${q.name}: the two packs restore the save the same`);
      assert.equal(file.restored.quests[0].tasks.length, saved.quests[0].tasks.length, `${q.name}: every task restored`);
      assert.deepEqual(file.ticked, script.ticked, `${q.name}: the two packs tick the same`);
      assert.notDeepEqual(file.ticked, file.restored, `${q.name}: the quest moved on`);
      assert.deepEqual(file.shape, script.shape, `${q.name}: the two packs read the same quest`);
      assert.deepEqual(file.restart, script.restart, `${q.name}: a restart from the two packs is the same quest`);
    }
  } finally { console.warn = quiet; }
});

import crypto from 'node:crypto';
import { QUEST_PATCHES, applyQuestPatches } from '../src/systems/quest/questPatches.js';
import { QL_PATCHES, applyQuestlinePatches } from '../src/systems/questlines/qlPatches.js';
import { FORAGE_FIX_PATCHES, applyForageFix } from '../src/professions/foragingLaw.js';

test('every text patch applies to its quest file\'s compiled text, as it did to the script', () => {
  const byName = new Map(FILE_LIST.map((f) => [sourceName(f).toUpperCase(), f]));
  const lists = Object.keys(FORAGE_FIX_PATCHES).filter((n) => n.startsWith('QuestList-'));
  // A quest list stays a table, read from the mod's folder.
  for (const n of lists) assert.notEqual(applyForageFix(n, fs.readFileSync(repoPath('vendor/foraging/Quests', `${n}.txt`), 'utf8')), '', n);
  const names = new Set([...Object.keys(QUEST_PATCHES), ...QL_PATCHES.keys(), ...Object.keys(FORAGE_FIX_PATCHES)].filter((n) => !lists.includes(n)).map((n) => n.toUpperCase()));
  assert.ok(names.size >= 40, `${names.size} patched quests`);
  for (const key of names) {
    const file = byName.get(key);
    assert.ok(file, `no quest file for the patched ${key}`);
    const name = sourceName(/** @type {any} */ (file));
    const compiled = /** @type {string[]} */ (fileSources([/** @type {any} */ (file)]).get(name)).join('\n');
    // In the pack's order (src/systems/quest/questData.js): the forage fix, the quest patches, the questline branch.
    let text = applyForageFix(name, compiled);
    text = applyQuestPatches(name, text);
    text = applyQuestlinePatches(name, text);
    assert.notEqual(text, compiled, `${name}: no patch changed it`);
  }
});

test('every questline sheet is the one it was before the quests moved into files', () => {
  const before = JSON.parse(fs.readFileSync(repoPath('tools/fixtures/quests/sheetHashes.json'), 'utf8'));
  assert.equal(Object.keys(before).length, 292);
  for (const [quest, hash] of Object.entries(before)) {
    const sheet = sheetFor(quest);
    assert.ok(sheet, quest);
    assert.equal(crypto.createHash('sha256').update(JSON.stringify(sheet)).digest('hex').slice(0, 16), hash, quest);
  }
});

test('every translated quest file is its script\'s translation, sheet aside', () => {
  const stale = [];
  for (const f of FILE_LIST.filter(isTranslated)) {
    const r = translateOne(fs.readFileSync(repoPath(/** @type {string} */ (f.from)), 'utf8'), { from: /** @type {string} */ (f.from), switch: f.switch });
    const { sheet: _sheet, ...file } = /** @type {any} */ (f);
    if (JSON.stringify(file) !== JSON.stringify(r.file)) stale.push(f.slug);
  }
  assert.ok(FILE_LIST.filter(isTranslated).length >= 340);
  assert.deepEqual(stale, []);
});

test('the quest pack reads quest files, not scripts: only tables and quest lists are globbed', () => {
  const src = fs.readFileSync(repoPath('src/systems/quest/questData.js'), 'utf8');
  const globs = [...src.matchAll(/import\.meta\.glob\('([^']+)'/g)].map((m) => m[1]);
  assert.ok(globs.length >= 2);
  for (const g of globs) assert.match(g, /\/Tables\/\*\.txt$|\/QuestList-\*\.txt$/, g);
});

test('importing a mod translates its quests, all or none', async () => {
  const os = await import('node:os');
  const { translateModQuests } = await import('./importDfmod.mjs');
  const mod = fs.mkdtempSync(path.join(os.tmpdir(), 'mod-')), into = fs.mkdtempSync(path.join(os.tmpdir(), 'files-'));
  fs.mkdirSync(path.join(mod, 'Quests'));
  const good = ['Quest: MODQ01', 'DisplayName: A Test', 'QRC:', '', 'QuestorOffer:  [1000]', 'Help me.', '', 'QBN:', 'Item _x_ letter', '', '_t_ task:', '\tgive pc _x_', ''].join('\n');
  fs.writeFileSync(path.join(mod, 'Quests', 'MODQ01.txt'), good);
  fs.writeFileSync(path.join(mod, 'Quests', 'QuestList-Test.txt'), 'schema: *name, group\nMODQ01, Commoners\n');
  const lines = /** @type {string[]} */ ([]);
  const ok = translateModQuests(mod, 'Test Mod', { into, log: (l) => lines.push(l) });
  assert.deepEqual(ok.refused, []);
  assert.equal(ok.switch, 'quests.test-mod');
  assert.deepEqual(fs.readdirSync(into), ['MODQ01.js']);
  assert.match(lines.join('\n'), /MODQ01 round-trip: yes/);
  // A message header the machine reads but the compiler cannot write back refuses every script of the mod.
  fs.writeFileSync(path.join(mod, 'Quests', 'MODQ02.txt'), good.replace('MODQ01', 'MODQ02').replace('QuestorOffer:  [1000]', 'QuestorOffer:  1000'));
  fs.rmSync(path.join(into, 'MODQ01.js'));
  const bad = translateModQuests(mod, 'Test Mod', { into, log: () => {} });
  assert.equal(bad.refused.length, 1);
  assert.deepEqual(bad.written, []);
  assert.deepEqual(fs.readdirSync(into), []);
});

// Fixed names, named houses and town rumours (src/quests/fileSites.js).
import { fileSiteAt, fileRumour, namedPlaces, FILE_RUMOUR_CHANCE } from '../src/quests/fileSites.js';
import { questTaken } from '../src/quests/offers.js';
import { TopicTree } from '../src/talk/topicTree.js';
import { MAX_ANSWERS_TELL_ME_ABOUT_OR_RUMORS } from '../src/talk/rumorMill.js';
import ferry from '../src/quests/files/FERRY01.js';

test('the law takes a fixed name on a person and a building place, and up to six rumours', () => {
  const named = tinyQuest({ placed: false });
  /** @type {any} */ (named.cast._keeper_).name = 'Orla Brine';
  assert.deepEqual(questProblems(named), []);
  assert.deepEqual(questProblems(ferry), []);
  const bad = tinyQuest({ placed: false });
  /** @type {any} */ (bad.cast._keeper_).name = 'x<script>';
  /** @type {any} */ (bad.cast._inn_).name = 'The Tavern';
  /** @type {any} */ (bad.cast._ring_).name = 'Ring';
  /** @type {any} */ (bad).rumours = ['one', '', 'three'];
  const got = questProblems(bad);
  assert.ok(got.some((p) => p.includes('is not a name')), got.join('\n'));
  assert.equal(got.filter((p) => p.includes('only a person or a building place')).length, 2, got.join('\n'));
  assert.ok(got.some((p) => p.startsWith('shape: rumours')), got.join('\n'));
});

test('a fixed name is the person\'s from the start, and stays through a save', () => {
  const file = tinyQuest({ placed: false });
  /** @type {any} */ (file.cast._keeper_).name = 'Orla Brine';
  const lines = compileQuest(file);
  assert.ok(lines.findIndex((l) => l.trim() === 'name npc _keeper_ Orla Brine') >= 0);
  const m = fileMachine([file]);
  const q = quiet(() => m.startQuestByName('TINY01'));
  quiet(() => ticks(m));
  const keeper = () => m.getQuest(q.uid).getPerson(new QuestSymbol('_keeper_'));
  assert.equal(keeper().displayName, 'Orla Brine');
  const m2 = fileMachine([file]);
  quiet(() => m2.restoreSaveData(JSON.parse(JSON.stringify(m.getSaveData()))));
  quiet(() => ticks(m2));
  assert.equal(m2.getQuest(q.uid).getPerson(new QuestSymbol('_keeper_')).displayName, 'Orla Brine');
});

test('a named house goes by its name, and is ringed while its quest waits there', () => {
  const [home] = namedPlaces(ferry);
  assert.deepEqual(home, { sym: '_home_', mapId: 630439035, buildingKey: 67074, name: 'The Ferrywoman\'s House' });
  const at = (o) => fileSiteAt({ files: [ferry], isOn: () => true, mapId: 630439035, buildingKey: 67074, taken: () => false, ...o });
  assert.deepEqual(at({}), { slug: 'FERRY01', sym: '_home_', name: 'The Ferrywoman\'s House', waits: true });
  assert.equal(at({ taken: () => true }).waits, false, 'taken: still named, no longer ringed');
  assert.equal(at({ isOn: () => false }), null, 'switched off');
  assert.equal(at({ buildingKey: 67075 }), null);
  // The talk's building answer carries it, on top of what the running quests say.
  const tree = new TopicTree({ getAllActiveQuestIds: () => [], fileSite: (mapId, buildingKey) => at({ mapId, buildingKey }) });
  const r = tree.isBuildingQuestResource(630439035, 67074);
  assert.equal(r.isQuestResource, true);
  assert.equal(r.pcLearnedAboutExistence, true);
  assert.equal(r.overrideBuildingName, 'The Ferrywoman\'s House');
  assert.equal(r.locationWasMarkedOnMapByNPC, true);
  assert.equal(tree.isBuildingQuestResource(630439035, 1).isQuestResource, false);
});

test('Wayrest\'s townsfolk tell the ferrywoman\'s rumours until the player takes her quest', () => {
  const session = { numAnswersGivenTellMeAboutOrRumors: 0 };
  const ask = (o) => fileRumour({ files: [ferry], isOn: () => true, mapId: 630439035, taken: () => false, session, rolls: () => 0, ...o });
  const r = ask({});
  assert.equal(r.text, ferry.rumours[0]);
  assert.deepEqual(r.at, { mapId: 630439035, buildingKey: 67074 });
  assert.equal(r.name, 'The Ferrywoman\'s House');
  assert.equal(session.numAnswersGivenTellMeAboutOrRumors, 1, 'counted as a rumour answer');
  assert.equal(ask({ rolls: () => FILE_RUMOUR_CHANCE }), null, 'only on a roll');
  assert.equal(ask({ mapId: 1 }), null, 'only in her town');
  assert.equal(ask({ taken: () => true }), null, 'not once taken');
  assert.equal(ask({ isOn: () => false }), null, 'not switched off');
  session.numAnswersGivenTellMeAboutOrRumors = MAX_ANSWERS_TELL_ME_ABOUT_OR_RUMORS;
  assert.equal(ask({}), null, 'not past the session\'s rumour answers');
});

test('a quest is taken while it runs, and after, by its one-time record', () => {
  const lists = { once: new Set(), hasAcceptedOneTime(s) { return this.once.has(s); } };
  const m = { quests: new Map([[1, { questName: 'FERRY01', questTombstoned: false }]]) };
  assert.equal(questTaken(m, lists)('FERRY01'), true);
  assert.equal(questTaken({ quests: new Map() }, lists)('FERRY01'), false);
  lists.once.add('FERRY01');
  assert.equal(questTaken({ quests: new Map() }, lists)('FERRY01'), true);
});

import { giverWaitsAt } from '../src/quests/offers.js';
import { buildingIsUnlocked } from '../src/world/buildingLocks.js';

test('her house opens at any hour while she waits, and keeps its hours once her quest is taken and done', () => {
  let taken = false;
  const waits = (mapId, buildingKey) => giverWaitsAt({ files: [ferry], isOn: () => true, mapId, buildingKey, taken: () => taken });
  assert.equal(waits(630439035, 67074), true);
  assert.equal(waits(630439035, 1), false);
  assert.equal(giverWaitsAt({ files: [ferry], isOn: () => false, mapId: 630439035, buildingKey: 67074, taken: () => false }), false);
  const m = fileMachine([], { giverWaitsAt: waits });
  const house = { buildingKey: 67074, buildingType: 18, quality: 12 };   // her House2 in Wayrest
  const door = (hour) => buildingIsUnlocked(house, { hour, online: false,
    isActiveQuestBuilding: (b) => m.isActiveQuestBuilding(630439035, b.buildingKey, b.buildingType) });
  assert.equal(door(23), true, 'open at night while she waits');
  assert.equal(door(12), true);
  taken = true;   // taken and (in this machine) not running: a home's hours again
  assert.equal(door(23), false, 'locked at night once taken, unless the quest runs');
  assert.equal(door(12), true, 'open by day');
});
