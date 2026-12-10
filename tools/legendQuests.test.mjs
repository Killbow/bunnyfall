// Legend chapter quest files: every guide stands where the chapter sends the player, and a chapter saved with the old
// Questor cast is retired and started again by the Legend host.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { compileQuest } from '../src/quests/compile.js';
import { installLegendHost, legendAdopt } from '../src/systems/legend/legendHost.js';

const FILES = new URL('../src/quests/files/', import.meta.url);
const stageFiles = readdirSync(FILES).filter((f) => /^LG\d+\.js$/.test(f))
  .map(async (f) => ({ f, file: (await import(new URL(f, FILES).href)).default }));

// Legend chapters start on their own from the Legend host, never from a click on a giver.
test('a Legend chapter casts no Questor', async () => {
  const authored = (await Promise.all(stageFiles)).filter(({ f }) => /^LG\d+\.js$/.test(f));
  assert.ok(authored.length >= 3);
  for (const { f, file } of authored) {
    for (const [sym, c] of Object.entries(file.cast ?? {})) {
      if (typeof c?.person !== 'string') continue;
      assert.doesNotMatch(c.person, /\bgroup questor\b/i, `${f} ${sym}: a Questor binds to the last NPC clicked, and nobody clicks to start this quest`);
    }
  }
});

test('chapters 1 to 3 compile, and each guide is placed at the chapter\'s building', async () => {
  for (const [slug, guide, place] of [['LG01', '_hollis_', '_fg_'], ['LG02', '_wren_', '_tav_'], ['LG03', '_maudry_', '_mg_']]) {
    const file = (await import(new URL(`${slug}.js`, FILES).href)).default;
    const lines = compileQuest(file);
    const text = Array.isArray(lines) ? lines.join('\n') : String(lines?.script ?? lines?.lines?.join?.('\n') ?? JSON.stringify(lines));
    assert.match(text, new RegExp(`Person ${guide} (faction|group) \\w+`), slug);
    assert.match(text, new RegExp(`place npc ${guide} at ${place}`), slug);
    assert.doesNotMatch(text, /Questor/i, slug);
  }
});

test('the host retires a running chapter whose guide was cast as a Questor, then starts it again', () => {
  const person = (over) => ({ isPerson: true, isQuestor: false, factionTableKey: 'The_Fighters_Guild', ...over });
  const quest = (uid, guide) => ({ uid, questName: 'LG01', questComplete: false, questTombstoned: false, resources: new Map([['hollis', guide]]) });
  const stale = quest(1, person({ isQuestor: true, factionTableKey: null }));
  const virtualStale = { ...quest(2, person({ factionTableKey: 'Questor' })), questName: 'LG01' };
  const started = [];
  const m = {
    quests: new Map([[1, stale], [2, virtualStale]]),
    tombstoneQuest: (q) => { q.questTombstoned = true; },
    startQuestByName: (slug) => { started.push(slug); m.quests.set(3, quest(3, person())); },
  };
  let tick = null;
  installLegendHost({ chapter: async () => ({ ok: false }), character: () => 'c1', xp: () => 9_000_000, machine: () => m,
    say: () => {}, online: () => true, every: (fn) => { tick = fn; } });
  legendAdopt(0);
  assert.equal(stale.questTombstoned, true);
  assert.equal(virtualStale.questTombstoned, true);
  assert.deepEqual(started, ['LG01']);
  // A fixed copy is left alone and not started twice.
  tick();
  assert.equal(m.quests.get(3).questTombstoned, false);
  assert.deepEqual(started, ['LG01']);
});
