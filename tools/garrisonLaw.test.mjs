import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import {
  TROOPS, TROOP_ROLES, marchMix, patrolMix, marchPushPx, marchLoss, marchSaved, patrolReachPx, patrolSlowPx, garrisonDay,
  PATROL_REACH_MAX, PATROL_SLOW_MAX, troopsOf,
} from '../src/net/garrisonLaw.js';
import { BLIGHT_PUSH_PX, BLIGHT_GROW_PX_DAY, BLIGHT_GROW_MIN_PX_DAY, blightGrown, blightEdge, BLIGHT_SECTORS } from '../src/net/blightLaw.js';
import { PLANT_GROUP_TEMPLATES } from '../src/net/professionLaw.js';
import { garrisonsRead } from '../server-account/src/garrisons.js';
import { blightRead, blightSlows } from '../server-account/src/blight.js';
import { garrisonWatches } from '../src/justice/garrisonBook.js';
import { garrisonOrdersText } from '../src/ui/socialPanel.js';

const orders = (routes = {}, march = 0) => ({ routes: { palace: 0, gate: 0, temple: 0, streets: 0, ...routes }, march });
const full = { food: 999, ingots: 999, planks: 999, herbs: 999 };

test('every troop type has a role, and no two types do the same thing', () => {
  const shapes = TROOPS.map((t) => JSON.stringify(TROOP_ROLES[t.key]));
  assert.equal(new Set(shapes).size, TROOPS.length);
});

test('an all-spear garrison keeps the numbers from before roles', () => {
  for (const n of [0, 1, 5, 10, 12, 30, 60]) {
    const before = n > 0 ? BLIGHT_PUSH_PX * Math.min(3, n / 10) : 0;
    assert.equal(marchPushPx(marchMix({ spear: n }, n)), before);
    assert.equal(marchPushPx(n), before, 'a bare count reads as spearmen');
    assert.equal(marchLoss(marchMix({ spear: n }, n)), n > 0 ? Math.max(1, Math.ceil(n / 10)) : 0);
    assert.equal(marchLoss(n), n > 0 ? Math.max(1, Math.ceil(n / 10)) : 0);
  }
  const d = garrisonDay({ spear: 12 }, full, 10);
  assert.equal(d.lost, 1);
  assert.equal(d.troops.spear, 11);
  assert.equal(d.pushPx, 4);
});

test('knights push twice as hard as spearmen, up to the same cap', () => {
  assert.equal(marchPushPx(marchMix({ knight: 5 }, 5)), marchPushPx(marchMix({ spear: 10 }, 10)));
  assert.equal(marchPushPx(marchMix({ knight: 15 }, 15)), BLIGHT_PUSH_PX * 3);
  assert.equal(marchPushPx(marchMix({ knight: 60 }, 60)), BLIGHT_PUSH_PX * 3);
});

test('healers save losses at the front and push nothing', () => {
  // Knight (1200) and healer (1000), the closest prices, do different things at the front.
  const knights = marchMix({ knight: 4 }, 4), healers = marchMix({ healer: 4 }, 4);
  assert.ok(marchPushPx(knights) > 0);
  assert.equal(marchPushPx(healers), 0);
  assert.equal(marchLoss(knights), 1);
  assert.equal(marchLoss(healers), 0);
  const mixed = marchMix({ spear: 18, healer: 2 }, 20);
  assert.equal(marchSaved(mixed), 2);
  assert.equal(marchLoss(mixed), 0);
  const d = garrisonDay({ spear: 18, healer: 2 }, full, 20);
  assert.equal(d.lost, 0);
  assert.equal(d.saved, 2);
  assert.equal(d.troops.spear, 18);
  // Losses never go below none, and the dead come from the march, spearmen first.
  assert.equal(marchLoss(marchMix({ healer: 9, spear: 1 }, 10)), 0);
  const e = garrisonDay({ spear: 1, knight: 29 }, full, 30);
  assert.equal(e.lost, 3);
  assert.deepEqual([e.troops.spear, e.troops.knight], [0, 27]);
});

