// @ts-check
// BUNNYFALL CHALK: /chalk, and which rooms' marks show where the player stands (src/written/chalk.js draws them).
import { playerEntity } from '../characters/playerEntity.js';
import { t } from '../ui/textManager.js';
import { contentOn } from '../mods/contentOff.js';
import { worldRoom } from '../net/wire.js';
import { worldCoordToMapPixel, SCENE_MAP_RATIO } from '../world/streamingWorld.js';
import { CHALK_COLOURS, CHALK_REACH_M, CHALK_TEXT_MAX, CHALK_KEEP_S, chalkRoomOk, chalkWordsOf, chalkTextOf } from '../net/chalkLaw.js';
import { writtenApi, writtenRefusal } from './writtenClient.js';
import { noteAge } from './writtenNotes.js';
import { CHALK_DRAW_M } from './chalk.js';
import { onMover } from '../combat/bloodMarks.js';

export const chalkHelp = () => [
  t('written.chalk.help1', '/chalk <words> writes in chalk on the wall or ground you are looking at. Everyone here sees it for a week.'),
  t('written.chalk.help2', 'Start with a colour ({colours}) or big, like /chalk red big Beware the cellar.', { colours: CHALK_COLOURS.join(', ') }),
  t('written.chalk.help3', '/chalk rub rubs out your chalk under the crosshair; /chalk who says who wrote it; /chalk report reports it.'),
];

/** The rooms whose chalk shows: the room itself, and outdoors the next world cells when the player is near their edge.
 *  @param {unknown} room @param {number[]|null} at the player's place in the wire frame */
export function chalkRoomsHere(room, at) {
  if (!chalkRoomOk(room)) return [];
  const key = /** @type {string} */ (room);
  if (!key.startsWith('world:') || !at) return [key];
  const out = new Set([key]);
  const r = CHALK_DRAW_M * SCENE_MAP_RATIO;
  for (const [dx, dz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
    const mp = worldCoordToMapPixel(at[0] + dx, at[2] + dz);
    const k = worldRoom(mp.x, mp.y);
    if (chalkRoomOk(k)) out.add(k);
  }
  return [...out].slice(0, 4);
}

const fwdOf = (/** @type {any} */ cam) => [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];

/** Where the crosshair meets a wall or the ground within reach, in the scene. */
function aimedSurface(/** @type {any} */ shared) {
  const cam = shared.cam, col = shared.player?.collider ?? shared.collider;
  if (!cam?.pos || !col?.surfaceHit) return null;
  const dir = fwdOf(cam);
  let h = null;
  try { h = col.surfaceHit(cam.pos, dir, CHALK_REACH_M); } catch { h = null; }
  if (!h || !Number.isFinite(h.dist) || h.dist > CHALK_REACH_M || !Array.isArray(h.normal)) return null;
  // A door or a lift moves; chalk on it would hang in the air once it swings.
  if (onMover(col, h)) return null;
  return { at: [cam.pos[0] + dir[0] * h.dist, cam.pos[1] + dir[1] * h.dist, cam.pos[2] + dir[2] * h.dist], n: h.normal, yaw: Number(cam.yaw) || 0 };
}

/**
 * @param {string} raw @param {(l: string) => void} say
 * @param {{ shared: any, chalk: any, wall: (e: number[], d: number[], m: number) => number }} deps
 */
export function chalkCommand(raw, say, { shared, chalk, wall }) {
  if (!contentOn('chalk')) { say(t('written.chalk.off', 'Chalk is switched off on this server.')); return true; }
  const arg = String(raw).replace(/^\/chalk\b/i, '').trim();
  if (!arg || /^help$/i.test(arg)) { for (const l of chalkHelp()) say(l); return true; }
  const verb = /^(rub|who|report)$/i.exec(arg)?.[1]?.toLowerCase();
  if (verb) {
    const m = shared.cam?.pos ? chalk.pick(shared.cam.pos, fwdOf(shared.cam), CHALK_REACH_M + 1, wall) : null;
    if (!m) { say(t('written.chalk.noneAimed', 'Look at some chalk close by first.')); return true; }
    if (verb === 'who') { say(t('written.chalk.who', 'Written by {name}. {age}', { name: m.name, age: noteAge(m.at, Math.floor(Date.now() / 1000)) })); return true; }
    if (verb === 'rub') {
      void writtenApi.chalkRub(m.id).then((r) => {
        if (!r?.ok) { say(writtenRefusal(r?.error)); return; }
        chalk.forget(m.id);
        say(t('written.chalk.rubbed', 'You rub the chalk out.'));
      });
      return true;
    }
    void writtenApi.chalkReport(m.id).then((r) => say(r?.ok ? t('written.chalk.reported', 'Thank you. Staff will look at it.') : writtenRefusal(r?.error)));
    return true;
  }
  const room = chalk.rooms()[0] ?? null;
  if (!chalkRoomOk(room) || room !== shared.online?.room) { say(writtenRefusal('chalk-room')); return true; }
  const w = chalkWordsOf(arg);
  if (!chalkTextOf(w.text)) { say(t('written.refusal.chalkText', 'Chalk holds up to {max} characters.', { max: CHALK_TEXT_MAX })); return true; }
  const hit = aimedSurface(shared);
  const pos = hit && shared.sceneToOnline ? shared.sceneToOnline(hit.at) : null;
  if (!hit || !Array.isArray(pos) || !pos.every(Number.isFinite)) { say(writtenRefusal('chalk-spot')); return true; }
  void writtenApi.chalkWrite({ room, pos, n: hit.n, turn: hit.yaw, colour: w.colour, size: w.size, text: chalkTextOf(w.text) ?? '', name: String(playerEntity?.name ?? '') })
    .then((r) => {
      if (!r?.ok) { say(writtenRefusal(r?.error)); return; }
      chalk.refresh();
      say(r.data?.rubbed
        ? t('written.chalk.writtenFull', 'You write it in chalk. It stays for {days} days. Your oldest chalk wore away to make room.', { days: CHALK_KEEP_S / 86400 })
        : t('written.chalk.written', 'You write it in chalk. It stays for {days} days, or until you rub it out.', { days: CHALK_KEEP_S / 86400 }));
    });
  return true;
}
