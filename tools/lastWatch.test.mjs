// The Last Watch (Embertales Chapter III, src/systems/embertales/lastWatchLaw.js): its strike lanes, its harm and the
// quest file that waits for its acts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { laneThrough, inLane, strikeHarm, VOLLEY, VOLLEY_END_S, WATCH_ACTS, WATCH_SPOTS, VOLLEY_LEASH_M, watchWayOf } from '../src/systems/embertales/lastWatchLaw.js';
import { inZone } from '../src/systems/sifrit/sifritScript.js';
import { ACT_KINDS } from '../src/systems/questlines/qlActs.js';
import ET01 from '../src/quests/files/ET01.js';
import { CONTENT } from '../src/mods/contentOff.js';

test('a lane laid through a point holds it, and the drawn zone agrees with the law', () => {
  for (const yaw of [-0.9, -0.15, 0.6, 2]) {
    const lane = laneThrough(10, -4, yaw, 26);
    assert.ok(inLane(lane, 26, 2.2, 10, -4));
    const side = [10 + Math.cos(yaw) * 2.5, -4 - Math.sin(yaw) * 2.5];
    assert.equal(inLane(lane, 26, 2.2, side[0], side[1]), false, 'a step and a half sideways is out');
    const zone = { shape: 'line', at: [lane.x, lane.z], yaw, len: 26, halfW: 2.2 };
    assert.equal(inZone(zone, 10, -4), true);
    assert.equal(inZone(zone, side[0], side[1]), false);
  }
});

test('a strike hurts but never kills', () => {
  assert.equal(strikeHarm(100, 100), 18);
  assert.equal(strikeHarm(5, 100), 4, 'leaves the last point');
  assert.equal(strikeHarm(1, 100), 0);
  assert.equal(strikeHarm(50, 0), 9, 'no most health read: the default 50');
});

test('the volley teaches first: the opening strike is harmless and every warning is at least 2 seconds', () => {
  assert.equal(VOLLEY[0].harmless, true);
  assert.equal(VOLLEY[0].aim, 'cart');
  for (const v of VOLLEY) { assert.ok(v.warn >= 2); assert.ok(v.at - v.warn >= 0); assert.ok(v.at < VOLLEY_END_S); }
  for (const s of ['bell', 'cart', 'crate', 'survivor']) assert.ok(Math.hypot(WATCH_SPOTS[s].x - WATCH_SPOTS.bell.x, WATCH_SPOTS[s].z - WATCH_SPOTS.bell.z) < VOLLEY_LEASH_M);
});

test('every act the quest waits for is registered, and the quest file uses them', () => {
  const refs = ET01.stages.flatMap((s) => s.objectives.filter((o) => o.kind === 'act').map((o) => o.ref));
  for (const a of Object.values(WATCH_ACTS)) { assert.ok(Object.hasOwn(ACT_KINDS, a), a); assert.ok(refs.includes(a), a); }
  assert.equal(ET01.switch, 'quests.embertales');
  assert.equal(typeof CONTENT['quests.embertales'], 'boolean');
  const road = ET01.stages.find((s) => s.id === 'road');
  assert.deepEqual(road.ends.map((e) => e.to), ['back', 'back', 'back'], 'any one of the three ways makes the road safe');
});

test('a stored way reads back only as one of the three', () => {
  assert.equal(watchWayOf('cover'), 'cover');
  assert.equal(watchWayOf('done'), null);
  assert.equal(watchWayOf(null), null);
});

import { fileMachine, ticks, installGameActions } from './fixtures/quests/nodeQuests.mjs';
import { hearQuestAct } from '../src/quests/actions.js';
import { qsOf } from '../src/quests/questState.js';

const drive = (way) => {
  const m = fileMachine([ET01]); installGameActions(m);
  const q = m.startQuestByName('ET01');
  const act = (kind) => { ticks(m); hearQuestAct(m.quests.values(), kind, 1); ticks(m); };
  ticks(m);
  assert.equal(qsOf(q).stage, 'courier');
  act(WATCH_ACTS.courier); assert.equal(qsOf(q).stage, 'bell');
  act(WATCH_ACTS.bell); assert.equal(qsOf(q).stage, 'road');
  act(WATCH_ACTS[way]); assert.equal(qsOf(q).stage, 'back');
  act(WATCH_ACTS.back);
  return q;
};

test('the machine runs The Last Watch to its end by the cover way and by the brace way', () => {
  for (const way of ['cover', 'brace']) {
    const q = drive(way);
    assert.ok(q.questComplete || qsOf(q).ending === 'success', `${way}: ended ${qsOf(q).ending} at ${qsOf(q).stage}`);
  }
});


import { dispatchLine, dispatchDate, DISPATCH_ID } from '../src/systems/embertales/dispatchNotice.js';
import { featuredNotice } from '../src/ui/realmFeatured.js';

test('the dispatch gives the vote\'s real deadline, names no winner while it runs, and shows only with the switch', () => {
  const ends = Date.UTC(2026, 11, 30, 9, 3) / 1000;
  assert.equal(dispatchDate(ends, 'en-GB'), '30 December');
  const open = dispatchLine({ over: false, outcome: null, endsAt: ends, pct: { stay: 56, leave: 44 } }, 'en-GB');
  assert.match(open, /30 December/);
  assert.doesNotMatch(open, /stay(s|ed)\b|went home|divided|56|44/i);
  assert.equal(dispatchLine({ over: false, endsAt: 0 }), null, 'no deadline heard: no line');
  assert.equal(dispatchLine(null), null);
  assert.match(dispatchLine({ over: true, outcome: 'stay' }), /envoy/);
  assert.equal(featuredNotice()?.id === DISPATCH_ID, CONTENT['quests.embertales'] === true);
});

import '../src/professions/profTemplates.js';
import { recipeById, takesQuality, dishOf } from '../src/net/recipeLaw.js';
import { mintPiece } from '../src/professions/smithItems.js';
import { isCartBrace } from '../src/professions/expeditionItems.js';
import { isHoodedLantern } from '../src/items/hoodedLantern.js';
import { formById } from '../src/net/craft/forms.js';
import { dishUse, mintDish } from '../src/professions/cookItems.js';

test('the expedition pieces craft at the carpenter\'s bench and mint the right items, with no quality roll', () => {
  const brace = mintPiece({ recipe: 'cartbrace:pine', quality: -1, seed: 1 }, '0123456789abcdef');
  const lantern = mintPiece({ recipe: 'hoodedlantern:pine', quality: -1, seed: 1 }, '0123456789abcdef');
  assert.ok(isCartBrace(brace));
  assert.ok(isHoodedLantern(lantern), 'one lantern: the hunts\' own, bound');
  assert.equal(lantern.bound, true);
  for (const id of ['cartbrace:pine', 'hoodedlantern:pine']) {
    const r = recipeById(id);
    assert.equal(r.profession, 'carpentry');
    assert.equal(takesQuality(r), false);
    assert.ok(formById(r.product), `${id} has a bench form`);
  }
});

test('the Watch Fire Stew drinks a plain Resist Frost when eaten', () => {
  const stew = mintDish({ recipe: 'watchstew:hearth' }, '0123456789abcdef');
  assert.equal(stew.name, 'Watch Fire Stew');
  assert.equal(dishOf('watchstew').effect.resist, 'resistFrost');
  const drunk = [];
  const bag = [stew];
  const out = dishUse(stew, bag, { entity: null, drinkPotion: (k, p) => drunk.push([k, p]) });
  assert.equal(out?.kind, 'ate');
  assert.deepEqual(drunk, [['resistFrost', 0]]);
  assert.equal(bag.length, 0);
});
