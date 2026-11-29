import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parse } from 'acorn';

import { createOceanHolesWorld } from '../src/underwater/oceanHolesWorld.js';
import { createCsaRuntimeWorld } from '../src/systems/naval/csaRuntimeWorld.js';
import { createQuestSessionWorld } from '../src/systems/quest/questSessionWorld.js';
import { createOnlineSessionWorld } from '../src/net/onlineSessionWorld.js';
import { playerEntity } from '../src/characters/playerEntity.js';
import { modSetting, setModSetting } from '../src/mods/modSettings.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('createOceanHolesWorld: wires fallback state, rubble cleanup, and async enemy spawn handles', async () => {
  const prevDw = modSetting('iliac-puddle-no-more', 'Enabled');
  setModSetting('iliac-puddle-no-more', 'Enabled', false);
  try {
    const removed = [];
    let spawnResolver = null;
    const shared = {
      _etherTemplates: [],
      blocks: {},
      built: new Map(),
      collider: { addMesh() {}, removeBucket() {} },
      etherSea: false,
      getTexture: async () => null,
      locationIndex: new Map(),
      maps: { getClimateIndex: () => 0, regionCount: 0 },
      ohTeleportToWorld: async () => true,
      renderer: { prepareTerrainClip() {} },
      woodsBytes: new Uint8Array(0),
      player: { pos: [10, 2, 20], feetAt: () => [10, 2, 20] },
      walkMode: true,
      exteriorFoes: {
        deepPuppetsNear: () => 0,
        removeFoe: (f) => removed.push(f),
        spawnFoe: (type, pos) => new Promise((resolve) => {
          spawnResolver = (foe) => resolve(foe ? { ...foe, type, pos } : null);
        }),
      },
    };

    const out = createOceanHolesWorld(shared);
    assert.equal(out.dwRender, null);
    assert.equal(out.deepWaters, null);
    assert.equal(shared.oceanHoles, null);
    assert.equal(shared.ohAbyss, null);
    assert.equal(shared._ohTime, 0);
    assert.equal(shared._ohGpsName, null);
    assert.equal(shared._dwOverlayUp(), false);

    const fakeEntry = { px: 12, py: 34 };
    const customRubble = { entry: fakeEntry, gone: false, h: null };
    out._dwRubble.set(fakeEntry, [customRubble]);
    out.dwFreeRubble(customRubble);
    assert.equal(customRubble.gone, true);
    assert.equal(out._dwRubble.has(fakeEntry), false);

    let failedCount = 0;
    const handle = out.dwStandFoe({ pos: [4, 5, 6], type: 7 }, () => { failedCount++; });
    assert.equal(handle.destroyed(), false);
    assert.deepEqual(handle.position(), [4, 5, 6]);

    let madeHostileArgs = null;
    const spawnedFoe = {
      dead: false,
      idleH: 2,
      ai: {
        feet: [4, 5, 6],
        makeEnemyHostileToAttacker(target, at) { madeHostileArgs = [target, at]; },
      },
    };
    spawnResolver(spawnedFoe);
    await Promise.resolve();
    assert.equal(failedCount, 0);
    assert.ok(Array.isArray(madeHostileArgs));
    assert.deepEqual(madeHostileArgs[1], [10, 2, 20]);

    handle.destroy();
    assert.equal(handle.destroyed(), true);
    assert.equal(removed.length, 1);

    const early = out.dwStandFoe({ pos: [1, 2, 3], type: 8 });
    early.destroy();
    spawnResolver({ dead: false, idleH: 1.8, ai: { feet: [1, 2, 3] } });
    await Promise.resolve();
    assert.equal(removed.length, 2);
  } finally {
    setModSetting('iliac-puddle-no-more', 'Enabled', prevDw);
  }
});

