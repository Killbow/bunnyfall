// @ts-check
// BUNNYFALL: the Wrothgarian Coalition's Violet Laboratory (net/callingWorkLaw.js, Haze Research): cold stone, a
// great glass bell of haze in a brass frame on a plinth at its heart, specimen shelves filling as research climbs, the
// study table, and a warded cage where Specimen Seven sits. Corvane Ilith, a Telvanni-trained adept, keeps it.
import { MeshBench, prism } from '../../world/galleonMesh.js';
import { meshOf, block, flameQuads, UP } from '../../world/decorMeshKit.js';
import { CALLING_ROOM_ARCHIVE, ROOM_TEX as T } from '../callingRoomArt.js';
import { ROOM_HALF_X, roomShell, table, sidePicture, light, DOOR_LIGHTS, WOOD_TILE } from '../callingRoomModel.js';
import { RT } from './roomArt.js';
import { logLines, stateMesh, workOf, offlineLines } from './roomKit.js';
import { RESEARCH_TIERS, STUDY_PER_DAY, BREACH_AT, SEAL_COST, XP_PER_SAMPLE } from '../../net/callingWorkLaw.js';
import { t } from '../../ui/textManager.js';

const BELL = 'calling:bell', BENCH = 'calling:study', CAGE = 'calling:cage';
const BELL_AT = [0, 0, 2.4], CAGE_AT = [-2.3, 0, 1.0];
/** Specimen Seven: an imp's first frame (classic archive 256), kept small in its cage. */
const SPECIMEN = Object.freeze({ archive: 256, record: 0, at: Object.freeze([CAGE_AT[0], 0.25, CAGE_AT[2]]), height: 0.8 });

function twcRoomModel() {
  const b = new MeshBench(CALLING_ROOM_ARCHIVE), X = ROOM_HALF_X;
  roomShell(b, { wall: RT.labStone, floor: RT.slate, door: RT.doorTwc, floorTile: [1.2, 1.2] });
  // The bell: a stone plinth, a brass ring, the glass full of haze, a brass frame over it.
  const [bx, , bz] = BELL_AT;
  block(b, RT.labStone, [bx - 0.9, 0, bz - 0.9], [bx + 0.9, 0.45, bz + 0.9], { tile: [1, 1] });
  prism(b, RT.brass, [bx, 0.45, bz], [bx, 0.6, bz], 0.78, 0.72, 16);
  prism(b, RT.haze, [bx, 0.6, bz], [bx, 1.9, bz], 0.62, 0.62, 16, { caps: [false, false] });
  prism(b, RT.haze, [bx, 1.9, bz], [bx, 2.45, bz], 0.62, 0.08, 16, { caps: [false, true] });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4, x = bx + Math.cos(a) * 0.72, z = bz + Math.sin(a) * 0.72;
    prism(b, RT.brass, [x, 0.6, z], [x, 2.2, z], 0.03, 0.03, 6);
    prism(b, RT.brass, [x, 2.2, z], [bx, 2.7, bz], 0.025, 0.025, 6);
  }
  prism(b, RT.brass, [bx, 2.7, bz], [bx, 3.0, bz], 0.06, 0.03, 8);
  prism(b, T.iron, [bx, 3.0, bz], [bx, 3.88, bz], 0.015, 0.015, 4, { caps: [false, false] });
  // Shelves on both side walls, waiting for jars.
  for (const s of [-1, 1]) for (const y of [1.0, 1.7, 2.4]) block(b, T.timber, [s > 0 ? X - 0.4 : -X, y - 0.05, -0.5], [s > 0 ? X : -X + 0.4, y, 3.6], { tile: WOOD_TILE });
  // The study table on the east side: slate top, open notes, a brass lens, a candle.
  table(b, T.timber, [2.1, 0, -1.3], 1.6, 0.8, 0.82);
  block(b, RT.slate, [1.35, 0.82, -1.65], [2.85, 0.84, -0.95], { tile: [1, 1] });
  b.poly(T.ledger, [[1.6, 0.845, -1.55], [2.1, 0.845, -1.55], [2.1, 0.845, -1.15], [1.6, 0.845, -1.15]], [[0, 1], [0, 0], [1, 0], [1, 1]], UP);
  prism(b, RT.brass, [2.5, 0.84, -1.35], [2.5, 1.1, -1.35], 0.02, 0.02, 6);
  prism(b, RT.brass, [2.5, 1.1, -1.35], [2.5, 1.16, -1.3], 0.08, 0.08, 10);
  prism(b, T.wax, [2.7, 0.84, -1.05], [2.7, 1.0, -1.05], 0.025, 0.025, 6);
  flameQuads(b, T.wax, [2.7, 1.0, -1.05], 0.02, 0.07);
  // The cage: an iron floor, a ring of bars, a cap.
  const [cx, , cz] = CAGE_AT;
  prism(b, T.iron, [cx, 0, cz], [cx, 0.22, cz], 0.6, 0.6, 12);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2, x = cx + Math.cos(a) * 0.55, z = cz + Math.sin(a) * 0.55;
    prism(b, T.iron, [x, 0.22, z], [x, 1.7, z], 0.018, 0.018, 4);
  }
  prism(b, T.iron, [cx, 1.7, cz], [cx, 1.95, cz], 0.6, 0.1, 12);
  for (const y of [0.9, 1.7]) prism(b, RT.brass, [cx, y, cz], [cx, y + 0.04, cz], 0.58, 0.58, 14, { caps: [false, false] });
  return meshOf(b, 'The Violet Laboratory');
}

