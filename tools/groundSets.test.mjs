// The snow lane's twin ground set (src/world/groundSets.js) over texture mods of two sizes: which mod's winter tiles
// fill the twin's winter half, and that the classic lane's winter set keeps Daggerfall Unity's lookup.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGroundSets } from '../src/world/groundSets.js';
import { twinKey } from '../src/weather/snowCoverHost.js';
import { GROUND_LAYERS } from '../src/world/city/pavingArt.js';
import {
  DFMOD_OFF_PREF,
  DFMOD_SHIPPED_PREF,
  SNOWLESS_FILE_NAME,
  setShippedDfmods,
  winterGroundSnowless,
  _resetDfmodForTests,
} from '../src/mods/dfmodTextures.js';
import { clearTextureReplacements, setTextureReplacements } from '../src/render/textureReplacement.js';
import { setValue } from '../src/platform/settings.js';
import { setPref } from '../src/ui/uiPrefs.js';

const RECORDS = 56;
const HOLD = { tileArray() {} };
// The summer pack's pictures are four times the size of the winter records pack's, as a 256-texel pack beside a
// 64-texel one.
const LARGE = 4;
const SMALL = 1;

// Every picture gets a number, and every texel of it carries that number, so a drawn layer names its source.
const labelsById = [''];
function pictureOf(label, size) {
  let id = labelsById.indexOf(label);
  if (id < 0) {
    id = labelsById.length;
    labelsById.push(label);
  }
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = id & 255;
    data[i + 1] = id >> 8;
    data[i + 3] = 255;
  }
  return { width: size, height: size, data };
}
// The label of the picture a layer was drawn from, or '' for Daggerfall's own record.
const sourceOf = (layer) => labelsById[layer.colors[0] + layer.colors[1] * 256];
const sliceLabel = (fileName, archive, record) => `${fileName}: ${archive}-TexArray slice ${record}`;
const recordLabel = (fileName, archive, record) => `${fileName}: ${archive}_${record}-0`;

const arraysOf = (archives, size, depth = RECORDS) => archives.map((archive) => ({ name: `${archive}-TexArray`, size, depth }));
const recordsOf = (archive, size) => Array.from({ length: RECORDS }, (_, record) => ({ name: `${archive}_${record}-0`, size }));

const SUMMER_PACK = { fileName: 'summer pack', arrays: arraysOf([302, 303, 402, 403], LARGE) };
// Winter records at the small size, loaded after the summer pack: Daggerfall Unity's lookup picks them for winter.
const WINTER_RECORDS = { fileName: 'winter records', deps: ['summer pack'], records: [...recordsOf(303, SMALL), ...recordsOf(403, SMALL)] };

// Each array a mod was asked to load, by `${fileName}: ${array name}`.
const arrayReads = new Map();

// A shipped mod in the texture-mod door's shape, switched on. `failing` names arrays whose load throws.
function shipped(mod) {
  const arrays = mod.arrays ?? [];
  const records = mod.records ?? [];
  return {
    key: `dfmod/${mod.fileName}.dfmod`,
    on: true,
    index: {
      title: mod.fileName,
      deps: (mod.deps ?? []).map((name) => [name, false, false]),
      textures: records.map((r) => [r.name, r.size, r.size]),
      arrays: arrays.map((a) => [a.name, a.size, a.size, a.depth ?? RECORDS]),
      xml: {},
    },
    open: () => ({
      async rgba(name) {
        const record = records.find((r) => r.name === name);
        return pictureOf(`${mod.fileName}: ${name}`, record.size);
      },
      async layers(name) {
        const read = `${mod.fileName}: ${name}`;
        arrayReads.set(read, (arrayReads.get(read) ?? 0) + 1);
        if (mod.failing?.includes(name)) throw new Error('the array would not load');
        const array = arrays.find((a) => a.name === name);
        const archive = Number.parseInt(name, 10);
        return Array.from({ length: array.depth ?? RECORDS }, (_, slice) => pictureOf(sliceLabel(mod.fileName, archive, slice), array.size));
      },
      close() {},
    }),
  };
}

