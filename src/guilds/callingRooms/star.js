// @ts-check
// BUNNYFALL: House Dioran's Hearth of the Star (net/callingWorkLaw.js, The Hearth): warm stone and boards, a great
// hearth whose fire burns under the House's broken star of glass, the book of names on its stand, and a bed for every
// person the House has brought home, each standing by their bed, dressed by the game's own paperdoll. Mother Ilyse,
// who tends the fire, keeps it. Its residents serve every visitor: healers heal, priests restore, cooks feed.
import { MeshBench, prism } from '../../world/galleonMesh.js';
import { meshOf, block, cushion, flameQuads, UP } from '../../world/decorMeshKit.js';
import { CALLING_ROOM_ARCHIVE, ROOM_TEX as T, paintLive } from '../callingRoomArt.js';
import { ROOM_HALF_X, roomShell, wallPicture, light, DOOR_LIGHTS, WOOD_TILE, FIRE } from '../callingRoomModel.js';
import { RT, namesArt } from './roomArt.js';
import { numbered, logLines, stateMesh, workOf, offlineLines } from './roomKit.js';
import { residentLook } from '../callingKeeperDoll.js';
import { RESIDENTS_MAX, SERVICE_COOLDOWN_S } from '../../net/callingWorkLaw.js';
import { cureForFree } from '../guildServiceActions.js';
import { cureAllAttributes } from '../guildServiceFlow.js';
import { maxFatigue } from '../../characters/statMods.js';
import { t } from '../../ui/textManager.js';

const HEARTH = 'calling:hearth', BOOK = 'calling:names';
const BOOK_AT = [2.5, 0, 2.95];
/** Where resident i's bed lies: six down each side wall, their foot toward the middle, filled from the fire outward. */
const bedAt = (i) => { const s = i % 2 ? 1 : -1, z = 1.9 - Math.floor(i / 2) * 0.9; return { s, z }; };

function starRoomModel() {
  const b = new MeshBench(CALLING_ROOM_ARCHIVE);
  roomShell(b, { wall: RT.warmStone, floor: RT.boards, door: RT.doorStar, floorTile: [2, 2] });
  // The hearth: a stone surround with a deep firebox, a mantel, and the broken star over it.
  block(b, RT.warmStone, [-1.5, 0, 3.7], [-0.9, 1.5, 4.5], { tile: [1, 1] });
  block(b, RT.warmStone, [0.9, 0, 3.7], [1.5, 1.5, 4.5], { tile: [1, 1] });
  block(b, RT.warmStone, [-1.6, 1.5, 3.6], [1.6, 1.75, 4.5], { tile: [1, 1] });
  block(b, RT.warmStone, [-0.9, 0, 4.2], [0.9, 1.5, 4.5], { tile: [1, 1] });
  block(b, T.iron, [-0.9, 0, 3.7], [0.9, 0.08, 4.2], { tile: [1, 1] });
  for (const x of [-0.45, 0, 0.45]) { prism(b, T.timber, [x - 0.3, 0.12, 3.9], [x + 0.3, 0.12, 4.05], 0.06, 0.06, 6); flameQuads(b, RT.fire, [x, 0.12, 3.95], 0.18, 0.7 + (x === 0 ? 0.2 : 0)); }
  block(b, RT.warmStone, [-1.2, 1.75, 4.0], [1.2, 3.9, 4.5], { tile: [1, 1] });
  wallPicture(b, RT.starGlass, -0.8, 0.8, 2.0, 3.6, 3.99);
  // Relics on the mantel.
  for (const [x, h] of [[-1.25, 0.25], [1.2, 0.3]]) prism(b, RT.brass, [x, 1.75, 3.85], [x, 1.75 + h, 3.85], 0.06, 0.03, 8);
  // The book of names on its stand.
  const [bx, , bz] = BOOK_AT;
  block(b, T.timber, [bx - 0.1, 0, bz - 0.1], [bx + 0.1, 0.95, bz + 0.1], { tile: WOOD_TILE });
  b.poly(RT.names, [[bx - 0.35, 1.08, bz + 0.2], [bx - 0.35, 0.95, bz - 0.22], [bx + 0.35, 0.95, bz - 0.22], [bx + 0.35, 1.08, bz + 0.2]].map((p) => p), [[0, 1], [0, 0], [1, 0], [1, 1]], [0, 0.95, -0.3]);
  // A long bench before the fire for visitors.
  block(b, T.timber, [-1.1, 0.4, 2.4], [1.1, 0.48, 2.8], { tile: WOOD_TILE });
  for (const x of [-0.95, 0.95]) block(b, T.timber, [x - 0.05, 0, 2.45], [x + 0.05, 0.4, 2.75], { tile: WOOD_TILE });
  return meshOf(b, 'The Hearth of the Star');
}

