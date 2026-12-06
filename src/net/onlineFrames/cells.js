// @ts-check
// Frames of cell and hub rooms: arenas, gates, sieges, raids, events, dungeons, mines, ships, and parks.
// OnlineSession._frame calls each through ONLINE_FRAME_HANDLERS, with the session as `this`.
import { validMineOut, mineRoomOf } from '../mine/mineWire.js';
import { validStaffEventOut } from '../staffEvent/staffEventLaw.js';
import { validGrantOut } from '../grantLaw.js';
import { isBattleRoom } from '../siegeRef.js';
import { caravanKeyOf } from '../privateInterior.js';
import { isCellRoom, streamsFoes, isChatRoom, PARK_CELL_MAX, PARK_KEY_RE, PARK_TTL_MS, isSocialRoom, validGateOut, validRaidOut, validSiegeOut, validRiteOut, validStarOut, readArenaOut, validWdunOut, validParkYeet, validSdOut, validEgOut, validKetchOut, validOwOut, validSerpentOut, validEngineOut } from '../wire.js';
import { isEgRoom } from '../eliteGates/egLaw.js';
import { isSdRoom } from '../sdLaw.js';
import { isKetchRoom } from '../ketch/ketchLaw.js';
import { readWatchReceipt } from '../watchReceipt.js';

export function arenaFrame(m, room, now, primary) {
  // ARENA4: the arena's hall or a bout's room - on my own room's socket (the hall link is a socket of its own),
  // projected by the wire's own law; what it means is the arena's to decide (scenes/arena/arenaOnline.js)
  if (!primary) return;
  const w = readArenaOut(m);
  if (w) this._deliver('arena', () => this.onArena?.(w, room));
}

export function gateFrame(m, room, now, primary) {
  // WB3: a gate room's word about its boss, or the hub's about a kill - on my own room's socket or the hub's (a
  // channel), never a halo's (a gate's arena has none, and a cell's halo has no boss), projected by the wire's own
  // law; what it means is the arena's (and, for a kill, the gate's in the world) to decide
  if (!primary && !isChatRoom(room)) return;
  const g = validGateOut(m);
  if (g) this._deliver('gate', () => this.onGate?.(g, room));
}

export function siegeFrame(m, room, now, primary) {
  // SEAT2a part four: a siege room's word - my own primary socket's, in a siege's room alone, projected by the wire's
  // own law; what it means is the battle's to decide (net/siege/siegeLink.js)
  if (!primary || !isBattleRoom(room)) return;   // CROWN1 part two: a Royal Tourney's room's words too
  const g = validSiegeOut(m);
  if (g) this._deliver('siege', () => this.onSiege?.(g, room));
}

export function raidFrame(m, room) {
  // RAID3: a cell's word about a raid (its ledger, its cleanse, my receipt - on any cell socket I hold, my own cell's
  // or a halo's) or the hub's (a cleanse anywhere, the day's cleanses at my hello), projected by the wire's own law; a
  // kind from a room that never says it is dropped. What it means is the raid's to decide (systems/raidingParties.js)
  // AUDIT RAID R2: my receipt from the hub too - it keeps an earner's and hands it wherever the earner stands
  const r = validRaidOut(m);
  if (r && (r.k === 'cl' || r.k === 'rc' ? isCellRoom(room) || isSocialRoom(room) : r.k === 'cls' || r.k === 'tw' ? isSocialRoom(room) : isCellRoom(room))) this._deliver('raid', () => this.onRaid?.(r, room));   // RAID-ROLL: `tw` the hub's ask alone
}

export function sevFrame(m, room) {
  // STAFF-EVENT: the hub's book of the staff events live and their ends (to everyone online), or a cell's ledger of one
  // (on any cell socket I hold), projected by the event's own law - delivered where a raid's word goes, which runs it
  const r = validStaffEventOut(m);
  if (r && (r.k === 'st' || r.k === 'bd' || r.k === 'rc' ? isCellRoom(room) : isSocialRoom(room))) this._deliver('raid', () => this.onRaid?.({ k: 'sev', sev: r }, room));
}

export function serpentFrame(m, room) {
  // SERPENT1: the serpent's cell's word (on any cell socket I hold - my own cell's or a halo's) or the hub's (its kill,
  // to everyone online), projected by the wire's own law; the hub says the kill and an account's receipt (AUDIT
  // SERPENT S5 - a fighter away from its cell at the kill) alone, and a cell anything but
  const r = validSerpentOut(m);
  if (r && (isSocialRoom(room) ? r.k === 'fell' || r.k === 'rcpt' : isCellRoom(room))) this._deliver('serpent', () => this.onSerpent?.(r, room));
}

export function wdunFrame(m, room) {
  // PVPDUNGEONS: the hub's word on the zone's halls (the day, my locks, an entry's answer, the crows) - the hub's alone
  const w = isSocialRoom(room) ? validWdunOut(m) : null;
  if (w) this._deliver('wdun', () => this.onWdun?.(w));
}

