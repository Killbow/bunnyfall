import { IIL_FIREPLACE_MODELS } from '../render/improvedInteriorLighting.js';
import { FlatAnimator, armFlatAnim } from '../render/flatAnimation.js';
import { layoutInterior, INTERIOR_MARKER, PROP_MODEL_TYPE } from '../world/interiorLayout.js';
import { multiply, transformPoint, identity } from '../world/mat4.js';
import { StaticBatchBuilder, keyResolver } from '../render/staticBatch.js';
import { getPref } from '../ui/uiPrefs.js';
import { doorFitter } from '../world/doorFrameFit.js';
import { collectInteriorLights } from '../world/interiorLights.js';
import { sealDoorsToNowhere, sealedDoorText } from '../world/doorsToNowhere.js';
import { setMidScreenText } from '../ui/midScreenText.js';
import { applyClimate } from '../world/climateSwaps.js';
import { remapSubMeshes, markRemapLaw } from '../world/texRemap.js';
import { unityMaterialName } from '../audio/immersiveFootsteps.js';
import { billboardSize, classicBillboardSize } from '../world/rmbFlats.js';
import { preloadTextureRecord } from '../render/textureReplacement.js';
import { LAMP_ARCHIVE, LAMP_CLASSIC } from '../world/lampKeeper.js';
import { isChairModel } from '../world/chairSeat.js';
import { Collider } from '../player/collider.js';
import { isHouseContainerModel } from '../items/containers.js';
import { isShopShelfModel } from '../trade/shopStock.js';
import { isBedModel } from '../mods/rrRealism.js';
import { placedTableSpot, TAVERN_CARD_TABLES } from '../world/placedCardTable.js';
import { cardTablePropModel, CARD_TABLE_BOX, FELT_RECORD, FELT_RGB, GOLD_FELT_RECORD, GOLD_FELT_RGB, uploadCardTableArt } from '../world/cardTableProp.js';
import { holdemGoldTable } from '../net/holdemTable.js';
import { classicModelIdOf } from '../world/customModels.js';
import { LADDER_MODEL_ID, doorWorldPosition } from '../player/enterExit.js';
import { MACHINERY_MODEL_ID } from '../world/windmillMesh.js';
import { createBaseRoom, baseBucketOf, isBasePieceModel } from '../homes/decorBase.js';
import { createInteriorDoors } from '../homes/decorInteriorDoors.js';
import { decorBaseModelKey, decorBaseFlatKey } from '../net/decorLaw.js';
import { mountMachineryChild } from '../world/windmills.js';
import { collectInteriorPeople } from '../characters/interiorPeople.js';
import { seatMagicFolk } from './magicTavernRoom.js';
import { seatBazaarMystic } from './bazaarBetwixtRoom.js';
import { furnishBunnyHall, isHouseFurniture, stripHallFlats } from '../guilds/bunnyHallFurnish.js';
import { markGuildClerkArt, standGuildClerkArt } from '../guilds/guildClerkArt.js';
import { ensureBunnyClerk } from '../guilds/bunnyHall.js';
import { seatBountyWarden } from '../mods/forts/people/bountyWarden.js';
import { seatMarshal } from '../mods/forts/quests/fortMarshal.js';
import { drawnFlat } from '../characters/nudeFlats.js';
import { trs } from '../world/mat4.js';
import { buildRaceCharacter, raceOfArchive } from '../characters/raceCharacter.js';
import { createCharacterRig, deriveClassicRamps } from '../characters/engineRig.js';
import { IDLE, WALK, POSE_L } from '../characters/animate.js';
import { ImgFile } from '../formats/imgFile.js';
import { fetchBytes } from './shared.js';
import { ActionSystem } from '../world/actionSystem.js';
import { audio } from '../audio/audio.js';
import { SOUND } from '../audio/soundClips.js';
import { worldAabb } from '../player/activate.js';
import { enterInteriorAutomap, exitInteriorAutomap, buildRevealIndex, bindAutomapLayout, automapRevealTick, automapEntranceTick, automapTrailTick, SCAN_INTERVAL_S, registerAutomapConsoleCommands, capsuleCentreFromEye } from '../maps/automap.js';
import { INTERIOR_ELEMENT_NAMES } from '../maps/automapModel.js';
import { BUILDING_TYPES } from '../world/buildingNames.js';
import { THIEVES_GUILD_FACTION_ID, DARK_BROTHERHOOD_FACTION_ID } from '../guilds/crimeGuilds.js';
import { rollLootRarity, pileSource, INTERIOR_RARITY_TIER, stampWonWeapons } from '../items/lootRarity.js';
import { generateItems as generateLootItems, addPileLootExtras, DUNGEON_LOOT_KEYS, DROP_ICON_ARCHIVES } from '../items/loot.js';
import { createCoverIndex, isCoverFlat, coverProxy } from '../ai/cover.js';
import { flatBodies } from '../world/propBodies.js';
import { standFlatSwap } from './flatReplacerStand.js';

