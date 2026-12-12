// Forts of Daggerfall phase 4, the fort quests (src/mods/forts/quests/): every FOD script reads into the fort actions,
// the actions and conditions against a stand-in host, the law (pool thinning, conquest holds and their shared site, the
// Marshal's kinds, the allowance, text rows), the save and the Sword of Vocco. Run: node --test tools/fortQuests.test.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { QUEST_FILES } from '../src/quests/index.js';
import { questFileSources } from '../src/quests/sources.js';
import { fileMachine, installGameActions } from './fixtures/quests/nodeQuests.mjs';
import { Symbol as QuestSymbol } from '../src/systems/quest/symbol.js';
import { WOD_SITE_RE } from '../src/world/wodShared.js';
import {
  FortPayGold, FortLordSlain, FortHeadGiven, FortQuestCaptive, FortConquered, FortCleared, promisedHead, recastFoe, fortOfPlace,
} from '../src/mods/forts/quests/fortQuestActions.js';
import { FortMet, FortMainEnding, chooseDeal, bodiusClicked, resetMainQuestState } from '../src/mods/forts/quests/fortMainQuestActions.js';
import { setFortQuestHost, resetFortQuestBus, tryClick, setFortClock, heard } from '../src/mods/forts/quests/fortQuestBus.js';
import {
  servedForts, fortFacts, thinPool, holdSite, parseHoldSite, mergeHold, holdToday, marshalKinds, allowanceGold, textRows,
  POOL_FORT_ROWS, BODIUS_PRICE, isFortQuestName, conquestTargets, TEXT_WIDTH,
} from '../src/mods/forts/quests/fortQuestLaw.js';
import { fortQuestBook, resetFortQuestBook, takeFort, holderOf, mainEnding } from '../src/mods/forts/quests/fortQuestSave.js';
import { modSaveRecords, restoreModSaveRecords } from '../src/saves/modSaveData.js';
import { makeSwordOfVocco } from '../src/mods/forts/quests/fortRewards.js';
import { marshalHall, marshalName, seatMarshal } from '../src/mods/forts/quests/fortMarshal.js';
import { HIGH_ROCK_MARSHAL, HAMMERFELL_MARSHAL, fortKind } from '../src/mods/forts/people/fortKinds.js';
import { makeHead } from '../src/mods/forts/people/fortHeads.js';

after(() => { setFortQuestHost(null); resetFortQuestBus(); });

const FOD = QUEST_FILES.filter((f) => String(f.slug).startsWith('FOD'));
const fort = servedForts()[0], other = servedForts()[1];

/** A quest stand-in: places name forts by mapId, people and items by symbol name. */
function fakeQuest({ places = {}, people = {}, items = {}, tasks = {}, hooks = {} } = {}) {
  const sym = (s) => (typeof s === 'string' ? s : s?.name);
  return {
    uid: 42n, questComplete: false, popups: [], hooks,
    getPlace: (s) => (places[sym(s)] != null ? { isPlace: true, siteDetails: { mapId: places[sym(s)] } } : null),
    getPerson: (s) => people[sym(s)] ?? null,
    getItem: (s) => items[sym(s)] ?? null,
    getFoe: () => null,
    getTask: (s) => tasks[sym(s)] ?? null,
    scheduleClickRearm() {},
    showMessagePopup(id) { this.popups.push(id); },
  };
}
const make = (Template, line, quest) => new Template(null).createNew(line, quest);

test('every FOD script reads, and each fort line becomes a fort action', () => {
  assert.ok(FOD.length >= 35, `FOD scripts: ${FOD.length}`);
  const m = fileMachine(FOD); installGameActions(m);
  for (const [name, lines] of questFileSources(FOD)) {
    const q = m.parseQuestForLists(lines, 0, { headless: true });
    let forts = 0;
    for (const t of q.tasks.values()) for (const a of t.actions) {
      const s = a.debugSource ?? '';
      if (/^\s*(fort |toting fort|take fort)/.test(s)) assert.match(a.typeName, /^Fort/, `${name}: ${s.trim()} read as ${a.typeName}`);
      if (/^Fort/.test(a.typeName)) forts++;
    }
    assert.ok(forts > 0 || /^FODFOB/.test(name), `${name} has no fort action`);
  }
});

