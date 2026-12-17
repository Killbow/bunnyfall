// E5 (FOES-08, D-7 a): raid species and leader by the raid runner's encounter level. The Orc Warlord (a level-16
// monster row, an elite leader at five times its health) joins and leads orc raids only from RAID_WARLORD_LEVEL;
// below it the Orc Sergeant takes its place. The same roll is drawn at every level, so every machine's random
// sequence stays in step. Through the real raid runner (raidFrame) on a stand-in host.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setModSetting } from '../src/mods/modSettings.js';
import * as R from '../src/worldEvents/raidingParties.js';
import { raidLeaderOf, raidLeaderName, RAID_WARLORD_LEVEL, RAID_LEADER_KINDS, ORC_SERGEANT } from '../src/worldEvents/raidKinds.js';
import { MOBILE_TYPES } from '../src/characters/mobileTypes.js';

const WARLORD = MOBILE_TYPES.OrcWarlord;

test('chooseRaider: no Warlord below its level, the same roll drawn at every level', () => {
  for (const type of [0, 1, 2]) {
    for (let level = 1; level <= 30; level++) {
      for (let r = 0; r < 100; r++) {
        let draws = 0;
        const roll = () => { draws++; return (r + 0.5) / 100; };
        const at = R.chooseRaider(type, roll, level), top = R.chooseRaider(type, () => (r + 0.5) / 100, 99);
        assert.equal(draws, 1, 'one roll, whatever the level');
        if (type === 2 && level < RAID_WARLORD_LEVEL) assert.notEqual(at, WARLORD, `level ${level}, roll ${r}`);
        else assert.equal(at, top, 'at its level the old choice stands');
        if (top !== WARLORD) assert.equal(at, top, 'only the Warlord is replaced');
      }
    }
  }
  assert.equal(R.chooseRaider(2, () => 0.99, RAID_WARLORD_LEVEL - 1), MOBILE_TYPES.OrcSergeant);
  assert.equal(R.chooseRaider(2, () => 0.99, RAID_WARLORD_LEVEL), WARLORD);
  assert.equal(R.chooseRaider(2, () => 0.99), MOBILE_TYPES.OrcSergeant, 'no level given reads as level 1');
});

test('the leader by level, and its name in the call', () => {
  assert.equal(raidLeaderOf(2, 3), ORC_SERGEANT);
  assert.equal(raidLeaderOf(2, RAID_WARLORD_LEVEL - 1), ORC_SERGEANT);
  assert.equal(raidLeaderOf(2, RAID_WARLORD_LEVEL), RAID_LEADER_KINDS[2]);
  assert.equal(raidLeaderOf(2), ORC_SERGEANT, 'unknown level: the safe leader');
  for (const level of [1, 30]) { assert.equal(raidLeaderOf(0, level), 145); assert.equal(raidLeaderOf(1, level), 139); }
  assert.equal(raidLeaderName(2, 3), 'Orc War-Sergeant');
  assert.equal(raidLeaderName(2, 20), 'Orc Warlord');
});

// The real runner: one orc raid on this town, today; `kind` pins its objective, `killed` its kills so far.
async function run({ level, kind, killed = 0, frames = 300 }) {
  setModSetting(R.RAIDING_PARTIES_VENDOR, 'Enabled', true);
  const now = 3 * 1440 + 600;
  R.restoreRaidSaveData({ lastSelectedDay: 3, raids: [{ regionIndex: 0, locationIndex: 0, startDay: 3, locationName: 'Testford', type: 2, startMinute: now - 10, endMinute: now + 100, killed, attackAmount: 20, px: 1, py: 1 }] });
  R.raidState().raids[0].kind = kind;
  const stood = [], said = [];
  R.setRaidingPartiesHost({
    now: () => now, regionIndex: () => 0, regionName: () => 'Region', townHere: () => ({ regionIndex: 0, locationIndex: 0 }), playerPixel: () => ({ x: 1, y: 1 }),
    random: () => 0.99, encounterLevel: () => level, defendersAllowed: () => false, say: (l) => said.push(l), sites: () => ({ way: () => [[0, 0, 0], [10, 0, 0]] }),
    standRaider: (mt) => { stood.push(mt); return Promise.resolve(null); },
  });
  for (let i = 0; i < frames; i++) { R.raidFrame(0.5); await new Promise((r) => setImmediate(r)); }
  R.setRaidingPartiesHost(null);
  return { stood, said };
}

test('a level-3 raid stands no Warlord, raider or leader; a level-20 raid does', async () => {
  const low = await run({ level: 3, kind: 'classic' });
  assert.ok(low.stood.length > 20, `raiders stood (${low.stood.length})`);
  assert.equal(low.stood.includes(WARLORD), false, 'every 0.99 roll a Sergeant at level 3');
  const high = await run({ level: 20, kind: 'classic' });
  assert.ok(high.stood.includes(WARLORD), 'the Warlord at level 20');
  const lead = await run({ level: 3, kind: 'waves', killed: 19 });
  assert.ok(lead.stood.length > 0 && lead.stood.every((m) => m === ORC_SERGEANT), `the level-3 leader: ${[...new Set(lead.stood)]}`);
  const lead20 = await run({ level: 20, kind: 'waves', killed: 19 });
  assert.ok(lead20.stood.includes(WARLORD), 'the level-20 leader');
  const blind = await run({ level: undefined, kind: 'classic' });
  assert.ok(blind.stood.length > 20 && !blind.stood.includes(WARLORD), 'a host that gives no level stands no Warlord');
});
