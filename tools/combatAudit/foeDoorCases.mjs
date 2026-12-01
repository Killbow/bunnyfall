#!/usr/bin/env node
// R2 probe (fix plan R2.1/R2.2, 13 WP-20): the two foe damage doors run as the game runs them, on one case table.
// Diagnostic only: imports production code, changes nothing at runtime.
//
// How each door runs (both drive the host's own code, not a restatement of its arithmetic):
//  exterior  createExteriorFoes (src/characters/exteriorFoes.js) is built in node with inert stubs for the renderer,
//            audio and collider, and the pool's own `damageFoe` (in its return object) is called. Online: setNet({}).
//  dungeon   buildDungeonContext cannot be built in node (it lays out a real dungeon from ARENA2), so its door is
//            lifted from the host's source text: acorn finds `damageFoe` and the closures it calls (`_sharedFoe`,
//            `_runsFoe`, `fightN`, `handleAttackFromPlayer`, `coopHit`, `roomCoop`, and any `_foeDoor*` deps object)
//            among buildDungeonContext's top-level declarations and evaluates them in a scope where every name the
//            host imports is the real module export, the room is online and this client runs it (`_authority`,
//            `isRoomFoe`), and any other host name is an inert stub (listed on stderr). The same lift runs before and
//            after R2.2, so the text it lifts is whatever the host holds at that commit.
//
// Cases: source (melee / spell / whole / peer / round, plus foe / bypass) x target (plain / staff boss / Sifrit /
// titanheart / ward, plus traitBoss / shielded / starCircle)
// x fighters (n = 1, 4), each three writes of the same amount (a whole write takes what health is left). Spell writes
// carry cast ids (two writes of one cast, then a new cast: ENM-16's per-cast caps until R4.4); a DoT round is one cast
// per round. Since R4.4 (13 C6) a staff boss or Sifrit takes each write through its per-fighter budget
// (balance/foes.js bossBudgetTake) at the fixed clock, so the rows show the purse (3 s of the budget, then the bank).
// Math.random, performance.now and Date.now are fixed, so a run is byte-identical on an unchanged tree.
//
// guard     (R2.4) createCityGuards is built the same way and its `hurtGuard` called, on a plain and a shielded watchman.
//
// Run:  node tools/combatAudit/foeDoorCases.mjs           write docs/combat-audit/data/foe_door_cases.csv
//       node tools/combatAudit/foeDoorCases.mjs --check   recompute and compare with that file (exit 1 if it differs)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as acorn from 'acorn';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
const OUT = path.join(ROOT, 'docs/combat-audit/data/foe_door_cases.csv');
const check = process.argv.includes('--check');

// ---- determinism ---------------------------------------------------------------------------------------------
let seed = 1;
const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
Math.random = rand;
let clockMs = 1_000_000;
Object.defineProperty(globalThis.performance, 'now', { value: () => clockMs, configurable: true, writable: true });
Date.now = () => 1_700_000_000_000 + clockMs;

const mod = (p) => import(pathToFileURL(path.join(ROOT, p)).href);
const EF = await mod('src/characters/eliteFoes.js');
const SL = await mod('src/systems/sifrit/sifritLaw.js');
const PS = await mod('src/party/partyScale.js');
const CR = await mod('src/world/wild/cromwarkRoster.js');
const CW = await mod('src/world/wild/cromwarkWards.js');
const BT = await mod('src/characters/bossTraits.js');

// An inert anything: callable, constructible, every property another one; numbers read as 0.
const any = () => new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : any()),
  apply: () => any(), construct: () => any(),
});

// ---- targets -------------------------------------------------------------------------------------------------
const ORC = 7;
const baseEntity = (hp, mobileType = ORC) => ({ isPlayer: false, career: {}, stats: { strength: 50, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50 },
  skills: {}, activeEffects: [], items: [], maxHealth: hp, health: hp, level: 20, mobileType, gender: 0 });
const foeRecord = (entity, extra = {}) => ({ entity, mobileType: entity.mobileType, gender: 0, seq: 1, dead: false, tex: any(),
  ai: { feet: [0, 0, 0], isHostile: true, yaw: 0, makeEnemyHostileToAttacker() {}, makeHostileToPlayer() {} }, ...extra });