/** Jars on the shelves, a row per research tier; a crack of haze through the floor round the bell when it broke. */
function twcState(data) {
  const work = data?.work;
  if (!work) return null;
  return stateMesh((b) => {
    const X = ROOM_HALF_X, filled = Math.min(6, (work.tier ?? 0) + (work.jars > 0 ? 1 : 0));
    for (let i = 0; i < filled; i++) {
      const s = i % 2 ? 1 : -1, y = [1.0, 1.7, 2.4][Math.floor(i / 2)];
      sidePicture(b, RT.jars, s, -0.4, 3.5, y, y + 0.62, 0.05);
    }
    if (work.breached) {
      const [bx, , bz] = BELL_AT;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        prism(b, RT.haze, [bx + Math.cos(a) * 0.95, 0.01, bz + Math.sin(a) * 0.95], [bx + Math.cos(a) * 1.4, 0.35 + (k % 2) * 0.3, bz + Math.sin(a) * 1.4], 0.05, 0.25, 6);
      }
    }
  }, 'Violet Laboratory state');
}

const tierName = (n) => (n > 0 ? RESEARCH_TIERS[n - 1].name : 'none yet');
function bellDialog(api) {
  const work = workOf(api);
  if (!work) { api.dialog(offlineLines()); return; }
  const next = RESEARCH_TIERS[work.tier];
  const lines = [
    t('calling.twc.bell', 'The bell holds {n, plural, one {# unstudied jar} other {# unstudied jars}}{breached, select, yes {. It is cracked: violet haze curls along the floor.} other {.}}', { n: work.jars, breached: work.breached ? 'yes' : 'no' }),
    (next ? t('calling.twc.studiedNext', '{n} jars studied. Finding: {tier}. Next, {name}, at {at}.', { n: work.studied, tier: tierName(work.tier), name: next.name, at: next.at }) : t('calling.twc.studied', '{n} jars studied. Finding: {tier}.', { n: work.studied, tier: tierName(work.tier) })),
    work.waiting ? t('calling.twc.waiting', '{n, plural, one {# more jar} other {# more jars}} of residue came back from the Wrothgarian Mountains.', { n: work.waiting }) : t('calling.twc.none', 'Members bring back a jar for every {xp} Renown they earn in the Wrothgarian Mountains.', { xp: XP_PER_SAMPLE }),
    t('calling.twc.breach', 'Past {n} unstudied jars, the glass breaks.', { n: BREACH_AT }),
  ];
  api.dialog(lines, work.waiting ? [{ code: 'KeyS', label: t('calling.twc.bank', 'S: seal the jars into the bell'), action: () => api.act({ act: 'bank' }).then((d) => d && bellDialog(api)) }] : []);
}
function benchDialog(api) {
  const work = workOf(api);
  if (!work) { api.dialog(offlineLines()); return; }
  if (work.breached) {
    api.dialog([t('calling.twc.cracked', 'Nobody can study with the bell cracked.'), t('calling.twc.sealwith', 'Seal it with {n} reagents from the Company Stores.', { n: SEAL_COST.units })],
      [{ code: 'KeyR', label: t('calling.twc.seal', 'R: seal the bell'), action: () => api.act({ act: 'seal' }).then((d) => d && benchDialog(api)) }]);
    return;
  }
  api.dialog([t('calling.twc.bench', 'The study table. {left} of {max} jars may still be studied today.', { left: work.studyLeft, max: STUDY_PER_DAY }), ...logLines(work, 4)],
    work.studyLeft && work.jars ? [{ code: 'KeyS', label: t('calling.twc.study', 'S: study the jars'), action: () => api.act({ act: 'study' }).then((d) => d && benchDialog(api)) }] : []);
}
const SPECIMEN_LINES = Object.freeze([
  'A small grey thing with leathery wings sits in the cage and watches the bell, never you.',
  'Specimen Seven has turned a faint violet. It hums when the haze in the bell moves.',
  'Specimen Seven breathes in time with the bell. Its eyes follow the jars, not the people.',
  'Specimen Seven has drawn a shape on the cage floor in its own dust. It looks like the Cromwark ridge.',
  'Specimen Seven clicks at you. Corvane swears it is the same three clicks every time.',
  '"Not a door," Specimen Seven says, very clearly. "A wound." Then it will not say anything else.',
]);