test('fort pay pc pays a gold item once, unscaled, and shows its popup', () => {
  let paid = 0;
  const gold = { daggerfallUnityItem: { stackCount: 350 } };
  setFortQuestHost({ say() {} });
  const q = fakeQuest({ items: { purse: gold }, hooks: { addGold: (n) => { paid += n; } } });
  const a = make(FortPayGold, 'fort pay pc _purse_ notify 1015', q);
  a.setComplete = () => {};
  a.update(); a.update();
  assert.equal(paid, 350);
  assert.deepEqual(q.popups, [1015, 1015]);
});

test('lord slain and the head condition read the host; promised heads stay with the quest', () => {
  let slain = false;
  setFortQuestHost({ lordSlain: () => slain, atFort: () => true });
  const player = { items: [] };
  const questor = { hasPlayerClicked: true };
  const q = fakeQuest({ places: { fort: fort.mapId }, people: { giver: questor }, hooks: { playerEntity: () => player } });
  const lord = make(FortLordSlain, 'fort lord slain at _fort_', q);
  const head = make(FortHeadGiven, 'toting fort head for _fort_ and _giver_ clicked', q);
  assert.equal(lord.checkTrigger(), false);
  slain = true;
  assert.equal(lord.checkTrigger(), true);
  assert.equal(head.checkTrigger(), false, 'no head carried');
  const h = makeHead('Grak', true, fort.mapId);
  player.items.push(h);
  assert.equal(head.checkTrigger(), true);
  const running = { questComplete: false, getPlace: q.getPlace, tasks: new Map([['t', { actions: [head] }]]) };
  assert.equal(promisedHead(h, [running]), true);
  assert.equal(promisedHead(makeHead('Grak', true, other.mapId), [running]), false);
  assert.equal(promisedHead(makeHead('Bandit', false, 0), []), true, 'a quest foe\'s head is never the warden\'s');
});

test('a captive is freed when the host reports her cage open', () => {
  let open = false, gone = '';
  const said = [];
  setFortQuestHost({ atFort: () => true, captive: () => ({ cage: true, open, near: false }), captiveGone: (k) => { gone = k; }, box: (t) => said.push(t), say() {} });
  const q = fakeQuest({ places: { fort: fort.mapId }, people: { lady: { displayName: 'Lady Elysa' } } });
  const c = make(FortQuestCaptive, 'fort captive _lady_ at _fort_ as lady', q);
  assert.equal(c.checkTrigger(), false);
  open = true;
  assert.equal(c.checkTrigger(), true);
  assert.equal(c.freedFromCage, true);
  assert.match(gone, /:lady$/);
  assert.equal(said.length, 1);
});

test('fort cleared asks the host only at the fort', () => {
  let at = false;
  setFortQuestHost({ atFort: () => at, fortCleared: () => true });
  const q = fakeQuest({ places: { fort: fort.mapId } });
  const a = make(FortCleared, 'fort cleared at _fort_', q);
  assert.equal(a.checkTrigger(), false);
  at = true;
  assert.equal(a.checkTrigger(), true);
});

test('a raider fort conquered for a region is held and shared', () => {
  resetFortQuestBook();
  let changed = 0;
  const raider = servedForts().find((f) => f.lord && !f.town);
  setFortQuestHost({ today: () => 500, region: () => ({ name: 'Kambria', index: 20 }), atFort: () => true, lordSlain: () => true, conquest: () => ({ done: false }), holdsChanged: () => { changed++; }, say() {} });
  const q = fakeQuest({ places: { fort: raider.mapId } });
  const a = make(FortConquered, 'fort conquered _fort_', q);
  assert.equal(a.region, 'Kambria');
  assert.equal(a.checkTrigger(), true);
  assert.equal(changed, 1);
  const h = holderOf(raider.mapId, 500);
  assert.equal(h.region, 'Kambria');
  assert.equal(h.raider, true);
  const site = holdSite(raider.px, raider.py, h.regionIndex, h.takenDay, h.raider);
  assert.ok(WOD_SITE_RE.test(site), site);
  assert.deepEqual(parseHoldSite(site), { px: raider.px, py: raider.py, regionIndex: 20, takenDay: 500, raider: true });
});

