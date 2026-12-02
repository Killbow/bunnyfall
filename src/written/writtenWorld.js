// @ts-check
// BUNNYFALL WRITTEN WORLD: the online half, made beside the peers (net/onlineSessionWorld.js) and ticked by the online
// frame (net/onlineWorld.js). It draws the room's notes through the peers' billboard list (remotePlayers.extras),
// reads a note on the activate press, keeps the region's rumours, and answers the chat commands.
import { playerEntity } from '../characters/playerEntity.js';
import { characterIdOf } from '../characters/characterId.js';
import { claimActivation } from '../player/activateGate.js';
import { t } from '../ui/textManager.js';
import { NOTE_TEXT_MAX, noteRoomOk, writtenBookIdOf, isWrittenBook } from '../net/writtenLaw.js';
import { writtenApi, writtenOn, writtenRefusal, setWrittenRegion } from './writtenClient.js';
import { createWrittenNotes, showNoteCard, noteCardOpen, NOTE_DROP_AHEAD_M } from './writtenNotes.js';
import { refreshRumours, heldRumours, rumourWords, rumourOptedOut, forgetRumours } from './writtenRumours.js';

export const WRITTEN_HELP = () => [
  t('written.help.note', '/note <words> leaves a signed note at your feet; /anonnote <words> leaves it unsigned. Others read it with the activate key.'),
  t('written.help.notes', '/notes lists the notes here. /rumours off keeps this character out of gossip; /rumours on lets them back in.'),
  t('written.help.books', '/books lists the player-written books you carry; /book report <number> reports one.'),
];

const fwdOf = (/** @type {any} */ cam) => [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)];
const near = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-3);

