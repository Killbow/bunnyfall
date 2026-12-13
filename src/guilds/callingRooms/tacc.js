// @ts-check
// BUNNYFALL: the Alik'r Crimson Company's counting room, the Crimson Ledger (net/callingWorkLaw.js, Free Contracts):
// sandstone under dark beams, a red rug, the Ledger's board of the day's contracts against the north wall, the
// Factor's desk before it, the strongbox whose coin rises with the Company's Word, provisions stacked on the east wall,
// a rack of scimitars on the west. Hessa Varn, the Company's Factor, keeps it.
import { MeshBench, prism } from '../../world/galleonMesh.js';
import { meshOf, block, disc, flameQuads, UP } from '../../world/decorMeshKit.js';
import { CALLING_ROOM_ARCHIVE, ROOM_TEX as T, paintLive } from '../callingRoomArt.js';
import { ROOM_HALF_X, roomShell, table, wallPicture, sideBanner, light, DOOR_LIGHTS, WOOD_TILE } from '../callingRoomModel.js';
import { RT, boardArt } from './roomArt.js';
import { numbered, logLines, stateMesh, workOf, offlineLines } from './roomKit.js';
import { PRICES, wordTier, WORD_TIERS } from '../../net/callingWorkLaw.js';
import { t } from '../../ui/textManager.js';

const BOARD = 'calling:board', BOX = 'calling:strongbox';
const BOX_AT = [1.75, 0, 3.2];

function taccRoomModel() {
  const b = new MeshBench(CALLING_ROOM_ARCHIVE), X = ROOM_HALF_X;
  roomShell(b, { wall: RT.sandstone, floor: RT.tiles, door: RT.doorTacc });
  // The red rug down the middle.
  b.poly(RT.rug, [[-1.3, 0.006, -3.6], [1.3, 0.006, -3.6], [1.3, 0.006, 2.0], [-1.3, 0.006, 2.0]], [[0, 0], [1, 0], [1, 2], [0, 2]], UP);
  // The Ledger's board in a timber frame against the north wall.
  wallPicture(b, RT.board, -1.6, 1.6, 1.0, 2.6, 4.38);
  for (const [lo, hi] of [[[-1.75, 0.9, 4.3], [-1.6, 2.75, 4.45]], [[1.6, 0.9, 4.3], [1.75, 2.75, 4.45]], [[-1.75, 2.6, 4.3], [1.75, 2.75, 4.45]], [[-1.75, 0.9, 4.3], [1.75, 1.0, 4.45]]]) {
    block(b, T.timber, /** @type {any} */ (lo), /** @type {any} */ (hi), { tile: WOOD_TILE });
  }
  // The Factor's desk, its ledger open and a lamp; her stool behind it.
  table(b, T.timber, [0, 0, 2.5], 1.9, 0.8, 0.8);
  b.poly(T.ledger, [[-0.35, 0.805, 2.3], [0.25, 0.805, 2.3], [0.25, 0.805, 2.7], [-0.35, 0.805, 2.7]], [[0, 1], [0, 0], [1, 0], [1, 1]], UP);
  prism(b, T.iron, [0.7, 0.8, 2.6], [0.7, 0.95, 2.6], 0.07, 0.05, 8);
  flameQuads(b, T.wax, [0.7, 0.95, 2.6], 0.025, 0.08);
  block(b, T.timber, [-0.25, 0, 3.15], [0.25, 0.5, 3.55], { tile: WOOD_TILE });
  // The strongbox: banded wood on the floor by the desk.
  const [bx, , bz] = BOX_AT;
  block(b, RT.crate, [bx - 0.5, 0, bz - 0.32], [bx + 0.5, 0.55, bz + 0.32], { tile: [1, 1] });
  for (const dx of [-0.35, 0.35]) block(b, T.iron, [bx + dx - 0.04, 0, bz - 0.34], [bx + dx + 0.04, 0.57, bz + 0.34], { tile: [1, 1] });
  // Provisions on the east wall: crates and sacks.
  for (const [z, n] of [[-1.6, 3], [-0.6, 2], [0.4, 3], [1.4, 1]]) for (let k = 0; k < n; k++) {
    const y = k * 0.55, w = 0.5 - k * 0.04;
    block(b, RT.crate, [X - 0.15 - 2 * w, y, z - w], [X - 0.15, y + 0.55, z + w], { tile: [1, 1] });
  }
  // A rack of scimitars on the west wall.
  block(b, T.timber, [-X + 0.05, 0.9, -1.2], [-X + 0.2, 1.0, 1.2], { tile: WOOD_TILE });
  block(b, T.timber, [-X + 0.05, 1.9, -1.2], [-X + 0.2, 2.0, 1.2], { tile: WOOD_TILE });
  for (let k = 0; k < 6; k++) {
    const z = -1.0 + k * 0.4;
    prism(b, RT.steel, [-X + 0.25, 1.0, z], [-X + 0.3, 2.3, z + 0.12], 0.012, 0.03, 4);
    block(b, RT.coins, [-X + 0.18, 0.95, z - 0.07], [-X + 0.32, 1.0, z + 0.07], { tile: [1, 1] });
  }
  // Crimson banners at the south end of each side wall.
  for (const s of [-1, 1]) sideBanner(b, RT.crimson, s, -2.6, -1.6);
  return meshOf(b, 'The Crimson Ledger');
}

