// Keyboard paths through the first chargen steps (ui/chargen.js ChargenFlow.input): the classic race box keeps DFU's
// inert Return, and the gender step takes the gender the arrows point at on Return.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ChargenFlow } from '../src/ui/chargen.js';

const flow = () => {
  const f = new ChargenFlow([], () => 0.5);
  f.describeRace = () => ['A people of the Bay.'];
  return f;
};

test('the classic race box has no default button: Return does not accept it', () => {
  const f = flow();
  f.input('confirm');
  assert.ok(f.raceConfirm, 'Return on the race list opens the race box');
  f.input('confirm');
  assert.equal(f.state, 'race');
});

test('Return on the gender step takes the gender the arrows point at', () => {
  const f = flow();
  f.applyHit({ confirmRace: true });
  assert.equal(f.state, 'gender');
  f.input('down');
  const picked = f.gender;
  f.input('confirm');
  assert.notEqual(f.state, 'gender');
  assert.equal(f.gender, picked);
});

// The enhanced window's "Play as" sheets answer Return with their primary button (enhancedChargen.js onKey presses
// [data-chargen-default]); without the mark Return falls through to the classic box, which ignores it (race, class)
// or answers No (the class from the questions).
test('every enhanced chargen confirmation button is the Return default', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/ui/enhancedChargen.js', import.meta.url), 'utf8').split('\n');
  const confirms = src.flatMap((line, i) => (/(\w+)\.onclick = \(\) => \{ flow\.applyHit\(\{ confirm\w+: true \}\)/.test(line) ? [i] : []));
  assert.equal(confirms.length, 3, 'race, class, and the class from the questions');
  for (const i of confirms) {
    const name = src[i].match(/(\w+)\.onclick/)[1];
    const marked = src.slice(i - 2, i + 3).some((l) => l.includes(`${name}.dataset.chargenDefault = ''`));
    assert.ok(marked, `line ${i + 1}: ${src[i].trim()}`);
  }
});

// UX-02: the wizard listens on the window in the capture phase, before the kit's layer stack on the document, so a kit
// dialog opened over chargen (the own-paperdoll tab's Delete confirm) never heard Escape or Return.
function fakeDoc() {
  const listeners = new Map();
  const doc = {
    activeElement: null, defaultView: { matchMedia: () => ({ matches: false }), setTimeout: (fn) => { fn(); return 0; } },
    documentElement: { dataset: {} },
    addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); },
    removeEventListener(type, fn) { listeners.get(type)?.delete(fn); },
    fire(type, e) { for (const fn of [...(listeners.get(type) ?? [])]) fn(e); },
  };
  doc.body = fakeNode(doc);
  doc.body.isConnected = true;
  return doc;
}
function fakeNode(doc) {
  const node = {
    ownerDocument: doc, style: {}, dataset: {}, children: [], parent: null, isConnected: false, nodeType: 1,
    setAttribute() {}, getAttribute: () => null, removeAttribute() {}, addEventListener() {}, removeEventListener() {},
    querySelector: () => null, querySelectorAll: () => [],
    contains(x) { return x === node || node.children.some((c) => c.contains?.(x)); },
    append(...kids) { for (const k of kids) { node.children.push(k); k.parent = node; k.isConnected = node.isConnected; } },
    remove() { if (node.parent) node.parent.children = node.parent.children.filter((c) => c !== node); node.parent = null; node.isConnected = false; },
  };
  return node;
}
const press = (k) => ({ key: k, code: k, target: null, stopped: false,
  preventDefault() {}, stopImmediatePropagation() { this.stopped = true; }, stopPropagation() { this.stopped = true; } });

test('chargen keys stand aside while a kit dialog stands over the wizard', async () => {
  const { chargenKeyAction } = await import('../src/ui/chargenKeys.js');
  const { openLayer } = await import('../src/ui/kit/layerStack.js');
  const doc = fakeDoc();
  const wizard = fakeNode(doc);
  doc.body.append(wizard);
  // The real order: the window's capture listener (the wizard), then the document's (the layer stack).
  const dispatch = (e) => {
    const action = chargenKeyAction(e, wizard, doc);
    if (action) { e.stopPropagation(); return action; }
    doc.fire('keydown', e);
    return null;
  };
  assert.equal(dispatch(press('Escape')), 'back', 'no dialog: Escape steps the wizard back');
  assert.equal(dispatch(press('Enter')), 'confirm');
  const closed = [];
  openLayer({ node: fakeNode(doc), modal: true, onClose: (why) => { closed.push(why); } });
  assert.equal(dispatch(press('Enter')), null, 'Return is left to the dialog\'s focused button');
  assert.equal(dispatch(press('Escape')), null, 'Escape is not the wizard\'s');
  assert.deepEqual(closed, ['escape'], 'the dialog closed on Escape');
  assert.equal(dispatch(press('Escape')), 'back', 'with the dialog gone, the wizard has Escape again');
  // A layer that holds the wizard itself (the wizard opened inside a kit window) does not silence it.
  const shell = fakeNode(doc);
  const inner = fakeNode(doc);
  shell.append(inner);
  openLayer({ node: shell, modal: true });
  assert.equal(chargenKeyAction(press('Escape'), inner, doc), 'back');
});

// UX-05: "Spend for me" spends what is left with the level-up rule (lowest value first), and Continue still refuses
// while points are left when the button is not used.
test('Spend for me empties the stat pool and every skill pool, lowest first', async () => {
  const { STAT_KEYS_ORDER } = await import('../src/characters/chargen.js');
  const f = new ChargenFlow([], () => 0.5);
  f.customCareer = { name: 'Test', strength: 40, intelligence: 40, willpower: 40, agility: 40, endurance: 40, personality: 40, speed: 40, luck: 40,
    hitPointsPerLevel: 10, primarySkills: [0, 1, 2], majorSkills: [3, 4, 5], minorSkills: [6, 7, 8, 9, 10, 11], abilityFlagsAndSpellPointsBitfield: 0x1000 };
  f.state = 'stats';
  f._enterStats(true);
  f.stats.luck -= 5;   // one clearly lowest value
  const before = { ...f.stats }, pool = f.statPool;
  assert.ok(pool > 0);
  f.input('confirm');
  assert.equal(f.state, 'stats', 'points left: Continue refuses');
  f.poolBox = null;
  assert.equal(f.spendForMe(), true);
  assert.equal(f.statPool, 0);
  const added = STAT_KEYS_ORDER.reduce((n, k) => n + f.stats[k] - before[k], 0);
  assert.equal(added, pool, 'every point is spent, none made up');
  assert.ok(f.stats.luck > before.luck, 'the lowest took points first');
  f.input('confirm');
  assert.equal(f.state, 'skills');
  const skillsBefore = [...f.skills];
  const pools = { ...f.pools };
  assert.ok(pools.primary + pools.major + pools.minor > 0);
  f.spendForMe();
  assert.deepEqual(f.pools, { primary: 0, major: 0, minor: 0 });
  for (const [group, ids] of f.skillRows()) {
    const gained = ids.reduce((n, id) => n + f.skills[id] - skillsBefore[id], 0);
    assert.equal(gained, pools[group], `${group} points stay in their group`);
  }
  f.input('confirm');
  assert.equal(f.state, 'reflexes');
});
