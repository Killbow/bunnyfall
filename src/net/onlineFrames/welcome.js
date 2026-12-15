// @ts-check
import { relaySupportsGroupTalk } from '../talk/talkLaw.js';
// The welcome frame: the roster, the host, the relay clock, and what the relay supports.
// OnlineSession._frame calls each through ONLINE_FRAME_HANDLERS, with the session as `this`.
import { relaySupportsMine, relaySupportsDrill, relaySupportsCaverns, relaySupportsWidow, relaySupportsMineTraits, relaySupportsMineSituations, relaySupportsMineBig, relaySupportsMineSurveyor } from '../mine/mineWire.js';
import { relaySupportsStaffEvents } from '../staffEvent/staffEventLaw.js';
import { relaySupportsFoeInventory, isLayered, LAYERS_MAX, relaySupportsBan, relaySupportsCaravan, isCellRoom, relaySupportsDm, streamsFoes, relayVersionOf, relaySupportsCast, relaySupportsTrade, relaySupportsPark, relaySupportsChannels, relaySupportsLang, relaySupportsTradeChan, relaySupportsRoll, relaySupportsEmote, relaySupportsCard, relaySupportsPage, relaySupportsBossRef, relaySupportsDuelRef, relaySupportsWed, relaySupportsRenown, relaySupportsLook, relaySupportsPartyTravel, relaySupportsRestOpt, relaySupportsEvent, validLiveEvent, isSocialRoom, relaySupportsGate, relaySupportsOwn, relaySupportsGateSpent, relaySupportsGateSite, relaySupportsGateHeal, relaySupportsCourtWatch, relaySupportsPortents, relaySupportsGuild, relaySupportsCoop, relaySupportsRaid, isRegionRoom, validTravellerFrame, relaySupportsTravellers, TRAV_WELCOME_MAX, TRAV_STALE_MS, relaySupportsPartyWalk, relaySupportsPartyLead, relaySupportsPartyMap, relaySupportsQuestFiles, relayFightsBattles, relayRunsRoyal, relaySupportsRite, relaySupportsStar, relaySupportsArena, relaySupportsWildRef, relaySupportsWdun, relaySupportsWdunGiants, relaySupportsWdunSea, relaySupportsWildCollect, relaySupportsHome, relaySupportsSeaPvp, relaySupportsHoldem, relaySupportsIliac, relaySupportsGambit, relaySupportsSd, relaySupportsEg, relaySupportsEgLand, relaySupportsKetch, validOwOut, relaySupportsOverworld, relaySupportsOwGraves, relaySupportsSerpent, relaySupportsSerpentSite, relaySupportsEngine, relaySupportsEngineAllies, relaySupportsBosses, relaySupportsRoyal, relaySupportsCaravanWhere } from '../wire.js';
import { staffTeleportSupported } from '../staffTeleport.js';
import { followSupported } from '../staffFollow.js';
import { relayCfgSupported } from '../relayCfg.js';
import { relaySupportsSeatLive } from '../seatLive.js';
import { relaySupportsGrant, relaySupportsGrantStats, relaySupportsStarGrant, grantModeOf } from '../grantLaw.js';
import { coversCell, nodeOfCells, isCoarseNode } from '../cellTree.js';
import { hubShardsSupported } from '../hubShards.js';
import { relaySupportsLease } from '../roomLease.js';
import { relaySupportsRpRoll } from '../../rp/rolls/rollLaw.js';   // BUNNYFALL RP-ROLLS
import { BACKOFF_MIN_MS, clockWarningText, CLOCK_WARNING } from './shared.js';