// Loot is keyed by the location type, the same array the dungeon piles index, bug for bug.
// An index off the end falls back to the empty '-' matrix.
/**
 * @param markers
 * @param building
 * @param locationType
 * @param pool
 * @param level
 */
export function seedInteriorTreasure({ markers, building, locationType, pool, level, gender, luck = 50 }) {
  if (!markers?.length || !pool) return [];
  if (!(building?.buildingType === BUILDING_TYPES.Tavern
    || building?.factionId === THIEVES_GUILD_FACTION_ID
    || building?.factionId === DARK_BROTHERHOOD_FACTION_ID)) return [];
  const lootKey = DUNGEON_LOOT_KEYS[locationType] ?? '-';
  const minted = [];
  markers.forEach((pos, i) => {
    const key = `treasure:${i}`;
    // The cache restore has run by then, so a marker the pool already seeded is skipped.
    if (pool.containerSeeded(key)) return;
    const items = rollLootRarity(addPileLootExtras(generateLootItems(lootKey, { level, gender }), lootKey, Math.random, { locationIndex: locationType, luck, level }), pileSource(INTERIOR_RARITY_TIER), { luck, level });
    stampWonWeapons(items, 1);
    minted.push(pool.seedPile(items, pos, { archive: DROP_ICON_ARCHIVES.clothing, record: 0 }, key));
  });
  return minted;
}

/** @param sfx */
export function attachInteriorDoorSounds(actions, sfx = audio) {
  actions.onDoorState = (o, opening) => {
    const m = o.matrix;
    sfx.play3d(opening ? SOUND.NormalDoorOpen : SOUND.NormalDoorClose, [m[12], m[13], m[14]]);
  };
  actions.onDoorBash = (o) => {
    const m = o.matrix;
    sfx.play3d(SOUND.PlayerDoorBash, [m[12], m[13], m[14]]);
  };
}

// Before the build finishes, setActive flips only the flag; after it, the person is placed or removed for real.
/**
 * @param pn
 * @param hooks.built
 * @param hooks.stand
 */
export function makeInteriorPersonHost(pn, hooks = {}) {
  const live = () => hooks.built?.() === true;
  return {
    staticNpcFactionId: pn.factionID,
    // isActive lets the quest relink walk skip a person the away arm took out.
    isActive: () => pn.active !== false,
    setActive(active) {
      active = !!active;
      const was = !!pn.active;
      pn.active = active;
      if (was === active || !live()) return;
      if (active) hooks.stand?.(pn);
      else hooks.unstand?.(pn);
    },
    destroy() {
      const was = !!pn.active;
      pn.active = false;
      if (was && live()) hooks.unstand?.(pn);
    },
  };
}

/**
 * @param deps {{
 *   renderer, getGpuMesh: async (id) => gpu, cpuModels: Map,
 *   getTexture: async (archive) => TextureFile, uploadRecord,
 * }}
 * @returns {{drawList, billboardBatches, lights, texRemap, markers,
 *   enterMarkers, doors, collider, destroy()}}
 */