/** A bed, a blanket and a lamp for each resident. */
function starState(data) {
  const work = data?.work;
  if (!work) return null;
  return stateMesh((b) => {
    const X = ROOM_HALF_X;
    (work.residents ?? []).slice(0, RESIDENTS_MAX).forEach((_, i) => {
      const { s, z } = bedAt(i), x0 = s * X, x1 = s * (X - 1.9), lo = Math.min(x0, x1), hi = Math.max(x0, x1);
      block(b, T.timber, [lo, 0, z - 0.37], [hi, 0.35, z + 0.37], { tile: WOOD_TILE });
      cushion(b, RT.linen, [lo + 0.02, 0.35, z - 0.34], [hi - 0.02, 0.5, z + 0.34], 0.05);
      cushion(b, RT.linen, [s > 0 ? hi - 0.45 : lo + 0.05, 0.5, z - 0.3], [s > 0 ? hi - 0.05 : lo + 0.45, 0.62, z + 0.3], 0.04);
    });
  }, 'Hearth state');
}

const ROLE = Object.freeze({ healer: 'healer', priest: 'priest', cook: 'cook' });
const ROLE_WORD = Object.freeze({ healer: 'a healer', priest: 'a priest', cook: 'a cook' });
const served = new Map();

/** A resident's service to whoever asks, once an hour each: a healer heals and cures, a priest restores what was
 *  drained, a cook feeds the tired. @param {any} api @param {string} role */
function serve(api, role, name) {
  const e = api.entity();
  if (!e) return;
  const key = `${role}:${e.name ?? ''}`, last = served.get(key) ?? -Infinity, nowS = api.now() / 1000;
  if (nowS - last < SERVICE_COOLDOWN_S) { api.dialog([t('calling.star.rest', '{name} smiles. "Rest a while first. Come back in a little."', { name })]); return; }
  served.set(key, nowS);
  if (role === ROLE.healer) {
    e.health = e.maxHealth;
    cureForFree(e);
    api.dialog([t('calling.star.healed', '{name} lays warm hands on your wounds. You are healed, and any sickness is gone.', { name })]);
  } else if (role === ROLE.priest) {
    cureAllAttributes(e);
    if (Number.isFinite(e.maxMagicka)) e.magicka = e.maxMagicka;
    api.dialog([t('calling.star.blessed', '{name} prays over you to Dibella. What was drained from you returns, and your magicka is full.', { name })]);
  } else {
    e.fatigue = maxFatigue(e);
    api.dialog([t('calling.star.fed', '{name} sets a bowl of stew in your hands. You eat, and the tiredness goes.', { name })]);
  }
}

function hearthDialog(api) {
  const work = workOf(api);
  if (!work) { api.dialog(offlineLines()); return; }
  const pleas = work.pleas ?? [];
  const lines = [
    t('calling.star.pleas', 'Today\'s pleas, read from the letters on the mantel:'),
    ...pleas.map((p, i) => `${i + 1}. ${p.name}, ${ROLE_WORD[p.role] ?? 'a stranger'}, in ${api.regionName(p.region)}: ${p.answered ? 'brought home.' : `${Math.min(p.have, p.need)} of ${p.need} Renown there.`}`),
    t('calling.star.howto', 'Help the people of a plea\'s region, any of you, then bring them home here.'),
  ];
  api.dialog(lines, numbered(pleas.filter((p) => !p.answered).map((p) => ({ label: t('calling.star.home', 'bring {name} home', { name: p.name }), action: () => api.act({ act: 'home', slot: p.slot }).then((d) => d && hearthDialog(api)) }))));
}

