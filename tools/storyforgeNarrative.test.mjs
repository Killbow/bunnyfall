// Storyforge narrative run (src/net/storyforge/narrativeRun.js): the POI logic core under the Storyforge scopes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun, keptBranch, SF_EVENT_BUDGET } from '../src/net/storyforge/narrativeRun.js';
import { EVENT_QUEUE_MAX as SF_QUEUE_MAX } from '../src/poi/poiLawV2.js';
import { scopeIdOf, readsOnlyKept, writeRefusal } from '../src/net/storyforge/narrativeScopes.js';
import { EVENT_DEPTH_MAX } from '../src/poi/poiDmCore.js';

const ids = { run: 'r1', campaign: 'c1', char: 'k1' };

const caravan = () => ({
  variables: [
    { key: 'lantern', type: 'bool', scope: 'scene', initial: false },
    { key: 'clues', type: 'number', scope: 'run', initial: 0 },
    { key: 'trust', type: 'number', scope: 'campaign', initial: 0 },
    { key: 'oath', type: 'string', scope: 'character', initial: '' },
    { key: 'bridge', type: 'string', scope: 'world', bind: 'daggerfall.bridge', initial: 'open' },
    { key: 'caravan', type: 'string', scope: 'world', bind: 'storyforge.caravan', initial: '' },
  ],
  events: [
    { key: 'search', trigger: { k: 'roll', roll: 'search', won: true }, then: [{ k: 'set_var', var: 'clues', add: 1 }] },
    { key: 'miss', trigger: { k: 'roll', roll: 'search', won: false }, then: [{ k: 'say', text: 'Nothing.' }] },
    { key: 'light', trigger: { k: 'use', interactive: 'lamp' }, then: [{ k: 'set_var', var: 'lantern', to: true }] },
    { key: 'swear', trigger: { k: 'talk', npc: 'guard' }, when: { k: 'var', var: 'trust', op: 'ge', value: 2 },
      then: [{ k: 'set_var', var: 'oath', to: 'kept' }], else: [{ k: 'say', text: 'Earn it.' }] },
    { key: 'found', trigger: { k: 'world', act: 'port-reached' }, then: [{ k: 'set_var', var: 'caravan', to: 'found' }] },
    { key: 'burn', trigger: { k: 'talk', npc: 'arsonist' }, then: [{ k: 'set_var', var: 'bridge', to: 'burnt' },
      { k: 'give_gold', amount: 5000 }, { k: 'say', text: 'Done.' }] },
    { key: 'dark', trigger: { k: 'talk', npc: 'seer' }, when: { k: 'var', var: 'lantern', op: 'eq', value: true }, then: [] },
  ],
});

const play = (seed, values = {}) => {
  const run = createRun(caravan(), { values, ids, now: 100, seed, allow: ['storyforge.caravan'] });
  for (let i = 0; i < 6; i++) run.roll('search', 40, 50);
  run.fire({ k: 'use', interactive: 'lamp' });
  run.fire({ k: 'talk', npc: 'guard' });
  run.advance(30);
  run.world('port-reached');
  run.fire({ k: 'talk', npc: 'arsonist' });
  return run;
};

test('the same document, values, clock and seed give the same log and writes', () => {
  const values = { 'camp:c1': { trust: 3 } };
  const a = play('seed-a', values), b = play('seed-a', values);
  assert.deepEqual(a.log, b.log);
  assert.deepEqual(a.writes(), b.writes());
  assert.deepEqual(values, { 'camp:c1': { trust: 3 } }, 'the values given are not changed');
  const rolls = (r) => r.log.filter((e) => e.k === 'roll').map((e) => e.won);
  const seeds = ['seed-b', 'seed-c', 'seed-d', 'seed-e'].map((s) => rolls(play(s, values)).join());
  assert.ok(seeds.some((s) => s !== rolls(a).join()), 'another seed rolls differently');
});

test('writes land in their scope ids, and a run write never touches character or scene state', () => {
  const run = createRun(caravan(), { values: { 'char:k1': { oath: 'old' } }, ids });
  run.roll('search', 100, 0);
  run.fire({ k: 'use', interactive: 'lamp' });
  assert.deepEqual(run.writes(), { 'run:r1': { clues: 1 } }, 'the scene lantern is never written');
  assert.equal(run.dm.vars.oath, 'old');
  const sworn = createRun(caravan(), { values: { 'camp:c1': { trust: 2 } }, ids });
  sworn.fire({ k: 'talk', npc: 'guard' });
  assert.deepEqual(sworn.writes(), { 'char:k1': { oath: 'kept' } });
  assert.equal(scopeIdOf({ scope: 'campaign' }, { run: 'r1' }), null, 'a campaign variable needs a campaign id');
  assert.equal(writeRefusal({ scope: 'campaign' }, { run: 'r1' }), 'no-scope');
});