test('the march takes fighters first; the patrol takes crossbows and battlemages first', () => {
  const t = { spear: 4, xbow: 3, knight: 2, mage: 2, healer: 1 };
  assert.deepEqual(marchMix(t, 7), troopsOf({ knight: 2, spear: 4, healer: 1 }));
  assert.deepEqual(patrolMix(t, orders({ gate: 4 }, 7)), troopsOf({ xbow: 3, mage: 1 }));
  assert.deepEqual(patrolMix(t, orders({ gate: 2, palace: 4 }, 0)), troopsOf({ xbow: 3, mage: 2, spear: 1 }));
});

test('crossbowmen on patrol give reach; spearmen at the same task give none', () => {
  // Spearman (300) and crossbowman (450): the same patrol order, a different effect.
  assert.equal(patrolReachPx({ spear: 4 }, orders({ gate: 4 })), 0);
  assert.equal(patrolReachPx({ xbow: 4 }, orders({ gate: 4 })), 4);
  assert.equal(patrolReachPx({ xbow: 12 }, orders({ gate: 12 })), PATROL_REACH_MAX);
  assert.equal(patrolReachPx({ xbow: 4 }, orders({}, 4)), 0, 'at the front they reach nothing');
});

test('battlemages on patrol slow the blight in their sector, never below the floor', () => {
  assert.equal(patrolSlowPx({ mage: 3 }, orders({ temple: 3 })), 0.3);
  assert.equal(patrolSlowPx({ mage: 20 }, orders({ temple: 20 })), PATROL_SLOW_MAX);
  const slow = new Array(BLIGHT_SECTORS).fill(0);
  slow[5] = 0.3; slow[6] = 5;
  const g = blightGrown(new Array(BLIGHT_SECTORS).fill(10), 2, slow);
  assert.equal(g[0], 10 + 2 * BLIGHT_GROW_PX_DAY);
  assert.equal(g[5], 10 + 2 * (BLIGHT_GROW_PX_DAY - 0.3));
  assert.equal(g[6], 10 + 2 * BLIGHT_GROW_MIN_PX_DAY);
});

test('a watch ring holds the blight at the edge of the town ring', () => {
  const centre = { x: 0, y: 0 }, zone = new Array(BLIGHT_SECTORS).fill(0), extras = new Array(BLIGHT_SECTORS).fill(40);
  const watches = garrisonWatches([{ mapId: 1, reach: 6 }, { mapId: 2, reach: 0 }], (id) => (id === 1 ? { px: 29.5, py: 0 } : { px: 0, py: 30 }));
  assert.equal(watches.length, 1);
  const bare = blightEdge(centre, zone, extras, []);
  const held = blightEdge(centre, zone, extras, watches.map((w) => ({ ...w, strength: 200_000 })));
  assert.equal(bare[0].r, 40);
  // Sector 0's ray meets the 6 px ring round the town's centre (30, 0.5) at t - half; the blight stops there.
  const a = (0.5 / BLIGHT_SECTORS) * Math.PI * 2, t = 30 * Math.cos(a) + 0.5 * Math.sin(a), half = Math.sqrt(36 - (30 * 30 + 0.25 - t * t));
  assert.ok(held[0].held);
  assert.ok(Math.abs(held[0].r - (t - half)) < 1e-9);
});

test('the Orders panel says what the orders will do', () => {
  const s = garrisonOrdersText({ xbow: 3, knight: 5, mage: 2 }, orders({ gate: 5 }, 5));
  assert.match(s, /pushes the blight 4 px/);
  assert.match(s, /ring of 3 px/);
  assert.match(s, /slow the blight by 0.2 px/);
});

