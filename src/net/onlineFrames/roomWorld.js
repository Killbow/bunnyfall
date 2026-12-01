// @ts-check
// Room frames: the host, the world memory, blows, roster joins and leaves, and poses.
// OnlineSession._frame calls each through ONLINE_FRAME_HANDLERS, with the session as `this`.
import { isCellRoom, hitOwnerOf, validPose, isWorldRoom, isRegionRoom, validTravellerFrame, travInGate, hitViaOf } from '../wire.js';
import { applyingOwnerTm } from '../ownerClock.js';
import { t } from '../../ui/textManager.js';

export function hostFrame(m, room, now, primary) {
  if (primary) this._setHost(m.id);
}

export function worldFrame(m, room, now, primary) {
  // AUDIT WORLD34 C1: the room's memory pushed after the welcome - the host's alone (the relay says whose), never my own back
  if (primary && typeof m.id === 'string' && m.id === this.host && m.id !== this.id && m.data && typeof m.data === 'object' && !Array.isArray(m.data)) this._deliver('world', () => this.onWorld?.(m.data));
}

export function foesFrame(m, room, now, primary) {
  // WORLD2: the host's live foes - the room's host's alone (a stale frame from a host that just left is not the world)
  // WORLD6b: in a cell every peer's frame is its own foes; in a world room the host's alone
  // AUDIT WORLD6b A8/C6: in a cell a frame is a PEER's - one the roster holds; past ROSTER_MAX a stranger's frames stood puppets the prune took back every frame
  // SLAM6: `told`, not `has`. A stranger's POSE now stands the peer at once, so `has` alone would have let its
  // FOES through on the same frame and re-opened AUDIT WORLD6b A8/C6 - a stream trusted from an id the relay has
  // not yet named. A pose is one figure standing where it says it is; a foes frame is a whole pool, and that
  // still waits for the introduction.
  if (typeof m.id === 'string' && (isCellRoom(this.room) ? !!this.peers.get(m.id)?.told : m.id === this.host) && m.id !== this.id && m.data && typeof m.data === 'object' && !Array.isArray(m.data)) { if (primary && m.id === this.host) this._seatHeardAt = now; if (m.g === 1) this._grantSender(m.id); this._deliver('foes', () => applyingOwnerTm(m.data, () => this.onFoes?.(m.id, m.data))); }   // SEAT-LIVE: the host's stream is the seat heard; GRANT-DOOR: the relay vouches this sender stands on grants
  else if (isCellRoom(this.room)) this._askWho(room, m.id, now);   // WORLD6b-iii(e): a stranger's foes - asked for, its frames a peer's once the join lands
}

export function ownFrame(m) {
  // OWN1: a peer's OWN foes in my world room (the room's roster holds it; never my own back)
  if (typeof m.id === 'string' && isWorldRoom(this.room) && m.id !== this.id && this.peers.has(m.id) && m.data && typeof m.data === 'object' && !Array.isArray(m.data)) { if (m.g === 1) this._grantSender(m.id); this._deliver('own', () => applyingOwnerTm(m.data, () => this.onOwnFoes?.(m.id, m.data))); }   // GRANT-DOOR: and on the own lane
}

export function hitFrame(m, room, now) {
  // R5.1 (13 WP-30): the relay's stamps beside the blow - its striker's signed level, and whether this owner enforces
  // WORLD2: a blow on my foe - mine to apply only while I host
  // WORLD6b: in a cell a blow is mine when it names me (the relay routed it, and the frame says so); in a world room while I host
  if ((isCellRoom(this.room) || m.data?.own === 1 ? hitOwnerOf(m.data) === this.id : this.isHost()) && typeof m.id === 'string' && m.id !== this.id && m.data && typeof m.data === 'object' && !Array.isArray(m.data)) { this._deliver('hit', () => this.onHit?.(m.id, m.data, hitViaOf(m))); if (isCellRoom(this.room)) this._askWho(room, m.id, now); }   // WORLD6b-iii(e): a stranger's blow lands (the relay routed it to me) and the striker is asked for, so my foe finds its candidate
}

export function actFrame(m, room, now, primary) {
  // WORLD3: a door, a lever or a platform moved by another in my world room - never my own back, never outside one
  if (primary && isWorldRoom(this.room) && typeof m.id === 'string' && m.id !== this.id && m.data && typeof m.data === 'object' && !Array.isArray(m.data)) this._deliver('act', () => this.onAct?.(m.id, m.data));
}

export function joinFrame(m, room, now, primary) {
  // AUDIT SCALE5a C1-C3: THE ROOM'S OWN COUNT, when the join says it (`n`, as the welcome does) - kept by arithmetic it
  // drifted at every door that says a join without a leave or a leave without a join; a relay before it, the old rule
  if (typeof m.id === 'string' && m.id !== this.id) { if (this.roomCount != null) { if (Number.isSafeInteger(m.n) && m.n >= 1) this.roomCount = m.n; else if (!this.peers.has(m.id)) this.roomCount++; } this._member(room, m.id, m, now); if (primary && room === this.room) this._lastSentAt = 0; }   // ROSTER-G: a cut count follows the joins; HIBERNATE: the newcomer hears a pose at once
  // AUDIT DEEP T3-3: a join is a FRESH socket, which holds no mark - one that replaced its own older socket (a blip's
  // reconnect) said no leave, so the old socket's mark is taken out here; its first mark follows its join
  if (typeof m.id === 'string' && m.id !== this.id && isRegionRoom(room)) this._deliver('travellers', () => this.onTravellerLeft?.(m.id));
}

