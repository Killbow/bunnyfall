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

test('chapters 1 to 4 compile, and each guide is placed at the chapter\'s building', async () => {
  for (const [slug, guide, place] of [['LG01', '_hollis_', '_fg_'], ['LG02', '_wren_', '_tav_'], ['LG03', '_maudry_', '_mg_'], ['LG04', '_tamsin_', '_tav_'], ['LG05', '_ilse_', '_mg_'], ['LG06', '_reeve_', '_fg_'], ['LG07', '_ilse_', '_mg_'], ['LG08', '_runner_', '_tav_'], ['LG09', '_hollis_', '_fg_'], ['LG10', '_selantha_', '_tav_']]) {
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

// A place is found the Daggerfall way: a message that names it (`_place_`) adds a "Where is" topic to town talk and
// gives the quest lens a site to point at. A place the chapter sends the player to that no message names can only be
// found by searching every building.
test('every place a Legend chapter sends the player to is named in one of its messages', async () => {
  const missing = [];
  for (const { f, file } of await Promise.all(stageFiles)) {
    const said = Object.values(file.messages ?? {}).flat().join(' ');
    const sent = new Set();
    for (const c of Object.values(file.cast ?? {})) if (c?.at) sent.add(c.at);
    for (const s of file.stages ?? []) {
      for (const t of s.tasks ?? []) for (const line of t.do ?? []) { const m = /^place (?:item|npc|foe) \S+ at (_\w+_)$/.exec(line); if (m) sent.add(m[1]); }
      for (const o of s.objectives ?? []) if (o.kind === 'go' && /^_\w+_$/.test(o.ref)) sent.add(o.ref);
    }
    for (const p of sent) if (!said.includes(p)) missing.push(`${f} ${p}`);
  }
  assert.deepEqual(missing, [], 'never named in a message');
});

// The quest log, the map's diamond and the compass point at the last place named in the latest message, so each stage
// that sends the player somewhere must be entered with a message whose last named place is that destination.
test('each Legend stage that sends the player somewhere points the quest log at it', async () => {
  const wrong = [];
  for (const { f, file } of await Promise.all(stageFiles)) {
    const cast = file.cast ?? {};
    const isPlace = (sym) => typeof cast[sym]?.place === 'string';
    const lastPlace = (id) => {
      const words = (file.messages?.[id] ?? []).join(' ').match(/_{1,2}[a-z0-9]+_/g) ?? [];
      const syms = words.map((w) => `_${w.replace(/^_+|_$/g, '')}_`).filter(isPlace);
      return syms[syms.length - 1] ?? null;
    };
    let latest = null;
    for (const s of file.stages ?? []) {
      if (typeof s.id !== 'string') continue;
      for (const t of s.tasks ?? []) for (const line of t.do ?? []) { const m = /^say (\d+)$/.exec(line); if (m) latest = m[1]; }
      const dest = new Set();
      for (const o of s.objectives ?? []) {
        if (o.kind === 'go') dest.add(o.ref);
        if (o.kind === 'talk' && cast[o.ref]?.at) dest.add(cast[o.ref].at);
        if (o.kind === 'find') for (const st of file.stages) for (const t of st.tasks ?? []) for (const l of t.do ?? []) { const m = new RegExp(`^place item ${o.ref} at (_\\w+_)$`).exec(l); if (m) dest.add(m[1]); }
        if (o.kind === 'choose') for (const who of Object.keys(s.talk ?? {})) if (cast[who]?.at) dest.add(cast[who].at);
      }
      for (const d of dest) if (lastPlace(latest) !== d) wrong.push(`${f} ${s.id}: wants ${d}, the log points at ${lastPlace(latest)} (message ${latest})`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('the host retires a running chapter saved before a message was added to its file', async () => {
  const file = (await import(new URL('LG01.js', FILES).href)).default;
  const ids = Object.keys(file.messages).map(Number);
  const copy = (uid, messageIds) => ({ uid, questName: 'LG01', questComplete: false, questTombstoned: false,
    resources: new Map([['hollis', { isPerson: true, isQuestor: false, factionTableKey: 'The_Fighters_Guild' }]]),
    messages: new Map(messageIds.map((id) => [id, {}])) });
  const old = copy(1, ids.filter((id) => id !== 1007));
  const current = copy(2, [...ids, 1020]);
  const started = [];
  const m = { quests: new Map([[1, old]]), tombstoneQuest: (q) => { q.questTombstoned = true; },
    startQuestByName: (slug) => { started.push(slug); m.quests.set(2, current); } };
  let tick = null;
  installLegendHost({ chapter: async () => ({ ok: false }), character: () => 'c2', xp: () => 9_000_000, machine: () => m,
    say: () => {}, online: () => true, every: (fn) => { tick = fn; } });
  legendAdopt(0);
  assert.equal(old.questTombstoned, true);
  assert.deepEqual(started, ['LG01']);
  tick();
  assert.equal(current.questTombstoned, false, 'a copy with every message the file has (and more) is current');
  assert.deepEqual(started, ['LG01']);
});

// A guide's "try again" reply moves the quest to the stage it is already in. That has to start the stage over, or the
// reply does nothing (found in a playtest of chapter 2: "From the top" after leaving Odile's hall).
test('a reply that names the current stage starts it over, so "From the top" opens the arena again', async () => {
  const { fileMachine: makeMachine, ticks, installGameActions } = await import('./fixtures/quests/nodeQuests.mjs');
  const { enterStage } = await import('../src/quests/actions.js');
  const { openConversation } = await import('../src/quests/conversation.js');
  const { setLegendArena } = await import('../src/systems/legend/legendBus.js');
  const authored = (await import(new URL('LG02.js', FILES).href)).default;
  // The Node machine has no world to place people in, so the cast stands unplaced.
  const file = { ...authored, cast: Object.fromEntries(Object.entries(authored.cast).map(([k, { at, ...c }]) => [k, c])) };
  const asks = [];
  setLegendArena('odile', (ask) => { asks.push(ask); return true; });
  const quiet = (fn) => { const w = console.warn; console.warn = () => {}; try { return fn(); } finally { console.warn = w; } };
  try {
    const m = makeMachine([file]);
    installGameActions(m);
    const q = quiet(() => m.startQuestByName('LG02'));
    assert.ok(q);
    quiet(() => ticks(m));
    enterStage(q, 'duel');
    quiet(() => ticks(m));
    assert.equal(asks.length, 1, 'entering the duel opens the arena');
    quiet(() => ticks(m));
    assert.equal(asks.length, 1, 'and only once');
    const c = openConversation(q, '_odile_', { file, skill: () => 40 });
    assert.ok(c, 'Odile has a line in the duel stage');
    assert.deepEqual(c.pick(0).effects, [{ stage: 'duel' }]);
    quiet(() => ticks(m));
    assert.equal(q.qs.stage, 'duel');
    assert.equal(asks.length, 2, '"From the top" opens the arena again');
    quiet(() => ticks(m));
    assert.equal(asks.length, 2);
  } finally { setLegendArena('odile', null); }
});

// A quest file's story numbers its messages from 1001, so its 1004 is a story line. Classic Daggerfall reads 1004 as
// the QuestComplete box that a `give pc` reward shows, which replayed an old story line as each chapter ended (found
// in a playtest of chapter 2: "The last Echo falls apart" again after handing the song to Wren). Classic scripts keep
// the role.
test('a reward in a quest file shows no story message again, and a classic script keeps its QuestComplete box', async () => {
  const { fileMachine: makeMachine, ticks, installGameActions } = await import('./fixtures/quests/nodeQuests.mjs');
  const { enterStage } = await import('../src/quests/actions.js');
  const { replyTask } = await import('../src/quests/compile.js');
  const { Symbol: QuestSymbol } = await import('../src/systems/quest/symbol.js');
  const { setLegendArena } = await import('../src/systems/legend/legendBus.js');
  const authored = (await import(new URL('LG02.js', FILES).href)).default;
  const file = { ...authored, cast: Object.fromEntries(Object.entries(authored.cast).map(([k, { at, ...c }]) => [k, c])) };
  const classic = { slug: 'ZZROLE1', title: 'Role test', cast: { _g_: { item: 'gold' } },
    messages: [{ id: 1004, as: 'QuestComplete', lines: ['Well done.'] }], stages: [{ do: ['give pc _g_'] }] };
  const shown = [];
  const text = (tokens) => tokens.map((t) => t.text ?? '').join(' ');
  const quiet = (fn) => { const w = console.warn; console.warn = () => {}; try { return fn(); } finally { console.warn = w; } };
  setLegendArena('odile', () => true);
  try {
    const m = makeMachine([file, classic], { showPopup: (q, tokens) => shown.push(`${q.questName}: ${text(tokens)}`) });
    installGameActions(m);
    const q = quiet(() => m.startQuestByName('LG02'));
    quiet(() => ticks(m));
    enterStage(q, 'hall');
    quiet(() => ticks(m));
    enterStage(q, 'after');
    quiet(() => ticks(m));
    q.startTask(new QuestSymbol(replyTask('after', '_wren_', 'back', 0)));
    quiet(() => ticks(m, 6));
    assert.equal(q.questSuccess, true);
    const echo = shown.filter((s) => s.startsWith('LG02: The last Echo falls apart'));
    assert.equal(echo.length, 1, `message 1004 shows once, when the hall is found:\n${shown.join('\n')}`);
    assert.match(shown[shown.length - 1], /^LG02: Wren Ashby copies the song/);
    // After the end, no story line becomes a town rumour or the guide's last word either.
    assert.equal(q.getRoleMessage(1007), null);

    const c = quiet(() => m.startQuestByName('ZZROLE1'));
    quiet(() => ticks(m));
    assert.ok(c);
    assert.ok(shown.some((s) => s.startsWith('ZZROLE1: Well done.')), 'a classic reward still shows its QuestComplete message');
  } finally { setLegendArena('odile', null); }
});