export function riteFrame(m, room) {
  // WB12d: the hub's word of a broken rite (once, and at my hello while its circle stands), projected by the wire's
  // own law; from any other room it is dropped
  const r = validRiteOut(m);
  if (r && isSocialRoom(room)) this._deliver('rite', () => this.onRite?.(r, room));
}

export const EF_RC_HELD_MAX = 16;
export function efFrame(m, room) {
  // BUNNYFALL (2026-12-02, engine fall): the fall's site from the hub, and its ledger (`st`) and casts from a cell;
  // my receipt from the fall's cell or from the hub (which keeps it a day and hands it at my hello), projected by the
  // wire's own law. What it means is the Engine Fall host's (systems/engineFall/engineFallHost.js).
  const r = validEngineOut(m);
  const from = r?.k === 'site' ? isSocialRoom(room) : r?.k === 'rc' ? isCellRoom(room) || isSocialRoom(room) : isCellRoom(room);
  if (!r || !from) return;
  // The hub's hello can come before the host has hooked `onEngine`: a receipt is held for it (EF_RC_HELD_MAX).
  const rc = r.k === 'rc' ? /** @type {{ r: string }} */ (r).r : null;
  if (rc && !this.onEngine) { const q = (this._efRcHeld ??= []); if (q.length < EF_RC_HELD_MAX && !q.includes(rc)) q.push(rc); return; }
  this._deliver('ef', () => this.onEngine?.(r, room));
}

export function starFrame(m, room) {
  // STAR3: a star's cell's word (its ledger, its hold, my receipt - on any cell socket I hold, my own cell's or a halo's)
  // or the hub's (a hold anywhere, my receipt, the night's held stars at my hello), projected by the wire's own law; a
  // kind from a room that never says it is dropped. What it means is the Starfall's to decide (scenes/starfall/starfallHost.js)
  const r = validStarOut(m);
  if (r && (r.k === 'hd' || r.k === 'rc' ? isCellRoom(room) || isSocialRoom(room) : r.k === 'hds' ? isSocialRoom(room) : isCellRoom(room))) this._deliver('star', () => this.onStar?.(r, room));
}

export function sdFrame(m, room) {
  // SD3: the hub's word of the Super dungeon - its record, at my hello and on every move - projected by the wire's own
  // law; from any other room it is dropped. What it means is the world's to decide (systems/sdWorld.js)
  const r = validSdOut(m);
  // SD6b: the realm's word of its Orrery, from the realm I stand in alone - never a hub's, never another room's
  if (r?.k === 'pz') { if (room === this.room && isSdRoom(room)) this._deliver('sd', () => this.onSdHall?.(r, room)); }
  else if (r?.k === 'rcpt') { if ((room === this.room && isSdRoom(room)) || isSocialRoom(room)) this._deliver('sd', () => this.onSdReceipt?.(r.r, room)); }   // SD9a: my receipt - my own realm's, or the hub's
  else if (r && r.k !== 'ev') { if (room === this.room && isSdRoom(room)) this._deliver('sd', () => this.onSdFight?.(r, room)); }   // SD8b: the realm's fight, from my own realm alone
  else if (r && isSocialRoom(room)) this._deliver('sd', () => this.onSd?.(r, room));
}

export function mnFrame(m, room) {
  // BUNNYFALL (2026-11-25, caverns): the mine's word - from the mine room I stand in alone
  const r = validMineOut(m);
  if (r && room === this.room && mineRoomOf(room)) this._deliver('mn', () => this.onMine?.(r, room));
}

export function ktFrame(m, room) {
  // KETCH: a crew's ship's word - from the ship I stand on alone, projected by the wire's own law; AUDIT KETCH L1-2: and
  // my receipt from the hub, which keeps it (at the fall when I stood off her, and at my hello)
  const r = validKetchOut(m);
  if (r && ((room === this.room && isKetchRoom(room)) || (r.k === 'rcpt' && isSocialRoom(room)))) this._deliver('kt', () => this.onKetch?.(r, room));
}

export function egFrame(m, room) {
  // EG-PLAY: an Elite Breach's word - the call from the hub, everything else from the breach room I stand in alone
  const r = validEgOut(m);
  if (r && (isSocialRoom(room) ? r.k === 'call' || r.k === 'no' || r.k === 'rcpt' : room === this.room && isEgRoom(room))) this._deliver('eg', () => this.onEg?.(r, room));   // EG-ZA: and a receipt the hub holds for me (a void it asked, my breach's receipts at my hello)
}

export function watchFrame(m, room, now, primary) {
  // SEAT1b (Seats-Arc 4.2): THE WATCH'S TICK - my own cell's alone (the relay ticks the socket that stands there, never a
  // halo's), a well-formed `k1` receipt or nothing; what it is worth is the account service's to say
  const w = primary && isCellRoom(room) ? readWatchReceipt(m.r) : null;
  if (w) this._deliver('watch', () => this.onWatch?.(m.r, w));
}

