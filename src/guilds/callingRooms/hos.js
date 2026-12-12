// @ts-check
// BUNNYFALL: the House of Spiders' parlour (net/callingLaw.js, the Open Web): ash stone under dark beams, the Loom
// against the north wall with the Bay's map and the House's threads on it, a reading table with the House Ledger,
// cushions round a low tray, the Tribunal's banners and silk in the corners. Rena Telvayn keeps it.
import { MeshBench, prism } from '../../world/galleonMesh.js';
import { meshOf, block, cushion, flameQuads, UP } from '../../world/decorMeshKit.js';
import { MAP_WIDTH, MAP_HEIGHT } from '../../formats/woodsFile.js';
import { REGION_NAMES } from '../../formats/mapsTables.js';
import { CALLING_ROOM_ARCHIVE, ROOM_TEX as T, paintLoomMap, loomMapArt } from '../callingRoomArt.js';
import { ROOM_HALF_X, ROOM_HALF_Z, ROOM_H, roomShell, light, DOOR_LIGHTS, WOOD_TILE } from '../callingRoomModel.js';
import { renaLines, renaWhisper, loomLines, ledgerLines } from '../callingRoomWords.js';
import { t } from '../../ui/textManager.js';

/** The House of Spiders' parlour. @returns {any} */
function hosRoomModel() {
  const b = new MeshBench(CALLING_ROOM_ARCHIVE), X = ROOM_HALF_X, Z = ROOM_HALF_Z, H = ROOM_H;
  roomShell(b, { wall: T.stone, floor: T.floor, door: T.door });
  // Silk strung across the four upper corners: quads of web-hung stone just off each wall, the web's centre in the corner.
  const cw = 1.4, ch = 1.2, e = 0.01;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = sx * (X - e), czz = sz * (Z - e);
    // On the side wall (x), running from the corner along z.
    const side = [[cx, H, sz * Z], [cx, H, sz * (Z - cw)], [cx, H - ch, sz * (Z - cw)], [cx, H - ch, sz * Z]];
    b.poly(T.webStone, side, [[0, 1], [1, 1], [1, 1 - ch / cw], [0, 1 - ch / cw]], [-sx, 0, 0]);
    // On the end wall (z), running from the corner along x.
    const end = [[sx * X, H, czz], [sx * (X - cw), H, czz], [sx * (X - cw), H - ch, czz], [sx * X, H - ch, czz]];
    b.poly(T.webStone, end, [[0, 1], [1, 1], [1, 1 - ch / cw], [0, 1 - ch / cw]], [0, 0, -sz]);
  }
  // The Loom: a timber frame against the north wall, the Bay's map strung across it, loose threads to the beams.
  const lz0 = 3.95, lz1 = 4.15, lx = 1.95, mapX = 1.78, mapY0 = 0.85, mapY1 = 2.63;
  for (const s of [-1, 1]) block(b, T.timber, [s > 0 ? lx - 0.16 : -lx, 0, lz0], [s > 0 ? lx : -lx + 0.16, 3.1, lz1], { tile: WOOD_TILE });
  block(b, T.timber, [-lx - 0.12, 2.72, lz0 - 0.03], [lx + 0.12, 2.94, lz1], { tile: WOOD_TILE });
  block(b, T.timber, [-lx, 0.55, lz0 - 0.03], [lx, 0.76, lz1], { tile: WOOD_TILE });
  b.poly(T.loom, [[-mapX, mapY0, lz0 + 0.06], [mapX, mapY0, lz0 + 0.06], [mapX, mapY1, lz0 + 0.06], [-mapX, mapY1, lz0 + 0.06]],
    [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0, -1]);
  for (let k = 0; k < 7; k++) {
    const x = -lx + 0.25 + k * ((2 * lx - 0.5) / 6);
    prism(b, T.silk, [x, 2.94, lz0 + 0.05], [x * 0.6, H - 0.32, 3.0 + (k % 2) * 0.2], 0.008, 0.008, 3, { caps: [false, false] });
  }
  for (const s of [-1, 1]) prism(b, T.iron, [s * (lx + 0.02), 3.1, (lz0 + lz1) / 2], [s * (lx + 0.02), 3.22, (lz0 + lz1) / 2], 0.05, 0.0, 6);
  // Two weights hung from the Loom's lower bar.
  for (const x of [-1.2, -0.4, 0.4, 1.2]) {
    prism(b, T.silk, [x, 0.55, lz0 + 0.02], [x, 0.3, lz0 + 0.02], 0.006, 0.006, 3, { caps: [false, false] });
    prism(b, T.iron, [x, 0.3, lz0 + 0.02], [x, 0.18, lz0 + 0.02], 0.045, 0.035, 6);
  }
  // Banners of the Three on the side walls, on iron rods.
  for (const s of [-1, 1]) for (const [z0, z1] of [[-2.6, -1.4], [1.4, 2.6]]) {
    const x = s * (X - 0.03), y0 = 1.15, y1 = 3.3;
    b.poly(T.banner, [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], s > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[1, 0], [0, 0], [0, 1], [1, 1]], [-s, 0, 0]);
    prism(b, T.iron, [x - s * 0.02, y1 + 0.05, z0 - 0.1], [x - s * 0.02, y1 + 0.05, z1 + 0.1], 0.018, 0.018, 6);
    for (const z of [z0 + 0.3, z1 - 0.3]) prism(b, T.banner, [x - s * 0.005, y0, z], [x - s * 0.005, y0 - 0.22, z], 0.03, 0.0, 4);
  }
  // The reading table on the east side, its ledger open, two candles; a stool before it.
  const tx = 2.3, tz = 1.45;
  block(b, T.timber, [tx - 0.6, 0.72, tz - 0.42], [tx + 0.6, 0.8, tz + 0.42], { tile: WOOD_TILE });
  for (const [dx, dz] of [[-0.52, -0.34], [0.52, -0.34], [0.52, 0.34], [-0.52, 0.34]]) block(b, T.timber, [tx + dx - 0.04, 0, tz + dz - 0.04], [tx + dx + 0.04, 0.72, tz + dz + 0.04], { tile: WOOD_TILE });
  b.poly(T.ledger, [[tx - 0.3, 0.805, tz - 0.22], [tx + 0.3, 0.805, tz - 0.22], [tx + 0.3, 0.805, tz + 0.22], [tx - 0.3, 0.805, tz + 0.22]], [[0, 1], [0, 0], [1, 0], [1, 1]], UP);
  for (const [dx, dz] of [[-0.45, 0.3], [0.45, 0.3]]) {
    prism(b, T.wax, [tx + dx, 0.8, tz + dz], [tx + dx, 1.0, tz + dz], 0.025, 0.025, 6);
    flameQuads(b, T.wax, [tx + dx, 1.0, tz + dz], 0.02, 0.07);
  }
  cushion(b, T.cushion, [tx - 0.95, 0, tz - 0.25], [tx - 0.45, 0.45, tz + 0.25], 0.05);
  // Cushions round a low tray on the west side, where the House sits to talk.
  block(b, T.timber, [-2.65, 0.26, -0.8], [-1.75, 0.32, 0.1], { tile: WOOD_TILE });
  for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [0.35, 0.35], [-0.35, 0.35]]) block(b, T.timber, [-2.2 + dx - 0.03, 0, -0.35 + dz - 0.03], [-2.2 + dx + 0.03, 0.26, -0.35 + dz + 0.03], { tile: WOOD_TILE });
  for (const [x, z] of [[-2.2, -1.35], [-2.2, 0.65], [-1.25, -0.35]]) cushion(b, T.cushion, [x - 0.3, 0, z - 0.3], [x + 0.3, 0.18, z + 0.3], 0.05);
  return meshOf(b, 'The Open Web');
}

