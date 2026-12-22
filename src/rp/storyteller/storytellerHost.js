// @ts-check
// BUNNYFALL RP suite, storyteller tools (docs/archive/superpowers/specs/2026-12-01-rp-suite-design.md section 5). The game's half:
// the chat commands (storyCommands.js), the relay's word (net/onlineFrames/story.js hands it in through the area
// session's onStory), scene notes as parchment toasts, scene music held on the music service, Daggerfall sounds at the
// speaker's place, handouts kept in the journal, and scene beacons on the held map (storyBeacons.js).
// An NPC's line is an ordinary Local chat line with the NPC's name; its ChatLog line also carries `npc: { name, pos, by }`
// (pos in scene coordinates) and every one is told to onNpcLine listeners, for speech bubbles to draw.
import { audio } from '../../audio/audio.js';
import { music } from '../../audio/music.js';
import { SOUND } from '../../audio/soundClips.js';
import { songFileToRecordName } from '../../audio/songFiles.js';
import { soundsTable } from '../../systems/quest/tables.js';
import { contentOn } from '../../mods/contentOff.js';
import { appStorage } from '../../platform/appStorage.js';
import { serviceBase, storedSession } from '../../net/accountClient.js';
import { CHAT_SAY_RANGE, inEarshot } from '../../net/chat.js';
import { keptLetterTokens } from '../../net/journalPage.js';
import { songOf, songWords, storyNpcName, storySender, STORY_GLYPHS, STORY_HANDOUT_MAX, STORY_NARRATE_MAX, BEACON_TEXT_MAX } from '../../net/storytellerLaw.js';
import { storyGrant, beaconsList, beaconOpen, beaconClose, storyRefusalText } from '../../net/storytellerClient.js';
import { venueHostRight } from '../../net/venueLaw.js';
import { nearestPerson } from '../../talk/townTalk.js';
import { mobilePersonName } from '../../ui/worldTooltips.js';
import { t } from '../../ui/textManager.js';
import { ownGlyphs } from '../../characters/ownGlyphs.js';
import { parseStoryCommand } from './storyCommands.js';
import { createStoryParchment } from './storyParchment.js';
import { takeBeacons, beaconsStanding, hideBeacon, dropBeacon, addBeacon, dropMine } from './storyBeacons.js';
import { createDmPanel } from './dmPanel.js';
import { setChatExtraTab } from '../rpChat.js';
import { writtenNotesDesk } from '../../written/writtenWorld.js';

export { beaconMarks } from './storyBeacons.js';

export const STORY_TICK_MS = 1000;
export const BEACON_POLL_MS = 60_000;
export const RELINK_GAP_MS = 60_000;
// How far a sound carries, in earshots of speech.
export const SOUND_RANGE = CHAT_SAY_RANGE * 2;
// How far ahead the townsperson faced may stand for /npc with no name.
export const FACE_REACH = 12;
// How far a storyteller's narration carries: as far as a sound, so a party spread round a scene hears it.
export const NARRATE_RANGE = SOUND_RANGE;

/** @type {Set<(line: any) => void>} */
const npcListeners = new Set();
/** Speech bubbles (or anything else) hear each NPC line: { name, text, pos, by, at, line }. Returns the unsubscribe. */
export function onNpcLine(/** @type {(line: any) => void} */ fn) { npcListeners.add(fn); return () => npcListeners.delete(fn); }

/** @type {{ command: (text: string, say: (s: string) => void) => boolean } | null} */
let active = null;
/** The chat box's first ask: true when the line was a storyteller command (handled here). */
export const storytellerCommand = (/** @type {string} */ text, /** @type {(s: string) => void} */ say) => active?.command(text, say) ?? false;

// Whether this account holds the tools: a /dm role on the signed-in session, or a grant the account service last told
// of (the beacon list carries it). Read by the chat box's DM bar (dmBar.js) to show its button.
let tellerHeld = false;
export const storytellerHeld = () => contentOn('storyteller') && (tellerHeld || ownGlyphs().some((g) => STORY_GLYPHS.includes(g)));