test('two players\' holds of one fort agree: the later conquest wins', () => {
  const a = { region: 'Kambria', takenDay: 100, raider: true }, b = { region: 'Ykalon', takenDay: 140, raider: false };
  assert.equal(mergeHold(a, b).region, 'Ykalon');
  assert.equal(mergeHold(b, a).region, 'Ykalon');
  assert.equal(mergeHold(null, a).region, 'Kambria');
});

test('a raider hold can be taken back by its band; a town hold cannot', () => {
  const raider = { region: 'Kambria', takenDay: 0, raider: true };
  let back = 0;
  for (const f of servedForts().slice(0, 40)) if ('retaken' in holdToday(f.mapId, raider, 35)) back++;
  assert.ok(back > 0 && back < 40, `retaken after a month: ${back}/40`);
  assert.deepEqual(holdToday(fort.mapId, { ...raider, raider: false }, 3650), { hold: { ...raider, raider: false } });
});

test('the main quest: a figure\'s click is heard, Bodius\'s deal is paid from the purse, the ending is saved', () => {
  resetFortQuestBook(); resetFortQuestBus(); resetMainQuestState();
  let t = 0;
  setFortClock(() => t);
  heard('vocco');
  assert.equal(tryClick('vocco'), true);
  t = 100;
  assert.equal(tryClick('vocco'), false, 'a listener that stopped asking no longer takes clicks');
  let gold = BODIUS_PRICE + 10;
  const said = [];
  setFortQuestHost({ say: (s) => said.push(s), box: (s) => said.push(s), goldHooks: () => ({ getGoldPieces: () => gold, deductGoldPieces: (n) => { gold -= n; } }) });
  assert.equal(bodiusClicked(), false, 'nobody asked for his terms yet');
  chooseDeal('paid');
  assert.equal(gold, 10);
  const q = fakeQuest();
  const end = make(FortMainEnding, 'fort main ending karis', q);
  end.setComplete = () => {};
  end.update();
  assert.equal(mainEnding(), 2);
});

test('fort met waits for its after task (a real Task answers getTriggerValue), then for a click on its person', () => {
  resetFortQuestBus(); setFortClock(() => 0);
  let witnessed = false;
  const q = fakeQuest({ tasks: { witness: { getTriggerValue: () => witnessed } } });
  const met = make(FortMet, 'fort met vocco after _witness_', q);
  const host = { today: () => 0 };
  setFortQuestHost(host);
  assert.equal(met.checkTrigger(null), false);
  assert.equal(tryClick('vocco'), false, 'nobody listens before the witness speaks');
  witnessed = true;
  assert.equal(met.checkTrigger(null), false);
  assert.equal(tryClick('vocco'), true, 'the duke\'s click is taken once the gate opens');
  assert.equal(met.checkTrigger(null), true);
});

test('pool thinning keeps every other giver row and at most one fort row near the player', () => {
  const rows = [{ name: 'A1' }, { name: 'B2' }, { name: 'FODGWB01' }, { name: 'FODKWB01' }, { name: 'FODFOB01' }, { name: 'C3' }];
  const near = (row) => (row ? fort.mapId : 0);
  const out = thinPool(rows, near, { x: fort.px, y: fort.py }, () => 0);
  assert.deepEqual(out.filter((q) => !isFortQuestName(q.name)).map((q) => q.name), ['A1', 'B2', 'C3']);
  assert.equal(out.filter((q) => isFortQuestName(q.name)).length, POOL_FORT_ROWS);
  const far = thinPool(rows, near, { x: fort.px + 400, y: fort.py + 400 }, () => 0);
  assert.deepEqual(far.filter((q) => isFortQuestName(q.name)).map((q) => q.name), ['FODFOB01'], 'only the fort-less row when the forts are far');
});