export function leaveFrame(m, room) {
  // AUDIT SCALE5a C1-C3: the room's own count when the leave says it (`n`); a relay before it, arithmetic - and an
  // unnamed one's leave counts too (one past the welcome's cut was counted in its `n` and never named here, so its leave
  // never came off: past CHAT_ROSTER_MAX the World tab's number only climbed)
  if (typeof m.id === 'string') { if (this.roomCount != null && m.id !== this.id) { if (Number.isSafeInteger(m.n) && m.n >= 1) this.roomCount = m.n; else if (this._rooms.get(room)?.has(m.id) || !this.peers.has(m.id)) this.roomCount = Math.max(0, this.roomCount - 1); } this._unmember(room, m.id); }   // WORLD6b-iii(b): gone from THIS room - kept while another holds it; ROSTER-G: and a cut count follows the leaves
  if (typeof m.id === 'string' && isRegionRoom(room)) this._deliver('travellers', () => this.onTravellerLeft?.(m.id));   // TV3: and their mark with them
}

export function travFrame(m, room, now) {
  // TV3: a traveller's mark in my region - at TRAV_IN_HZ_MAX per room (the room's own fan budget, with twice its burst
  // so a room at full tilt that the network bunched passes whole - AUDIT DEEP2 C3), through the wire's door, never
  // my own back
  if (!isRegionRoom(room)) return;
  // AUDIT DEEP T3-1: a CLEAR is never gated - it only takes a mark out, and the relay fans it on its own budget; gated
  // with the marks, the one frame over a busy room's budget was the clear, and the player who went in stayed drawn
  if (m.p !== null) {
    const g = travInGate(this._inTrav.get(room), now);
    this._inTrav.set(room, g.bucket);
    if (!g.pass) { this.stats.travellersDropped = (this.stats.travellersDropped ?? 0) + 1; return; }
  }
  const f = validTravellerFrame(m);
  if (f && f.id !== this.id) this._deliver('travellers', () => this.onTraveller?.(f));
}

export function poseFrame(m, room, now) {
  // WORLD6b-iii(e): a stranger's pose - a member beyond the welcome's roster, asked for.
  // SLAM6: AND STOOD WHERE IT SAYS IT IS, THIS FRAME. The pose used to be dropped until the `who` answered, and
  // the who is the room's scarcest arm (WHO_HZ_MAX here, WHO_ROOM_HZ_MAX at the relay) - at a full room it is
  // minutes before a stranger is drawn at all, which would have left SLAM6's far tier reaching people nothing
  // could yet draw. A peer with no look composes the doll a look-less peer composes (net/remotePlayers.js
  // peerStubEntity), and every stranger shares that ONE doll until its own answer lands.
  const pose = validPose(m.p);
  if (!pose || typeof m.id !== 'string' || m.id === this.id) return;
  if (!pose.dd && this._diedSince(m.id, pose, now)) return;   // AUDIT ONLINE 3 F4: a slower room's copy of a pose from before the death
  // SLAM9: A POSE IS PROOF OF MEMBERSHIP IN THE ROOM IT ARRIVED ON. `_rooms` was written by a welcome or a join
  // alone, so a peer introduced in my own cell and posing through a halo was never a member of the halo - and the
  // cell's `leave` deleted her while she stood, alive, in the next room over; her next pose re-stood her as a
  // stranger. Every room a peer speaks in holds it now, and `leave` is per room, as WORLD6b-iii(b) meant.
  this._roomSet(room).add(m.id);
  const p = this.peers.get(m.id);
  // PCORPSE1: a peer's LAST pose - it fell here. Handed to the host with the peer's look (the corpse's class and the
  // cry's race and gender); its leave follows on the same socket and takes the living figure away as ever.
  // AUDIT CONTRIB A2: sendDeath speaks down the cell's socket AND every halo's, so one death arrives once per room
  // this session shares with the fallen - and the first copy took the peer off the list, so every later one was
  // a fresh death: a body and a cry per copy (the look gone, a Thief's and a Breton's) and the foes adopted again.
  // A death is delivered once; a living pose after it (a rise, a respawn) is a new life that may die again.
  if (!pose.dd) this._fallen.delete(m.id);
  if (pose.dd) { this._fell(m.id, p, pose, room, now); return; }
  if (p) {
    // SLAM14 (AUDIT SLAM FINAL B1): `heardIn` FOLLOWS THE POSES. It was stamped once, on the pose that stood the
    // stranger, so a peer first heard through my own cell and since heard only through a halo - it walked over
    // the seam - was still asked for down the cell's socket, where the relay no longer holds it and answers
    // nothing; that stranger stayed nameless for as long as it kept to the next room. The ask goes down the socket
    // its latest pose came on.
    if (!p.told || p.recall) p.heardIn = room;
    if (p.unconfirmed) this._confirm(p, room);   // SLAM14 B2: a pose is proof it is still here
    this._arrive(p, pose, now, room); return;   // NET-SMOOTH 2: heard through this room
  }
  this._member(room, m.id, { id: m.id, name: null, look: null, pose: m.p }, now, false);   // sanitizeName's own default stands over its head until the answer lands
  const stood = this.peers.get(m.id);
  if (stood && stood.src == null) { stood.src = room; stood.srcAt = now; }   // NET-SMOOTH 2: stood by a pose, this room speaks for it
  if (stood && (!stood.told || stood.recall)) stood.heardIn = room;   // the socket the ask goes down (`_askRound`) - the one this stranger is heard through
}

export function errorFrame(m, room, now, primary) {
  // AUDIT 68 S14-halo-error-wedges-primary: the session's status is my own room's alone - a halo's refusal is that
  // halo's, and its own onclose (a terminal code remembered, a busy one retried) follows the frame
  if (primary) { this.status = 'error'; this.error = m.m == null ? t('net.online.relayError', 'server error') : String(m.m); }   // the relay's own word as it said it (realmSaves.js realmDoorShut compares it)
}
