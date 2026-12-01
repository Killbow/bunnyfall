#!/usr/bin/env node
// RNG audit probe (RNG-06; R5.4): a locked ability shot is a straight shaft from playerShotOrigin; where does it first
// strike the body (arrowFlight.js shaftStrikePoint, the swept test since R5.4), and is that in previewDamage's weak point
// (top 22%)? "chest lock" is camToward at chestShare 0.62, which every shot used before R5.4 and shots without a
// weak-point bonus still use; "head aim" is the player's crosshair on the head (0.9 of the height) with
// shotAimToward(keepHeight), which weak-point shots use since R5.4. Diagnostic only.
// Run: node tools/combatAudit/weakPointAutoaim.mjs
import { AUTOAIM, camToward, shotAimToward } from '../../src/combat/abilities/autoaim.js';
import { abilityLook } from '../../src/combat/abilities/capstones.js';
import { playerShotOrigin, ARROW_FLIGHT_SPEED } from '../../src/magic/spellcast.js';
import { shaftStrikePoint } from '../../src/combat/arrowFlight.js';

const WEAK = 0.78;
function contact(eyeY, dist, h, headAim, speed = ARROW_FLIGHT_SPEED * 1.4, dt = 1 / 60) {
  const foe = { ai: { feet: [0, 0, dist], height: h } };
  const at = [0, h * 0.9, dist];
  const cam = { pos: [0, eyeY, 0], yaw: 0, pitch: headAim ? Math.atan2(at[1] - eyeY, dist) : 0 };
  const aim = headAim ? shotAimToward(cam, foe, true) : camToward(cam, foe);
  const dir = abilityLook(aim);
  let p = playerShotOrigin(cam.pos, dir, null);
  for (let t = 0; t < 4; t += dt) {
    const q = [p[0] + dir[0] * speed * dt, p[1] + dir[1] * speed * dt, p[2] + dir[2] * speed * dt];
    const at = shaftStrikePoint(p, q, foe.ai.feet, h);
    if (at) return (at[1] - foe.ai.feet[1]) / h;
    p = q;
  }
  return null;
}
console.log(`chestShare ${AUTOAIM.chestShare}, weak point at >= ${WEAK} of height; contact height share by eye height and range:`);
for (const headAim of [false, true]) {
  console.log(headAim ? 'head aim (crosshair at 0.9 of the height, weak-point shots since R5.4):' : 'chest lock (every shot before R5.4; shots without a weak-point bonus):');
  for (const h of [1.8, 3.0]) for (const eyeY of [1.6, 4, 8]) {
    const cells = [3, 6, 10, 20, 30, 45].map((d) => { const s = contact(eyeY, d, h, headAim); return `${d}m ${s == null ? '-' : s.toFixed(2)}${s != null && s >= WEAK ? '*' : ''}`; });
    console.log(`  foe ${h} m, eye ${eyeY} m: ${cells.join('  ')}`);
  }
}
