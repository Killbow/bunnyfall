// F4 (renaissance FEEL-04) in the real weapon rig on the node bench: holding a bow's draw plays the full-draw cue
// (SOUND.EquipBow) and flashes the crosshair once, when the draw reaches RANGED.DRAW.fullDrawMs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBench, hasArena2 } from './lib/bench.mjs';
import { SOUND } from '../src/audio/soundClips.js';
import { RANGED } from '../src/combat/balance/ranged.js';
import { crosshairFlashing } from '../src/ui/hudCrosshair.js';
import { equipItem } from '../src/characters/equip.js';

test('a held draw is marked once at full draw', { skip: !hasArena2() && 'needs ARENA2' }, async () => {
  const b = await createBench({ preset: 'redguard-archer' });
  // The archer starts with a sword drawn and the bows in the pack: take up the Long Bow as the game equips it.
  equipItem(b.entity, b.entity.items.find((it) => it.name === 'Long Bow'));
  b.entity.equipCountdown = 0;
  b.step(2);
  assert.ok(b.machine.isBow, `the archer holds a bow (${b.weapon.weapon?.name})`);
  const draw = () => b.weapon.gesture(0, 0, true, b.dt, 1, { bowDrawback: true });
  let startedAt = null, flashSeen = false;
  for (let i = 0; i < 90; i++) {
    draw();
    if (startedAt == null && b.machine.state === 'StrikeUp') startedAt = b.now();
    b.step();
    if (crosshairFlashing()) flashSeen = true;
  }
  const cues = b.clips.filter((c) => c.clip === SOUND.EquipBow);
  assert.equal(cues.length, 1, JSON.stringify(b.clips));
  const after = (cues[0].at - startedAt) * 1000;
  assert.ok(after >= RANGED.DRAW.fullDrawMs - 1 && after <= RANGED.DRAW.fullDrawMs + 100, `cue ${after.toFixed(0)} ms into the draw`);
  assert.ok(flashSeen, 'the crosshair flashed');
});