const TARGETS = {
  plain: () => ({ foe: foeRecord(baseEntity(3000)) }),
  staffBoss: () => { const e = baseEntity(300); EF.promoteStaffBoss(e, {}); return { foe: foeRecord(e) }; },
  sifrit: (n) => {
    const e = baseEntity(1, SL.SIFRIT_ID);
    EF.promoteStaffBoss(e, { hp: SL.sifritHpFor(n), sizePct: SL.SIFRIT_SIZE_PCT, name: SL.SIFRIT_NAME });
    e.sifrit = true;
    SL.guardSifritHealth(e);
    return { foe: foeRecord(e) };
  },
  titanheart: () => { const e = baseEntity(600, CR.CROMWARK_ROSTER[0].id); e.eliteFoe = true; e.titanheart = true; return { foe: foeRecord(e) }; },
  ward: () => {
    const foe = foeRecord(baseEntity(3000), { wardRole: 1, campId: 7 });
    const keeper = foeRecord(baseEntity(CW.CROMWARK_WARD_HP, CW.CROMWARK_WARDKEEPER), { wardRole: 3, campId: 7 });
    keeper.ai.feet = [5, 0, 0];
    return { foe, others: [keeper] };
  },
  // Beyond the plan's five: a trait boss (strikeTraits, bossTakeAt's ward bar, curb, thorns) and a Shield pool.
  traitBoss: () => { const e = baseEntity(1000); e.eliteFoe = true; BT.giveBossTraits(e, ['warded', 'stoneskin', 'thorned']); return { foe: foeRecord(e) }; },
  shielded: () => { const e = baseEntity(3000); e.activeEffects.push({ kind: 'shield', shieldRemaining: 300, roundsRemaining: 5 }); return { foe: foeRecord(e) }; },
  // and a foe inside a starfall circle (its ward, STAR_CIRCLE_SHARE)
  starCircle: () => ({ foe: foeRecord(baseEntity(3000), { circleWard: () => true }) }),
};

const AMOUNT = 240;
const SOURCES = {
  melee: () => [{ fromPlayer: true, kind: 'melee' }, { fromPlayer: true, kind: 'melee' }, { fromPlayer: true, kind: 'melee' }],
  spell: () => [{ fromPlayer: true, kind: 'spell', cast: 101 }, { fromPlayer: true, kind: 'spell', cast: 101 }, { fromPlayer: true, kind: 'spell', cast: 102 }],
  whole: () => [{ fromPlayer: true, kind: 'spell', whole: true, cast: 201 }, { fromPlayer: true, kind: 'spell', whole: true, cast: 202 }, { fromPlayer: true, kind: 'spell', whole: true, cast: 203 }],
  peer: () => [{ fromPlayer: true, peer: true, peerId: 'p1', kind: 'melee' }, { fromPlayer: true, peer: true, peerId: 'p1', kind: 'spell', cast: 401 }, { fromPlayer: true, peer: true, peerId: 'p1', kind: 'melee' }],
  round: () => [{ fromPlayer: true, kind: 'spell', round: true, cast: 301 }, { fromPlayer: true, kind: 'spell', round: true, cast: 302 }, { fromPlayer: true, kind: 'spell', round: true, cast: 303 }],
  // Beyond the plan's five: a blow that is not the player's (a foe's, a fall) and a SetHealth-style write (bypassShield).
  foe: () => [{ fromPlayer: false, kind: 'melee' }, { fromPlayer: false, kind: 'spell' }, { fromPlayer: false, kind: 'arrow' }],
  bypass: () => [{ fromPlayer: false, bypassShield: true }, { fromPlayer: false, bypassShield: true }, { fromPlayer: false, bypassShield: true }],
  // R4.5 (13 C10, D17): a companion's blows - its own budget (balance/foes.js allyBudgetTake, raised at level 20), the
  // target's traits, half a fighter in the target's toughness and in a boss's purse.
  ally: () => { const s = { companion: 1, entity: { team: 'PlayerAlly', level: 20, metLevel: 20 }, hurtFromFoe: () => {} }; return [{ fromPlayer: false, kind: 'melee', striker: s }, { fromPlayer: false, kind: 'melee', striker: s }, { fromPlayer: false, kind: 'arrow', striker: s }]; },
};

const player = () => ({ isPlayer: true, health: 100, maxHealth: 100, items: [], level: 20, activeEffects: [], skills: {},
  stats: { strength: 50, intelligence: 50, willpower: 50, agility: 50, endurance: 50, personality: 50, speed: 50, luck: 50 } });

// ---- exterior: the real pool -------------------------------------------------------------------------------
const { createExteriorFoes } = await mod('src/characters/exteriorFoes.js');
function exteriorDoor(says) {
  const pe = player();
  const pool = createExteriorFoes({ renderer: any(), collider: any(), fetchBytes: async () => null, getTexture: any(), uploadRecordFrame: any(),
    playerEntity: pe, audio: any(), onPlayerHurt: (n) => says.push(`player hurt ${n}`), currentMinute: () => 720, say: (l) => says.push(String(l)), rolls: rand });
  pool.setNet({});
  return { foes: pool.foes, hit: (f, amount, o) => pool.damageFoe(f, amount, null, null, o) };
}

