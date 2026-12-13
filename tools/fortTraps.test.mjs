// Forts of Daggerfall phase 5, traps and gimmicks (src/mods/forts/traps/, src/world/forts/fortTrapBuild.js): the deck,
// the gimmicks a keep draws, the damage spans, the memory (rearm, ladder repair), noticing, the snap groups, and the
// fort builder with every group off (no traps, nothing changed) and on. Run: node --test tools/fortTraps.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DECK_FEATURES, DECK_SHARE, dealt, deckFor, featureFits, DECK, gimmicksFor, trapHurt, TRAP_HURT, trapRecordsFor, REARM_DAYS,
  ladderStillBroken, LADDER_REPAIR_DAYS, openingRecords, noticed, DETECT_RANGE, secondWayKind, ladderGroups, NO_TRAPS,
} from '../src/mods/forts/traps/fortTrapLaw.js';
import { FortLevel } from '../src/world/forts/fortLevel.js';
import { planShapes } from '../src/world/forts/fortPlanShapes.js';

const ids = Array.from({ length: 2000 }, (_, i) => 1000 + i * 7919);

test('each deck feature is dealt to about 40% of the forts', () => {
  for (const f of DECK_FEATURES) {
    const share = ids.filter((id) => dealt(f, id)).length / ids.length;
    assert.ok(Math.abs(share - DECK_SHARE) < 0.05, `${f}: ${share}`);
  }
});

test('a fort deck is fitting, capped and stable', () => {
  for (const id of ids.slice(0, 200)) {
    const a = deckFor(id, () => true, 3), b = deckFor(id, () => true, 3);
    assert.deepEqual(a, b);
    assert.ok(a.length <= 3);
    assert.ok(a.every((f) => dealt(f, id)));
    assert.deepEqual(deckFor(id, (f) => f !== DECK.Caltrops, 9).includes(DECK.Caltrops), false);
  }
});

test('features only fit dungeon forts, and timber forts have no rampart or barrels', () => {
  const f = { dungeonFort: true, timber: false, raiders: false, gimmickKeep: true, walkCells: true, stairRise: 3, id: 5 };
  for (const x of DECK_FEATURES) assert.equal(featureFits(x, { ...f, dungeonFort: false }), false);
  assert.equal(featureFits(DECK.Rampart, { ...f, timber: true }), false);
  assert.equal(featureFits(DECK.Barrels, { ...f, timber: true }), false);
  assert.equal(featureFits(DECK.Barrels, { ...f, stairRise: 1 }), false);
  assert.equal(featureFits(DECK.Caltrops, { ...f, gimmickKeep: false }), false);
  assert.equal(featureFits(DECK.MurderHoles, f), true);
});

test('gimmicks: a cache in about two keeps of three; darts only outside raider keeps, at most two traps in theirs', () => {
  let caches = 0;
  for (const id of ids) {
    const g = gimmicksFor(id, false), r = gimmicksFor(id, true);
    if (g.cache) caches++;
    assert.ok(g.traps.every((t) => t === 'dart') && g.traps.length <= 1);
    assert.ok(r.traps.length <= 2 && new Set(r.traps).size === r.traps.length);
    assert.deepEqual(gimmicksFor(id, true).traps, r.traps);
  }
  assert.ok(Math.abs(caches / ids.length - 2 / 3) < 0.05);
});

test('damage stays within its span, grows with level and never passes a third of a level-1 health pool alone', () => {
  for (const [kind, s] of Object.entries(TRAP_HURT)) {
    assert.equal(trapHurt(kind, 0, 0), Math.max(1, s.range[0]));
    assert.equal(trapHurt(kind, 0, 1), s.range[1]);
    assert.ok(trapHurt(kind, 20, 0.5) >= trapHurt(kind, 1, 0.5));
    if (kind !== 'logs' && kind !== 'kegs') assert.ok(trapHurt(kind, 1, 1) <= 15, kind);   // the two the player sets off
  }
  assert.ok(trapHurt('kegs', 1, 1) <= 31 && trapHurt('logs', 1, 1) <= 27);
});