test('createCsaRuntimeWorld: raycasts terrain and enemies, tracks peer visibility, and builds harbor book', () => {
  const prevListeners = globalThis.addEventListener;
  globalThis.addEventListener = () => {};
  try {
    const built = new Map();
    built.set('100,200', { px: 100, py: 200, deepWaters: null });
    const shared = {
      _sceneCache: () => new Map(),
      bootLoadPick: false,
      built,
      cam: { pos: [0, 2, 0], yaw: 0, pitch: 0 },
      canvas: { width: 800, height: 600, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) },
      collider: { raycastHit: () => null, hullSweepAll: () => [] },
      csa: { peerBoats: [], offsetAll: () => {}, models: new Map() },
      csaOn: () => false,
      deepWaters: null,
      dwPlayer: null,
      dwPlayerObjectPosition: () => [0, 1, 0],
      etherPlaceAt: () => null,
      etherSea: false,
      gamePaused: () => false,
      getTexture: async () => null,
      hcc: { parkedDoor: () => null },
      hccOn: () => false,
      hccRuntime: { view: () => ({ state: null }) },
      mapDict: null,
      maps: { getLocation: () => null, getRegion: () => null },
      minuteNow: () => 720,
      palette: {},
      player: { pos: [0, 0, 0], height: 1.8, grounded: false, groundKey: null, pinFeet() {}, spawn() {} },
      playerTicker: { subscribe() {} },
      renderer: {},
      setTransportModeHere: () => {},
      shipPermanentScenes: () => {},
      state: {
        current: { x: 100, y: 200 },
        compensation: [0, 0, 0],
        pixelTranslation: (_x, _y, out = [0, 0, 0]) => { out[0] = 0; out[1] = 0; out[2] = 0; return out; },
        worldCoords: (p) => ({ x: p[0], z: p[2] }),
        localFromWorld: (x, z) => [x, z],
      },
      surfaceAt: (_x, _z) => 0,
      townTalk: { say() {}, showOverlay: () => {}, font: null },
      travelViewAllowed: () => ({ ok: false }),
      tvSeaY: () => 0,
      _hiddenPeers: new Set(['peer-hidden']),
      _veils: new Map([['peer-veiled', 'shroud']]),
      gateCrowd: { shows: (id) => id !== 'peer-crowded' },
      online: { id: 'self-1' },
      modes: { mode: 'exterior', insideFoes: () => [] },
      csaModeCollider: () => shared.collider,
      csaColliderBoats: () => [],
      csaBoatUnderMe: () => null,
      csaColliderMesh: () => null,
      csaPixelAt: () => built.get('100,200'),
      csaTerrainOf: () => ({ position: [0, 0, 0], tileMap: new Uint8Array(128 * 128).fill(4) }),
      csaIsPortTown: () => false,
      playerTravelPixel: () => ({ x: 100, y: 200 }),
      exteriorFoes: {
        foes: [{ dead: false, ai: { feet: [0, 0, 5], height: 2 } }],
      },
      cityGuards: { guards: [] },
    };

    const out = createCsaRuntimeWorld(shared);
    assert.equal(out.csaRuntime, null);
    assert.equal(out.csaRender, null);
    assert.ok(out.harbourBook);
    assert.equal(shared._csaDt, 0);
    assert.deepEqual(shared._csaAxes, { h: 0, v: 0 });

    // Raycast straight into the standing enemy at z = 5 above ground y = 0.
    const enemyHit = out.csaRaycast([0, 1, 0], [0, 0, 1], 10);
    assert.ok(enemyHit);
    assert.equal(enemyHit.name, 'DaggerfallEnemy');
    assert.ok(enemyHit.distance > 4 && enemyHit.distance < 6);

    // Downward raycast hits DaggerfallTerrain at y = 0.
    const groundHit = out.csaRaycast([2, 3, 2], [0, -1, 0], 10);
    assert.ok(groundHit);
    assert.equal(groundHit.name, 'DaggerfallTerrain');
    assert.ok(Math.abs(groundHit.distance - 3) < 0.01);

    // Non-water tile returns false for navalIsWater.
    assert.equal(out.navalIsWater(0, 0, 0), false);
  } finally {
    globalThis.addEventListener = prevListeners;
  }
});