export async function buildInteriorContext(deps, dfBlock, blockIndex, recordIndex, climateBase, season, origin = null, opts = {}) {
  const { renderer, getGpuMesh, cpuModels, getTexture, uploadRecord, uploadRecordFrame, palette, getMachineryParts, placeHold = null } = deps;
  const parent = (m) => origin ? multiply(origin, m) : m;
  const parentPt = (x, y, z) => origin ? transformPoint(origin, x, y, z) : [x, y, z];

  const pending = new Map();
  const collect = async (id) => {
    if (!pending.has(id)) {
      await getGpuMesh(id);
      const cpu = cpuModels.get(id);
      if (!cpu) console.warn(`[interior] model ${id} is not in this ARCH3D - every placement of it is skipped`);
      pending.set(id, cpu);
    }
    return pending.get(id);
  };
  const recordData = dfBlock.rmbBlock.subRecords[recordIndex];
  const ids = new Set();
  for (const obj of recordData.interior.block3dObjectRecords) ids.add(obj.modelIdNum);
  await Promise.all([...ids].map(collect));

  const interior = layoutInterior(dfBlock, blockIndex, recordIndex, (id) => pending.get(id));
  // A hung flat's y is the ceiling it hangs from, and the flat hangs half its own height below it.
  if (opts.bunnyHall) stripHallFlats(interior);
  for (const f of interior.flats) if (f.hang) { const t = await getTexture(f.archive); if (t && f.record < t.recordCount) f.y -= billboardSize(t, f.record).h / 2; }
  await Promise.all(interior.actionDoors.map((d) => collect(d.modelIdNum)));

  const texRemap = new Map();
  const resolveTexKey = keyResolver(texRemap);
  markRemapLaw(texRemap, `climate:${climateBase}.${season}`);
  const climateArchive = (archive, record) => applyClimate(archive, record, climateBase, season);
  const archives = new Set([210, ...interior.flats.map((f) => f.archive)]);
  for (const id of pending.keys()) {
    for (const sm of cpuModels.get(id)?.subMeshes ?? []) archives.add(climateArchive(sm.textureArchive, sm.textureRecord));
  }
  for (const archive of archives) getTexture(archive).catch(() => {});
  for (const id of pending.keys()) {
    // A model absent from the data set has no sub-meshes, so remapSubMeshes receives undefined here.
    await remapSubMeshes(cpuModels.get(id)?.subMeshes, texRemap, climateArchive, deps);
  }
  if (typeof opts.restyle === 'function') await opts.restyle(texRemap, [...pending.keys()].map((id) => cpuModels.get(id)?.subMeshes ?? []), { renderer, getTexture, palette });

  const drawList = [];
  let staticBatch = null, staticBuilt = false;
  const closeGaps = getPref('closeInteriorGaps') === true;
  const staticBuilder = new StaticBatchBuilder({ pieces: true, fill: closeGaps });
  const fittedDoors = doorFitter(closeGaps, renderer, interior.placements, cpuModels);
  const automapEntries = [];
  const amapModelCount = [0, 0];
  const amapBlockName = `${dfBlock.name ?? ''}:${recordIndex}`;
  const rotors = [];
  let machineryParts = null;
  const ladders = [];
  const containers = [];
  // The shelf set is checked before the house-container set, as DFU does; 41035 and 41037 are in both.
  const shelves = [];
  const tables = [];
  const beds = [];
  const chairs = [];
  const floorMaterials = [];
  const seenFloorMaterials = new Set();
  const collider = new Collider(() => -Infinity);
  collider.cover = createCoverIndex();
  const base = opts.baseEditable ? createBaseRoom({ drawList, batches: () => billboardBatches, lights: () => lights, collider }) : null;
  const roomType = dfBlock.rmbBlock.fldHeader?.buildingDataList?.[recordIndex]?.buildingType ?? BUILDING_TYPES.None;
  const iilFireplaces = [];
  for (const [pi, p] of interior.placements.entries()) {
    if (opts.bunnyHall && isHouseFurniture(p)) continue;
    const matrix = parent(p.matrix);
    // getGpuMesh returns null for a model this data set lacks, and cpuModels fills only on success.
    // A missing model skips its placement rather than the whole building.
    const gpu = await getGpuMesh(p.modelIdNum);
    const cpu = cpuModels.get(p.modelIdNum);
    if (!gpu || !cpu) {
      console.warn(`[interior] model ${p.modelIdNum} is not in this ARCH3D - the placement is skipped`);
      continue;
    }
    for (const sm of cpu.subMeshes ?? []) {
      const base = `${sm.textureArchive}_${sm.textureRecord}`;
      const swapped = texRemap.get(base) ?? base;
      if (seenFloorMaterials.has(swapped)) continue;
      seenFloorMaterials.add(swapped);
      const [a, r] = swapped.split('_');
      floorMaterials.push(unityMaterialName(a, r));
    }
    const aabb = worldAabb(cpu.positions, matrix);
    // The automap key is the placement index, so a missing model leaves a gap and visits mint the same keys.
    const key = `int:${pi}`;
    const baseKey = base && isBasePieceModel(p, roomType) ? decorBaseModelKey(pi, p.modelIdNum) : null;
    if (IIL_FIREPLACE_MODELS.has(p.modelIdNum)) iilFireplaces.push({ x: (aabb.min[0] + aabb.max[0]) / 2, y: (aabb.min[1] + aabb.max[1]) / 2, z: (aabb.min[2] + aabb.max[2]) / 2, foot: aabb.min[1], w: Math.max(aabb.max[0] - aabb.min[0], aabb.max[2] - aabb.min[2]), h: aabb.max[1] - aabb.min[1], baseKey });
    drawList.push({ mesh: gpu, matrix, key, aabb });
    // The architecture's slits are filled, a prop's never.
    if (!baseKey && cpu.normals && cpu.uvs) { staticBuilder.add(cpu, matrix, resolveTexKey, null, { fill: p.objectType !== PROP_MODEL_TYPE }); drawList[drawList.length - 1]._batched = true; }
    if (!cpu.skybox) {
      automapEntries.push({
        key,
        aabb,
        blockIndex: 0,
        blockName: amapBlockName,
        elementIndex: 0,
        elementName: INTERIOR_ELEMENT_NAMES[0],
        modelIndex: amapModelCount[0]++,
        waterLevel: null,
        positions: cpu.positions,
        indices: cpu.indices,
        normals: cpu.normals ?? null,
        matrix,
      });
      collider.addMesh(baseKey ? baseBucketOf(baseKey) : 'interior', cpu.positions, cpu.indices, matrix);
    }
    if (baseKey) base.addModel(baseKey, { model: p.modelIdNum, draw: drawList[drawList.length - 1], cpu, matrix, at: aabb.min.map((v, i) => (v + aabb.max[i]) / 2), aabb });
    if (p.modelIdNum === MACHINERY_MODEL_ID && getMachineryParts) {
      machineryParts ??= await getMachineryParts();
      for (const part of machineryParts) {
        // The collider is built once and is static, so the roller's collider sits at its rest pose, angle 0.
        if (part.child.collider) {
          const rest = mountMachineryChild(matrix, part.child, 0);
          collider.addMesh('interior', part.cpu.positions, part.cpu.indices, rest);
        }
        await remapSubMeshes(part.cpu.subMeshes, texRemap, climateArchive, deps);
        rotors.push({ gpu: part.gpu, child: part.child, parent: matrix, state: { angle: 0 } });
      }
    }
    // The ladder needs the model id and the prop object type, as in DFU; other 41409 models are inert.
    if (p.modelIdNum === LADDER_MODEL_ID && p.objectType === PROP_MODEL_TYPE) {
      ladders.push({ cpu, matrix });
    }
    // Beds and chairs activate by model id alone, prop or scenery.
    // The furniture chain below runs only for prop object types, as in DFU.
    if (isChairModel(classicModelIdOf(p.modelIdNum))) {
      const chair = { cpu, matrix, modelId: classicModelIdOf(p.modelIdNum), aabb };
      chairs.push(chair);
      if (baseKey) base.furnish(baseKey, chair);
    }
    if (p.objectType !== PROP_MODEL_TYPE) {
      if (isBedModel(classicModelIdOf(p.modelIdNum))) { beds.push({ cpu, matrix }); if (baseKey) base.furnish(baseKey, beds.at(-1)); }
      continue;
    }
    const had = [containers.length, shelves.length, beds.length];
    if (isShopShelfModel(p.modelIdNum)) {
      if (opts.houseOwned) {
        // In a house the player owns, a shelf-set model is a house container, as in DFU's owned arm.
        containers.push({ cpu, matrix, items: null, modelIdNum: p.modelIdNum });
      } else {
        shelves.push({ cpu, matrix, items: null, modelIdNum: p.modelIdNum });
      }
    } else if (isBedModel(classicModelIdOf(p.modelIdNum))) {
      beds.push({ cpu, matrix });
    } else if (isHouseContainerModel(p.modelIdNum)) {
      // items: null is the stock-once latch; the scene cache preserves null so an unopened chest stays unstocked.
      containers.push({ cpu, matrix, items: null, modelIdNum: p.modelIdNum });
    }
    if (baseKey) base.furnish(baseKey, containers[had[0]] ?? shelves[had[1]] ?? beds[had[2]] ?? null);
  }
  const actions = new ActionSystem(collider);
  attachInteriorDoorSounds(actions);
  const dynamicDraws = [];
  const roomDoors = createInteriorDoors({
    draws: dynamicDraws,
    addDoor: (cpu, matrix) => actions.addDoor(cpu, matrix),
    removeDoor: (key) => actions.removeDoor(key),
  });
  const hung = [];
  for (let doorIndex = 0; doorIndex < interior.actionDoors.length; doorIndex++) {
    const d = interior.actionDoors[doorIndex];
    const { gpu, cpu, matrix } = await fittedDoors.door(d.modelIdNum, d.matrix, getGpuMesh);
    if (!gpu || !cpu) {
      console.warn(`[interior] action-door model ${d.modelIdNum} is not in this ARCH3D - the door is skipped`);
      continue;
    }
    // The fitted mesh is drawn; the collider keeps Daggerfall Unity's model.
    dynamicDraws.push({ gpu, object: actions.addDoor(cpu, parent(matrix)) });
    hung.push([doorIndex, cpu, dynamicDraws[dynamicDraws.length - 1]]);
  }
  sealDoorsToNowhere(actions);
  actions.onSealedDoor = () => setMidScreenText(sealedDoorText());
  for (const [doorIndex, cpu, draw] of hung) roomDoors.adopt(doorIndex, cpu, draw);
  if (base) base.roomDoors = roomDoors;

  const propMeshes = [];
  // Card tables go at the record's first enter or rest marker, not the door used, so every client matches.
  // They stay out of the static merge, which reads an archive as a number, and the prop archive is a string.
  if (opts.placeCardTable) {
    const enter = interior.markers.find((m) => m.type === INTERIOR_MARKER.ENTER) ?? interior.markers.find((m) => m.type === INTERIOR_MARKER.REST);
    const probe = {
      floor: (x, y, z) => { const d = collider.raycast(parentPt(x, y, z), [0, -1, 0], 3); return Number.isFinite(d) ? y - d : null; },
      open: (x, y, z, r) => !collider.sphereOverlaps(parentPt(x, y, z), r),
    };
    const avoid = [
      ...interior.doors.map((d) => [...doorWorldPosition(d), 1.5]),
      ...interior.actionDoors.map((d) => [d.matrix[12], d.matrix[13], d.matrix[14], 1.5]),
      ...collectInteriorPeople(recordData).map((pn) => [pn.x, pn.y, pn.z, 0.6]),
      ...interior.flats.map((f) => [f.x, f.y, f.z, 0.5]),
      ...interior.markers.map((m) => [m.x, m.y, m.z, 0.5]),
    ];
    while (tables.length < TAVERN_CARD_TABLES) {
      const gold = holdemGoldTable(tables.length), felt = gold ? GOLD_FELT_RECORD : FELT_RECORD;
      const spot = enter ? placedTableSpot(CARD_TABLE_BOX, [enter.x, enter.y, enter.z], probe, avoid) : null;
      if (!spot) { console.warn(`[interior] no ${gold ? 'gold ' : ''}card table stood: ` + (!enter ? 'the room has no enter marker' : `no clear floor near the entrance${gold ? ' for a second' : ''} out of the way`)); break; }
      uploadCardTableArt(renderer, felt, gold ? GOLD_FELT_RGB : FELT_RGB, { wood: !propMeshes.length });
      const cpu = cardTablePropModel({ felt });
      const mesh = renderer.createMesh(cpu);
      propMeshes.push(mesh);
      const matrix = parent(trs(spot.x, spot.y, spot.z, 0, spot.yawDeg, 0));
      const aabb = worldAabb(cpu.positions, matrix);
      const key = `int:${interior.placements.length + tables.length}`;
      drawList.push({ mesh, matrix, key, aabb });
      automapEntries.push({ key, aabb, blockIndex: 0, blockName: amapBlockName, elementIndex: 0, elementName: INTERIOR_ELEMENT_NAMES[0], modelIndex: amapModelCount[0]++, waterLevel: null, positions: cpu.positions, indices: cpu.indices, normals: cpu.normals, matrix });
      collider.addMesh('interior', cpu.positions, cpu.indices, matrix);
      const { min, max } = CARD_TABLE_BOX;
      const corners = [min[0], max[0]].flatMap((x) => [min[1], max[1]].flatMap((y) => [min[2], max[2]].flatMap((z) => [x, y, z])));
      tables.push({ aabb: worldAabb(corners, matrix), box: { min: [...min], max: [...max] }, matrix, ...(gold ? { gold: true } : {}) });
      avoid.push([spot.cx, spot.y, spot.cz, spot.hx, spot.hz]);
    }
  }

  const visible = opts.peopleVisible ?? true;
  const people = collectInteriorPeople(recordData).map((pn) => {
    const [x, y, z] = parentPt(pn.x, pn.y, pn.z);
    const v = opts.variantPerson?.(pn) ?? null;
    const [da, dr] = drawnFlat(v?.textureArchive ?? pn.textureArchive, v?.textureRecord ?? pn.textureRecord);
    const redrawn = v || da !== pn.textureArchive || dr !== pn.textureRecord;
    return { ...pn, x, y, z, active: visible, questBehaviour: null, ...(redrawn ? { drawArchive: da, drawRecord: dr } : {}) };
  });
  for (const pn of people) if (opts.lampPerson?.(pn)) Object.assign(pn, { lamp: true, _mwLook: null });
  if (opts.magicTavern) seatMagicFolk(people, opts.magicTavern.folk, interior.spawnPoints.map(([x, y, z]) => parentPt(x, y, z)), opts.magicTavern.isKeeper);
  if (opts.bazaarBetwixt) seatBazaarMystic(people);
  if (opts.bunnyHall) ensureBunnyClerk(people, opts.bunnyHall, interior.spawnPoints.map(([x, y, z]) => parentPt(x, y, z)));
  if (opts.fortMarshal) seatMarshal(people, interior.spawnPoints.map(([x, y, z]) => parentPt(x, y, z)), opts.fortMarshal);   // Forts of Daggerfall phase 4: a palace's Marshal
  if (opts.bountyWarden) seatBountyWarden(people, interior.spawnPoints.map(([x, y, z]) => parentPt(x, y, z)), opts.bountyWarden);   // Forts of Daggerfall: the Bounty Warden in a Hunters' Lodge
  markGuildClerkArt(people, opts.guildClerkArt);
  // The quest hook runs after the people are listed and before they are placed, so the away arm can remove one.
  let peopleBuilt = false;
  for (const pn of people) {
    pn.host = makeInteriorPersonHost(pn, {
      built: () => peopleBuilt,
      stand: (p) => standPerson(p),
      unstand: (p) => unstandPerson(p),
    });
    // A person the visibility gate removed is not handed to the quest machine, as in DFU.
    if (!visible) continue;
    const setup = opts.setupStaticNpc?.(pn, pn.host);
    if (setup && setup !== true) pn.questBehaviour = setup;
  }

  const charDraws = [];
  let _raceMeshes = null;
  let _rigFor = null;
  let animateChars = null;
  const flatAnims = new FlatAnimator();
  const billboardBatches = [];
  const flatGroups = new Map();
  const standPerson = (pn) => {
    if (pn.stood) return null;
    pn.stood = true;
    const interaction = getTexture(pn.textureArchive).then((texture) => {
      if (texture && pn.textureRecord < texture.recordCount) {
        pn.interactionSize = classicBillboardSize(texture, pn.textureRecord);
      }
    }).catch(() => null);
    if (pn.lamp) return Promise.all([interaction, standLamp(pn)]);
    if (_rigFor && !pn.guildClerkArt) {
      const rg = _rigFor(raceOfArchive(pn.textureArchive));
      pn.standDraw = { mesh: rg.mesh, rig: rg, at: [pn.x, pn.y, pn.z], matrix: trs(pn.x, pn.y - rg.liveFootY * rg.scale, pn.z, 0, 0, 0, rg.scale, rg.scale, rg.scale) };
      charDraws.push(pn.standDraw);
    }
    return (async () => {
      await interaction;
      if (await standGuildClerkArt(pn, renderer, billboardBatches, () => peopleBuilt)) return;
      if (pn.flatSwap === undefined) pn.flatSwap = opts.flatReplacement?.(pn) ?? null;
      const swapped = pn.flatSwap ? await standFlatSwap(pn, { getTexture, renderer, stillWanted: () => peopleBuilt && pn.stood && !pn.standBatch }) : null;
      if (swapped) { if (swapped.batch) { pn.standBatch = swapped.batch; billboardBatches.push(swapped.batch); } return; }
      const t = await getTexture(pn.drawArchive ?? pn.textureArchive);
      if (!t || (pn.drawRecord ?? pn.textureRecord) >= t.recordCount) return;
      // A lazy mod record is decoded only when asked and the archive preload skips it, so ask before the upload.
      if (pn.drawArchive != null) await preloadTextureRecord(pn.drawArchive, pn.drawRecord ?? pn.textureRecord).catch(() => null);
      const size = billboardSize(t, pn.drawRecord ?? pn.textureRecord);
      pn.width = size.w;
      pn.height = size.h;
      if (!peopleBuilt || (_rigFor && !pn.guildClerkArt) || !pn.stood || pn.standBatch) return;
      uploadRecord(pn.drawArchive ?? pn.textureArchive, pn.drawRecord ?? pn.textureRecord);
      pn.standBatch = renderer.createBillboardBatch(pn.drawArchive ?? pn.textureArchive, pn.drawRecord ?? pn.textureRecord, size, [[pn.x, pn.y, pn.z]]);
      armFlatAnim(pn.standBatch, t, pn.drawArchive ?? pn.textureArchive, pn.drawRecord ?? pn.textureRecord, flatAnims, uploadRecordFrame);
      billboardBatches.push(pn.standBatch);
    })().catch((e) => console.error('[interior] person stand failed:', e));
  };
  const standLamp = (pn) => (async () => {
    const t = await getTexture(LAMP_CLASSIC.archive);
    if (!t || LAMP_CLASSIC.record >= t.recordCount) return;
    const size = billboardSize(t, LAMP_CLASSIC.record);
    pn.width = size.w;
    pn.height = size.h;
    if (!peopleBuilt || !pn.stood || pn.standBatch) return;
    renderer.uploadTexture(LAMP_ARCHIVE, 0, t.getColor32(t.getDFBitmap(LAMP_CLASSIC.record, 0), 0));
    pn.standBatch = renderer.createBillboardBatch(LAMP_ARCHIVE, 0, size, [[pn.x, pn.y, pn.z]]);
    billboardBatches.push(pn.standBatch);
  })().catch((e) => console.error('[interior] lamp stand failed:', e));
  const unstandPerson = (pn) => {
    if (!pn.stood) return;
    pn.stood = false;
    if (pn.standBatch) {
      const i = billboardBatches.indexOf(pn.standBatch);
      if (i >= 0) billboardBatches.splice(i, 1);
      flatAnims.remove(pn.standBatch);
      renderer.destroyBatch(pn.standBatch);
      pn.standBatch = null;
    }
    if (pn.standDraw) {
      const i = charDraws.indexOf(pn.standDraw);
      if (i >= 0) charDraws.splice(i, 1);
      pn.standDraw = null;
    }
  };
  if (opts.voxelfolk && people.length) {
    const bodyImg = new ImgFile();
    bodyImg.load(await fetchBytes('BODY00I0.IMG'), 'BODY00I0.IMG', palette);
    const bodyBmp = bodyImg.getDFBitmap();
    const ramps = deriveClassicRamps(palette, bodyBmp);
    const raceMeshes = new Map();
    _raceMeshes = raceMeshes;
    const rigFor = (race) => { let rg = raceMeshes.get(race); if (!rg) { rg = createCharacterRig(renderer, buildRaceCharacter(race, ramps)); raceMeshes.set(race, rg); } return rg; };
    _rigFor = rigFor;
    animateChars = (t, mode = 'idle') => {
      const L = mode === 'walk' ? WALK : IDLE;
      for (const rg of raceMeshes.values()) {
        if (mode === 'off') rg.drive(0, POSE_L, null, false);
        else rg.drive(t * L.cadence, L, null, true);
      }
      // People are grounded on the live support point, because the stride arc dips below the rest low point.
      for (const d of charDraws) {
        const s = d.rig.scale;
        d.matrix = trs(d.at[0], d.at[1] - d.rig.liveFootY * s, d.at[2], 0, 0, 0, s, s, s);
      }
    };
  }
  const baseFlats = [];
  for (const [fi, flat] of interior.flats.entries()) {
    if (base) {
      const t = await getTexture(flat.archive);
      if (!t || flat.record >= t.recordCount) continue;
      uploadRecord(flat.archive, flat.record);
      const at = parentPt(flat.x, flat.y, flat.z);
      const batch = renderer.createBillboardBatch(flat.archive, flat.record, billboardSize(t, flat.record), [at]);
      armFlatAnim(batch, t, flat.archive, flat.record, flatAnims, uploadRecordFrame);
      billboardBatches.push(batch);
      baseFlats.push({ fi, flat, batch, at });
      continue;
    }
    const key = `${flat.archive}_${flat.record}`;
    if (!flatGroups.has(key)) flatGroups.set(key, []);
    flatGroups.get(key).push(parentPt(flat.x, flat.y, flat.z));
  }
  for (const [key, centers] of flatGroups) {
    const [archive, record] = key.split('_').map(Number);
    const t = await getTexture(archive);
    if (!t || record >= t.recordCount) continue;
    uploadRecord(archive, record);
    const size = billboardSize(t, record);
    const batch = renderer.createBillboardBatch(archive, record, size, centers);
    armFlatAnim(batch, t, archive, record, flatAnims, uploadRecordFrame);
    billboardBatches.push(batch);
    if (isCoverFlat(archive, record, size)) collider.cover.add('tact1:flats', centers.map((c) => coverProxy(c, size)));
    collider.cover.add('prop-bodies', flatBodies(t, archive, record, size, centers));
  }

  peopleBuilt = true;
  await Promise.all(people.filter((pn) => pn.active).map(standPerson));

  const t210 = await getTexture(210);
  const lightsOf = (flats) => (t210 ? collectInteriorLights(flats, (record) =>
    billboardSize(t210, record)) : [])
    .map((l) => {
      const [x, y, z] = parentPt(l.x, l.y, l.z);
      return { ...l, x, y, z, foot: parentPt(l.x, l.foot, l.z)[1] };
    });
  const lights = base ? [] : lightsOf(interior.flats);
  for (const bf of baseFlats) {
    const own = lightsOf([bf.flat]);
    lights.push(...own);
    base.addFlat(decorBaseFlatKey(bf.fi, bf.flat.archive, bf.flat.record), { flat: [bf.flat.archive, bf.flat.record], batch: bf.batch, light: own[0] ?? null, at: bf.at });
  }
  if (base) for (const f of interior.flats) if (!baseFlats.some((bf) => bf.flat === f)) lights.push(...lightsOf([f]));
  if (opts.bunnyHall) {
    const enter = interior.markers.find((m) => m.type === INTERIOR_MARKER.ENTER) ?? interior.markers.find((m) => m.type === INTERIOR_MARKER.REST);
    await furnishBunnyHall({
      key: opts.bunnyHall, people, collider, origin, building: dfBlock.name ? `${dfBlock.name}:${recordIndex}` : null, layout: drawList.map((d) => d.key).join(),
      avoid: [...interior.doors.map((d) => [...doorWorldPosition(d), 1.4]).map(([x, y, z, r]) => [...parentPt(x, y, z), r]), ...interior.actionDoors.map((d) => [...parentPt(d.matrix[12], d.matrix[13], d.matrix[14]), 1.4])],
      way: enter ? [parentPt(enter.x, enter.y, enter.z)] : [],
      renderer, getTexture, uploadRecord, billboardSize, getGpuMesh, cpuModels, drawList, billboardBatches, lights, trs, worldAabb,
    });
  }

  const markers = interior.markers.map((m) => {
    const [x, y, z] = parentPt(m.x, m.y, m.z);
    return { ...m, x, y, z };
  });
  const enterMarkers = markers
    .filter((m) => m.type === INTERIOR_MARKER.ENTER || m.type === INTERIOR_MARKER.REST)
    .map((m) => [m.x, m.y, m.z]);
  const treasureMarkers = markers
    .filter((m) => m.type === INTERIOR_MARKER.TREASURE)
    .map((m) => [m.x, m.y, m.z]);

  const spawnPoints = interior.spawnPoints.map(([x, y, z]) => parentPt(x, y, z));

  const automapModel = buildRevealIndex(automapEntries);
  const automapRec = enterInteriorAutomap({
    dungeonEntranceDiscovered: !!opts.dungeonEntranceDiscovered,
  });
  bindAutomapLayout(automapRec, automapModel);
  registerAutomapConsoleCommands();
  const automapEntrance = Array.isArray(opts.entrance) ? [...opts.entrance] : null;
  let automapArrow = null;
  let automapArrowBounds = null;
  try {
    automapArrow = await getGpuMesh(99900);
    if (automapArrow) {
      await remapSubMeshes(cpuModels.get(99900)?.subMeshes, texRemap, climateArchive, deps);
      const acpu = cpuModels.get(99900);
      if (acpu?.positions?.length) automapArrowBounds = worldAabb(acpu.positions, identity());
    }
  } catch { automapArrow = null; }
  let automapScanT = SCAN_INTERVAL_S;
  placeHold?.settle();
  return {
    drawList,
    get staticBatch() {
      if (!staticBuilt) { staticBuilt = true; const m = staticBuilder.finish(); staticBatch = m ? renderer.createMesh(m) : null; }
      return staticBatch;
    },
    actions,
    automapModel,
    automapRecord: () => automapRec,
    automapEntrance: () => automapEntrance,
    automapArrow,
    automapArrowBounds,
    automapTick(dt, eye, fwd) {
      automapScanT += dt;
      if (automapScanT < SCAN_INTERVAL_S) return;
      automapScanT = (automapScanT - SCAN_INTERVAL_S) % SCAN_INTERVAL_S;
      automapRevealTick(automapRec, {
        eye, fwd, collider, model: automapModel,
        isDoorBucket: (k) => actions.objects.get(k)?.kind === 'door',
      });
      automapEntranceTick(automapRec, automapEntrance, capsuleCentreFromEye(eye), collider);
      automapTrailTick(automapRec, eye);
    },
    dynamicDraws,
    billboardBatches,
    flatAnims,
    rotors,
    parentPt,
    lights,
    roomLamps: Object.freeze(lights.slice()),
    get iilFireplaces() { return iilFireplaces.filter((f) => !f.baseKey || !!base?.row?.(f.baseKey)); },
    texRemap,
    floorMaterials,
    markers,
    people,
    charDraws,
    animateChars,
    flatCount: interior.flats.length,
    ladders,
    containers,
    shelves,
    tables,
    beds,
    chairs,
    base,
    enterMarkers,
    treasureMarkers,
    spawnPoints,
    getRandomSpawnPoint: (roll = Math.random) =>
      (spawnPoints.length === 0 ? null : spawnPoints[Math.floor(roll() * spawnPoints.length)]),
    doors: interior.doors.map((d) => ({ ...d, matrix: parent(d.matrix) })),
    collider,
    destroy() {
      peopleBuilt = false;
      exitInteriorAutomap();
      for (const r of rotors) { r.hum?.stop(); r.hum = null; }
      for (const b of billboardBatches) renderer.destroyBatch(b);
      for (const b of base?.outBatches() ?? []) renderer.destroyBatch(b);
      if (staticBatch) { renderer.destroyMesh(staticBatch); staticBatch = null; }
      fittedDoors.destroy();
      for (const mesh of propMeshes.splice(0)) renderer.destroyMesh(mesh);
      // The per-race voxel rig meshes are minted per context, so each exit destroys them.
      for (const rg of _raceMeshes?.values?.() ?? []) renderer.destroyMesh(rg.mesh);
      // placeHold is released last, after this room's own GL objects are gone.
      _raceMeshes?.clear?.(); placeHold?.release();
    },
  };
}
