// BUNNYFALL: Forts of Daggerfall, the port of FortDivia.cs (Fort Divia: the fort raised on three terraced enceintes
// with their retaining walls, the two ascents and the ruined barbican). Mixed into FortLevel (fortLevel.js).
import { add, len, sub, lookRotation } from './fortKit.js';

const DIVIA_HEIGHT = 10, LOWER_TERRACE = -9.75, MIDDLE_TERRACE = -5;

export const diviaParts = {
  /** How far the whole fort stands over its block (FortLevel.cs lifts it before building). */
  diviaHeight() { return DIVIA_HEIGHT; },
  buildDivia() {
    const edge = -this.HalfZ - 3, HalfX = this.HalfX;
    this.diviaTerrace('Lower enceinte', HalfX + 14, -edge + 12, -DIVIA_HEIGHT - 1, LOWER_TERRACE, true);
    this.diviaTerrace('Middle enceinte', HalfX + 9, -edge + 6, LOWER_TERRACE - 0.1, MIDDLE_TERRACE, true);
    this.diviaTerrace('Summit', HalfX + 4, -edge, MIDDLE_TERRACE - 0.1, 0, false);
    const lowerFoot = [-16, LOWER_TERRACE, edge - 9.5], lowerTop = [15, MIDDLE_TERRACE, edge - 9.5];
    const upperFoot = [15, MIDDLE_TERRACE, edge - 3.5], upperTop = [0, 0, edge - 3.5];
    this.Stairs('Divia lower ascent', lowerFoot, lowerTop, 3.2);
    this.Stairs('Divia upper ascent', upperFoot, upperTop, 3.2);
    // Keep the raised landing faces clear of the courts and lap only the last tread of each flight.
    this.Box('Divia middle landing', [15, MIDDLE_TERRACE - 0.14, edge - 5.15], [3.4, 0.36, 5.5], 1);
    this.Box('Divia middle landing approach', [15.65, MIDDLE_TERRACE - 0.14, edge - 9.35], [2.1, 0.36, 2.9], 1);
    this.Box('Divia summit landing', [0, -0.14, edge - 0.25], [3.4, 0.36, 3.3], 1);
    this.Box('Divia summit landing approach', [-0.7, -0.14, edge - 3.1], [2.0, 0.36, 2.4], 1);
    // The path reaches the lowest court through a small ruined barbican, then doubles back uphill.
    this.TravelArrival = add(lowerFoot, [0, 0, -3.9]);
    this.ArrivalYaw = 0;
    this.Box('Divia barbican approach', [-16, LOWER_TERRACE - 0.09, edge - 12.1], [3.4, 0.26, 4.6], 1);
    for (const s of [-1, 1]) this.Box('Divia barbican pier', [-16 + s * 2.15, LOWER_TERRACE + 1.1, edge - 11.85], [0.95, 2.25, 1.5], 0);
    this.kit.prism('Divia intermediate bastion', [HalfX + 7.25, 0, 3.7], 3.2, 16, 0, LOWER_TERRACE, MIDDLE_TERRACE + 0.35, 0, true);
    this.DiviaRoute = [this.TravelArrival, lowerFoot, lowerTop, upperFoot, upperTop, this.Arrival];
    this.hookSpot('divia-route', 'route', this.TravelArrival, { route: this.DiviaRoute });
  },
  /** One terrace: a rounded-square court on a retaining wall, a parapet round its edge where `curtain` is set. */
  diviaTerrace(name, halfX, halfZ, bottom, top, curtain) {
    const sides = 40, outline = [];
    for (let i = 0; i < sides; i++) {
      const angle = ((i + 0.5) * 2 * Math.PI) / sides, x = Math.cos(angle), z = Math.sin(angle);
      outline.push([halfX * Math.sign(x) * Math.pow(Math.abs(x), 0.36), top, halfZ * Math.sign(z) * Math.pow(Math.abs(z), 0.36) + 0.9 * x]);
    }
    const floor = [[0, top, 0], ...outline], triangles = [], walls = [], uv = [], wallTriangles = [];
    let u = 0;
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides, k = walls.length, a = outline[i], b = outline[j], width = len(sub(a, b));
      triangles.push(0, j + 1, i + 1);
      walls.push([a[0], bottom, a[2]], a, b, [b[0], bottom, b[2]]);
      uv.push([u, bottom / 2], [u, top / 2], [u + width / 2, top / 2], [u + width / 2, bottom / 2]);
      wallTriangles.push(k, k + 1, k + 2, k, k + 2, k + 3);
      u += width / 2;
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      if (curtain && (mid[2] > -halfZ + 4.5 || Math.abs(mid[0]) > 21)) this.Box(`${name} parapet`, add(mid, [0, 0.49, 0]), [0.68, 0.98, width + 0.22], 0, null, lookRotation(sub(b, a)));
    }
    // The court took the C#'s untextured natural-ground material; the climate's dirt stands in.
    this.kit.meshOf(`${name} court`, floor, floor.map((p) => [p[0] / 2, p[2] / 2]), triangles, 8, true);
    this.kit.meshOf(`${name} retaining wall`, walls, uv, wallTriangles, 0, true);
  },
};
