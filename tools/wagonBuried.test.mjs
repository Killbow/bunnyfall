// A deployed wagon left where a rock formation now stands is found inside the rock and moved to open ground.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Collider } from '../src/player/collider.js';
import { buildFormation } from '../src/world/rockFormationMesh.js';
import { DeployedWagonVisual, createHorseCartRuntime } from '../src/travel/horseCart.js';
import { raycastAllOver, solidAround } from '../src/travel/horseCartPool.js';
import { WAGON_MODE, HORSE_MODE } from '../src/travel/horseCartLaw.js';
import { quatRotate } from '../src/world/quat.js';

const GROUND = 10, RATIO = 40;   // world units per scene metre, as in the Wild
function world() {
  const col = new Collider(() => GROUND, () => GROUND);
  const rock = buildFormation({ w: 9, d: 7, h: 6, layer: 0, root: 2, seed: 4242, kind: 'crag', detail: 0.4 });
  col.addMesh('rock', rock.solid.positions, rock.solid.indices, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, GROUND, 0, 1]));
  const phys = { raycastAll: (o, d, m) => raycastAllOver(col, o, d, m), inSolid: (p) => solidAround(col, p), log: null };
  return { col, phys };
}
const parts = { wheelLeftPivot: [-0.8, 0.45, -0.9], wheelRightPivot: [0.8, 0.45, -0.9], wheelRadius: 0.45, bounds: { min: [-1, 0, -2.4], max: [1, 2.2, 1.6] } };

test('a wagon posed inside a rock is buried; one in the open is not', () => {
  const { phys } = world();
  const inside = new DeployedWagonVisual(parts, [0, GROUND, 0], [0, 0, 1], 0, 750, phys, 0);
  assert.equal(inside.isGrounded, true);
  assert.equal(inside.buried, true);
  const open = new DeployedWagonVisual(parts, [14, GROUND, 0], [0, 0, 1], 0, 750, phys, 0);
  assert.equal(open.isGrounded, true);
  assert.equal(open.buried, false);
});

test('solidAround: a point under a roof over open ground is not inside a solid', () => {
  const col = new Collider(() => 0, () => 0);
  // One upward-facing quad at y 4 (a roof seen from below is met from behind only if it faces up).
  col.addMesh('roof', new Float32Array([-5, 4, -5, 5, 4, -5, 5, 4, 5, -5, 4, 5]), new Uint32Array([0, 2, 1, 0, 3, 2]), new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
  assert.equal(solidAround(col, [0, 1, 0]), false);
});

test('the runtime moves a buried saved wagon to open ground and keeps it in the same map pixel', () => {
  const { phys } = world();
  let changed = 0;
  const rt = createHorseCartRuntime({
    say: () => {}, settings: () => ({}), phys, ready: () => true, now: () => 0, log: { info() {}, warn() {}, error() {} },
    transport: { hasCart: () => true, hasHorse: () => true, isOnShip: () => false, get: () => 0, set() {} },
    enterExit: { isPlayerInside: () => false },
    gps: { scenePosition: () => [0, GROUND, 0], worldX: () => 100000, worldZ: () => 100000, currentMapPixel: () => ({ x: 1, y: 1 }) },
    player: { position: () => [20, GROUND, 0], forward: () => [0, 0, 1] },
    streaming: { ratio: () => RATIO, isReady: () => true, isInit: () => false, mapPixelX: () => 1, mapPixelY: () => 1 },
    worldCoordToMapPixel: () => ({ x: 1, y: 1 }),
    presentation: { wagonParts: () => parts, onChanged: () => { changed++; } },
  });
  rt.restoreSaveData({ ...rt.newSaveData(), Mode: WAGON_MODE.Deployed, HorseMode: HORSE_MODE.HitchedToWagon, WorldX: 100000, WorldZ: 100000, HeadingX: 0, HeadingZ: 1 });
  rt.lateUpdate(0.016);
  const s = rt.getSaveData();
  assert.equal(s.Mode, WAGON_MODE.Deployed);
  const at = [(s.WorldX - 100000) / RATIO, GROUND, (s.WorldZ - 100000) / RATIO];
  const moved = Math.hypot(at[0], at[2]);
  assert.ok(moved > 0, 'the anchor moved');
  const after = new DeployedWagonVisual(parts, at, [0, 0, 1], 0, 750, phys, 0);
  assert.equal(after.isGrounded, true);
  assert.equal(after.buried, false);
  // Every half-metre sample of its footprint at axle height is out of the rock.
  const b = parts.bounds;
  for (let x = b.min[0]; x <= b.max[0] + 1e-6; x += 0.5) for (let z = b.min[2]; z <= b.max[2] + 1e-6; z += 0.5) {
    const q = quatRotate(after.rotation, [x, 0.45, z]);
    assert.equal(phys.inSolid([after.position[0] + q[0], after.position[1] + q[1], after.position[2] + q[2]]), false, `sample ${x},${z}`);
  }
  assert.ok(changed > 0);
  assert.equal(rt.view().deployed.buried, false);
});