const ILYSE = Object.freeze({
  greet: ['A Breton woman in white robes turns from the fire, a poker still in her hand.', '"Welcome to the Hearth of the Star. Sit by the fire. Are you hurt, or hungry, or only cold?"'],
  who: ['"Mother Ilyse. I keep the fire and I keep the book of names. Everyone who sleeps under this roof is written there."', '"House Dioran found me on the Cromwark road with nothing but this robe. Now I find others."'],
  hearth: ['"Every day the letters come: people who lost their homes, their roads, their way. Help where they are, and bring them here."', '"They stay as long as the Stores can feed them. If the food runs out, they have to go. Please don\'t let it run out."'],
  pilgrims: ['"Pilgrims have stopped arriving at the sanctuaries. Not robbed on the road. Just never arrived."', '"Someone is taking them. I pray it isn\'t what I think."'],
});

export const STAR_ROOM = Object.freeze({
  tag: 'STAR',
  model: starRoomModel,
  stateModel: starState,
  lights: Object.freeze([...DOOR_LIGHTS, light([0, 0.8, 3.7], 10, 1.6, FIRE), light([0, 2.8, 3.6], 5, 0.8, [1.0, 0.8, 0.9]), light([2.5, 1.4, 2.2], 4, 0.6, [1.0, 0.86, 0.6])]),
  keeperAt: Object.freeze([-1.0, 0, 3.25]),
  pieces: Object.freeze([
    Object.freeze({ key: HEARTH, title: 'The Hearth of the Star', box: Object.freeze({ min: [-1.6, 0, 3.6], max: [1.6, 3.9, 4.5] }) }),
    Object.freeze({ key: BOOK, title: 'The book of names', box: Object.freeze({ min: [BOOK_AT[0] - 0.4, 0, BOOK_AT[2] - 0.3], max: [BOOK_AT[0] + 0.4, 1.15, BOOK_AT[2] + 0.3] }) }),
  ]),
  /** Each resident stands at the foot of their bed. @param {any} data */
  figures(data) {
    return (data?.work?.residents ?? []).slice(0, RESIDENTS_MAX).map((r, i) => {
      const { s, z } = bedAt(i);
      return { key: `r${i}_${r.name.replace(/\W/g, '')}`, title: r.name, role: r.role, look: residentLook(r.name, r.role), at: [s * (ROOM_HALF_X - 2.25), 0, z], height: 1.7 };
    });
  },
  /** @param {any} api @param {any} f */
  pressFigure(api, f) {
    const verb = f.role === ROLE.healer ? 'H: be healed' : f.role === ROLE.priest ? 'P: be blessed' : 'E: eat';
    api.dialog([t(`calling.star.resident.${f.role}`, `${f.title}, ${ROLE_WORD[f.role] ?? 'a resident'} of the Hearth. "The House found me. Let me do something for you."`)],
      [{ code: f.role === ROLE.healer ? 'KeyH' : f.role === ROLE.priest ? 'KeyP' : 'KeyE', label: t(`calling.star.verb.${f.role}`, verb), action: () => serve(api, f.role, f.title) }]);
  },
  /** @param {any} api @param {any} data */
  paint(api, data) { paintLive(api.renderer, RT.names, namesArt((data?.work?.residents ?? []).length)); },
  /** @param {any} api */
  talk(api) {
    const say = (k) => api.dialog(ILYSE[k].map((l, i) => t(`calling.ilyse.${k}.${i}`, l)), options());
    const options = () => [
      { code: 'KeyW', label: t('calling.ilyse.who', 'W: who are you?'), action: () => say('who') },
      { code: 'KeyH', label: t('calling.ilyse.hearth', 'H: the Hearth'), action: () => say('hearth') },
      { code: 'KeyP', label: t('calling.ilyse.pilgrims', 'P: the pilgrims'), action: () => say('pilgrims') },
    ];
    say('greet');
  },
  /** @param {any} api @param {string} key */
  press(api, key) {
    if (key === HEARTH) { hearthDialog(api); return true; }
    if (key === BOOK) {
      const work = workOf(api);
      if (!work) { api.dialog(offlineLines()); return true; }
      const res = work.residents ?? [];
      api.dialog([t('calling.star.book', 'The book of names: {n} of {max} beds are taken.', { n: res.length, max: RESIDENTS_MAX }), ...res.map((r) => `${r.name}, ${ROLE_WORD[r.role] ?? ''}, from ${api.regionName(r.region)}.`), ...logLines(work, 3)]);
      return true;
    }
    return false;
  },
});