// The door with only `mods` registered, in their load order.
function useMods(...mods) {
  _resetDfmodForTests();
  setValue('Enhancements', 'AssetInjection', 'True');
  setPref(DFMOD_OFF_PREF, []);
  setPref(DFMOD_SHIPPED_PREF, {});
  clearTextureReplacements();
  arrayReads.clear();
  setShippedDfmods(mods.map(shipped));
}

// A classic TEXTURE file as the hosts hand it: every record 1x1, opaque, picture id 0.
const classicTexture = {
  recordCount: RECORDS,
  getDFBitmap: (record) => record,
  getColor32: () => ({ width: 1, height: 1, colors: Uint8Array.of(0, 0, 0, 255) }),
};

// The ground sets over a renderer that keeps each uploaded array's layers under its key. `onTexture` hears each classic
// texture file the sets ask for, one microtask after the ask, as a texture that is already loaded answers.
function groundWorld({ onTexture = () => {} } = {}) {
  const tileArrays = new Map();
  const renderer = {
    tileArrays,
    *uploadTileArraySteps(key, layers) {
      tileArrays.set(key, layers);
    },
    applyGroundSharpness() {},
  };
  const sets = createGroundSets({
    renderer,
    getTexture: async (archive) => {
      await null;
      onTexture(archive);
      return classicTexture;
    },
    labGrass: null,
    breathe: async () => {},
    grassRecords: new Map(),
    floorRecords: new Map(),
    groundPuddles: new Map(),
    groundMeanColour: new Map(),
    groundDrawnMeans: new Map(),
  });
  return { sets, tileArrays };
}

// The twin of `summer` with `winter` in it, as the snow lane loads it: [summer half, winter half].
async function loadTwin(world, summer, winter) {
  await world.sets.loadGroundSet(summer, HOLD, winter);
  const twin = world.tileArrays.get(twinKey(summer));
  // Each half is a whole ground set: Daggerfall's records, then the towns' paving (city/pavingArt.js GROUND_LAYERS).
  assert.equal(twin.length, 2 * GROUND_LAYERS);
  return [twin.slice(0, GROUND_LAYERS), twin.slice(GROUND_LAYERS)];
}

// A winter archive's own set, as the classic lane loads it.
async function loadClassicSet(world, archive) {
  await world.sets.loadGroundSet(archive, HOLD);
  return world.tileArrays.get(archive);
}

// Runs `body` with console.warn silenced, for the cases where the door reports a refused or failed set.
async function quietly(body) {
  const warn = console.warn;
  console.warn = () => {};
  try {
    return await body();
  } finally {
    console.warn = warn;
  }
}

test("the snow lane takes its winter tiles from the mod that dresses its summer ground, at that mod's size", async () => {
  useMods(SUMMER_PACK, WINTER_RECORDS);
  const [summer, winter] = await loadTwin(groundWorld(), 302, 303);
  for (let record = 0; record < RECORDS; record++) {
    assert.equal(sourceOf(summer[record]), sliceLabel('summer pack', 302, record));
    assert.equal(sourceOf(winter[record]), sliceLabel('summer pack', 303, record), `winter record ${record}`);
    assert.equal(winter[record].width, LARGE);
  }
});

test("the classic lane's winter set stays Daggerfall Unity's lookup, whether it loads before or after the twin", async () => {
  for (const twinFirst of [true, false]) {
    useMods(SUMMER_PACK, WINTER_RECORDS);
    const world = groundWorld();
    if (twinFirst) await loadTwin(world, 302, 303);
    const classicWinter = await loadClassicSet(world, 303);
    if (!twinFirst) await loadTwin(world, 302, 303);
    for (let record = 0; record < RECORDS; record++) {
      assert.equal(sourceOf(classicWinter[record]), recordLabel('winter records', 303, record), `twin first: ${twinFirst}, record ${record}`);
    }
  }
});

test("where the summer ground is not a mod's array, the twin's winter half is Daggerfall Unity's lookup", async () => {
  useMods({ ...WINTER_RECORDS, deps: [] });
  const [summer, winter] = await loadTwin(groundWorld(), 302, 303);
  assert.equal(sourceOf(summer[7]), '', "the summer ground is Daggerfall's own");
  for (let record = 0; record < RECORDS; record++) assert.equal(sourceOf(winter[record]), recordLabel('winter records', 303, record));
});