const W = {
  off: () => t('story.off', 'The storyteller\'s tools are switched off on this server.'),
  offline: () => t('story.offline', 'Connect to the server to use the storyteller\'s tools.'),
  signIn: () => t('story.signIn', 'Sign in to use this.'),
  notTeller: () => t('story.notTeller', 'Only storytellers (developers, Dungeon Masters, or players lent the tools by staff) can do that, or a venue\'s owner and hosts while inside it.'),
  ready: () => t('story.ready', 'Your storyteller\'s tools are ready; reconnecting. Try again in a moment.'),
  muted: () => t('story.muted', 'You are muted.'),
  noOne: () => t('story.noOne', 'No one by that name is here.'),
  many: () => t('story.many', 'More than one player here goes by that name. Use their full name in "quotes".'),
  nobodyNear: () => t('story.nobodyNear', 'There is no one near enough to hand it to.'),
  sent: (/** @type {number} */ n) => t('story.sent', 'Handed to {n} player(s).', { n }),
  faceNone: () => t('story.faceNone', 'Face a townsperson, or name the NPC: /npc <name>: <words>.'),
  badName: () => t('story.badName', 'That NPC name is not allowed.'),
  sceneSet: () => t('story.sceneSet', 'Scene note pinned here. Anyone who enters sees it once.'),
  sceneCleared: () => t('story.sceneCleared', 'Scene note cleared.'),
  sceneLine: (/** @type {string} */ x) => t('story.sceneLine', 'Scene: {text}', { text: x }),
  noSound: (/** @type {string} */ n) => t('story.noSound', 'There is no sound called "{name}". /sound list shows them.', { name: n }),
  sounds: (/** @type {number} */ n, /** @type {string} */ list) => t('story.sounds', '{n} sounds (or a number from 0 to 999): {list}', { n, list }),
  noSong: (/** @type {string} */ n) => t('story.noSong', 'There is no song called "{name}". /music list shows them.', { name: n }),
  songs: (/** @type {string} */ list) => t('story.songs', 'Songs: {list}', { list }),
  musicSet: (/** @type {string} */ s) => t('story.musicSet', 'Everyone here now hears {song} until /music off.', { song: s }),
  musicOff: () => t('story.musicOff', 'The scene\'s music has stopped.'),
  handout: (/** @type {string} */ by, /** @type {string} */ h) => t('story.handoutLine', '{name} hands you a letter: {title}', { name: by, title: h }),
  handoutNobody: (/** @type {string} */ h) => t('story.handoutNobody', 'A letter finds its way into your hands: {title}', { title: h }),
  badSender: () => t('story.badSender', 'That sender name is not allowed.'),
  narrateLong: () => t('story.narrateLong', 'A narration holds at most {n} characters.', { n: STORY_NARRATE_MAX }),
  handoutLong: () => t('story.handoutLong', 'A handout holds at most {n} characters.', { n: STORY_HANDOUT_MAX }),
  beaconOpen: (/** @type {number} */ h) => t('story.beaconOpen', 'Your scene is marked on everyone\'s map for {h} hour(s). /beacon close takes it down.', { h }),
  beaconClosed: () => t('story.beaconClosed', 'Beacon taken down.'),
  beaconHidden: () => t('story.beaconHidden', 'Hidden from your map.'),
  beaconNone: () => t('story.beaconsNone', 'No scenes are open right now.'),
  beaconRow: (/** @type {any} */ b) => t('story.beaconRow', '#{id} {name}: {text}', { id: b.id, name: b.host, text: b.text }),
  beaconLong: () => t('story.beaconLong', 'A beacon holds at most {n} characters.', { n: BEACON_TEXT_MAX }),
  granted: (/** @type {string} */ who, /** @type {number} */ h) => (h > 0 ? t('story.granted', '{name} holds the storyteller\'s tools for {h} hour(s). They need to reconnect to use them.', { name: who, h })
    : t('story.revoked', '{name} no longer holds the storyteller\'s tools.', { name: who })),
};