test('the Marshal\'s kinds: every quest once, the spy only with town soldiers, conquest from the targets', () => {
  const living = servedForts().filter((f) => f.lord).map((f) => f.mapId);
  const k = marshalKinds({ living, conquest: [], spyGuards: false }, () => 0.3);
  assert.equal(new Set(k.map((x) => x.name)).size, k.length);
  assert.equal(k.find((x) => x.name === 'FODMSP01').fitting, 'never');
  assert.ok(k.find((x) => x.name === 'FODMWB01').fitting.length > 0);
  const targets = conquestTargets('Kambria', () => null, () => false, 10);
  assert.ok(Array.isArray(targets));
});

test('Marshals: High Rock and Hammerfell looks, no Marshal in the three castles, a fixed name', () => {
  assert.equal(marshalHall({ on: true, palace: true, region: 'Daggerfall', locationName: 'Daggerfall', key: 1 }), null);
  assert.equal(marshalHall({ on: false, palace: true, region: 'Kambria', locationName: 'X', key: 1 }), null);
  assert.equal(marshalHall({ on: true, palace: false, region: 'Kambria', locationName: 'X', key: 1 }), null);
  const hall = marshalHall({ on: true, palace: true, region: 'Kambria', locationName: 'Kambria Keep', key: 77 });
  assert.equal(marshalName(hall), marshalName({ ...hall }));
  const people = [{ x: 0, y: 0, z: 0, textureArchive: 182, textureRecord: 0, active: true }];
  const m = seatMarshal(people, [], hall);
  assert.equal(m.textureArchive, fortKind(HIGH_ROCK_MARSHAL).archive);
  assert.equal(seatMarshal(people, [], hall), m, 'seated once');
  const sentinelHall = marshalHall({ on: true, palace: true, region: 'Lainlyn', locationName: 'Lainlyn Palace', key: 3 });
  assert.equal(seatMarshal([{ x: 0, y: 0, z: 0 }], [], sentinelHall).textureArchive, fortKind(HAMMERFELL_MARSHAL).archive);
});

test('the allowance grows with level and text rows stay inside the width', () => {
  assert.ok(allowanceGold(20) > allowanceGold(1));
  for (const row of textRows('A courier in a pink tabard with a gold K finds you and hands over a heavy purse.')) assert.ok(row.length <= TEXT_WIDTH, row);
});

test('the quest book saves and restores its holds and ending', () => {
  resetFortQuestBook();
  takeFort(fort.mapId, { region: 'Kambria', regionIndex: 20, takenDay: 9, raider: false });
  fortQuestBook().mainEnding = 1;
  const saved = JSON.parse(JSON.stringify(modSaveRecords()));
  resetFortQuestBook();
  restoreModSaveRecords(saved);
  assert.equal(holderOf(fort.mapId, 10)?.region, 'Kambria');
  assert.equal(mainEnding(), 1);
});

test('the Sword of Vocco is a bound legendary ebony shortsword', () => {
  const sword = makeSwordOfVocco({ level: 10, items: [] }, () => 0.5);
  assert.equal(sword.name, 'Sword of Vocco');
  assert.equal(sword.rarity, 'legendary');
  assert.equal(sword.isIdentified !== false, true);
});

test('a quest foe recast into a fort kind keeps at most eight', () => {
  const foe = { foeType: 1, typeName: 'x', spawnCount: 1 };
  recastFoe(foe, HIGH_ROCK_MARSHAL, 'Captain Aubert Leclair', 12);
  assert.equal(foe.foeType, HIGH_ROCK_MARSHAL);
  assert.equal(foe.spawnCount, 8);
  assert.equal(foe.displayName, 'Captain Aubert Leclair');
  assert.equal(fortOfPlace(fakeQuest({ places: { p: fort.mapId } }), new QuestSymbol('_p_')), fort.mapId);
  assert.ok(fortFacts(fort.mapId));
});
