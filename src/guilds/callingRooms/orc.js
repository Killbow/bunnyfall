// @ts-check
// BUNNYFALL: the Orsinium-Reytry Council's stone hall at Reytry (net/callingWorkLaw.js, The Council Vote): rough
// granite, the Council Stone at its heart where each member's vote is a hammer laid on the anvil, a forge at the north
// wall lit with new fire, and a model of Reytry on its table that grows a stage with every Mountain the Council
// finishes. Councilor Ura Magog keeps it.
import { MeshBench, prism } from '../../world/galleonMesh.js';
import { meshOf, block, flameQuads } from '../../world/decorMeshKit.js';
import { CALLING_ROOM_ARCHIVE, ROOM_TEX as T } from '../callingRoomArt.js';
import { roomShell, table, sideBanner, light, DOOR_LIGHTS, WOOD_TILE, FIRE } from '../callingRoomModel.js';
import { RT } from './roomArt.js';
import { numbered, logLines, stateMesh, workOf, offlineLines } from './roomKit.js';
import { WORKS, workOf as councilWork, STRONGHOLD_STAGES } from '../../net/callingWorkLaw.js';
import { t } from '../../ui/textManager.js';

const STONE = 'calling:stone', FORGE = 'calling:forge', MODEL = 'calling:reytry';
const STONE_AT = /** @type {[number, number, number]} */ ([0, 0, 0.6]), MODEL_AT = /** @type {[number, number, number]} */ ([2.4, 0, -0.6]);

function orcRoomModel() {
  const b = new MeshBench(CALLING_ROOM_ARCHIVE);
  roomShell(b, { wall: RT.granite, floor: RT.granite, door: RT.doorOrc, floorTile: [1.5, 1.5] });
  // The Council Stone: a granite block with a steel anvil face and a horn.
  const [sx, , sz] = STONE_AT;
  block(b, RT.granite, [sx - 0.9, 0, sz - 0.5], [sx + 0.9, 0.7, sz + 0.5], { tile: [1, 1] });
  block(b, RT.steel, [sx - 0.8, 0.7, sz - 0.42], [sx + 0.8, 0.86, sz + 0.42], { tile: [1, 1] });
  prism(b, RT.steel, [sx + 0.8, 0.78, sz], [sx + 1.35, 0.8, sz], 0.12, 0.02, 8);
  // The forge: a stone hearth, coals, a hood and a chimney into the wall; an anvil and a quench tub before it.
  block(b, RT.granite, [-1.2, 0, 3.6], [1.2, 0.8, 4.5], { tile: [1, 1] });
  block(b, T.iron, [-0.9, 0.8, 3.8], [0.9, 0.86, 4.4], { tile: [1, 1] });
  for (const x of [-0.5, 0, 0.5]) flameQuads(b, RT.coals, [x, 0.86, 4.1], 0.2, 0.35 + (x === 0 ? 0.15 : 0));
  prism(b, T.iron, [0, 2.0, 4.1], [0, 2.9, 4.3], 1.0, 0.35, 4, { caps: [false, false] });
  block(b, RT.granite, [-0.4, 2.9, 4.0], [0.4, 4.2, 4.5], { tile: [1, 1] });
  block(b, RT.steel, [1.6, 0.5, 3.2], [2.1, 0.75, 3.45], { tile: [1, 1] });
  block(b, RT.granite, [1.7, 0, 3.25], [2.0, 0.5, 3.4], { tile: [1, 1] });
  prism(b, T.timber, [-2.1, 0, 3.3], [-2.1, 0.6, 3.3], 0.35, 0.38, 10);
  // Reytry's model on its table.
  table(b, T.timber, MODEL_AT, 1.4, 1.2, 0.8);
  // Hides hung on the west wall, and the Council's banners.
  for (const [z0, z1] of [[-2.4, -1.2], [-0.6, 0.6]]) sideBanner(b, RT.hide, -1, z0, z1, 1.0, 2.9);
  for (const [z0, z1] of [[1.4, 2.6]]) sideBanner(b, RT.hide, 1, z0, z1, 1.0, 2.9);
  return meshOf(b, 'The Council Stone');
}