export const storyHelpLines = () => [
  t('story.help.head', 'Storyteller tools (developers, Dungeon Masters, and players lent them):'),
  t('story.help.npc', '/npc <name>: <words> speaks as an NPC to players nearby; /npc <words> speaks for the townsperson you face'),
  t('story.help.narrate', '/narrate <words> tells the players near you what happens, in the Dungeon Master\'s colour, with no name on it'),
  t('story.help.scene', '/scene <words> pins a scene note to this place (anyone entering reads it once); /scene clear'),
  t('story.help.sound', '/sound <name or number> plays a Daggerfall sound for players nearby (/sound list [letters])'),
  t('story.help.music', '/music <song> plays a Daggerfall song for everyone here until /music off (/music list)'),
  t('story.help.handout', '/handout <player|here> [from "<name>"] [Title:] <words> hands a letter to one player or everyone nearby. It is signed by you or the name given; from "" signs nothing. " | " starts a paragraph.'),
  t('story.help.npcnote', '/npcnote <name>: <words> leaves a note on the ground signed with that name; /notes lists the notes here with where they lie'),
  t('story.help.bar', 'The DM button on the chat bar switches what Enter sends. It can send narration, an NPC\'s words, a scene, a handout, a note, a sound or a song.'),
  t('story.help.beacon', 'Anyone: /beacon [Nh] <words> marks an open scene on everyone\'s map for 4 hours (storytellers up to 24h); /beacon close, /beacon list, /beacon hide <id>'),
  t('story.help.grant', 'Staff: /storyteller <player> <hours> lends these tools (0 takes them back)'),
];

/** Every sound name a storyteller may type: the quest table's (Quests-Sounds) and the game's own clip names. */
export function soundNames() {
  /** @type {Map<string, number>} */
  const out = new Map();
  for (const [k, v] of Object.entries(SOUND)) if (v >= 0) out.set(k.toLowerCase(), v);
  try {
    const table = /** @type {any} */ (soundsTable());
    for (const name of table.columns[table.primaryColumnIndex].keyIndexDict.keys()) out.set(String(name).toLowerCase(), table.getInt('id', name));
  } catch { }
  return out;
}

/**
 * @param {{ online: () => any, log: () => any, feet: () => number[] | null, cam: { pos: number[], yaw: number, pitch: number },
 *   persons: () => any[], toWire: (q: number[]) => number[], toScene: (p: { x: number, y: number, z: number }) => number[],
 *   pixel: () => { x: number, y: number } | null, place: () => string, notebook: () => any, relink: () => void, myName: () => string }} deps
 */
