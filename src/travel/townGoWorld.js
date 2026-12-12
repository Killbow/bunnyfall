// @ts-check
// Wires click-to-go (travel/townGo.js) into the world: the walk's steering before the motor, the end of the tracking
// after it, and the teal line on the street in the translucent pass.
import { createTownGo } from './townGo.js';
import { createObjectiveLine } from '../player/objectiveLine.js';

export const TOWN_GO_LINE_STYLE = Object.freeze([
  Object.freeze({ color: Object.freeze([.03, .32, .25]), alpha: .55, style: Object.freeze({ dash: 100, gap: 0, lift: .07, half: .16 }) }),
  Object.freeze({ color: Object.freeze([.36, .79, .65]), alpha: .95, style: Object.freeze({ dash: 100, gap: 0, lift: .075, half: .045 }) }),
]);

/**
 * @param {Parameters<typeof createTownGo>[0] & {
 *   renderer: any,
 *   hidden: () => boolean,
 *   ground: (x: number, z: number) => number,
 * }} host
 * @param {{ register: (addon: Record<string, any>) => void }} worldAddons
 */
export function wireTownGo(host, worldAddons) {
  const townGo = createTownGo(host);
  const line = createObjectiveLine({
    on: () => !!townGo.tracked(),
    hidden: host.hidden,
    feet: () => host.feet(),
    target: () => { const m = townGo.compassMark(); return m ? { space: 'world', at: [m[0], 0, m[1]] } : null; },
    ground: host.ground,
    navMesh: () => null,
    // The street route is already clear and sampled on the ground; a straight run the smoothing tries is refused, so
    // it never cuts a corner through a building.
    clear: () => false,
    route: () => townGo.linePoints(host.ground),
    style: TOWN_GO_LINE_STYLE,
  });
  worldAddons.register({
    motorAxes: (axes, mv, yaw) => townGo.steer(axes, mv, yaw),
    postMotor: () => townGo.tick(),
    translucentDraw: () => line.draw(host.renderer),
    dispose: () => line.dispose(),
  });
  return townGo;
}