test('a sprung fort stays sprung for REARM_DAYS, then is armed again', () => {
  const saved = { day: 100, recs: { a: { used: true } } };
  assert.deepEqual(trapRecordsFor(saved, 100), saved.recs);
  assert.deepEqual(trapRecordsFor(saved, 100 + REARM_DAYS - 1), saved.recs);
  assert.equal(trapRecordsFor(saved, 100 + REARM_DAYS), null);
  assert.equal(trapRecordsFor(undefined, 1), null);
  assert.equal(trapRecordsFor({ day: 'x', recs: {} }, 1), null);
});

test('a broken ladder is mended after LADDER_REPAIR_DAYS, on its own clock', () => {
  assert.deepEqual(ladderStillBroken({ 1: 10, 2: 8 }, 10 + LADDER_REPAIR_DAYS - 1), { 1: 10 });
  const recs = openingRecords({ day: 0, recs: { 'ladder-4': { ladder: { broken: true } }, x: { used: true } }, ladders: { 2: 20 } }, 21);
  assert.deepEqual(recs, { 'ladder-2': { ladder: { broken: true } } });   // the traps rearmed (21 >= 7), the ladder broken yesterday
  assert.deepEqual(openingRecords({ day: 20, recs: { x: { used: true } }, ladders: {} }, 21), { x: { used: true } });
});

test('noticing: only within range, sneaking helps, always at least 5%', () => {
  assert.equal(noticed(DETECT_RANGE + 0.1, 100, 100, true, 1), false);
  assert.equal(noticed(1, 0, 50, false, 5), true);
  assert.equal(noticed(1, 0, 50, false, 30), false);
  assert.equal(noticed(1, 0, 50, true, 30), true);
});

test('second ways in: breaches for undead keeps, a postern or a rope otherwise', () => {
  assert.equal(secondWayKind(3, 'Crypt'), 'breaches');
  assert.equal(secondWayKind(4, 'HumanStronghold'), 'postern');
  assert.equal(secondWayKind(5, 'HumanStronghold'), 'rope');
});

test('ladder snap groups: a sole way up never snaps; when all could, the one nearest the gate is spared', () => {
  assert.deepEqual(ladderGroups([null, { joined: [], open: false }], [1, 2]).group, [-1, -1]);
  const all = ladderGroups([{ joined: [1], open: true }, { joined: [0], open: true }], [5, 2]);
  assert.deepEqual(all.group, [0, -1]);
});

// --- The builder ------------------------------------------------------------------------------------------------------
const sites = JSON.parse(readFileSync(new URL('../vendor/fortsofdaggerfall/sites.json', import.meta.url)));
const buildSite = (s, traps) => {
  const plan = planShapes(JSON.parse(readFileSync(new URL(`../vendor/fortsofdaggerfall/Layouts/${s.plan}.json`, import.meta.url))));
  return new FortLevel({ plan, climate: 300, locationId: s.mapId, dungeonType: s.dungeon, hasDungeon: s.dungeon !== 'NoDungeon', regionName: s.region, mapId: s.mapId, traps }).build();
};
const sample = sites.filter((_, i) => i % 9 === 0);

test('with every group off a fort has no traps and builds exactly as with no flags at all', () => {
  for (const s of sample.slice(0, 12)) {
    const off = buildSite(s, { ...NO_TRAPS }), none = buildSite(s, null);
    assert.equal(off.traps.length, 0);
    const a = off.kit.finish(), b = none.kit.finish();
    assert.equal(a.triangles, b.triangles, s.plan);
    assert.equal(a.boxes, b.boxes, s.plan);
  }
});

test('with every group on the forts lay traps, none of them in a town fort except its gate and ladders', () => {
  const ALL = { ambush: true, gimmicks: true, secondWays: true, entrances: true, ladders: true }, kinds = new Set();
  for (const s of sample) {
    const L = buildSite(s, ALL);
    for (const t of L.traps) kinds.add(t.kind);
    if (L.Plan.Town) assert.ok(L.traps.every((t) => t.kind === 'portcullis' || t.kind === 'ladder'), s.plan);
    for (const t of L.traps.filter((x) => x.kind === 'portcullis')) assert.equal(t.open, !!L.Plan.Town);
  }
  for (const k of ['portcullis', 'ladder', 'cache']) assert.ok(kinds.has(k), k);
});
