// The new-player opening: who gets it, where they arrive, the classic Hold start, and the quest file itself.
// The Hold's place row is checked against the game's maps when ARENA2_PATH is set.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CONTENT } from '../src/mods/contentOff.js';
import { defaultOf, getBool } from '../src/platform/settings.js';
import { BOOT_DOOR_KEYS } from '../src/platform/onlineLane.js';
import { applyOpeningParams, opensFresh, OPENING_PARAM, OPENING_QUEST } from '../src/quests/openingLaw.js';
import { arrivalTavern, arriveAtNowhereTavern, startOpening, SHIPWRECK } from '../src/world/openingArrival.js';
import { questProblems, messageEntries } from '../src/quests/questLaw.js';
import { compileQuest } from '../src/quests/compile.js';
import { questFileFor } from '../src/quests/index.js';
import { placesTable } from '../src/systems/quest/tables.js';
import { Message } from '../src/systems/quest/message.js';
import { QUEST_FILE_PLACE_ROWS } from '../src/quests/fixedPlaces.js';
import { loadTables } from './fixtures/quests/nodeQuests.mjs';
import opening from '../src/quests/files/OPEN01.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => fs.readFileSync(ROOT + rel, 'utf8');

test('a character made at the front door takes the opening; loads, test rooms and heirs do not', () => {
  const on = { on: true, classicStart: false };
  assert.equal(opensFresh('new', null, on), true);
  assert.equal(opensFresh('online-new', null, on), true);
  assert.equal(opensFresh('online-new', { personId: 7 }, on), false, 'a legacy heir is born where the house stands');
  for (const c of ['load', 'continue', 'online', 'begin', 'test:combat', 'classicload']) assert.equal(opensFresh(c, null, on), false, c);
  assert.equal(opensFresh('new', null, { on: false, classicStart: false }), false, 'the switch turns it off');
  assert.equal(opensFresh('new', null, { on: true, classicStart: true }), false, 'the classic start setting keeps the Hold');
  assert.equal(CONTENT['quests.opening'], true);
});

test('the opening drops the Hold start and starts the world in Daggerfall; the classic setting keeps the Hold', () => {
  const fresh = new URLSearchParams('classic=1');
  assert.equal(applyOpeningParams(fresh, 'new', null, { on: true, classicStart: false }), true);
  assert.equal(fresh.has('classic'), false);
  assert.equal(fresh.get(OPENING_PARAM), '1');
  // With no region or loc, bootWorld starts at Daggerfall/Daggerfall.
  assert.equal(fresh.has('region') || fresh.has('loc'), false);
  const classic = new URLSearchParams(`classic=1&${OPENING_PARAM}=1`);
  assert.equal(applyOpeningParams(classic, 'new', null, { on: true, classicStart: true }), false);
  assert.equal(classic.has('classic'), true, 'the classic start keeps its Hold start');
  assert.equal(classic.has(OPENING_PARAM), false);
  assert.ok(BOOT_DOOR_KEYS.includes(OPENING_PARAM), 'a stale URL never carries the opening into another boot');
  // The world's two branches: the opening's tavern door, and the Hold for any boot the front door left classic.
  const world = read('src/scenes/world.js');
  assert.match(world, /params\.has\(OPENING_PARAM\) && arriveAtNowhereTavern\(/);
  assert.match(world, /params\.has\('classic'\) && startLoc\.hasDungeon\)/);
  assert.match(world, /const regionName = params\.get\('region'\) \|\| 'Daggerfall';/);
  assert.match(world, /const locationName = params\.get\('loc'\) \|\| 'Daggerfall';/);
  assert.match(read('src/main.js'), /applyOpeningParams\(params, choice, legacyBirth\)/);
});

test('Startup/StartInDungeon defaults to the opening (False), and True is the classic start', () => {
  assert.equal(defaultOf('Startup', 'StartInDungeon'), 'False');
  assert.equal(getBool('Startup', 'StartInDungeon'), false);
});

const door = (blockX, blockY, recordIndex, type, x) => ({
  pixelKey: '1,2', blockX, blockY, recordIndex,
  dfBlock: { rmbBlock: { fldHeader: { buildingDataList: Object.assign([], { [recordIndex]: { buildingType: type } }) } } },
  door: { matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1], centre: { x: 0, y: 1, z: 0 }, normal: { x: 0, y: 0, z: 1 } },
});