const herb = `p1:${PLANT_GROUP_TEMPLATES.p1[0]}`;
function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE garrisons (owner TEXT PRIMARY KEY, map_id INTEGER NOT NULL, region INTEGER NOT NULL, day INTEGER NOT NULL,
      troops TEXT NOT NULL, orders TEXT NOT NULL, sector INTEGER, report TEXT);
    CREATE TABLE rodney_blight (id INTEGER PRIMARY KEY CHECK (id = 1), day INTEGER NOT NULL, extras TEXT NOT NULL);
    CREATE TABLE guild_prof_stores (guild_id TEXT, material TEXT, qty INTEGER, moved_by TEXT, moved_at INTEGER);
    CREATE TABLE city_charter_members (map_id INTEGER, guild_id TEXT);
    CREATE TABLE homes (guild_id TEXT, map_id INTEGER, region INTEGER);
    CREATE TABLE guilds (id TEXT PRIMARY KEY, tag TEXT, heraldry TEXT);
    CREATE TABLE city_charters (map_id INTEGER, name TEXT, founded_by TEXT);
    INSERT INTO guilds VALUES ('g1', 'ONE', NULL);
    INSERT INTO homes VALUES ('g1', 77, 17);
    INSERT INTO guild_prof_stores VALUES ('g1', 'food:apple', 500, 'x', 0), ('g1', 'ingot:iron', 500, 'x', 0),
      ('g1', 'plank:oak', 500, 'x', 0), ('g1', '${herb}', 500, 'x', 0);`);
  const stmt = (text, args = []) => ({
    text, args,
    bind: (...a) => stmt(text, a),
    first: async () => sql.prepare(text).get(...args) ?? null,
    all: async () => ({ results: sql.prepare(text).all(...args) }),
    run: async () => ({ meta: { changes: Number(sql.prepare(text).run(...args).changes) } }),
  });
  const db = {
    prepare: stmt,
    async batch(list) {
      sql.exec('BEGIN');
      try {
        const out = list.map((s) => (/^\s*SELECT/i.test(s.text) ? { results: sql.prepare(s.text).all(...s.args) } : (sql.prepare(s.text).run(...s.args), { results: [] })));
        sql.exec('COMMIT');
        return out;
      } catch (e) { sql.exec('ROLLBACK'); throw e; }
    },
  };
  return { sql, db };
}

test('the reckoning runs each day through the roles and reports them', async () => {
  const f = fixture();
  const day0 = 20_000, nowS = (day0 + 3) * 86_400 + 60;
  const extras = new Array(BLIGHT_SECTORS).fill(30);
  f.sql.prepare('INSERT INTO rodney_blight VALUES (1, ?, ?)').run(day0 + 3, JSON.stringify(extras));
  const troops = { knight: 5, healer: 1, xbow: 4, mage: 2 };
  f.sql.prepare('INSERT INTO garrisons VALUES (?, 77, 17, ?, ?, ?, 9, NULL)').run('g:g1', day0, JSON.stringify(troops), JSON.stringify(orders({ gate: 6 }, 6)));
  const r = await garrisonsRead({ db: f.db, nowS }, { id: 'x' });
  assert.equal(r.all.length, 1);
  assert.equal(r.all[0].reach, 4, 'the four crossbowmen patrol');
  const row = f.sql.prepare("SELECT * FROM garrisons WHERE owner = 'g:g1'").get();
  const rep = JSON.parse(row.report);
  assert.equal(rep.days, 3);
  // Five knights and a healer: a push of 4 px a day, the healer saves the one loss each day.
  assert.equal(rep.pushed, 12);
  assert.equal(rep.lost, 0);
  assert.equal(rep.saved, 3);
  assert.equal(rep.reach, 4);
  assert.equal(rep.slow, 0.2);
  assert.deepEqual(JSON.parse(row.troops), troopsOf(troops));
  const b = JSON.parse(f.sql.prepare('SELECT extras FROM rodney_blight').get().extras);
  assert.equal(b[9], 30 - 12);
  // The battlemages slow sector 9's growth on the next day.
  const slows = await blightSlows(f.db);
  assert.equal(slows[9], 0.2);
  const next = await blightRead({ db: f.db, nowS: nowS + 86_400 });
  assert.ok(Math.abs(next.extras[9] - (18 + BLIGHT_GROW_PX_DAY - 0.2)) < 1e-9);
  assert.equal(next.extras[0], 30 + BLIGHT_GROW_PX_DAY);
  f.sql.close();
});
