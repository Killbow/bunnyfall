// @ts-check
// BUNNYFALL: the Fraternity's map room (net/callingWorkLaw.js, The Eyes): whitewashed walls and Hammerfell tiles, a
// long table under a painted map of the Bay where every Eye is a candle pinned to its region (a burned Eye's candle
// black), shelves of the School's books, and a lectern where recovered texts stack up as leads come in. Saren Vey,
// the School's Knight Mentor, keeps it.
import { MeshBench, prism } from '../../world/galleonMesh.js';
import { meshOf, block, flameQuads, UP } from '../../world/decorMeshKit.js';
import { CALLING_ROOM_ARCHIVE, ROOM_TEX as T, paintLive } from '../callingRoomArt.js';
import { ROOM_HALF_X, roomShell, table, sidePicture, light, DOOR_LIGHTS, WOOD_TILE } from '../callingRoomModel.js';
import { RT, mapArt } from './roomArt.js';
import { chooseRegion, numbered, logLines, stateMesh, workOf, offlineLines } from './roomKit.js';
import { BAY_REGIONS, EYE_COST, EYES_MAX, LEADS_FOR_LAB } from '../../net/callingWorkLaw.js';
import { t } from '../../ui/textManager.js';

const TABLE = 'calling:maptable', LECTERN = 'calling:lectern';
// The map lies on the table top from x -1.4..1.4, z -0.1..1.3 (u to +x, v from the far edge, north, toward the door).
const MAP = Object.freeze({ x0: -1.4, x1: 1.4, z0: -0.1, z1: 1.3, y: 0.83 });
const LECTERN_AT = [0, 0, 3.6];

function fratRoomModel() {
  const b = new MeshBench(CALLING_ROOM_ARCHIVE), X = ROOM_HALF_X;
  roomShell(b, { wall: RT.plaster, floor: RT.tiles, door: RT.doorFrat, wallTile: [2.5, 2.5] });
  // The long table and its map.
  table(b, T.timber, [0, 0, 0.6], 3.1, 1.7, 0.82);
  b.poly(RT.map, [[MAP.x0, MAP.y, MAP.z1], [MAP.x1, MAP.y, MAP.z1], [MAP.x1, MAP.y, MAP.z0], [MAP.x0, MAP.y, MAP.z0]], [[0, 1], [1, 1], [1, 0], [0, 0]], UP);
  // Chairs along it.
  for (const s of [-1, 1]) for (const z of [0.1, 1.1]) block(b, T.timber, [s * 1.95 - 0.22, 0, z - 0.22], [s * 1.95 + 0.22, 0.46, z + 0.22], { tile: WOOD_TILE });
  // The lectern at the north wall.
  const [lx, , lz] = LECTERN_AT;
  block(b, T.timber, [lx - 0.12, 0, lz - 0.12], [lx + 0.12, 1.0, lz + 0.12], { tile: WOOD_TILE });
  block(b, T.timber, [lx - 0.45, 0, lz - 0.35], [lx + 0.45, 0.06, lz + 0.35], { tile: WOOD_TILE });
  b.poly(T.ledger, [[lx - 0.38, 1.0, lz - 0.26], [lx + 0.38, 1.0, lz - 0.26], [lx + 0.38, 1.18, lz + 0.22], [lx - 0.38, 1.18, lz + 0.22]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 0.94, -0.33]);
  // Bookshelves down both side walls.
  for (const s of [-1, 1]) {
    for (const [z0, z1] of [[-1.6, 0.6], [1.0, 3.6]]) {
      sidePicture(b, RT.books, s, z0, z1, 0.3, 2.6, 0.32);
      for (const y of [0.3, 1.45, 2.6]) block(b, T.timber, [s > 0 ? X - 0.4 : -X, y - 0.05, z0], [s > 0 ? X : -X + 0.4, y, z1], { tile: WOOD_TILE });
      for (const z of [z0, z1]) block(b, T.timber, [s > 0 ? X - 0.4 : -X, 0, z - 0.04], [s > 0 ? X : -X + 0.4, 2.65, z + 0.04], { tile: WOOD_TILE });
    }
  }
  // Two candelabra on the table's ends.
  for (const x of [-1.35, 1.35]) {
    prism(b, T.iron, [x, 0.82, 1.45], [x, 1.1, 1.45], 0.02, 0.02, 6);
    prism(b, T.wax, [x, 1.1, 1.45], [x, 1.22, 1.45], 0.02, 0.02, 6);
    flameQuads(b, T.wax, [x, 1.22, 1.45], 0.02, 0.07);
  }
  return meshOf(b, 'The Map Room');
}