const LOOM = 'calling:loom', LEDGER = 'calling:ledger';

/** Paint the Loom: the Bay, the House's hall a knot, and its regions' threads from it. */
function paintWeb(api, data) {
  const w = api.world();
  const web = Array.isArray(data?.web) ? data.web : [];
  const hallPx = data?.hallPx ?? (Number.isFinite(data?.hallMap) ? w?.townPixel?.(data.hallMap) : null);
  const threads = web.map((x) => { const c = w?.regionCentre?.(x.region); return c ? { ...c, weight: x.xp } : null; }).filter(Boolean);
  const hall = hallPx ? { u: (hallPx.px + 0.5) / MAP_WIDTH, v: (hallPx.py + 0.5) / MAP_HEIGHT } : null;
  paintLoomMap(api.renderer, loomMapArt({ land: (u, v) => w?.land?.(u, v) ?? 0, region: w?.region ?? null, hall, threads: /** @type {any[]} */ (threads) }));
}

export const HOS_ROOM = Object.freeze({
  tag: 'HOS',
  model: hosRoomModel,
  lights: Object.freeze([...DOOR_LIGHTS, light([2.3, 1.15, 1.45], 6, 0.8, [1.0, 0.86, 0.6]), light([0, 2.4, 2.6], 7, 1.1, [0.92, 0.9, 1.0])]),
  keeperAt: Object.freeze([-2.35, 0, 3.0]),
  pieces: Object.freeze([
    Object.freeze({ key: LOOM, title: 'The Loom', box: Object.freeze({ min: [-1.95, 0.4, 3.85], max: [1.95, 3.1, 4.2] }) }),
    Object.freeze({ key: LEDGER, title: 'The House Ledger', box: Object.freeze({ min: [1.75, 0.6, 1.0], max: [2.85, 1.0, 1.9] }) }),
  ]),
  paint: paintWeb,
  /** @param {any} api */
  talk(api) {
    const say = (topic) => api.dialog(topic === 'whisper' ? renaWhisper(api.data()?.web ?? null, REGION_NAMES, api.seed()) : renaLines(topic), options());
    const options = () => [
      { code: 'KeyW', label: t('calling.rena.who', 'W: who are you?'), action: () => say('who') },
      { code: 'KeyL', label: t('calling.rena.loom', 'L: the Loom'), action: () => say('loom') },
      { code: 'KeyH', label: t('calling.rena.house', 'H: the House'), action: () => say('house') },
      { code: 'KeyR', label: t('calling.rena.whisper', 'R: any rumours?'), action: () => say('whisper') },
    ];
    api.dialog(renaLines('greet'), options());
  },
  /** @param {any} api @param {string} key */
  press(api, key) {
    if (key === LOOM) { const d = api.data(); api.dialog(loomLines(d ? (Array.isArray(d.web) ? d.web : []) : null, REGION_NAMES)); return true; }
    if (key === LEDGER) {
      const w = api.world(), io = w?.io?.();
      if (!io || !w?.chronicle) { api.dialog(ledgerLines(null)); return true; }
      w.chronicle(io).then((r) => api.dialog(ledgerLines(r?.ok ? r.data : null)), () => api.dialog(ledgerLines(null)));
      return true;
    }
    return false;
  },
});