/** @param {{ shared: any, renderer: any, getTexture: any, uploadRecordFrame: any }} deps */
export function createWrittenWorld({ shared, renderer, getTexture, uploadRecordFrame }) {
  const notes = createWrittenNotes({ renderer, getTexture, uploadRecordFrame, api: writtenApi });
  const toScene = (/** @type {any} */ p) => (shared.onlineToScene ?? ((/** @type {any} */ q) => [q.x, q.y, q.z]))(p);
  const wall = (/** @type {number[]} */ e, /** @type {number[]} */ d, /** @type {number} */ m) => {
    const c = shared.player?.collider ?? shared.collider;
    try { return c?.raycast ? c.raycast(e, d, m) : Infinity; } catch { return Infinity; }
  };
  let sayLast = (/** @type {string} */ l) => { try { shared.chatNotice?.(l); } catch { } };

  const press = () => {
    if (!writtenOn() || noteCardOpen() || !shared.online?.room || !shared.cam) return false;
    const n = notes.pick(shared.cam.pos, fwdOf(shared.cam), wall);
    if (!n) return false;
    showNoteCard(n, {
      staff: notes.staff(),
      take: () => void writtenApi.takeNote(n.id).then((r) => { if (r?.ok) { notes.forget(n.id); sayLast(t('written.note.taken', 'You take your note back.')); } else sayLast(writtenRefusal(r?.error)); }),
      report: () => void writtenApi.reportNote(n.id).then((r) => sayLast(r?.ok ? t('written.note.reported', 'Thank you. Staff will look at the note.') : writtenRefusal(r?.error))),
      remove: () => void writtenApi.removeNote(n.id).then((r) => { if (r?.ok) { notes.forget(n.id); sayLast(t('written.note.removed', 'Note removed.')); } else sayLast(writtenRefusal(r?.error)); }),
    });
    return true;
  };
  const unclaim = claimActivation(press);
  if (shared.remotePlayers) shared.remotePlayers.extras = () => notes.batches();

  /** Where a note lands: a step ahead of the player, in the wire frame (the step only when the mapping is a plain shift). */
  function dropPos() {
    const pose = shared.online?._pose;
    if (!pose || ![pose.x, pose.y, pose.z].every(Number.isFinite)) return null;
    const s0 = toScene(pose), sx = toScene({ ...pose, x: pose.x + 1 }), sz = toScene({ ...pose, z: pose.z + 1 });
    const shift = Array.isArray(s0) && near([sx[0] - s0[0], sx[1] - s0[1], sx[2] - s0[2]], [1, 0, 0]) && near([sz[0] - s0[0], sz[1] - s0[1], sz[2] - s0[2]], [0, 0, 1]);
    const yaw = Number(shared.cam?.yaw ?? 0);
    const a = shift ? NOTE_DROP_AHEAD_M : 0;
    return [pose.x + Math.sin(yaw) * a, pose.y, pose.z + Math.cos(yaw) * a];
  }

  async function leave(/** @type {string} */ text, /** @type {boolean} */ signed, /** @type {(l: string) => void} */ say) {
    const room = shared.online?.room;
    if (!noteRoomOk(room)) { say(writtenRefusal('note-room')); return; }
    const pos = dropPos();
    if (!pos) { say(writtenRefusal('note-room')); return; }
    if (!text.trim() || text.length > NOTE_TEXT_MAX) { say(writtenRefusal('note-text')); return; }
    const r = await writtenApi.leaveNote({ room, pos, text, name: String(playerEntity?.name ?? ''), signed });
    if (!r?.ok) { say(writtenRefusal(r?.error)); return; }
    notes.refresh();
    say(signed ? t('written.note.left', 'You leave a note here. It stays for two weeks, or until you take it back.') : t('written.note.leftUnsigned', 'You leave an unsigned note here. It stays for two weeks, or until you take it back.'));
  }

  const carried = () => (playerEntity?.items ?? []).filter((/** @type {any} */ it) => isWrittenBook(it));

  /** @param {string} raw @param {(l: string) => void} say */
  function command(raw, say) {
    const s = String(raw ?? '').trim();
    const m = /^\/(note|anonnote|notes|rumours|rumors|books|book)\b\s*([\s\S]*)$/i.exec(s);
    if (!m) return false;
    sayLast = say;
    if (!writtenOn()) { say(t('written.off', 'Written notes, books and gossip are switched off on this server.')); return true; }
    const cmd = m[1].toLowerCase(), arg = m[2].trim();
    if (cmd === 'note' || cmd === 'anonnote') {
      if (!arg) { for (const l of WRITTEN_HELP()) say(l); return true; }
      void leave(arg, cmd === 'note', say);
      return true;
    }
    if (cmd === 'notes') {
      const list = notes.list();
      if (!notes.room()) { say(writtenRefusal('note-room')); return true; }
      if (!list.length) { say(t('written.notes.none', 'There are no notes here.')); return true; }
      say(t('written.notes.count', '{n, plural, one {# note} other {# notes}} here, {mine} of them yours. Walk up to one and press activate to read it.', { n: list.length, mine: list.filter((n) => n.mine).length }));
      return true;
    }
    if (cmd === 'rumours' || cmd === 'rumors') {
      const character = characterIdOf(playerEntity);
      if (/^(off|on)$/i.test(arg)) {
        const out = arg.toLowerCase() === 'off';
        void writtenApi.optOut(character, out).then((r) => {
          if (!r?.ok) { say(writtenRefusal(r?.error)); return; }
          forgetRumours();
          say(out ? t('written.rumours.off', 'Folk will no longer gossip about {name}.', { name: playerEntity?.name ?? '' }) : t('written.rumours.on', 'Folk may gossip about {name} again.', { name: playerEntity?.name ?? '' }));
        });
        return true;
      }
      const list = heldRumours();
      const opted = rumourOptedOut();
      if (opted != null) say(opted ? t('written.rumours.youOff', 'This character is kept out of gossip (/rumours on to change).') : t('written.rumours.youOn', 'This character may be gossiped about (/rumours off to change).'));
      if (!list.length) say(t('written.rumours.none', 'No one is talking about anyone around here just now.'));
      for (const r of list.slice(0, 5)) say(rumourWords(r));
      return true;
    }
    if (cmd === 'books') {
      const list = carried();
      if (!list.length) { say(t('written.books.none', 'You carry no player-written books. Buy a blank journal at a general store or bookseller, then use it to write.')); return true; }
      for (const b of list) say(`${writtenBookIdOf(b.message)}: ${b.name ?? ''}`);
      return true;
    }
    // /book report|hide|show <number>
    const bm = /^(report|hide|show)\s+(\d+)$/i.exec(arg);
    if (!bm) { for (const l of WRITTEN_HELP()) say(l); return true; }
    const id = Number(bm[2]), verb = bm[1].toLowerCase();
    const done = (/** @type {any} */ r, /** @type {string} */ ok) => say(r?.ok ? ok : writtenRefusal(r?.error));
    if (verb === 'report') void writtenApi.report(id).then((r) => done(r, t('written.book.reported', 'Thank you. Staff will look at the book.')));
    else void writtenApi.staffHide(id, verb === 'hide').then((r) => done(r, verb === 'hide' ? t('written.book.hiddenStaff', 'Book hidden.') : t('written.book.shownStaff', 'Book shown again.')));
    return true;
  }

  return {
    frame() {
      if (!writtenOn()) { notes.sync(null, toScene, null); return; }
      const region = Number(shared._questRegionIndex?.() ?? -1);
      setWrittenRegion(region);
      refreshRumours(region, characterIdOf(playerEntity));
      notes.sync(shared.online?.room ?? null, toScene, shared.cam?.pos ?? null);
    },
    command,
    press,
    destroy() { unclaim(); notes.destroy(); if (shared.remotePlayers?.extras) shared.remotePlayers.extras = null; },
  };
}