/** Where a region's middle lies on the map table. @param {{ u: number, v: number }} c */
const onMap = (c) => [MAP.x0 + c.u * (MAP.x1 - MAP.x0), MAP.y, MAP.z1 - c.v * (MAP.z1 - MAP.z0)];

/** A candle on each Eye's region, black for a burned Eye; the texts stacked on the lectern, one per lead. */
function fratState(data, world) {
  const work = data?.work;
  if (!work) return null;
  return stateMesh((b) => {
    for (const e of work.eyes ?? []) {
      const c = world?.regionCentre?.(e.region);
      if (!c) continue;
      const [x, y, z] = onMap(c), h = e.burned ? 0.04 : 0.09;
      prism(b, e.burned ? T.iron : T.wax, [x, y, z], [x, y + h, z], 0.018, 0.016, 6);
      if (!e.burned) flameQuads(b, T.wax, [x, y + h, z], 0.012, 0.04);
    }
    const [lx, , lz] = LECTERN_AT, n = Math.min(12, work.leads ?? 0);
    for (let k = 0; k < n; k++) block(b, RT.texts, [lx + 0.5 - 0.02 * (k % 2), 0.06 * k, lz - 0.2], [lx + 0.85 + 0.02 * (k % 2), 0.06 * k + 0.05, lz + 0.22], { tile: [1, 1] });
  }, 'Map Room state');
}

const RUMOURS = Object.freeze([
  (r) => `In ${r}, a scholar paid in old coin for a map of the mage chapter's ruins.`,
  (r) => `Men in grey asked the innkeeper in ${r} who in town can read the old script.`,
  (r) => `A wagon left ${r} at night with its lamps covered. It carried books, not goods.`,
  (r) => `Someone in ${r} is buying silence: the town crier will not speak of the burned chapter.`,
  (r) => `A healer in ${r} treated a man with a magebreaker's brand on his wrist.`,
  (r) => `In ${r}, a nightblade of the School was seen drinking with strangers from Suthar.`,
]);

function tableDialog(api) {
  const work = workOf(api);
  if (!work) { api.dialog(offlineLines()); return; }
  const live = (work.eyes ?? []).filter((e) => !e.burned), burned = (work.eyes ?? []).filter((e) => e.burned);
  const lines = [
    (live.length ? t('calling.frat.table', '{n} of {max} Eyes watch the Bay: {regions}.', { n: live.length, max: EYES_MAX, regions: live.map((e) => api.regionName(e.region)).join(', ') }) : t('calling.frat.tableNone', '{n} of {max} Eyes watch the Bay.', { n: 0, max: EYES_MAX })),
    burned.length ? t('calling.frat.burned', 'Burned: {regions}.', { regions: burned.map((e) => api.regionName(e.region)).join(', ') }) : '',
    t('calling.frat.cost', 'An Eye costs the treasury {gold} gold.', { gold: EYE_COST }),
  ].filter(Boolean);
  const options = [{ code: 'KeyP', label: t('calling.frat.place', 'P: place an Eye'), action: () => chooseRegion(api, [t('calling.frat.where', 'Where should the new Eye watch?')], BAY_REGIONS.filter((r) => !live.some((e) => e.region === r)), (r) => api.act({ act: 'place', region: r }).then((d) => d && tableDialog(api))) }];
  if (live.length) options.push({ code: 'KeyR', label: t('calling.frat.reports', 'R: read the reports'), action: () => reportsDialog(api) });
  api.dialog(lines, options);
}
function reportsDialog(api) {
  const work = workOf(api);
  const lines = (work?.reports ?? []).slice(0, 8).map((x) => `${api.regionName(x.region)}: ${RUMOURS[x.rumour % RUMOURS.length](api.regionName(x.region))}`);
  api.dialog(lines.length ? lines : [t('calling.frat.quiet', 'No reports today.')], [{ code: 'KeyB', label: t('calling.back', 'B: back'), action: () => tableDialog(api) }]);
}
function lecternDialog(api) {
  const work = workOf(api);
  if (!work) { api.dialog(offlineLines()); return; }
  const sigs = work.sigs ?? [];
  const lines = [
    t('calling.frat.leads', '{n, plural, one {# lead} other {# leads}} toward the Suthar Laboratory. Saren thinks {need} will name it.', { n: work.leads, need: LEADS_FOR_LAB }),
    ...(sigs.length ? sigs.map((s, i) => `${i + 1}. A Mageslayer signature in ${api.regionName(s.region)}: ${Math.min(s.have, s.need)} of ${s.need} Renown there.`)
      : [t('calling.frat.nosig', 'No signatures to follow. The Eyes are watching.')]),
    ...logLines(work, 3),
  ];
  api.dialog(lines, numbered(sigs.map((s, i) => ({ label: t('calling.frat.follow', 'follow {region}', { region: api.regionName(s.region) }), action: () => api.act({ act: 'follow', i }).then((d) => d && lecternDialog(api)) }))));
}