test('the arrival stands the player outside the town\'s Nowhere Tavern, or its first tavern', () => {
  const byKey = new Map([[0x10203, [door(1, 2, 3, 15, 0)]], [0x10204, [door(1, 2, 4, 15, 0)]], [0x10205, [door(1, 2, 5, 17, 0)]]]);
  assert.equal(arrivalTavern(byKey, 0x10204), 0x10204);
  assert.equal(arrivalTavern(byKey, null), 0x10203);
  assert.equal(arrivalTavern(new Map([[1, [door(0, 0, 1, 17, 0)]]]), null), null, 'no tavern, no arrival');
  /** @type {any} */
  const spawned = {};
  const player = { spawn: (x, y, z) => Object.assign(spawned, { x, y, z }), eyeAt: () => [spawned.x, spawned.y + 1.6, spawned.z] };
  const cam = { pos: null, yaw: 9, pitch: 9 };
  const ok = arriveAtNowhereTavern({
    buildingDoors: [door(1, 2, 5, 17, 50), door(1, 2, 3, 15, 10), { ...door(1, 2, 3, 15, 99), pixelKey: '9,9' }],
    startPixel: { x: 1, y: 2 }, shiftedDoor: (e) => e.door, player, collider: { heightAt: () => 0 }, cam, mapId: 0,
  });
  assert.equal(ok, true);
  assert.equal(spawned.x, 10, 'at the tavern door, not the house or another pixel\'s tavern');
  assert.ok(spawned.z > 0, 'outside the door, along its normal');
  assert.equal(cam.yaw, 0, 'facing the street');
  assert.equal(arriveAtNowhereTavern({ buildingDoors: [], startPixel: { x: 1, y: 2 }, shiftedDoor: (e) => e.door, player, collider: { heightAt: () => 0 }, cam, mapId: 0 }), false);
});

test('the opening starts once, after the game-start quests, and the shipwreck page stays shut', () => {
  const wreck = { questName: SHIPWRECK.quest, questComplete: false, msg: new Message(null, SHIPWRECK.message, ['You wake and look around the room.']) };
  /** @type {any} */ (wreck).getMessage = (id) => (id === SHIPWRECK.message ? wreck.msg : null);
  const quests = new Map([[1, wreck]]);
  const started = [];
  const machine = { quests, questsToInvoke: [], startQuestByName: (n) => { started.push(n); const q = { questName: n }; quests.set(quests.size + 1, q); return q; } };
  assert.ok(startOpening({ machine }));
  assert.deepEqual(started, [OPENING_QUEST]);
  assert.deepEqual(wreck.msg.getTextTokens(-1, () => 0, false), [], 'the shipwreck message has no text left to show');
  assert.equal(startOpening({ machine }), null, 'never twice');
  assert.deepEqual(started, [OPENING_QUEST]);
});

test('the opening quest file is good, switched on, and points the quest log at each place it sends the player', () => {
  assert.deepEqual(questProblems(opening), []);
  assert.equal(opening.slug, OPENING_QUEST);
  assert.equal(opening.switch, 'quests.opening');
  assert.ok(questFileFor(OPENING_QUEST), 'the game loads it');
  assert.deepEqual(opening.stages.map((s) => s.id), ['letter', 'trial', 'back']);
  const lastPlace = (id) => {
    const text = messageEntries(opening).find((m) => m.id === id)?.lines.join(' ') ?? '';
    const named = [...text.matchAll(/_[a-z]+_/g)].map((m) => m[0]).filter((s) => opening.cast[s]?.place);
    return named.at(-1);
  };
  assert.equal(lastPlace(1001), '_office_');
  assert.equal(lastPlace(1002), '_hold_');
  assert.equal(lastPlace(1003), '_office_');
  const lines = compileQuest(opening).join('\n');
  assert.match(lines, /Place _hold_ permanent PrivateersHold/);
  assert.match(lines, /place item _scope_ at _hold_/);
  assert.match(lines, /reveal _hold_/);
  assert.match(lines, /get item _letter_/, 'the letter is in hand from the start');
});

test('the opening walks from the letter to its ending', () => {
  const r = spawnSync(process.execPath, ['tools/questWalk.mjs', OPENING_QUEST], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /stage letter/);
  assert.match(r.stdout, /stage trial/);
  assert.match(r.stdout, /stage back/);
  assert.match(r.stdout, /ending: success/);
});

test('Privateer\'s Hold is a fixed quest place', async () => {
  loadTables();
  assert.ok(placesTable().hasValue('PrivateersHold'));
  assert.equal(Number(placesTable().getValue('p1', 'PrivateersHold')), 50050);
  assert.deepEqual(QUEST_FILE_PLACE_ROWS, ['PrivateersHold, 50050, 1, -1']);
  const arena2 = process.env.ARENA2_PATH;
  if (!arena2 || !fs.existsSync(arena2)) return;
  const { bothWorlds } = await import('./regionQuestSites.mjs');
  const { maps } = (await bothWorlds(arena2)).classic;
  const ids = new Map();
  for (let r = 0; r < maps.regionCount; r++) for (let l = 0; l < (maps.getRegion(r)?.locationCount ?? 0); l++) ids.set(maps.readLocationIdFast(r, l), [r, l]);
  const [r, l] = ids.get(50049) ?? [];
  assert.equal(maps.getLocation(r, l)?.name, 'Privateer\'s Hold');
  assert.equal(ids.has(50050), false, 'the row\'s id names no town, so the place reads as the Hold\'s dungeon');
});