/** A hammer laid on the Stone for each vote this week; Reytry's model, one more piece for each stage finished. */
function orcState(data) {
  const work = data?.work;
  if (!work) return null;
  return stateMesh((b) => {
    const [sx, , sz] = STONE_AT, votes = Object.values(work.tally ?? {}).reduce((a, n) => a + n, 0);
    for (let k = 0; k < Math.min(14, votes); k++) {
      const x = sx - 0.68 + (k % 7) * 0.22, z = sz + (k < 7 ? -0.18 : 0.18), y = 0.88;
      prism(b, T.timber, [x, y, z - 0.2], [x, y, z + 0.16], 0.018, 0.018, 5);
      block(b, RT.steel, [x - 0.05, y - 0.03, z + 0.12], [x + 0.05, y + 0.05, z + 0.26], { tile: [1, 1] });
    }
    const [mx, my, mz] = [MODEL_AT[0], 0.8, MODEL_AT[2]], stage = work.stage ?? 0;
    block(b, RT.granite, [mx - 0.2, my, mz - 0.15], [mx + 0.2, my + 0.18, mz + 0.15], { tile: [1, 1] });
    prism(b, T.timber, [mx, my + 0.18, mz], [mx, my + 0.3, mz], 0.24, 0.02, 4);
    if (stage >= 1) for (const [x0, z0, x1, z1] of [[-0.6, -0.5, 0.6, -0.46], [-0.6, 0.46, 0.6, 0.5], [-0.6, -0.5, -0.56, 0.5], [0.56, -0.5, 0.6, 0.5]]) {
      block(b, RT.granite, [mx + x0, my, mz + z0], [mx + x1, my + 0.12, mz + z1], { tile: [1, 1] });
    }
    if (stage >= 2) for (const dx of [-0.12, 0.12]) block(b, RT.granite, [mx + dx - 0.05, my, mz - 0.55], [mx + dx + 0.05, my + 0.2, mz - 0.45], { tile: [1, 1] });
    if (stage >= 3) { block(b, RT.granite, [mx - 0.45, my, mz + 0.1], [mx - 0.25, my + 0.14, mz + 0.4], { tile: [1, 1] }); prism(b, T.timber, [mx - 0.35, my + 0.14, mz + 0.25], [mx - 0.35, my + 0.22, mz + 0.25], 0.15, 0.02, 4); }
    if (stage >= 4) for (const [x, z] of [[-0.58, -0.48], [0.58, -0.48], [-0.58, 0.48], [0.58, 0.48]]) prism(b, RT.granite, [mx + x, my, mz + z], [mx + x, my + 0.26, mz + z], 0.06, 0.06, 6);
  }, 'Council Stone state');
}

function stoneDialog(api) {
  const work = workOf(api);
  if (!work) { api.dialog(offlineLines()); return; }
  const w = councilWork(work.work);
  const lines = [
    (work.done ? t('calling.orc.weekDone', 'This week\'s Work: {name}, called on the {calls}. Done.', { name: w?.name ?? work.work, calls: w?.calls ?? 'Council' }) : t('calling.orc.week', 'This week\'s Work: {name}, called on the {calls}. {filled} of {units} given.', { name: w?.name ?? work.work, calls: w?.calls ?? 'Council', filled: work.filled, units: work.units })),
    t('calling.orc.votes', 'Hammers on the Stone for next week:'),
    ...WORKS.map((x, i) => `${i + 1}. ${x.name}: ${work.tally?.[x.key] ?? 0}`),
  ];
  api.dialog(lines, numbered(WORKS.map((x) => ({ label: t('calling.orc.vote', 'lay your hammer on {name}', { name: x.name }), action: () => api.act({ act: 'vote', work: x.key }).then((d) => d && stoneDialog(api)) }))));
}
function forgeDialog(api) {
  const work = workOf(api);
  if (!work) { api.dialog(offlineLines()); return; }
  const w = councilWork(work.work);
  if (!w || work.done) { api.dialog([t('calling.orc.rest', 'This week\'s Work is done. The forge rests until the vote.'), ...logLines(work, 4)]); return; }
  const left = work.units - work.filled, give = (n) => () => api.act({ act: 'give', units: n }).then((d) => d && forgeDialog(api));
  api.dialog([t('calling.orc.give', '{name} needs {left} more {needs} from the Company Stores.', { name: w.name, left, needs: w.needs }), ...logLines(work, 3)],
    numbered([{ label: 'give 10', action: give(10) }, { label: 'give 50', action: give(50) }, { label: `give all ${left}`, action: give(left) }]));
}