test('world bindings are read-only outside the allow-list; reward actions never run', () => {
  const run = play('s', {});
  const refused = run.log.filter((e) => e.k === 'refused');
  assert.ok(refused.some((e) => e.event === 'burn' && e.var === 'bridge' && e.why === 'world'), 'the bridge write is refused and logged');
  assert.ok(refused.some((e) => e.event === 'burn' && e.action === 'give_gold' && e.why === 'action'), 'the gold is refused and logged');
  assert.equal(run.dm.vars.bridge, 'open');
  assert.equal(run.dm.gold, 0);
  assert.ok(run.log.some((e) => e.k === 'say' && e.text === 'Done.'), 'the rest of the event still runs');
  assert.deepEqual(run.writes()['world:storyforge.caravan'], { 'storyforge.caravan': 'found' }, 'an allowed moment is written');
  assert.equal(run.writes()['world:daggerfall.bridge'], undefined);
  const odd = createRun(caravan(), { ids });
  assert.deepEqual(odd.world('dragon-slain'), []);
  assert.ok(odd.log.some((e) => e.k === 'refused' && e.why === 'world-trigger'), 'only questline acts trigger from the world');
});

test(`a chain of trigger_event stops at depth ${EVENT_DEPTH_MAX}`, () => {
  const doc = {
    variables: [{ key: 'n', type: 'number', scope: 'run', initial: 0 }],
    events: [{ key: 'loop', trigger: { k: 'talk', npc: 'echo' }, then: [{ k: 'set_var', var: 'n', add: 1 }, { k: 'trigger_event', event: 'loop' }] }],
  };
  const run = createRun(doc, { ids });
  run.fire({ k: 'talk', npc: 'echo' });
  assert.equal(run.dm.vars.n, EVENT_DEPTH_MAX + 1);
  assert.ok(run.log.some((e) => e.k === 'refused' && e.why === 'depth'));
  assert.deepEqual(run.writes(), { 'run:r1': { n: EVENT_DEPTH_MAX + 1 } });
});

test('a condition on scene state is not judgeable by the service; a kept one is, and the run takes its branch', () => {
  const doc = caravan();
  assert.equal(createRun(doc, { ids }).judgeable('dark'), false);
  assert.equal(readsOnlyKept(doc, { k: 'all', of: [{ k: 'var', var: 'trust', op: 'ge', value: 1 }, { k: 'var', var: 'lantern', op: 'eq', value: true }] }), false);
  assert.equal(createRun(doc, { ids }).judgeable('swear'), true);
  const swear = doc.events.find((e) => e.key === 'swear');
  for (const trust of [0, 1, 2, 5]) {
    const values = { 'camp:c1': { trust } };
    const run = createRun(doc, { values, ids });
    run.fire({ k: 'talk', npc: 'guard' });
    const ran = run.log.find((e) => e.k === 'event' && e.event === 'swear');
    assert.equal(ran.branch, keptBranch(doc, swear, values, ids), `trust ${trust}`);
  }
});

test(`an event that fans out past ${SF_EVENT_BUDGET} runs is refused; advance and the queue stay bounded`, () => {
  const twice = (key, delayS) => [{ k: 'trigger_event', event: key, delayS }, { k: 'trigger_event', event: key, delayS }];
  const doc = {
    variables: [],
    encounters: [{ key: 'ambush', spawns: [], onStart: 'fan' }],
    events: [
      { key: 'fan', trigger: { k: 'talk', npc: 'x' }, then: twice('fan', 0) },
      { key: 'via', trigger: { k: 'talk', npc: 'z' }, then: [{ k: 'start_encounter', encounter: 'ambush' }] },
      { key: 'echo', trigger: { k: 'talk', npc: 'y' }, then: twice('echo', 1) },
      { key: 'ok', trigger: { k: 'talk', npc: 'w' }, then: [{ k: 'trigger_event', event: 'fan' }, { k: 'say', text: 'hi' }], else: [] },
    ],
  };
  const run = createRun(doc, { ids });
  for (const key of ['fan', 'via', 'ok']) assert.ok(run.refused.some((r) => r.event === key && r.why === 'budget'), key);
  assert.ok(!run.refused.some((r) => r.event === 'echo'), 'a delayed chain is bounded by advance, not refused');
  run.fire({ k: 'talk', npc: 'x' });
  run.fire({ k: 'talk', npc: 'z' });
  assert.ok(run.log.filter((e) => e.k === 'event').length <= 2, 'the refused fan-out runs no chain');
  run.fire({ k: 'talk', npc: 'y' });
  for (let s = 0; s < 20; s++) {
    const before = run.log.filter((e) => e.k === 'event').length;
    run.advance(1);
    assert.ok(run.log.filter((e) => e.k === 'event').length - before <= SF_QUEUE_MAX, 'an advance runs at most the queue');
    assert.ok(run.dm.queue.length <= SF_QUEUE_MAX);
  }
  assert.ok(run.log.some((e) => e.why === 'queue'), 'the dropped queue entries are logged');
});
