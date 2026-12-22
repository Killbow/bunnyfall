// Regional quest files (RQ<region><n>.js): hand-placed givers, ten a region, each quest with its own mechanic.
// Their giver houses are checked against both town layouts by tools/regionQuestSites.mjs (needs ARENA2_PATH).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CONTENT } from '../src/mods/contentOff.js';
import { giverBuilding } from '../src/quests/offers.js';
import { parseBuildingAddress } from '../src/quests/buildingAddress.js';
import { questProblems } from '../src/quests/questLaw.js';
import { markKindOf, uniqueQuest } from '../src/characters/npcMarksHost.js';

const FILES = new URL('../src/quests/files/', import.meta.url);
const regional = await Promise.all(readdirSync(FILES).filter((f) => /^RQ[A-Z]{2}\d{2}\.js$/.test(f))
  .map(async (f) => ({ f, file: (await import(new URL(f, FILES).href)).default })));
const ACT = /^(?:act|go|talk|find|defeat|use|choose|survive|protect)$/;

const REGIONS = Object.freeze({ RQDF: 'quests.daggerfall', RQSE: 'quests.sentinel', RQWR: 'quests.wayrest', RQAK: 'quests.alikr',
  RQGP: 'quests.glenpoint', RQDW: 'quests.dwynnen', RQSK: 'quests.satakalaam', RQIH: 'quests.ilessan' });

test('each region has ten regional quests, switched on, each offered by a named giver in its own town', () => {
  const towns = new Set();
  for (const [prefix, sw] of Object.entries(REGIONS)) {
    const rq = regional.filter(({ file }) => file.slug.startsWith(prefix));
    assert.equal(rq.length, 10, prefix);
    for (const { f, file } of rq) {
      assert.equal(file.switch, sw, f);
      assert.equal(/** @type {any} */ (CONTENT)[file.switch], true, `${f}: its switch is on`);
      assert.deepEqual(questProblems(file), [], f);
      const at = giverBuilding(file);
      assert.ok(at, `${f}: a giver waits in a fixed building`);
      const home = file.cast[file.cast[file.pickup.who].at];
      assert.ok(home.name, `${f}: the giver's house has a name for its plaque`);
      assert.ok((file.rumours ?? []).length >= 2, `${f}: its town gossips about it`);
      assert.ok(!towns.has(at.mapId), `${f}: one regional quest a town`);
      towns.add(at.mapId);
    }
  }
  assert.equal(regional.length, Object.keys(REGIONS).length * 10, 'every regional file belongs to a listed region');
});

