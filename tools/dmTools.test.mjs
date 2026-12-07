// The DM tab and the storyteller's additions: local narration, a handout's chosen sender, the lines the chat box's DM
// tab sends, and chat tabs a player opens and closes. Run: node --test tools/dmTools.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStoryCommand } from '../src/rp/storyteller/storyCommands.js';
import { storyIn, storyOut, storySender, STORY_NARRATE_MAX, STORY_HANDOUT_MAX } from '../src/net/storytellerLaw.js';
import { dmLine, dmHandoutLine, dmHandoutLength, dmName, dmRecent, DM_RECENT_MAX } from '../src/rp/storyteller/dmLines.js';
import { ChatLog } from '../src/net/chat.js';

test('/narrate reads its words; bare /narrate asks for usage', () => {
  assert.deepEqual(parseStoryCommand('/narrate The wind  howls.'), { cmd: 'narrate', words: 'The wind howls.' });
  assert.deepEqual(parseStoryCommand('/narrate'), { cmd: 'narrate', usage: true });
});

test('/handout reads an optional from "name" before the title', () => {
  const c = parseStoryCommand('/handout here from "J." Found on a courier: Burn this. | - J.');
  assert.equal(c.to, ''); assert.equal(c.from, 'J.'); assert.equal(c.title, 'Found on a courier'); assert.equal(c.words, 'Burn this. | - J.');
  const none = parseStoryCommand('/handout "Jon Snowmane" from "" A letter: Hello');
  assert.equal(none.to, 'Jon Snowmane'); assert.equal(none.from, '');
  const old = parseStoryCommand('/handout here A letter: Hello');
  assert.equal(old.from, undefined, 'without from, the handout keeps the sender\'s own name');
});

test('the wire carries narration within its bound and refuses an empty one', () => {
  assert.deepEqual(storyIn({ t: 'story', k: 'narrate', x: '  Rain falls. ', p: [1, 2, 3] }), { t: 'story', k: 'narrate', x: 'Rain falls.', p: [1, 2, 3] });
  assert.equal(storyIn({ t: 'story', k: 'narrate', x: '   ' }), null);
  assert.equal(storyIn({ t: 'story', k: 'narrate', x: 'a', p: [1, 2] }), null);
  assert.equal(storyIn({ t: 'story', k: 'narrate', x: 'x'.repeat(STORY_NARRATE_MAX + 50) }).x.length, STORY_NARRATE_MAX);
  assert.deepEqual(storyOut({ k: 'narrate', x: 'Rain falls.', by: 'Dm', at: 5 }), { k: 'narrate', x: 'Rain falls.', p: null, by: 'Dm', at: 5 });
});

test('a handout\'s sender: absent keeps the name, empty sends none, a filtered name is refused', () => {
  assert.equal('f' in storyIn({ t: 'story', k: 'handout', to: '', h: 'A', x: 'words' }), false);
  assert.equal(storyIn({ t: 'story', k: 'handout', to: '', h: 'A', x: 'words', f: '' }).f, '');
  assert.equal(storyIn({ t: 'story', k: 'handout', to: '', h: 'A', x: 'words', f: 'J.' }).f, 'J.');
  assert.equal(storyIn({ t: 'story', k: 'handout', to: '', h: 'A', x: 'words', f: 7 }), null);
  assert.equal(storySender(''), '');
  assert.equal(storySender(42), null);
});

test('each DM tab tool sends the command a storyteller could type', () => {
  assert.equal(dmLine('narrate', ' The gate creaks. '), '/narrate The gate creaks.');
  assert.equal(dmLine('npc', 'Halt!', { name: 'Gate Guard' }), '/npc Gate Guard: Halt!');
  assert.equal(dmLine('npc', 'Halt!'), '/npc Halt!');
  assert.equal(dmLine('scene', 'Smoke over the walls.'), '/scene Smoke over the walls.');
  assert.equal(dmLine('note', 'Burn this.', { name: 'J.' }), '/npcnote J.: Burn this.');
  assert.equal(dmLine('note', 'Burn this.'), '/anonnote Burn this.');
  assert.equal(dmLine('narrate', '   '), null);
  assert.equal(dmLine('handout', 'x'), null);
  assert.equal(dmName('Sir: "Bad" | name'), 'Sir Bad name');
  for (const [mode, name] of [['npc', 'Gate Guard'], ['narrate', '']]) {
    const c = parseStoryCommand(dmLine(mode, 'Words here', { name }));
    assert.equal(c.words, 'Words here');
    if (name) assert.equal(c.name, name);
  }
});

test('a DM tab handout survives the /handout parser whole', () => {
  const line = dmHandoutLine({ to: 'Jon Snowmane', from: 'J.', title: 'Found: on a courier', body: 'My patrons,\nThe Guild trusts me.\n\n- J.', untitled: 'A letter' });
  const c = parseStoryCommand(line);
  assert.equal(c.to, 'Jon Snowmane'); assert.equal(c.from, 'J.'); assert.equal(c.title, 'Found on a courier');
  assert.equal(c.words, 'My patrons, | The Guild trusts me. | - J.');
  const untitled = parseStoryCommand(dmHandoutLine({ body: 'Note: the gate is open.', untitled: 'A letter' }));
  assert.equal(untitled.title, 'A letter', 'a colon in the words is never read as the title');
  assert.equal(untitled.words, 'Note: the gate is open.');
  assert.equal(untitled.from, '');
  assert.equal(dmHandoutLine({ body: ' \n ', untitled: 'A letter' }), null);
  assert.equal(dmHandoutLength('ab\ncd'), 'ab | cd'.length);
  assert.ok(dmHandoutLength('x'.repeat(STORY_HANDOUT_MAX + 1)) > STORY_HANDOUT_MAX);
});

