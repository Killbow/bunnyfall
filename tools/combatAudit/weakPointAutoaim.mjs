#!/usr/bin/env node
// RNG audit probe: a locked ability shot (rig.js: autoaimFoe -> camToward, chestShare 0.62) is a straight shaft from
// playerShotOrigin; where does it first touch the body test, and is that in previewDamage's weak point (top 22%)?
// Diagnostic only. Run: node tools/combatAudit/weakPointAutoaim.mjs
import { AUTOAIM, camToward } from '../../src/combat/abilities/autoaim.js';
import { abilityLook } from '../../src/combat/abilities/capstones.js';
import { playerShotOrigin, missileHitsCapsule, ARROW_FLIGHT_SPEED } from '../../src/magic/spellcast.js';

const WEAK = 0.78;
function contact(eyeY, dist, h, speed = ARROW_FLIGHT_SPEED * 1.4, dt = 1 / 60) {
  const foe = { ai: { feet: [0, 0, dist], height: h } };
  const cam = { pos: [0, eyeY, 0], yaw: 0, pitch: 0 };
  const aim = camToward(cam, foe);
  const dir = abilityLook(aim);
  const p = playerShotOrigin(cam.pos, dir, null);
  for (let t = 0; t < 4; t += dt) {
    p[0] += dir[0] * speed * dt; p[1] += dir[1] * speed * dt; p[2] += dir[2] * speed * dt;
    if (missileHitsCapsule(p, foe.ai.feet, h)) return (p[1] - foe.ai.feet[1]) / h;
  }
  return null;
}
console.log(`chestShare ${AUTOAIM.chestShare}, weak point at >= ${WEAK} of height; contact height share by eye height and range:`);
for (const h of [1.8, 3.0]) for (const eyeY of [1.6, 4, 8]) {
  const cells = [3, 6, 10, 20, 30, 45].map((d) => { const s = contact(eyeY, d, h); return `${d}m ${s == null ? '-' : s.toFixed(2)}${s != null && s >= WEAK ? '*' : ''}`; });
  console.log(`  foe ${h} m, eye ${eyeY} m: ${cells.join('  ')}`);
}