// Within a region every quest plays differently; a mechanic may come back in another region.
test('no two regional quests of one region rest on the same mechanic', () => {
  const seen = new Map();
  for (const { f, file } of regional) {
    const note = String(file.note ?? '');
    const m = /Mechanic: ([^.(,;]+)/.exec(note);
    assert.ok(m, `${f}: the note names its mechanic`);
    const key = `${file.slug.slice(0, 4)} ${m[1].trim().toLowerCase()}`;
    assert.ok(!seen.has(key), `${f} repeats the mechanic of ${seen.get(key)}: ${key}`);
    seen.set(key, f);
  }
});

// A place is found the Daggerfall way: a message that names it adds a "Where is" topic to town talk and gives the
// quest log, the map's diamond and the compass a site. They follow the last place named in the latest message.
test('every place a regional quest sends the player to is named, and the quest log points at it', () => {
  const wrong = [];
  for (const { f, file } of regional) {
    const cast = file.cast ?? {};
    const isPlace = (sym) => typeof cast[sym]?.place === 'string';
    const placesIn = (id) => ((file.messages?.[id] ?? []).join(' ').match(/_{1,2}[a-z0-9]+_/g) ?? [])
      .map((w) => `_${w.replace(/^_+|_$/g, '')}_`).filter(isPlace);
    const said = Object.keys(file.messages ?? {}).flatMap((id) => placesIn(id));
    let latest = null;
    for (const s of file.stages ?? []) {
      if (typeof s.id !== 'string') continue;
      for (const t of s.tasks ?? []) if (!t.head) for (const line of t.do ?? []) { const m = /^say (\d+)$/.exec(line); if (m) latest = m[1]; }
      const dest = new Set();
      for (const o of s.objectives ?? []) {
        assert.match(o.kind, ACT, `${f} ${s.id}`);
        if (o.kind === 'go') dest.add(o.ref);
        if (o.kind === 'talk' && cast[o.ref]?.at) dest.add(cast[o.ref].at);
        if (o.kind === 'find') for (const st of file.stages) for (const t of st.tasks ?? []) for (const l of t.do ?? []) { const m = new RegExp(`^place item ${o.ref} at (_\\w+_)$`).exec(l); if (m) dest.add(m[1]); }
        if (o.kind === 'choose') for (const who of Object.keys(s.talk ?? {})) if (cast[who]?.at) dest.add(cast[who].at);
      }
      if (!dest.size) continue;
      const named = latest ? placesIn(latest) : [];
      const last = named[named.length - 1] ?? null;
      // A choice between two people points at one of them; the message names both.
      if (!dest.has(last)) wrong.push(`${f} ${s.id}: wants ${[...dest].join('/')}, the log points at ${last} (message ${latest})`);
      for (const d of dest) if (!named.includes(d)) wrong.push(`${f} ${s.id}: ${d} is not named in message ${latest}`);
      for (const d of dest) if (!said.includes(d)) wrong.push(`${f}: ${d} is never named`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('every regional quest plays through to an ending', () => {
  const walk = fileURLToPath(new URL('./questWalk.mjs', import.meta.url));
  for (const { file } of regional) {
    const r = spawnSync(process.execPath, [walk, file.slug], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${file.slug}:\n${r.stdout}${r.stderr}`);
    assert.match(r.stdout, /ending: (success|failure)/, file.slug);
  }
});

test('a town\'s map id runs to ten digits in a building address', () => {
  assert.deepEqual(parseBuildingAddress('1012074126:131073'), { mapId: 1012074126, buildingKey: 131073 });
  assert.equal(parseBuildingAddress('2147483648:1'), null, 'past a 32-bit map id');
  assert.equal(parseBuildingAddress('12345678901:1'), null);
});

test('a person of a hand-written quest gets the unique "!", a translated quest\'s person the plain one', () => {
  const holder = (questName) => ({ active: true, width: 1, action: null, questBehaviour: {
    targetQuest: { questName, questComplete: false, questBreak: false, getResource: () => ({}) }, targetResource: {} } });
  assert.equal(markKindOf(holder('RQDF01'), { dict: null }), 'unique');
  assert.equal(markKindOf(holder('FERRY01'), { dict: null }), 'unique');
  assert.equal(markKindOf(holder('A0C00Y00'), { dict: null }), 'quest');
  assert.equal(uniqueQuest({ questName: 'NOSUCH01' }), false);
  assert.equal(uniqueQuest({ questName: 'RQDF01' }, () => null), false, 'a file switched off is no unique quest');
});

import { QsName } from '../src/quests/actions.js';
import { compileQuest } from '../src/quests/compile.js';

// Found in the browser: Maud's first message read "Nets hang from every beam of The Hawkhart Residence", the house's
// drawn name, while its door said "The Net-Mender's House".
test('a named building place goes by its name in the quest\'s own words', async () => {
  const file = (await import(new URL('RQDF01.js', FILES).href)).default;
  assert.ok(compileQuest(file).some((l) => l.trim() === 'name place _home_ The Net-Mender\'s House'));
  const home = { isPlace: true, siteDetails: { buildingName: 'The Hawkhart Residence' } };
  const quest = { questName: 'RQDF01', getPlace: (s) => (s.name === 'home' || s.original === '_home_' ? home : null), getPerson: () => null };
  const a = new QsName(null).createNew('\tname place _home_ The Net-Mender\'s House', quest);
  assert.ok(a);
  a.update(null);
  assert.equal(home.siteDetails.buildingName, 'The Net-Mender\'s House');
});

import { createNpcMarks } from '../src/characters/npcMarksHost.js';

// Found in the browser: marks were drawn only over Morrowind bodies, so Maud Carrow, stood as a classic billboard,
// had no mark at all.
test('a unique quest\'s billboard person wears the mark over the picture\'s top; a plain quest\'s does not', () => {
  const pass = { draw() { this.drawn = 1; }, drawn: 0, dispose() {} };
  const marks = createNpcMarks(/** @type {any} */ ({}), { build: () => pass, reduced: () => true });
  const stand = (questName) => ({ x: 1, y: 0, z: 2, width: 0.6, height: 1.8, active: true, action: null, behaviour: {
    targetQuest: { questName, questComplete: false, questBreak: false, getResource: () => ({}) }, targetResource: {} } });
  const eye = [1, 1.6, 4];
  marks.gather({ dict: null }, [], [stand('RQDF01')]);
  assert.equal(marks.draw(new Float32Array(16), new Float32Array(16), eye, { heightOf: () => 0 }, 0), true);
  const [m] = marks.shown();
  assert.equal(m.kind, 'unique');
  assert.ok(Math.abs(m.at[1] - (1.8 + 0.2)) < 1e-9, 'over the billboard\'s top');
  marks.gather({ dict: null }, [], [stand('A0C00Y00')]);
  assert.equal(marks.draw(new Float32Array(16), new Float32Array(16), eye, null, 0), false, 'the plain mark still needs a body');
  marks.dispose();
});