test('recent names keep the newest first, without repeats, within the bound', () => {
  let r = [];
  for (const n of ['a', 'b', 'c', 'a', 'd', 'e', 'f', 'g']) r = dmRecent(r, n);
  assert.deepEqual(r, ['g', 'f', 'e', 'd', 'a', 'c'].slice(0, DM_RECENT_MAX));
  assert.deepEqual(dmRecent('junk', 'x'), ['x']);
});

test('a player closes and reopens a tab over what the game shows', () => {
  const log = new ChatLog();
  assert.ok(log.setClosed('world', true));
  assert.equal(log.tab('world').shown, false);
  assert.equal(log.setShown('world', true), false, 'the game wanting it does not reopen what the player closed');
  assert.equal(log.tab('world').shown, false);
  assert.ok(log.setClosed('world', false));
  assert.equal(log.tab('world').shown, true);
  log.setShown('party', true);
  log.setClosed('party', true);
  log.setShown('party', false); log.setShown('party', true);
  assert.equal(log.tab('party').shown, false, 'a party coming back stays closed');
});

test('the last tab shown cannot be closed, and the active tab moves off a closed one', () => {
  const log = new ChatLog();
  log.select('local');
  assert.ok(log.setClosed('local', true));
  assert.notEqual(log.active, 'local');
  for (const tab of log.tabs) if (tab.shown && tab.id !== 'world') log.setClosed(tab.id, true);
  assert.equal(log.tabs.filter((x) => x.shown).length, 1);
  assert.equal(log.setClosed('world', true), false);
  assert.equal(log.tab('world').shown, true);
  assert.equal(log.active, 'world');
});

// The relay's own handler (server/src/social/storyteller.js), on a stand-in room, with frames read by the wire first.
import { storyFrame } from '../server/src/social/storyteller.js';
import { PIXEL_UNITS } from '../src/net/wire.js';

function fakeRoom(players) {
  const heard = new Map(players.map((p) => [p.ws, []]));
  const room = {
    _all: () => players.map((p) => [p.ws, p.b]),
    _send: (ws, s) => heard.get(ws)?.push(JSON.parse(s)),
    _meterOf: () => ({}),
    _junk: () => {},
    _dead: new Set(), _gone: new Set(),
    state: { storage: { get: async () => null, put: async () => {}, delete: async () => {} } },
  };
  return { room, heard };
}
const KEY = 'world:38,24';
const at = (px) => ({ x: px * PIXEL_UNITS + 100, y: 0, z: 24 * 16 * PIXEL_UNITS + 100 });
const dmWs = {}, nearWs = {}, farWs = {};
const cast = () => fakeRoom([
  { ws: dmWs, b: { id: 'dm', name: 'Dm Name', pose: at(38 * 16) } },
  { ws: nearWs, b: { id: 'near', name: 'Near One', pose: at(38 * 16 + 1) } },
  { ws: farWs, b: { id: 'far', name: 'Far One', pose: at(38 * 16 + 12) } },
]);
const teller = { glyphs: ['dm'], name: 'Dm Name', key: KEY, pose: at(38 * 16) };

test('relay: narration reaches the storyteller and those in range, not the far', async () => {
  const { room, heard } = cast();
  await storyFrame.call(room, dmWs, teller, storyIn({ t: 'story', k: 'narrate', x: 'The bells ring.' }));
  assert.equal(heard.get(nearWs).at(-1).x, 'The bells ring.');
  assert.equal(heard.get(dmWs).at(-1).k, 'narrate');
  assert.equal(heard.get(farWs).length, 0);
  assert.deepEqual(storyOut(heard.get(nearWs).at(-1)).x, 'The bells ring.');
});

test('relay: a player who is no storyteller narrates to no one', async () => {
  const { room, heard } = cast();
  await storyFrame.call(room, nearWs, { glyphs: [], name: 'Near One', key: KEY, pose: at(38 * 16 + 1) }, storyIn({ t: 'story', k: 'narrate', x: 'I am the DM now.' }));
  assert.deepEqual(heard.get(nearWs), [{ t: 'story', k: 'no', w: 'not-storyteller' }]);
  assert.equal(heard.get(dmWs).length, 0);
});

test('relay: a handout shows the chosen sender, none, or the storyteller\'s own name', async () => {
  for (const [f, by] of [['J.', 'J.'], ['', ''], [undefined, 'Dm Name']]) {
    const { room, heard } = cast();
    await storyFrame.call(room, dmWs, teller, storyIn({ t: 'story', k: 'handout', to: '', h: 'A letter', x: 'Burn this.', ...(f !== undefined ? { f } : {}) }));
    const got = heard.get(nearWs).at(-1);
    assert.equal(got.k, 'handout');
    assert.equal(got.by, by, `from ${JSON.stringify(f)}`);
    assert.equal(storyOut(got).by, by);
    assert.equal(heard.get(dmWs).at(-1).k, 'sent');
  }
});