/** The strongbox's coin, rising with the Word; the Company's great banner over the board once it is Renowned. */
function taccState(data) {
  const work = data?.work;
  if (!work) return null;
  return stateMesh((b) => {
    const [bx, , bz] = BOX_AT, piles = Math.min(10, Math.floor((work.word ?? 0) / 6));
    for (let k = 0; k < piles; k++) {
      const x = bx - 0.32 + (k % 4) * 0.21, z = bz - 0.12 + Math.floor(k / 4) * 0.12, h = 0.04 + (k % 3) * 0.03;
      prism(b, RT.coins, [x, 0.55, z], [x, 0.55 + h, z], 0.07, 0.06, 8);
    }
    if ((work.word ?? 0) >= WORD_TIERS[2].at) wallPicture(b, RT.crimson, -0.7, 0.7, 2.85, 4.0, 4.37);
  }, 'Crimson Ledger state');
}

const KIND = Object.freeze({ escort: 'Escort a wagon train', ambush: 'Break an ambush camp', provisions: 'Carry provisions to the border camp' });
const contractLine = (api, c) => {
  const what = c.kind === 'provisions' ? `${KIND.provisions}: ${c.food} food from the Stores` : `${KIND[c.kind]} in ${api.regionName(c.region)}: ${c.xp} Renown there`;
  const state = c.state === 'done' ? 'Paid.' : c.state === 'walked' ? 'The client walked.' : c.state === 'taken'
    ? (c.kind === 'provisions' ? `Taken at a ${c.price} price: ${c.need} food to carry.` : `Taken at a ${c.price} price: ${Math.min(c.have, c.need)} of ${c.need}.`)
    : `${c.pay} gold at a fair price.`;
  return `${what}. ${state}`;
};

function boardDialog(api) {
  const work = workOf(api);
  if (!work) { api.dialog(offlineLines()); return; }
  const lines = [t('calling.tacc.board.title', 'The Crimson Ledger. The Company\'s Word: {word} ({tier}).', { word: work.word, tier: work.tier }), ...work.board.map((c, i) => `${i + 1}. ${contractLine(api, c)}`)];
  api.dialog(lines, numbered(work.board.map((c) => ({ label: KIND[c.kind], action: () => contractDialog(api, c.slot) }))));
}

function contractDialog(api, slot) {
  const c = workOf(api)?.board?.find((x) => x.slot === slot);
  if (!c) return;
  const back = { code: 'KeyB', label: t('calling.back', 'B: back'), action: () => boardDialog(api) };
  if (c.state === 'open') {
    const price = (p) => ({ label: `${p[0].toUpperCase()}${p.slice(1)}: ${Math.round(c.pay * PRICES[p].pay)} gold${PRICES[p].walk ? `, the client may walk` : ''}`, action: () => api.act({ act: 'take', slot, price: p }).then((d) => d && contractDialog(api, slot)) });
    api.dialog([contractLine(api, c), t('calling.tacc.price', 'Name the Company\'s price. A higher price pays more and asks more of the work, and the client may walk away.')],
      [...numbered(['fair', 'high', 'ruinous'].map(price)), back]);
    return;
  }
  if (c.state === 'taken') {
    api.dialog([contractLine(api, c), c.kind === 'provisions' ? t('calling.tacc.prov', 'Deliver it from the Company Stores when they hold the food.') : t('calling.tacc.work', 'Earn the Renown in that region, any of you, before the day ends. Then deliver it here.')],
      [{ code: 'KeyD', label: t('calling.tacc.deliver', 'D: deliver'), action: () => api.act({ act: 'deliver', slot }).then((d) => d && contractDialog(api, slot)) }, back]);
    return;
  }
  api.dialog([contractLine(api, c)], [back]);
}