export function welcomeFrame(m, room, now, primary) {
  if (primary) this._shardMiss = 0;   // SCALE5c: a room that welcomes is a room the relay keeps
  this.welcomes++;   // AUDIT HCC-PARK (client C4)
  { const ws = primary ? this._ws : this._halo.get(room)?.ws; if (ws) this._welcomed.add(ws); }   // SD-HELLO: this socket may say more than its hello now
  // SCALE5d: the layer of the place this socket stands in - the primary's is mine (my party is told it), a halo's kept
  // with it, so a crossing that promotes it carries its layer
  { const ly = isLayered(room) && Number.isInteger(m.ly) && m.ly > 0 && m.ly < LAYERS_MAX ? m.ly : 0; if (primary) { this.layer = ly; this._layerRoom = room; } else { const h = this._halo.get(room); if (h) h.ly = ly; } }
  // COST-2 (b): THE CELLS THIS SOCKET COVERS - the node the relay's Worker put it in (`cells`, fine-cell bounds), kept when
  // coarse and holding the room; a relay before COST-2, or a node of one cell, says no more than the room itself
  { const n = isCellRoom(room) ? nodeOfCells(m.cells) : null; const cover = n && isCoarseNode(n) && coversCell(n, room) ? n : null; if (primary) this._cover = cover; else { const h = this._halo.get(room); if (h) h.cover = cover; } }
  if (primary) this.claim = false;   // ONE-SEAT: the hub took the claim - a reconnect from here on is a reconnect
  // SLAM12 (AUDIT SLAM): THE BACKOFF IS RESET HERE, BY THE WELCOME, AND NOT BY THE SOCKET OPENING. A full room's
  // CLOSE_BUSY arrives AFTER the socket opens (the relay's hello gate), so a reset at `onopen` undid the hard
  // back-off CLOSE_BUSY had just set: a client against a busy room retried at a fixed 2500 ms for ever, and the
  // doubling SLAM2 was written for never happened in the one case it was written for. A welcome is the relay
  // saying yes; that is when the retry ladder starts over.
  if (primary) this._backoff = BACKOFF_MIN_MS; else { const h = this._halo.get(room); if (h) h.backoff = BACKOFF_MIN_MS; }
  this._retire(primary ? this._ws : this._halo.get(room)?.ws);   // AURA-LIVE: welcomed - the socket it replaced goes (the relay has closed it already)
  // SRV-N: WHICH RELAY IS THIS. Read ABOVE the `primary` gate below on purpose - a halo room's welcome comes off
  // the same Worker as my own room's, and a chat channel's welcome is the only one a chat link ever gets, so
  // gating this on the primary room would have made the chat's own sessions blind to the restart that just
  // dropped them. A relay before this slice carries no `v` at all and is left alone (updateNotice.js: 'unknown').
  // AUDIT-SRVN F1: through the wire's own law, like every other field
  // a welcome carries - a relay is the PLAYER'S choice (`?server=`,
  // the menu's Relay field), so its deploy name is not our word.
  const relayV = relayVersionOf(m.v);
  if (primary) this.groupTalkOk = relaySupportsGroupTalk(relayV);
  if (primary) this.foeInventoryOk = relaySupportsFoeInventory(relayV);
  if (primary) { this.seatLiveOk = relaySupportsSeatLive(relayV); this._seatHeardAt = this._now(); }   // SEAT-LIVE: the welcome is the seat's word
  else { const h = this._halo.get(room); if (h) h.foeInventoryOk = relaySupportsFoeInventory(relayV); }
  if (relayV) this._deliver('relay', () => this.onRelay?.(relayV));
  if (primary) this.tradeOk = relaySupportsTrade(relayV);   // TRADE1
  if (primary) this.castOk = relaySupportsCast(relayV);   // AUDIT ALLY-CAST B1
  if (primary) this.chanOk = relaySupportsChannels(relayV);   // CHAT-CHAN
  if (primary) this.langOk = relaySupportsLang(relayV);   // CHAT-LANG
  if (primary) this.tradeChanOk = relaySupportsTradeChan(relayV);   // CHAT-TRADE
  if (primary) this.rollOk = relaySupportsRoll(relayV);   // DICE1
  if (primary) this.rprOk = relaySupportsRpRoll(relayV);   // BUNNYFALL RP-ROLLS
  if (primary) { this.holdemOk = relaySupportsHoldem(relayV); this.holdemWelcomes++; }   // CARDS5; AUDIT CARDS-3 B1: a new welcome is a new socket - the relay stood the old one up
  if (primary) this.gambitOk = relaySupportsGambit(relayV);   // KG5: and runs the third
  if (primary) this.iliacOk = relaySupportsIliac(relayV);   // CARDS10: and deals the second game   // CARDS5; AUDIT CARDS-3 B1: a new welcome is a new socket - the relay stood the old one up
  if (primary) this.emoteOk = relaySupportsEmote(relayV);   // EMOTE1
  if (primary) this.grantStatsOk = relaySupportsGrantStats(relayV);   // FOE-BOUNDS: a tally's `stats` to a relay that knows it
  if (primary) this.starGrantOk = relaySupportsStarGrant(relayV);   // AUDIT STAR-TUNE F1: a star's stands ask `star` of a relay that mints it
  if (primary) this.dmOk = relaySupportsDm(relayV);   // TITLE-N
  if (primary) this.banOk = relaySupportsBan(relayV);   // AUDIT SAFE RELAY-3: the ban frame's relay
  if (primary) this.leaseOk = relaySupportsLease(relayV);   // LEASE1
  if (primary && isSocialRoom(room)) this.leaseDoor = m.ldo === 1;
  if (primary) this.courtWatchOk = relaySupportsCourtWatch(relayV);   // AUDIT PLAN-1000 G3: a full court's watcher, told when it is seated
  if (primary) this._deliver('welcome', () => this.onWelcomed?.());   // AUDIT SAFE CLIENT-8
  if (primary) this.cardOk = relaySupportsCard(relayV);   // INSPECT1
  if (primary) this.pageOk = relaySupportsPage(relayV);   // JOURNAL1
  if (primary) this.bossOk = relaySupportsBossRef(relayV);   // INT11: a relay that COUNTS a boss fight's bodies - before it, a body's word is junk to it
  else { const h = this._halo.get(room); if (h) h.bossOk = relaySupportsBossRef(relayV); }   // AUDIT INT15: a halo's own (a serpent's cell may be one)
  if (primary) this.duelOk = relaySupportsDuelRef(relayV);   // DUEL1; INT8: a relay that REFEREES a duel - before it, a blow would be routed for a defender that resolves none now
  if (primary) this.wedOk = relaySupportsWed(relayV);   // LEGACY7 part three
  if (primary) this.wildOk = relaySupportsWildRef(relayV);   // WILD1; INT9: a relay that REFEREES the zone - before it, a blow would be routed for a defender that resolves none now
  else { const h = this._halo.get(room); if (h) h.wildOk = relaySupportsWildRef(relayV); }   // INT9: a halo says for itself
  if (primary) this.seaPvpOk = relaySupportsSeaPvp(relayV);   // SHIP-PVP: and one that referees the open sea's guns
  else { const h = this._halo.get(room); if (h) h.seaPvpOk = relaySupportsSeaPvp(relayV); }   // SHIP-PVP: a halo says for itself
  if (primary) this.wildCollectOk = relaySupportsWildCollect(relayV);   // MAC (2026-10-14): a relay that signs a killer's collect
  else { const h = this._halo.get(room); if (h) h.wildCollectOk = relaySupportsWildCollect(relayV); }
  if (this._wildZone === 1 && primary && this.wildOk) { this._sayZone(this._ws, 1); this._wildZoneAt = this._now(); }   // INT9: my cell's socket welcomed while I stand in the zone hears so (AUDIT INT9: a halo never)
  if (primary) { this.wdunOk = relaySupportsWdun(relayV); this.wdunGiantsOk = relaySupportsWdunGiants(relayV); this.wdunSeaOk = relaySupportsWdunSea(relayV); }   // PVPDUNGEONS; ZONE-GIANTS; SEA-VAULTS
  if (primary) { this.gateOk = relaySupportsGate(relayV); this.portentsOk = relaySupportsPortents(relayV); }   // WB3; AUDIT WB14 (WIRE-1)
  if (primary) { this.siegeOk = relayFightsBattles(relayV); this.royalOk = relayRunsRoyal(relayV); }   // SEAT2a part four   // CROWN1 part two
  if (primary) { this.arenaOk = relaySupportsArena(relayV); this.arenaHeard = true; }   // ARENA4; ARENA-WAIT: said
  if (primary) this.ownOk = relaySupportsOwn(relayV);   // OWN1
  if (primary) this.gateSpentOk = relaySupportsGateSpent(relayV);   // AUDIT WBX S1: a hub that hears a receipt spent
  if (primary) this.gateSiteOk = relaySupportsGateSite(relayV);   // DISCORD-GATES: and where the gate stands
  if (primary) this.gateHealOk = relaySupportsGateHeal(relayV);   // GATE-HEAL: and what healed a fighter
  if (primary) this.raidOk = relaySupportsRaid(relayV);   // RAID3
  else { const h = this._halo.get(room); if (h) h.raidOk = relaySupportsRaid(relayV); }   // AUDIT RAID R8b: a halo says for itself
  if (primary) this.sevOk = relaySupportsStaffEvents(relayV);   // STAFF-EVENT
  else { const h = this._halo.get(room); if (h) h.sevOk = relaySupportsStaffEvents(relayV); }
  if (primary) this.riteOk = relaySupportsRite(relayV);   // WB12d: the cell keeps the rite - an older relay closes the socket on `rite`
  else { const h = this._halo.get(room); if (h) h.riteOk = relaySupportsRite(relayV); }
  if (primary) this.royalWagonOk = relaySupportsRoyal(relayV);   // ROYAL-WAGON: the yards sell it only to a relay that keeps it (royalOk is the Royal Tourney's)
  if (primary) this.engineOk = relaySupportsEngine(relayV);   // BUNNYFALL (2026-12-02, engine fall): an `ef` word only to a relay that knows it
  if (primary) this.engineAllyOk = relaySupportsEngineAllies(relayV);   // BUNNYFALL (2026-12-09): an `ah` word likewise
  if (primary) this.kitBossOk = relaySupportsBosses(relayV);   // BUNNYFALL (2026-12-06): a `bw`/`bk` word only to a relay that knows it
  if (primary) this.starOk = relaySupportsStar(relayV);   // STAR3: the cell keeps a fallen star - an older relay closes the socket on `star`
  else { const h = this._halo.get(room); if (h) h.starOk = relaySupportsStar(relayV); }
  if (primary) this.egOk = relaySupportsEg(relayV);   // EG-PLAY: a relay that opens Elite Breaches - an older one closes the socket on `eg`
  if (primary) { this.mnOk = relaySupportsMine(relayV); this.drillOk = relaySupportsDrill(relayV); this.cavernOk = relaySupportsCaverns(relayV); this.widowOk = relaySupportsWidow(relayV); this.mineTraitsOk = relaySupportsMineTraits(relayV); this.mineSitOk = relaySupportsMineSituations(relayV); this.mineBigOk = relaySupportsMineBig(relayV); this.mineSurveyorOk = relaySupportsMineSurveyor(relayV); }   // BUNNYFALL (2026-11-25, caverns); the drill (2026-11-26); deep caverns' rocks and ropes (2026-12-03); Vaskarra (2026-12-03)
  if (primary) this.ktOk = relaySupportsKetch(relayV);   // KETCH: a relay that keeps a crew's ship - an older one closes the socket on `kt`
  if (primary) this.egLandOk = relaySupportsEgLand(relayV);   // FIELD BUGS 2026-10-20f LANDED-WORD: a relay that says what my blows on a breach's bodies land
  if (primary) this.sdOk = relaySupportsSd(relayV);   // SD3: the cell hears a Hollow found - an older relay closes the socket on `sd`
  else { const h = this._halo.get(room); if (h) h.sdOk = relaySupportsSd(relayV); }
  if (primary) this.serpentSiteOk = relaySupportsSerpentSite(relayV);   // SERPENT2: the hub's serpent herald
  if (primary) this.serpentOk = relaySupportsSerpent(relayV);   // SERPENT1: the cell holds a serpent's fight - an older relay closes the socket on `serpent`
  else { const h = this._halo.get(room); if (h) h.serpentOk = relaySupportsSerpent(relayV); }
  if (primary) this.owOk = relaySupportsOverworld(relayV);   // OW6L: the cell keeps the overworld's ledger - an older relay closes the socket on `ow` (the word goes down the primary alone)
  if (primary) this.owGraveOk = relaySupportsOwGraves(relayV);   // GRAVE-PARTY: and its graves searched - an older relay closes the socket on `gr`
  else { const h = this._halo.get(room); if (h) { h.owOk = relaySupportsOverworld(relayV); h.owGraveOk = relaySupportsOwGraves(relayV); } }   // AUDIT ONLINE 3 (the second read) C-1: a halo says for itself, for the crossing that makes it my cell
  // AUDIT RENOWN1 WIRE-3: THIS SOCKET'S OWN WORD, not the session's - a halo's welcome names its own relay, and a
  // socket whose welcome has not come is sent no renown order at all (the frame a relay behind would close it on)
  const _rnWs = primary ? this._ws : this._halo.get(room)?.ws;
  if (_rnWs) { this._rnOf(_rnWs).ok = relaySupportsRenown(relayV); this._flushRenown(now); }   // and a rise this room has not heard goes now
  if (primary) this.guildOk = relaySupportsGuild(relayV);   // GUILD1c
  if (primary) this.coopOk = relaySupportsCoop(relayV);   // C4: the coop frame
  if (_rnWs) { this._gdOf(_rnWs).ok = relaySupportsGuild(relayV); this._flushGuild(now); }   // GUILD1c: this socket's own word, as renown's - and a held guild order goes now
  if (primary) { this.homeOk = relaySupportsHome(relayV); this._hmAt = -Infinity; this._flushHome(now); }   // QUEST-HOME: the hub's own word - and a held home order goes now
  if (primary) this.parkOk = relaySupportsPark(relayV);   // HCC-PARK: the same law for the park frame
  if (primary) this.caravanOk = relaySupportsCaravan(relayV);   // WAGONS2-VISIT: and for a caravan's room
  if (primary) this.caravanWhereOk = relaySupportsCaravanWhere(relayV);   // ROYAL RIDE: a guest asks where the royal caravan stands
  if (primary) this.lookOk = relaySupportsLook(relayV);   // PROFILE2
  else { const h = this._halo.get(room); if (h) h.lookOk = relaySupportsLook(relayV); }   // PROFILE2: a halo says for itself (AUDIT ONLINE 3, the second read: under its own line, no longer the party lead's `else`)
  if (primary) this.partyTravelOk = relaySupportsPartyTravel(relayV);   // PARTY-TRAVEL
  if (primary) this.restOptOk = relaySupportsRestOpt(relayV);   // REST-OPT (AUDIT C1)
  if (primary) this.partyWalkOk = relaySupportsPartyWalk(relayV);   // TV8
  if (primary) this.partyLeadOk = relaySupportsPartyLead(relayV);   // PARTY-LEAD
  if (primary) this.staffTeleportOk = staffTeleportSupported(relayV);
  if (primary) this.followOk = followSupported(relayV);   // STAFF-PANEL5-FOLLOW
  if (primary) this.relayCfgOk = relayCfgSupported(relayV);   // SCALE5b
  if (primary) this._relayCfgV = relayV;   // HERALD-CARDS: and which of the settings it knows (relayCfg.js RELAY_CFG_KEY_MIN)
  if (primary) this.grantMode = relaySupportsGrant(relayV) && streamsFoes(room) && typeof m.gm === 'string' ? grantModeOf(m.gm) : 'off';   // GRANT2: my cell's law - a relay before world218 closes on an ask (GRANT4: a world room's too)
  if (primary) this.findOk = hubShardsSupported(relayV);   // AUDIT SCALE II C-1: `find` is the shards' relay's (world192) - one before it parses it as an unknown message and closes the hub link 1008, terminal
  { const ws = primary ? this._ws : this._halo.get(room)?.ws; if (ws) this._rfOn.set(ws, m.rf === 1); }   // SCALE5b: whether its cell judges poses - a halo there hears every one (HALO-THIN)
  if (primary) this.travOk = relaySupportsTravellers(relayV);   // TV3
  if (primary) this.amapOk = relaySupportsPartyMap(relayV);   // PARTY-MAP
  if (primary) this.qfOk = relaySupportsQuestFiles(relayV);   // QUEST-FILES
  // TV3: A REGION'S WELCOME SAYS ITS TRAVELLERS (`tr`), and says none when there are none - so it REPLACES the book,
  // a region crossed or a room rejoined included. Through the wire's own door, cut at TRAV_WELCOME_MAX. (AUDIT TV C6:
  // below the halo's look line, an `else` of its own `if (primary)`.)
  if (primary && isRegionRoom(room)) {
    const rows = Array.isArray(m.tr) ? m.tr.slice(0, TRAV_WELCOME_MAX) : [];
    // AUDIT DEEP T3-6: each row's age (`ag`, seconds - an older relay says none: fresh), so the book ages it from when
    // it was sent, not from this welcome
    const list = rows.map((r) => { const f = validTravellerFrame({ ...r, t: 'trav' }); return f ? { ...f, ag: Number.isFinite(r?.ag) ? Math.max(0, Math.min(TRAV_STALE_MS / 1000, Math.floor(r.ag))) : 0 } : null; }).filter((f) => f && f.p && f.id !== this.id);
    this._deliver('travellers', () => this.onTravellerRoom?.(list));
  }
  if (primary) this.eventOk = relaySupportsEvent(relayV);   // EVENT1
  if (primary) this.eventV = relayV;   // SUNBABY1: the words it knows (relayKnowsLiveEvent)
  // EVENT1: THE HUB SAYS THE LIVE EVENT ON ITS WELCOME (`ev`), and says nothing when there is none - so a hub
  // welcome without one ENDS any event this session held (a relay restarted without it, or an old relay that
  // knows none). Another room's welcome carries none and says nothing about it.
  if (primary && isSocialRoom(room)) this._setEvent(validLiveEvent(m.ev) ? { kind: m.ev.kind, at: m.ev.at } : null, false);
  // merged, not wiped: a peer already known keeps where it is drawn
  const keep = new Set();
  for (const p of Array.isArray(m.peers) ? m.peers : []) {
    if (!p || typeof p.id !== 'string' || p.id === this.id) continue;
    keep.add(p.id);
    this._member(room, p.id, p, now);
  }
  // SLAM14 (AUDIT SLAM FINAL B2/C4): THE ONES THE ROSTER DOES NOT NAME ARE NOT DROPPED - they are UNCONFIRMED. The
  // roster names the nearest ROSTER_MAX, so on a reconnect this line `_unmember`ed everyone past the nearest 64
  // - measured, 135 of 199 - and their next pose re-stood each (dressed, since SLAM9) a round trip later: a
  // room-wide blink on every blip, when a welcome is the relay saying who is NEAR, not who is HERE. A peer the
  // welcome did not name keeps standing and is stamped `unconfirmed` for this room; its next pose or join in
  // this room confirms it (`_confirm`), and one that never speaks again goes when the silence law would have
  // hidden it anyway (`tick`: PEER_TIMEOUT_MS since it was last seen) - so a peer that left while I was away is
  // pruned, and nobody who is here blinks.
  for (const id of [...(this._rooms.get(room) ?? [])]) if (!keep.has(id)) { const p = this.peers.get(id); if (p) (p.unconfirmed ??= {})[room] = now; }
  // ROSTER-G: a channel's welcome says how many are in it (`n`); the list may be cut at CHAT_ROSTER_MAX, the count
  // is not. Kept ONLY when the list was cut - a whole list counts itself, and a number that outlives the rows goes
  // stale on the first leave (the browser run that found this: three rows, one left, the header still said three).
  // While kept, every join and leave the channel says moves it, so it stays the room's count.
  // HIDDEN-UNCOUNTED: `+ 1` here even while hidden - the welcome's own `n` counts its joiner, a hidden one too
  // (index.js, the channel welcome's `others.length + 1`); the hub's count after it leaves me out (`_seatN`, `{t:'n'}`)
  this.roomCount = Number.isFinite(m.n) && m.n > keep.size + 1 ? m.n : null;
  // OW6L: A CELL'S WELCOME CARRIES ITS OVERWORLD LEDGER (`ow`: {sp, dg} - absent, an empty one), handed on as the
  // cell's own words are - one `sp` and one `dg`, each through the wire's door (validOwOut), each only when it holds
  // something - from ANY cell socket I hold: my own cell's AND A HALO'S, since the halo is how a player at the seam
  // hears the next cell (its bands, its raiders, its dungeons a pixel over the edge - the park's and the raid's rule).
  // A halo's now; my own cell's once the relay's clock below is read, so whatever ages what it hears ages it on it
  const owIn = isCellRoom(room) && m.ow && typeof m.ow === 'object' ? [validOwOut({ k: 'sp', ids: m.ow.sp }), validOwOut({ k: 'dg', rows: m.ow.dg }), validOwOut({ k: 'gr', rows: m.ow.gr })].filter(Boolean) : [];   // GRAVE-PARTY: and its graves searched
  if (!primary) for (const o of owIn) this._deliver('ow', () => this.onOverworld?.(o, room));
  if (!primary) return;
  this._setHost(m.host);   // WORLD1: the room's host, and the room's memory when it keeps one
  if (Number.isFinite(m.now)) {   // WORLD5: the relay's clock - a year off is no clock; OL3: and is SAID, on the console and the HUD line, rather than run uncorrected in silence
    if (Math.abs(m.now - Date.now()) < 366 * 24 * 3600 * 1000) { this.clockOffsetMs = m.now - Date.now(); this.clockRead = true; this.clockWarning = null; this._deliver('clock', () => this.onClock?.(this.clockOffsetMs)); }
    else if (!this.clockWarning) { this.clockWarning = clockWarningText(); console.warn(`[online] ${CLOCK_WARNING} (relay ${new Date(m.now).toISOString()}, this machine ${new Date().toISOString()})`); }
  }
  for (const o of owIn) this._deliver('ow', () => this.onOverworld?.(o, room));   // OW6L: my own cell's ledger, after its clock
  if (m.world && typeof m.world === 'object' && !Array.isArray(m.world)) this._deliver('world', () => this.onWorld?.(m.world));
  // SKEW1 (2026-09-16, Mac: "when the relay deploys/server restarts, there are 2 strings of messages that happen
  // outside of the chat box"): SLAM13 A5 compared `v` with this client's RELAY_VERSION here and put a warning on
  // `statusLine` - which the HUD draws top-left for the presence session AND under the chat box for the chat
  // link: two lines, outside the chat, for every player. And the skew it named is the ORDINARY state of a deploy:
  // the relay's drift-deploy landed world75 at 15:00:10 and the client build at 15:02:37, so every reconnect in
  // between saw it, and every tab already open kept it until a reload. SRV-N's notice (above, `onRelay`) already
  // says the server restarted, its build poll already says when to reload, and the drift-deploy closes the one
  // case left (a relay behind its client). The comparison is gone; `v` is SRV-N's to read.
}