// ---- guard: the city watch pool (cityGuards.js hurtGuard), built like the street pool ---------------------------
const { createCityGuards } = await mod('src/characters/cityGuards.js');
function guardDoor(says) {
  const pe = player();
  const pool = createCityGuards({ renderer: any(), collider: any(), fetchBytes: async () => null, getTexture: any(), uploadRecordFrame: any(),
    playerEntity: pe, audio: any(), onPlayerHurt: (n) => says.push(`player hurt ${n}`), currentMinute: () => 720, rand, say: (l) => says.push(String(l)) });
  return { foes: [], hit: (g, amount, o) => pool.hurtGuard(g, amount, null, null, o) };
}
// The watch takes only its own kinds of blow, on a watchman or a shielded one.
const GUARD_SOURCES = ['melee', 'spell', 'peer', 'round', 'foe', 'bypass'];
const GUARD_TARGETS = ['plain', 'shielded'];

// ---- dungeon: the host's closures lifted from its source ----------------------------------------------------
const DUNGEON = 'src/scenes/dungeonContext.js';
const LIFT = ['damageFoe', '_sharedFoe', '_runsFoe', 'fightN', 'handleAttackFromPlayer', 'coopHit', 'roomCoop'];
const dungeonSrc = fs.readFileSync(path.join(ROOT, DUNGEON), 'utf8');
const ast = acorn.parse(dungeonSrc, { ecmaVersion: 'latest', sourceType: 'module' });
const imports = {};
for (const node of ast.body) {
  if (node.type !== 'ImportDeclaration') continue;
  const m = await import(pathToFileURL(path.resolve(path.dirname(path.join(ROOT, DUNGEON)), node.source.value)).href);
  for (const s of node.specifiers) {
    imports[s.local.name] = s.type === 'ImportNamespaceSpecifier' ? m : s.type === 'ImportDefaultSpecifier' ? m.default : m[s.imported.name];
  }
}
const builder = ast.body.find((n) => n.type === 'ExportNamedDeclaration' && n.declaration?.id?.name === 'buildDungeonContext').declaration;
const fnText = [], constText = [];
let lifted = 0, liftedDoor = 0;
for (const st of builder.body.body) {
  const doorDeps = (name) => /^_foeDoor/.test(name);   // R2.2: the deps the host lends foeDoor.js (none before the move)
  if (st.type === 'FunctionDeclaration' && (LIFT.includes(st.id.name) || doorDeps(st.id.name))) {
    fnText.push(dungeonSrc.slice(st.start, st.end));
    if (LIFT.includes(st.id.name)) lifted++; else liftedDoor++;
  }
  if (st.type === 'VariableDeclaration' && st.declarations.some((d) => d.id.type === 'Identifier' && doorDeps(d.id.name))) { constText.push(dungeonSrc.slice(st.start, st.end)); liftedDoor++; }
}
if (lifted !== LIFT.length) throw new Error(`dungeon lift found ${lifted} of ${LIFT.length} closures`);
if (liftedDoor) console.error(`dungeon lift: ${liftedDoor} foe door deps declaration(s)`);
// eslint-disable-next-line no-new-func
const liftDungeon = new Function('scope', `with (scope) { return (function () {\n${fnText.join('\n')}\n${constText.join('\n')}\nreturn { damageFoe };\n})(); }`);
const autoStubbed = new Set();
function dungeonDoor(says) {
  const pe = player();
  const foes = [];
  const host = {
    foes, playerEntity: pe, opts: {}, foeDeps: null, _authority: true, _ecvT: 0, lastPlayerFeet: null, _locationKey: 'probe', _arenaQ: 0,
    hudText: { add: (l) => says.push(String(l)) }, hurtPlayer: (n) => says.push(`player hurt ${n}`),
    isRoomFoe: () => true, ownRides: () => false, onlineRoom: () => true, isPuppetFoe: () => false, peerCandidate: () => null,
    audio: any(), hitEffects: any(), playerWeapon: null, portals: any(),
  };
  const scope = new Proxy(host, {
    has: (t, k) => typeof k === 'string' && (k in t || k in imports || !(k in globalThis)),
    get: (t, k) => {
      if (typeof k !== 'string') return undefined;
      if (k in t) return t[k];
      if (k in imports) return imports[k];
      autoStubbed.add(k);
      return () => undefined;
    },
    set: (t, k, v) => { t[k] = v; return true; },
  });
  const { damageFoe } = liftDungeon(scope);
  return { foes, hit: (f, amount, o) => damageFoe(f, amount, null, null, o) };
}