const URA = Object.freeze({
  greet: ['A broad Orsimer woman in orcish plate looks up from the Stone.', '"Councilor Ura Magog. In Reytry we talk first and swing second. Speak."'],
  who: ['"The Council has no chief. I count the hammers and say what they decided. That\'s all a councilor is."', '"My father had a chief. He died for the chief\'s grudge. I won\'t ask that of anyone."'],
  code: ['"The New Code: no god owns us, no chief rules us, no grudge outlives the one who carried it. We keep the hammer."', '"Every member lays a hammer on the Stone for next week\'s Work. One hammer each, mine too."'],
  work: ['"The Forge, the Hunt, the Hearth, the Shield, the Mountain. Whatever wins, we fill it from the Stores, together."', '"The Mountain builds Reytry. A wall, a gate, a hall of votes. One day a stronghold that answers to nobody."'],
  old: ['"Some at the Ashen Forge still feed the old coals. They call us traitors to Malacath."', '"Let them. Coals die if nobody feeds them."'],
});

export const ORC_ROOM = Object.freeze({
  tag: 'ORC',
  model: orcRoomModel,
  stateModel: orcState,
  lights: Object.freeze([...DOOR_LIGHTS, light([0, 1.2, 4.0], 10, 1.5, FIRE), light([0, 2.4, 0.6], 6, 0.8, [1.0, 0.86, 0.66]), light([2.4, 2.0, -0.6], 4, 0.6, [1.0, 0.86, 0.66])]),
  keeperAt: Object.freeze([-1.5, 0, 1.6]),
  pieces: Object.freeze([
    Object.freeze({ key: STONE, title: 'The Council Stone', box: Object.freeze({ min: [-0.9, 0, 0.1], max: [1.4, 1.0, 1.1] }) }),
    Object.freeze({ key: FORGE, title: 'The forge', box: Object.freeze({ min: [-1.2, 0, 3.6], max: [1.2, 1.4, 4.5] }) }),
    Object.freeze({ key: MODEL, title: 'Reytry', box: Object.freeze({ min: [MODEL_AT[0] - 0.7, 0, MODEL_AT[2] - 0.6], max: [MODEL_AT[0] + 0.7, 1.2, MODEL_AT[2] + 0.6] }) }),
  ]),
  /** @param {any} api */
  talk(api) {
    const say = (k) => api.dialog(URA[k].map((l, i) => t(`calling.ura.${k}.${i}`, l)), options());
    const options = () => [
      { code: 'KeyW', label: t('calling.ura.who', 'W: who are you?'), action: () => say('who') },
      { code: 'KeyC', label: t('calling.ura.code', 'C: the New Code'), action: () => say('code') },
      { code: 'KeyK', label: t('calling.ura.work', 'K: the Work'), action: () => say('work') },
      { code: 'KeyO', label: t('calling.ura.old', 'O: the old chiefs'), action: () => say('old') },
    ];
    say('greet');
  },
  /** @param {any} api @param {string} key */
  press(api, key) {
    if (key === STONE) { stoneDialog(api); return true; }
    if (key === FORGE) { forgeDialog(api); return true; }
    if (key === MODEL) {
      const work = workOf(api);
      const stage = work?.stage ?? 0, next = STRONGHOLD_STAGES[stage + 1];
      api.dialog([t('calling.orc.model', 'Reytry, carved in stone: {stage}.', { stage: STRONGHOLD_STAGES[stage] }), next ? t('calling.orc.next', 'The next Mountain the Council finishes adds {next}.', { next: next.toLowerCase() }) : t('calling.orc.done', 'A stronghold that answers to nobody.')]);
      return true;
    }
    return false;
  },
});