export function grantFrame(m, room, now, primary) {
  // GRANT2 (Spawn-Grants.md section 12): my own cell's answer to my ask - a grant read whole, a refusal, or `off`
  // (the law turned off since my welcome: I ask no more until the next one says otherwise)
  const g = primary && streamsFoes(room) ? validGrantOut(m) : null;   // AUDIT GRANT A1: a world room's own lane hears its answers too
  if (g?.k === 'off') this.grantMode = 'off';
  else if (g && 'gm' in g && g.gm) this.grantMode = g.gm;   // AUDIT GRANT A10: the law in force as the relay read it at my ask - a cold cell's welcome may have said another
  if (g) this._deliver('grant', () => this.onGrant?.(g));
}

export function owFrame(m, room) {
  // OW6L: a cell's word on its overworld ledger - the ids it took, the rows it moved, or my own rows' answer - on ANY
  // cell socket I hold (my own cell's, or a halo's: the welcome's rule above), projected by the wire's own law; a
  // cell's alone (no other room keeps one). What it means is the host's to decide (onOverworld)
  const o = isCellRoom(room) ? validOwOut(m) : null;
  if (o) this._deliver('ow', () => this.onOverworld?.(o, room));
}

export function parkFrame(m, room) {
  // HCC-PARK: a cell's word about one owner's parked team - on any cell socket I hold (my own cell's or a halo's:
  // a team parked across the seam stands for me too), never my own back; the name is the relay's stamp
  // AUDIT HCC-PARK: keyed by the relay's opaque owner key `k` (the account and the character), which the relay
  // never sends an account for its own records; `ttl` what is left of the record's life on the relay's clock
  if (isCellRoom(room) && typeof m.k === 'string' && PARK_KEY_RE.test(m.k) && typeof m.id === 'string' && m.id !== this.id) {
    // WARDEN1: `y` when the town watch threw it (the cell's clock) - a reader draws it where it landed
    const e = { k: m.k, id: m.id, name: typeof m.name === 'string' ? m.name.slice(0, 32) : '', r: m.data ?? null, ttl: PARK_TTL_MS, ...(m.data && Number.isFinite(m.y) ? { y: m.y } : {}) };
    this._deliver('park', () => this.onPark?.(room, e));
  }
}

export function parksFrame(m, room) {
  // HCC-PARK: a cell's whole memory, after the welcome that reset this socket - an empty list is the whole truth too
  if (isCellRoom(room) && Array.isArray(m.data)) {
    const now = Number.isFinite(m.now) ? m.now : null;
    const list = m.data.slice(0, PARK_CELL_MAX).filter((e) => e && typeof e === 'object' && typeof e.k === 'string' && PARK_KEY_RE.test(e.k) && typeof e.id === 'string' && e.id !== this.id)
      .map((e) => ({ k: e.k, id: e.id, name: typeof e.name === 'string' ? e.name.slice(0, 32) : '', r: e.r ?? null,
        ttl: now !== null && Number.isFinite(e.at) ? Math.max(0, Math.min(PARK_TTL_MS, PARK_TTL_MS - (now - e.at))) : PARK_TTL_MS, ...(Number.isFinite(e.y) ? { y: e.y } : {}) }));
    this._deliver('parks', () => this.onParks?.(room, list));
  }
}

export function parkYeetFrame(m, room) {
  // WARDEN1: the town watch threw MY parked team (net/wire.js validParkYeet) - said by the cell it stood in (my own or
  // a halo's) to the sockets that spoke for it; what it means is the host's (systems/horse/horseCart.js adoptYeet)
  const y = isCellRoom(room) ? validParkYeet(m) : null;
  if (y) this._deliver('parkYeet', () => this.onParkYeet?.(room, y));
}

export function cwFrame(m, room, now, primary) {
  // ROYAL RIDE: where the royal caravan whose room I stand in stands now (server/src/message/frames/cw.js) - what it
  // means, and the pose's own check, are travel/royalRide.js's
  if (primary && caravanKeyOf(room)) this._deliver('cw', () => this.onCaravanWhere?.(room, { w: Array.isArray(m.w) ? m.w : null, u: m.u === 1 }));
}

export function caravanFrame(m, room, now, primary) {
  // WAGONS2-VISIT: what a caravan's owner placed in it - from the caravan's room I stand in alone (its welcome's, and
  // each word its owner says while I am in it); what it means is the interior host's (systems/caravanVisit.js
  // readCaravanDecor reads the document)
  if (primary && caravanKeyOf(room) && (m.data === null || (m.data && typeof m.data === 'object' && !Array.isArray(m.data)))) this._deliver('caravan', () => this.onCaravan?.(room, m.data));
}