const SAREN = Object.freeze({
  greet: ['A Redguard in grey sets down a report without hurrying.', '"Saren Vey. Sit, or don\'t. What do you want to know?"'],
  who: ['"I train the School\'s nightblades and I read what they bring back. Biruq calls me a Knight Mentor. I call it the night shift."', '"Some of my students went to a Suthar Laboratory and stopped writing. I\'d like to know why."'],
  eyes: ['"An Eye is a person in a town who notices things and tells us for gold. Place them where you think the Mageslayers move."', '"Now and then one is found out. Their candle goes black. Don\'t place an Eye anywhere you wouldn\'t go yourself."'],
  sigs: ['"When an Eye sees a Mageslayer trace, it\'s on the lectern for three days. Go to that region, make yourselves useful there, and we\'ll learn what they were doing."', '"Each trace you follow is a lead. Enough leads and we\'ll know where the Laboratory is."'],
  mages: ['"Someone burned a Mages Guild chapter with its people in it and left the books. Thieves take books. Zealots burn them. These people did neither."', '"The Mageslayers. They don\'t hate magic, I think. They\'re afraid of something it might call."'],
});

export const FRAT_ROOM = Object.freeze({
  tag: 'FRAT',
  model: fratRoomModel,
  stateModel: fratState,
  lights: Object.freeze([...DOOR_LIGHTS, light([0, 1.6, 0.6], 7, 1.0, [1.0, 0.84, 0.6]), light([0, 1.5, 3.4], 5, 0.7, [1.0, 0.86, 0.66])]),
  keeperAt: Object.freeze([-1.6, 0, 3.3]),
  pieces: Object.freeze([
    Object.freeze({ key: TABLE, title: 'The map of the Bay', box: Object.freeze({ min: [-1.55, 0, -0.25], max: [1.55, 1.0, 1.45] }) }),
    Object.freeze({ key: LECTERN, title: 'The lectern', box: Object.freeze({ min: [-0.45, 0, 3.25], max: [0.9, 1.25, 3.95] }) }),
  ]),
  /** @param {any} api */
  paint(api) {
    const w = api.world();
    paintLive(api.renderer, RT.map, mapArt({ land: (u, v) => w?.land?.(u, v) ?? 0, region: w?.region ?? null }));
  },
  /** @param {any} api */
  talk(api) {
    const say = (k) => api.dialog(SAREN[k].map((l, i) => t(`calling.saren.${k}.${i}`, l)), options());
    const options = () => [
      { code: 'KeyW', label: t('calling.saren.who', 'W: who are you?'), action: () => say('who') },
      { code: 'KeyE', label: t('calling.saren.eyes', 'E: the Eyes'), action: () => say('eyes') },
      { code: 'KeyS', label: t('calling.saren.sigs', 'S: the signatures'), action: () => say('sigs') },
      { code: 'KeyM', label: t('calling.saren.mages', 'M: the massacre'), action: () => say('mages') },
    ];
    say('greet');
  },
  /** @param {any} api @param {string} key */
  press(api, key) {
    if (key === TABLE) { tableDialog(api); return true; }
    if (key === LECTERN) { lecternDialog(api); return true; }
    return false;
  },
});