test('createQuestSessionWorld: wires questWorld, rumorMill, topicTree, npcSession, and talkEngineRef', () => {
  const prevRumorMill = playerEntity.rumorMill;
  try {
    let respawnCalls = 0;
    const fakeQuests = new Map([
      [1, { uid: 1, questTombstoned: false }],
      [2, { uid: 2, questTombstoned: true }],
    ]);
    const shared = {
      _musicInLocationRect: () => true,
      _questRegionIndex: () => 17,
      _respawnAtSite: async () => { respawnCalls++; },
      arenaCityPixel: () => false,
      arenaCityStage: { centre: () => [0, 0, 0] },
      blocks: { getBlockByName: (n) => ({ name: n }) },
      built: new Map(),
      cam: { yaw: 0 },
      collider: {},
      etherSea: false,
      exteriorFoePool: () => [],
      exteriorFoes: { foes: [], spawnFoe: async () => null },
      homeLayoutsOnline: false,
      locationIndex: new Map(),
      maps: {
        getLocation: () => null,
        getLocationByName: (_r, l) => (l === 'Daggerfall' ? { loaded: true, name: 'Daggerfall', regionName: 'Daggerfall', mapTableData: { mapId: 10 } } : null),
        getClimateIndex: () => 223,
        getRegion: () => ({ name: 'Daggerfall' }),
      },
      NAVAL_DECK_BODY_R: 0.5,
      navalDeckBody: () => {},
      onlineHomes: null,
      params: new URLSearchParams(),
      pipeline: { flatCaption: () => 'caption' },
      player: { pos: [0, 0, 0] },
      playerTicker: { classicMinutes: 1000 },
      playerTravelOrigin: () => ({ x: 207, y: 213 }),
      playerTravelPixel: () => ({ x: 207, y: 213 }),
      questBuildingSource: 'quest',
      questSiteMovedHere: () => false,
      rumorHere: () => ({ px: 207, py: 213, region: 17 }),
      talkBuildingCompassDirection: () => 'north',
      townTalk: {
        nameOpts: () => ({}),
        buildingDirectory: [{ buildingType: 15, name: 'The Rusty Ogre' }],
        factionDict: new Map(),
        randomText: () => 'hello',
        variantTokens: () => [],
        lines: () => ['rumor line'],
        directory: [],
        recordTokens: () => [],
        toneIndex: () => 0,
        computeTier: () => 0,
      },
      undiscoverBuildingHere: () => {},
      walkMode: true,
      weatherOverride: 'Sunny',
      _questLoc: () => ({ name: 'Daggerfall', regionIndex: 17, locationIndex: 3, mapTableData: { mapId: 10, locationType: 0 } }),
      _questStore: () => ({ dict: new Map() }),
      _regionFaction: () => ({ id: 42, vam: 150 }),
      _respawning: false,
      modes: { mode: 'interior', interiorBuilding: { buildingKey: 7, buildingType: 15, factionId: 0, nameSeed: 1, name: 'Inn' } },
      questBridge: {
        machine: {
          quests: fakeQuests,
          getQuest: (id) => fakeQuests.get(id) ?? null,
          macroContext: () => ({ hooks: null }),
          isNPCDataEqual: () => false,
          isLastNPCClickedAnActiveQuestor: () => false,
        },
        notebook: { addNote() {}, addNoteTokens() {} },
      },
      talkEngineRef: null,
    };

    const out = createQuestSessionWorld(shared);
    assert.deepEqual(out.activeQuestIds(), [1]);
    assert.equal(out.questWorld.currentRegionName(), 'Daggerfall');
    assert.equal(out.questWorld.currentWeatherKey(), 'Sunny');
    assert.deepEqual(out.questWorld.playerInside(), {
      building: { buildingKey: 7, buildingType: 15, factionId: 0, name: 'Inn' },
    });
    assert.equal(shared.talkEngineRef?.session, out.npcSession);
    assert.ok(shared.talkEngineRef?.pipeline);
    assert.equal(shared.talkEngineRef?.tree, out.topicTree);
    assert.equal(shared.talkEngineRef?.mill, out.rumorMill);

    const started = out.questWorld.respawnPlayerAtSite({ siteDetails: { regionName: 'Daggerfall', locationName: 'Daggerfall' } });
    assert.equal(started, true);
    assert.equal(respawnCalls, 1);
  } finally {
    playerEntity.rumorMill = prevRumorMill;
  }
});