const CORVANE = Object.freeze({
  greet: ['A thin Breton in violet robes lowers a brass lens.', '"Corvane Ilith. Don\'t touch the glass. What brings you to the laboratory?"'],
  who: ['"I studied under a Telvanni master for nine years. He taught me that nothing is forbidden. Only unexplained."', '"The Coalition pays for my glassware and I tell them what the haze is. A fair trade."'],
  haze: ['"The violet over Cromwark faded, but it left residue in the mountains, and the residue still answers to something."', '"Earn your Renown in the Wrothgarian Mountains and bring me what clings to you. I seal it in the bell and study it here."'],
  research: [`"I can study ${STUDY_PER_DAY} jars a day. Don\'t let them pile up: past ${BREACH_AT} the glass cracks, and then I need reagents to seal it."`, `"The second finding, Steady Breath, spares every one of us a tenth of the harm Cromwark\'s creatures deal past the Passes. The findings after it are still theory. After them, we learn what is under the haze."`],
  direnni: ['"Shalimar asked me about the Direnni. They studied things like this long before us. They still might."', '"A Direnni envoy would want to see results first. So would I."'],
});

export const TWC_ROOM = Object.freeze({
  tag: 'TWC',
  model: twcRoomModel,
  stateModel: twcState,
  sprites: Object.freeze([SPECIMEN]),
  lights: Object.freeze([...DOOR_LIGHTS, light([0, 2.1, 1.0], 8, 1.4, [0.72, 0.46, 1.0]), light([2.6, 1.15, -1.1], 6, 0.8, [1.0, 0.86, 0.6]), light([-2.3, 1.4, 1.0], 4, 0.6, [0.7, 0.5, 1.0])]),
  keeperAt: Object.freeze([1.4, 0, 3.4]),
  pieces: Object.freeze([
    Object.freeze({ key: BELL, title: 'The bell of haze', box: Object.freeze({ min: [-0.9, 0, 1.5], max: [0.9, 2.7, 3.3] }) }),
    Object.freeze({ key: BENCH, title: 'The study table', box: Object.freeze({ min: [1.3, 0, -1.7], max: [2.9, 1.2, -0.9] }) }),
    Object.freeze({ key: CAGE, title: 'Specimen Seven', box: Object.freeze({ min: [CAGE_AT[0] - 0.6, 0, CAGE_AT[2] - 0.6], max: [CAGE_AT[0] + 0.6, 1.95, CAGE_AT[2] + 0.6] }) }),
  ]),
  /** @param {any} api */
  talk(api) {
    const say = (k) => api.dialog(CORVANE[k].map((l, i) => t(`calling.corvane.${k}.${i}`, l)), options());
    const options = () => [
      { code: 'KeyW', label: t('calling.corvane.who', 'W: who are you?'), action: () => say('who') },
      { code: 'KeyH', label: t('calling.corvane.haze', 'H: the haze'), action: () => say('haze') },
      { code: 'KeyR', label: t('calling.corvane.research', 'R: the research'), action: () => say('research') },
      { code: 'KeyD', label: t('calling.corvane.direnni', 'D: the Direnni'), action: () => say('direnni') },
    ];
    say('greet');
  },
  /** @param {any} api @param {string} key */
  press(api, key) {
    if (key === BELL) { bellDialog(api); return true; }
    if (key === BENCH) { benchDialog(api); return true; }
    if (key === CAGE) {
      const tier = workOf(api)?.tier ?? 0;
      api.dialog([t(`calling.specimen.${tier}`, SPECIMEN_LINES[Math.min(tier, SPECIMEN_LINES.length - 1)])]);
      return true;
    }
    return false;
  },
});