const HESSA = Object.freeze({
  greet: ['A Redguard woman in crimson looks up from the desk and closes the ledger with one finger.', '"Hessa Varn, Factor to the Crimson Company. Who are you buying, and for how much?"'],
  who: ['"I find the clients, I read their contracts and I tell them our price. The swords are yours. The haggling is mine."', '"I worked for a Sentinel merchant house for eleven years. They paid me in promises. The Company pays in gold."'],
  contracts: ['"Three contracts a day: escorts and ambush camps on Hammerfell\'s roads, and food for Sentinel\'s camp on the Cromwark border."', '"Name a price when you take one. Fair never scares a client. High pays half again. Ruinous pays double and more, but most clients walk."'],
  word: ['"The Word is what the Bay thinks a Crimson blade is worth. Finish a contract and it rises. Leave one unfinished at nightfall and it falls hard."', '"Trusted, Renowned, Legendary: each step and the clients pay more."'],
  border: ['"Sentinel\'s quartermaster on the border buys our provisions and never asks where we got them. Sooner or later he\'ll ask for more than food."', '"When the Crown makes us an offer, we judge it on its merits. We\'re free blades, not the King\'s."'],
});

export const TACC_ROOM = Object.freeze({
  tag: 'TACC',
  model: taccRoomModel,
  stateModel: taccState,
  lights: Object.freeze([...DOOR_LIGHTS, light([0.7, 1.1, 2.6], 6, 0.9, [1.0, 0.84, 0.56]), light([0, 2.6, 3.4], 7, 0.9, [1.0, 0.9, 0.78])]),
  keeperAt: Object.freeze([-1.35, 0, 3.05]),
  pieces: Object.freeze([
    Object.freeze({ key: BOARD, title: 'The Crimson Ledger', box: Object.freeze({ min: [-1.75, 0.9, 4.2], max: [1.75, 2.75, 4.5] }) }),
    Object.freeze({ key: BOX, title: 'The strongbox', box: Object.freeze({ min: [BOX_AT[0] - 0.5, 0, BOX_AT[2] - 0.32], max: [BOX_AT[0] + 0.5, 0.7, BOX_AT[2] + 0.32] }) }),
  ]),
  /** @param {any} api @param {any} data */
  paint(api, data) {
    const states = data?.work?.board?.map((c) => c.state) ?? ['open', 'open', 'open'];
    paintLive(api.renderer, RT.board, boardArt(states));
  },
  /** @param {any} api */
  talk(api) {
    const say = (k) => api.dialog(HESSA[k].map((l, i) => t(`calling.hessa.${k}.${i}`, l)), options());
    const options = () => [
      { code: 'KeyW', label: t('calling.hessa.who', 'W: who are you?'), action: () => say('who') },
      { code: 'KeyC', label: t('calling.hessa.contracts', 'C: the contracts'), action: () => say('contracts') },
      { code: 'KeyO', label: t('calling.hessa.word', 'O: the Word'), action: () => say('word') },
      { code: 'KeyB', label: t('calling.hessa.border', 'B: the border'), action: () => say('border') },
    ];
    say('greet');
  },
  /** @param {any} api @param {string} key */
  press(api, key) {
    if (key === BOARD) { boardDialog(api); return true; }
    if (key === BOX) {
      const work = workOf(api);
      if (!work) { api.dialog(offlineLines()); return true; }
      const next = WORD_TIERS.find((x) => x.at > work.word);
      api.dialog([t('calling.tacc.box', 'The strongbox. The Word stands at {word}: {tier}.', { word: work.word, tier: wordTier(work.word).name }), next ? t('calling.tacc.box.next', '{name} at {at}.', { name: next.name, at: next.at }) : '', ...logLines(work)].filter(Boolean));
      return true;
    }
    return false;
  },
});