test('createOnlineSessionWorld: wires cabinLink, caravanVisitLink, and grants without opening sockets', () => {
  const ownersApplied = [];
  const ridersApplied = [];
  const swept = [];
  const leftReasons = [];

  const shared = {
    _duelRings: new Map(),
    _entryHold: { held: false },
    _mateGiftGate: () => true,
    _seatDoor: null,
    _strangerCastSaid: new Map(),
    atSeat: () => false,
    bandHear: () => {},
    bardStage: { heard() {} },
    battleNowMs: () => 0,
    cam: { pos: [0, 0, 0] },
    camps: { applyOwner() {} },
    campToScene: (p) => p,
    caravanDoorOpen: ({ owner }) => owner === 'friend',
    cardAnswers: { pass: () => false },
    channelLinkRoom: (r) => r,
    chatLangFrame: () => {},
    chatRoll: () => false,
    chatRosterOf: () => [],
    chatSafety: { start: async () => {}, onSend: () => null, rosterActions: () => [], lineActions: () => [], voice: null },
    chatSend: () => true,
    chatSessionOf: () => null,
    cityGuards: { guards: [], hurtGuard() {} },
    collider: {},
    csaAboard: {
      applyRider: (id, ab) => ridersApplied.push([id, ab]),
      sweepRiders: (ids) => swept.push(['riders', ids]),
      clearRiders() {},
    },
    csaDeckWord: () => null,
    csaPeers: {
      applyOwner: (id, sa) => ownersApplied.push([id, sa]),
      sweepOwners: (ids) => swept.push(['owners', ids]),
      clearPeers() {},
    },
    csaWord: (f) => { f.sa = { b: [{ uid: 1 }] }; },
    dread: { set() {} },
    dungeonAuthority: () => false,
    exteriorFoes: { emptyFoesFrame: () => ({ k: 'cell:0:0', foes: [] }) },
    gamePaused: () => false,
    getTexture: async () => null,
    guildGone: () => {},
    hallDoor: null,
    handOverSiteFoes: () => {},
    hcc: { applyOwner() {}, clearPeers() {}, puppetSeatDrawn: () => null, applyKept() {}, replaceKept() {} },
    hccOn: () => false,
    heightAt: () => 0,
    hitSend: () => {},
    hudCtx: { togglePause() {} },
    identityMinter: async () => null,
    isStaffT: () => false,
    langOld: () => false,
    leaveBattle: () => false,
    magic: { applySpellToFoe() {}, applySpellToPlayer() {} },
    maps: { getClimateIndex: () => 223, getRegionIndexAt: () => 17 },
    motherlodeBook: null,
    noticeBook: null,
    offerRaidTowns: () => {},
    onlineHomes: null,
    onRelayVersion: () => {},
    optJoined: () => false,
    optSet: () => {},
    overworldLedgerHeard: () => {},
    pageOffers: { offer: () => false },
    pageReadHow: () => 'J',
    palette: {},
    params: new URLSearchParams(),
    peerFxHurtShare: () => null,
    peerIdByName: () => null,
    peerName: () => 'Peer',
    peersNear: () => [],
    player: { pos: [0, 0, 0], feetAt: () => [0, 0, 0], _airVelX: 0, _airVelZ: 0 },
    playerTravelPixel: () => ({ x: 10, y: 20 }),
    portalGates: { applyOwner() {} },
    postSource: () => null,
    questShareSeam: {},
    realmIoNow: () => ({}),
    realmSession: null,
    refreshSeason: () => {},
    renderer: {},
    runStaffCommand: () => {},
    sdFightHeard: () => {},
    sdHallHeard: () => {},
    seaRaidHear: () => {},
    searchPartyHeard: () => {},
    seatArmsOf: () => null,
    seatBook: null,
    seatClock: { heard() {} },
    seatLostNow: () => {},
    seatOut: () => false,
    socialLink: () => null,
    socialRowActions: () => [],
    socialStart: () => {},
    staffDestination: () => null,
    staffGlyphs: () => [],
    state: { compensation: [0, 0, 0], worldCoords: () => ({ x: 0, z: 0 }), localFromWorld: () => [0, 0] },
    sunbaby: { set() {} },
    surfaceClose: () => {},
    surfaceOpen: () => {},
    TEST_GODMODE: false,
    timersSource: () => null,
    townEcon: { keepWatch() {}, command: () => false },
    townSeats: [],
    townTalk: { say() {}, hudCovered: false },
    tradeSay: () => {},
    travellerBook: { put() {}, reset() {}, drop() {} },
    travellerSent: { last: null, at: 0 },
    uploadRecordFrame: () => {},
    whispers: { heard: () => false, onSend: () => undefined },
    wodPeerSites: () => {},
    wodSprungList: () => [],
    worldPublish: () => {},
    modes: {
      caravanVisit: { cabinOwner: 'Captain' },
      leaveCaravanVisit: (msg) => { leftReasons.push(msg); return true; },
      repaintCaravanVisit: () => {},
    },
    online: null,
    tavernBridge: null,
  };

  const out = createOnlineSessionWorld(shared);
  assert.equal(typeof out.onlineStart, 'function');
  assert.equal('chatStart' in out, false);
  assert.ok(out.grants);
  assert.equal(typeof out.cabinLink.tick, 'function');
  assert.equal(typeof out.cabinLink.close, 'function');
  assert.equal(typeof out.caravanVisitLink.tick, 'function');
  assert.equal(typeof out.caravanVisitLink.close, 'function');

  // Tick with null session safely no-ops and leaves peer state untouched.
  out.cabinLink.tick(null, null, { x: 10, y: 20 }, 100);
  out.caravanVisitLink.tick(null, null);
  assert.equal(ownersApplied.length, 0);
  assert.equal(ridersApplied.length, 0);
  assert.equal(swept.length, 0);
  assert.equal(leftReasons.length, 0);
});