export function createStoryteller(deps) {
  const parchment = createStoryParchment();
  const seen = new Set();
  let askedRoom = null, heldBy = null, nextPoll = 0, polling = false, relinkAt = -Infinity;
  /** @type {((s: string) => void) | null} */
  let lastSay = null;
  const on = () => contentOn('storyteller');
  const io = () => { const st = appStorage(); const s = storedSession(st); return s ? { fetch: (/** @type {any} */ u, /** @type {any} */ i) => globalThis.fetch(u, i), base: serviceBase(st), secret: s.secret } : null; };
  const session = () => { const s = deps.online(); return s && s.status === 'open' ? s : null; };
  const local = (/** @type {any} */ fields) => deps.log()?.push('local', fields);
  const note = (/** @type {string} */ text) => (lastSay ? lastSay(text) : local({ text, system: true }));
  const scenePos = (/** @type {number[] | null} */ p) => (p ? deps.toScene({ x: p[0], y: p[1], z: p[2] }) : null);
  const near = (/** @type {number[] | null} */ pos, /** @type {number} */ range) => { const f = deps.feet(); return !pos || !f || inEarshot(f, pos, range); };

  function hold(/** @type {string} */ song) {
    if (song === (heldBy ?? '')) return;
    heldBy = song || null;
    try { music.hold(song ? songFileToRecordName(song) : null); } catch { }
  }
  function showScene(/** @type {string|null} */ room, /** @type {{ x: string, at: number }} */ sc) {
    const key = `${room}|${sc.at}|${sc.x}`;
    if (seen.has(key)) return;
    seen.add(key);
    parchment.scene(sc.x);
    local({ text: W.sceneLine(sc.x), system: true });
  }

  /** The relay's word (net/onlineFrames/story.js). */
  function heard(/** @type {any} */ w, /** @type {string|null} */ room, /** @type {boolean} */ primary) {
    if (!on()) return;
    if (w.k === 'npc') {
      const pos = scenePos(w.p);
      if (!near(pos, CHAT_SAY_RANGE)) return;
      const line = local({ id: '', name: w.n, text: w.x, at: w.at || Date.now() });
      if (line) line.npc = { name: w.n, pos, by: w.by };
      for (const fn of npcListeners) { try { fn({ name: w.n, text: w.x, pos, by: w.by, at: w.at, line }); } catch { } }
      return;
    }
    if (w.k === 'narrate') {
      const pos = scenePos(w.p);
      if (!near(pos, NARRATE_RANGE)) return;
      local({ text: w.x, at: w.at || Date.now(), dm: true });
      return;
    }
    if (w.k === 'sound') {
      const pos = scenePos(w.p);
      if (!near(pos, SOUND_RANGE)) return;
      try { if (pos) audio.play3dId(w.i, pos); else audio.playOneShotId(w.i); } catch { }
      return;
    }
    if (w.k === 'handout') {
      const keep = deps.notebook() ? () => { const nb = deps.notebook(); if (!nb) return false; nb.addNoteTokens(keptLetterTokens({ from: w.by || t('story.handout.unknown', 'Unknown'), subject: w.h || '', body: w.x.split(/\s+\|\s+/).join('\n') })); return true; } : null;
      parchment.handout(w, keep);
      const head = w.h || t('story.handout.head', 'A letter');
      local({ text: w.by ? W.handout(w.by, head) : W.handoutNobody(head), system: true });
      return;
    }
    if (w.k === 'sent') { note(W.sent(w.n)); return; }
    if (w.k === 'no') { refused(w.w); return; }
    if (!primary) return;
    if (w.k === 'scene') { if (w.x) showScene(room, w); return; }
    if (w.k === 'music') { hold(w.s); return; }
    if (w.k === 'here') { if (w.sc) showScene(room, w.sc); hold(w.s); }
  }

  function refused(/** @type {string} */ why) {
    if (why === 'muted') { note(W.muted()); return; }
    if (why === 'many') { note(W.many()); return; }
    if (why === 'no-one') { note(W.noOne()); return; }
    if (why !== 'not-storyteller') return;
    const door = io();
    if (!door || performance.now() - relinkAt < RELINK_GAP_MS) { note(W.notTeller()); return; }
    // A grant reaches the relay with the next token: if the account holds one, reconnect once to carry it.
    Promise.resolve(beaconsList(door)).then((r) => {
      if (r?.ok && (r.data?.teller?.on || venueHostRight({ key: session()?.room, vh: r.data?.teller?.venues }))) { relinkAt = performance.now(); note(W.ready()); deps.relink(); } else note(W.notTeller());
    }).catch(() => note(W.notTeller()));
  }

  function send(/** @type {any} */ m) {
    const s = session();
    if (!s?.sendStory) { note(W.offline()); return false; }
    return s.sendStory(m);
  }
  const wire = (/** @type {number[] | null} */ q) => { if (!q) return undefined; const w = deps.toWire(q); return Array.isArray(w) && w.every(Number.isFinite) ? [w[0], w[1], w[2]] : undefined; };

  function faced() {
    const c = deps.cam;
    const dir = [Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), Math.cos(c.yaw) * Math.cos(c.pitch)];
    let n = null;
    try { n = nearestPerson(c.pos, dir, deps.persons() ?? []); } catch { n = null; }
    if (!n || !(n.distance <= FACE_REACH)) return null;
    const name = mobilePersonName(n.entry?.person?.nameNPC);
    return name && Array.isArray(n.entry?.pos) ? { name: String(name), pos: n.entry.pos } : null;
  }

  async function beacon(/** @type {any} */ c, /** @type {(s: string) => void} */ say) {
    const door = io();
    if (!door) { say(W.signIn()); return; }
    if (c.hide != null) { say(hideBeacon(c.hide) ? W.beaconHidden() : storyRefusalText('beacon-none')); return; }
    if (c.list) {
      await poll(true);
      const all = beaconsStanding();
      if (!all.length) say(W.beaconNone()); else for (const b of all) say(W.beaconRow(b));
      return;
    }
    if (c.close) {
      const r = await beaconClose(door, c.id);
      if (!r?.ok) { say(storyRefusalText(r?.error)); return; }
      if (c.id != null) dropBeacon(c.id); else dropMine();
      say(W.beaconClosed());
      return;
    }
    if (c.words.length > BEACON_TEXT_MAX) { say(W.beaconLong()); return; }
    const px = deps.pixel();
    const r = await beaconOpen(door, { px: px?.x, py: px?.y, host: deps.myName(), place: deps.place() || '', text: c.words, ...(c.hours ? { hours: c.hours } : {}) });
    if (!r?.ok || !r.data?.beacon) { say(storyRefusalText(r?.error)); return; }
    addBeacon(r.data.beacon);
    say(W.beaconOpen(Math.round((r.data.beacon.endsAt - r.data.beacon.startsAt) / 3600)));
  }

  async function grant(/** @type {any} */ c, /** @type {(s: string) => void} */ say) {
    const door = io();
    if (!door) { say(W.signIn()); return; }
    const r = await storyGrant(door, c.to, c.hours);
    say(r?.ok ? W.granted(r.data.to, c.hours) : storyRefusalText(r?.error));
  }

  async function poll(force = false) {
    const now = performance.now();
    if (polling || (!force && now < nextPoll)) return;
    const door = io();
    if (!door || !session()) return;
    polling = true;
    nextPoll = now + BEACON_POLL_MS;
    try { const r = await beaconsList(door); if (r?.ok) { takeBeacons(r.data?.beacons); tellerHeld = !!r.data?.teller?.on; } } catch { } finally { polling = false; }
  }

  function command(/** @type {string} */ text, /** @type {(s: string) => void} */ say) {
    const c = parseStoryCommand(text);
    if (!c) return false;
    lastSay = say;
    if (!on()) { say(W.off()); return true; }
    if (c.help || c.usage) { for (const l of storyHelpLines()) say(l); return true; }
    if (c.cmd === 'beacon') { void beacon(c, say).catch(() => say(storyRefusalText('server'))); return true; }
    if (c.cmd === 'storyteller') { void grant(c, say).catch(() => say(storyRefusalText('server'))); return true; }
    if (c.cmd === 'npc') {
      const who = c.name ? { name: storyNpcName(c.name), pos: deps.feet() } : faced();
      if (!who) { say(W.faceNone()); return true; }
      if (!who.name) { say(W.badName()); return true; }
      send({ k: 'npc', n: who.name, x: c.words, ...(wire(who.pos) ? { p: wire(who.pos) } : {}) });
      return true;
    }
    if (c.cmd === 'scene') { if (send({ k: 'scene', x: c.words })) say(c.words ? W.sceneSet() : W.sceneCleared()); return true; }
    if (c.cmd === 'sound') {
      const names = soundNames();
      if (c.list) {
        const all = [...names.keys()].filter((n) => n.startsWith(c.filter)).sort();
        say(W.sounds(all.length, all.slice(0, 80).join(', ') + (all.length > 80 ? ' ...' : '')));
        return true;
      }
      const id = c.id ?? names.get(c.name);
      if (id === undefined) { say(W.noSound(c.name)); return true; }
      const p = wire(deps.feet());
      send({ k: 'sound', i: id, ...(p ? { p } : {}) });
      return true;
    }
    if (c.cmd === 'music') {
      if (c.list) { say(W.songs(songWords().join(', '))); return true; }
      const song = c.song ? songOf(c.song) : '';
      if (song === null) { say(W.noSong(c.song)); return true; }
      if (send({ k: 'music', s: song })) say(song ? W.musicSet(song.slice('song_'.length)) : W.musicOff());
      return true;
    }
    if (c.cmd === 'narrate') {
      if (c.words.length > STORY_NARRATE_MAX) { say(W.narrateLong()); return true; }
      const p = wire(deps.feet());
      send({ k: 'narrate', x: c.words, ...(p ? { p } : {}) });
      return true;
    }
    // handout
    if (c.words.length > STORY_HANDOUT_MAX) { say(W.handoutLong()); return true; }
    const f = c.from === undefined ? undefined : storySender(c.from);
    if (f === null) { say(W.badSender()); return true; }
    send({ k: 'handout', to: c.to, h: c.title, x: c.words, ...(f !== undefined ? { f } : {}) });
    return true;
  }

  function tick() {
    const s = deps.online();
    if (s && s.onStory !== heard) s.onStory = heard;
    if (!on()) return;
    const live = session();
    if (!live) { askedRoom = null; hold(''); return; }
    if (live.room && live.room !== askedRoom && live.sendStory?.({ k: 'ask' })) askedRoom = live.room;
    void poll();
  }
  const timer = setInterval(tick, STORY_TICK_MS);
  active = { command };
  // The chat box's DM tab, for storytellers (dmPanel.js).
  setChatExtraTab(createDmPanel({ held: storytellerHeld, sounds: soundNames, songs: songWords, notes: writtenNotesDesk }));
  return { command, heard, tick, stop: () => { clearInterval(timer); if (active?.command === command) active = null; setChatExtraTab(null); } };
}