// ---- run ----------------------------------------------------------------------------------------------------
const rows = ['mode,source,target,n,write,amount,health,lost,dead,said'];
const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
for (const mode of ['exterior', 'dungeon', 'guard']) {
  for (const source of Object.keys(SOURCES)) {
    if (mode === 'guard' && !GUARD_SOURCES.includes(source)) continue;
    for (const target of Object.keys(TARGETS)) {
      if (mode === 'guard' && !GUARD_TARGETS.includes(target)) continue;
      for (const n of [1, 4]) {
        seed = 1; clockMs = 1_000_000;
        PS._resetPartyScaleForTests?.();
        const says = [];
        const door = mode === 'exterior' ? exteriorDoor(says) : mode === 'guard' ? guardDoor(says) : dungeonDoor(says);
        const { foe, others = [] } = TARGETS[target](n);
        door.foes.push(foe, ...others);
        // Each host counts fighters on its own clock: the street pool on `_now()` (Date.now offline), the dungeon on performance.now().
        for (let i = 2; i <= n; i++) PS.noteFighter(foe, `p${i - 1}`, mode === 'exterior' ? Date.now() : performance.now());
        let write = 0;
        for (const o of SOURCES[source]()) {
          write++;
          clockMs += 400;
          says.length = 0;
          const before = foe.entity.health;
          const amount = o.whole ? Math.max(0, before) : AMOUNT;
          door.hit(foe, amount, o);
          rows.push([mode, source, target, n, write, amount, foe.entity.health, before - foe.entity.health, foe.dead ? 1 : 0, q(says.join(' | '))].join(','));
        }
      }
    }
  }
}
const csv = rows.join('\n') + '\n';
if (autoStubbed.size) console.error(`dungeon lift: inert host names ${[...autoStubbed].sort().join(', ')}`);

const cases = (rows.length - 1) / 3;
const lostBy = new Map();
for (const r of rows.slice(1)) {
  const [mode, source, target, n, , , , lost] = r.split(',');
  const k = `${source},${target},${n}`;
  const v = lostBy.get(k) ?? {};
  v[mode] = (v[mode] ?? 0) + Number(lost);
  lostBy.set(k, v);
}
console.log(`foe door cases: ${cases} cases x 3 writes (exterior and guard: built pools; dungeon: lifted ${lifted} closures)`);
console.log('source  target      n  exterior lost  dungeon lost  guard lost');
for (const [k, v] of lostBy) {
  const [source, target, n] = k.split(',');
  console.log(`${source.padEnd(7)} ${target.padEnd(11)} ${n}  ${String(v.exterior).padStart(13)}  ${String(v.dungeon).padStart(12)}  ${String(v.guard ?? '-').padStart(10)}`);
}

// R2.3: balanceConfig.js copies two Cromwark shares the code writes inline; hold the table to the code.
let tableOff = 0;
try {
  const { BALANCE } = await mod('src/combat/balance/balanceConfig.js');
  const ward = CW.cromwarkWardDamage(1000) === Math.max(1, Math.round(1000 * BALANCE.CROMWARK_WARD_SHARE));
  const titan = CR.cromwarkTitanDamage({ maxHealth: 1000 }, 1e9) === Math.max(1, Math.ceil(1000 * BALANCE.CROMWARK_TITAN_HIT_SHARE));
  console.log(`balanceConfig: enforce offence ${BALANCE.enforce.offence} defence ${BALANCE.enforce.defence}, Cromwark ward share ${ward ? 'matches' : 'DIFFERS'}, titan share ${titan ? 'matches' : 'DIFFERS'}`);
  // R3 switched the offence side on, R4 the defence side (player guard floor, armour curve, glance); the door shares
  // this probe holds stay held to the code by foe_door_cases.csv.
  if (!ward || !titan || BALANCE.enforce.offence !== true || BALANCE.enforce.defence !== true) tableOff = 1;
} catch (e) { if (e?.code !== 'ERR_MODULE_NOT_FOUND') throw e; }

if (check) {
  if (tableOff) { console.log('balanceConfig.js disagrees with the code'); process.exit(1); }
  const was = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
  if (was !== csv) {
    const a = was.split('\n'), b = csv.split('\n');
    const diff = b.map((l, i) => (l !== a[i] ? `  - ${a[i] ?? '(none)'}\n  + ${l}` : null)).filter(Boolean);
    console.log(`\nfoe_door_cases.csv DIFFERS (${diff.length} lines):\n${diff.slice(0, 20).join('\n')}`);
    process.exit(1);
  }
  console.log('\nfoe_door_cases.csv: identical');
} else {
  fs.writeFileSync(OUT, csv);
  console.log(`\nwrote ${path.relative(ROOT, OUT)}`);
}