test('bootWorld AST contract: every shared prop, setter, and return binding matches world.js', () => {
  const worldSrc = readFileSync(join(ROOT, 'src/scenes/world.js'), 'utf8');
  const worldAst = parse(worldSrc, { ecmaVersion: 'latest', sourceType: 'module' });
  const bootDecl = worldAst.body
    .map((n) => (n.type === 'ExportNamedDeclaration' ? n.declaration : n))
    .find((n) => n?.type === 'FunctionDeclaration' && n.id?.name === 'bootWorld');
  assert.ok(bootDecl);

  const specs = [
    ['createOceanHolesWorld', 'src/underwater/oceanHolesWorld.js'],
    ['createCsaRuntimeWorld', 'src/systems/naval/csaRuntimeWorld.js'],
    ['createQuestSessionWorld', 'src/systems/quest/questSessionWorld.js'],
    ['createOnlineSessionWorld', 'src/net/onlineSessionWorld.js'],
  ];

  for (const [fnName, rel] of specs) {
    const modSrc = readFileSync(join(ROOT, rel), 'utf8');
    const modAst = parse(modSrc, { ecmaVersion: 'latest', sourceType: 'module' });
    const exportFn = modAst.body
      .map((n) => (n.type === 'ExportNamedDeclaration' ? n.declaration : null))
      .find((n) => n?.type === 'FunctionDeclaration' && n.id?.name === fnName);
    assert.ok(exportFn, `${rel} exports ${fnName}`);

    // Collect properties read/written on `shared` inside exportFn
    const readsOnShared = new Set();
    const writesOnShared = new Set();
    const returnedKeys = new Set();

    function walkMod(node, parent = null, prop = '') {
      if (!node || typeof node.type !== 'string') return;
      // Destructure `const { a, b } = shared;`
      if (node.type === 'VariableDeclarator' && node.init?.type === 'Identifier' && node.init.name === 'shared' && node.id.type === 'ObjectPattern') {
        for (const p of node.id.properties) {
          if (p.type === 'Property' && p.key.type === 'Identifier') readsOnShared.add(p.key.name);
        }
      }
      // Member `shared.foo`
      if (node.type === 'MemberExpression' && !node.computed && node.object.type === 'Identifier' && node.object.name === 'shared' && node.property.type === 'Identifier') {
        const k = node.property.name;
        const isAssignLhs = parent?.type === 'AssignmentExpression' && prop === 'left';
        const isUpdateArg = parent?.type === 'UpdateExpression' && prop === 'argument';
        if (isAssignLhs || isUpdateArg) {
          writesOnShared.add(k);
          if (isUpdateArg || (isAssignLhs && parent.operator !== '=')) readsOnShared.add(k);
        } else {
          readsOnShared.add(k);
        }
      }
      // Return `{ a, b }` at the top level of exportFn.
      if (node.type === 'ReturnStatement' && parent === exportFn.body && node.argument?.type === 'ObjectExpression') {
        for (const p of node.argument.properties) {
          if (p.type === 'Property' && p.key.type === 'Identifier') returnedKeys.add(p.key.name);
        }
      }
      for (const k of Object.keys(node)) {
        if (k === 'start' || k === 'end' || k === 'type') continue;
        const v = node[k];
        if (Array.isArray(v)) for (const c of v) walkMod(c, node, k);
        else if (v && typeof v === 'object' && typeof v.type === 'string') walkMod(v, node, k);
      }
    }
    walkMod(exportFn.body, exportFn, 'body');

    // Locate call-site inside bootWorld
    let callNode = null;
    let destructuredInWorld = new Set();
    for (const stmt of bootDecl.body.body) {
      if (stmt.type === 'VariableDeclaration') {
        for (const d of stmt.declarations) {
          if (d.init?.type === 'CallExpression' && d.init.callee.type === 'Identifier' && d.init.callee.name === fnName) {
            callNode = d.init;
            if (d.id.type === 'ObjectPattern') {
              for (const p of d.id.properties) if (p.type === 'Property' && p.key.type === 'Identifier') destructuredInWorld.add(p.key.name);
            }
          }
        }
      } else if (stmt.type === 'ExpressionStatement' && stmt.expression.type === 'CallExpression' && stmt.expression.callee.name === fnName) {
        callNode = stmt.expression;
      }
    }
    assert.ok(callNode, `bootWorld calls ${fnName}`);
    const argObj = callNode.arguments[0];
    assert.equal(argObj?.type, 'ObjectExpression');

    const providedProps = new Set();
    const providedSetters = new Set();
    for (const p of argObj.properties) {
      if (p.type === 'Property' && p.key.type === 'Identifier') {
        if (p.kind === 'set') providedSetters.add(p.key.name);
        else providedProps.add(p.key.name);
      }
    }

    for (const r of readsOnShared) {
      assert.equal(providedProps.has(r), true, `${fnName}: missing read prop '${r}' in bootWorld call-site`);
    }
    for (const w of writesOnShared) {
      assert.equal(providedSetters.has(w), true, `${fnName}: missing setter '${w}' in bootWorld call-site`);
    }
    for (const k of destructuredInWorld) {
      assert.equal(returnedKeys.has(k), true, `${fnName}: '${k}' destructured in bootWorld is not returned by ${rel}`);
    }
  }
});