test("a summer mod whose winter array is not the archive's depth leaves the winter half to Daggerfall Unity's lookup", async () => {
  const deepWinter = { fileName: 'deep winter', deps: ['winter records'], arrays: [...arraysOf([402], LARGE), ...arraysOf([403], LARGE, 57)] };
  useMods(SUMMER_PACK, WINTER_RECORDS, deepWinter);
  // Daggerfall Unity refuses the 57-slice array and says so.
  const [summer, winter] = await quietly(() => loadTwin(groundWorld(), 402, 403));
  assert.equal(sourceOf(summer[7]), sliceLabel('deep winter', 402, 7));
  for (let record = 0; record < RECORDS; record++) assert.equal(sourceOf(winter[record]), recordLabel('winter records', 403, record));
});

test("the Snowless add-on's winter set is drawn exactly when the door says the winter ground is snowless", async () => {
  const addOn = (deps) => ({ fileName: SNOWLESS_FILE_NAME, deps, arrays: arraysOf([402, 403], LARGE) });

  // Loaded after the winter records, it decides 403 by Daggerfall Unity's lookup.
  useMods(SUMMER_PACK, WINTER_RECORDS, addOn(['summer pack', 'winter records']));
  assert.equal(winterGroundSnowless(403), true);
  let [, winter] = await loadTwin(groundWorld(), 402, 403);
  for (let record = 0; record < RECORDS; record++) assert.equal(sourceOf(winter[record]), sliceLabel(SNOWLESS_FILE_NAME, 403, record));

  // Loaded before them, it dresses the summer ground, but the winter ground wears snow: its snowless set is not paired.
  useMods(SUMMER_PACK, addOn(['summer pack']), { ...WINTER_RECORDS, deps: [SNOWLESS_FILE_NAME] });
  assert.equal(winterGroundSnowless(403), false);
  [, winter] = await loadTwin(groundWorld(), 402, 403);
  for (let record = 0; record < RECORDS; record++) assert.equal(sourceOf(winter[record]), recordLabel('winter records', 403, record));
});

test("a player's own loose winter record 0 keeps the winter half on Daggerfall Unity's lookup", async () => {
  useMods(SUMMER_PACK, WINTER_RECORDS);
  setTextureReplacements(['303_0-0.png'], async () => new Uint8Array([1]));
  // The loose picture is not a real PNG, and its failed decode is reported.
  const [, winter] = await quietly(() => loadTwin(groundWorld(), 302, 303));
  assert.equal(sourceOf(winter[1]), recordLabel('winter records', 303, 1), 'the records are sought loose first, then in the mods');
});

test("a summer half looked up before the texture packs were ready keeps its winter half on Daggerfall Unity's lookup", async () => {
  useMods();
  // The packs arrive between the summer half's lookup and the winter half's, as they can on an early boot.
  const world = groundWorld({
    onTexture: (archive) => {
      if (archive === 303) setShippedDfmods([SUMMER_PACK, WINTER_RECORDS].map(shipped));
    },
  });
  const [summer, winter] = await loadTwin(world, 302, 303);
  assert.equal(sourceOf(summer[46]), '', "the summer half is Daggerfall's own");
  for (let record = 0; record < RECORDS; record++) assert.equal(sourceOf(winter[record]), recordLabel('winter records', 303, record), `winter record ${record}`);
  assert.equal(arrayReads.get('summer pack: 303-TexArray'), undefined, "the summer pack's winter array is not read");
});

test("a summer pack whose summer array fails to load leaves the winter half on Daggerfall Unity's lookup", async () => {
  useMods({ ...SUMMER_PACK, failing: ['302-TexArray'] }, WINTER_RECORDS);
  const [summer, winter] = await quietly(() => loadTwin(groundWorld(), 302, 303));
  assert.equal(sourceOf(summer[46]), '', "the summer half is Daggerfall's own");
  for (let record = 0; record < RECORDS; record++) assert.equal(sourceOf(winter[record]), recordLabel('winter records', 303, record), `winter record ${record}`);
});
