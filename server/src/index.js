import { PARTIES_MAX, HUB_KEEP_MAX, Bounded, RoomMetrics, countedState } from './relayScale.js';

import { STAR_LEDGERS_MAX } from './relay.js';

import { RECS_MAX, RAID_CACHE_MAX, COOL_MAX } from './room/limits.js';
import { GrantPart } from './world/grant.js';
import { installParts } from './room/install.js';
import { OverworldPart } from './world/overworld.js';
import { AccountsPart } from './social/accounts.js';
import { PartiesPart } from './social/parties.js';
import { FriendsPart } from './social/friends.js';
import { GambitPart } from './games/gambit.js';
import { IliacPart } from './games/iliac.js';
import { HoldemPart } from './games/holdem.js';
import { ArenaPart } from './games/arena.js';
import { SessionPart } from './games/session.js';
import { SiegePart } from './pvp/siege.js';
import { DuelPart } from './pvp/duel.js';
import { RoyalPart } from './pvp/royal.js';
import { RaidPart } from './world/raid.js';
import { RitePart } from './world/rite.js';
import { StarPart } from './world/star.js';
import { EnginePart } from './world/engineFall.js';   // BUNNYFALL (2026-12-01, engine fall)
import { BossPart } from './world/bossSite.js';   // the bestiary kit's hidden bosses
import { WildPart } from './world/wild.js';
import { SeaPart } from './world/sea.js';
import { WdunPart } from './world/wdun.js';
import { SdPart } from './world/sd.js';
import { SdFightPart } from './world/sdFight.js';
import { EgPart } from './world/eg.js';
import { KetchPart } from './world/ketch.js';
import { MinePart } from './world/mine.js';   // BUNNYFALL (2026-11-25, caverns): a mine's shared state
import { MineWidowPart } from './world/mineWidow.js';   // BUNNYFALL (2026-12-03, cavern boss): Vaskarra
import { ConfigPart } from './world/config.js';
import { LeasePart } from './world/lease.js';
import { BodyPart } from './world/body.js';
import { GatePart } from './world/gate.js';
import { SerpentPart } from './world/serpent.js';
import { HeraldPart } from './world/herald.js';
import { LawPart } from './room/law.js';
import { MetersPart } from './room/meters.js';
import { CaravanPart } from './world/caravan.js';
import { ParkPart } from './world/park.js';
import { GuildWordsPart } from './social/guildWords.js';
import { ChatLinesPart } from './social/chatLines.js';
import { StorePart } from './room/store.js';
import { FoesPart } from './room/foes.js';
import { SendPart } from './room/send.js';
import { SeatsPart } from './room/seats.js';
import { ReadsPart } from './room/reads.js';
import { SocketsPart } from './room/sockets.js';
import { FanPart } from './room/fan.js';
import { RepeatPart } from './social/repeat.js';
import { PollPart } from './room/hub/poll.js';
import { WhoPart } from './room/hub/who.js';
import { HubHelloPart } from './room/hub/hello.js';
import { CourtPart } from './room/hub/court.js';
import { ShardPart } from './room/hub/shard.js';
import { BusPart } from './room/hub/bus.js';
import { LifecyclePart } from './room/lifecycle.js';
import { EntryPart } from './message/entry.js';
import { PosePart } from './message/pose.js';
import { DispatchPart } from './message/dispatch.js';
import { AlarmPart } from './room/alarm.js';
import { DoorsPart } from './room/doors.js';

// Every named export here is read as an entrypoint, and workerd refuses to start when one is a string or other
// non-handler value.
export { default } from './worker/entry.js';

export class Room {
  constructor(state, env) {
    this._metrics = new RoomMetrics();
    this._kind = null;
    // Storage counts reach only the METRICS point, so without that binding the proxy is skipped.
    this.state = env?.METRICS ? countedState(state, this._metrics) : state;
    this.env = env ?? {};
    this._verifyKey = undefined;
    this._watch = new Map();
    this._spent = new Map();
    this._owed = new Map();
    this._owedSoon = null;
    this._owedLate = null;
    this._orders = new Map();
    // Bans stay apart from mute orders, so a newer unmute never lifts a ban and an unban never lifts a mute.
    this._bans = new Map();
    this._bansLoad = null;
    this._paces = new Map();
    this._guildOuts = new Map();
    this._guildOutsLoad = null;
    this._roomGuild = null;
    this._guildChat = null;
    this._idx = null;
    this._idxAt = -Infinity;
    this._hellos = null;
    // Secrets are read one id at a time and never listed, since a hub that never drains keeps stale ones.
    this._secrets = new Bounded(HUB_KEEP_MAX);
    this._asecrets = new Bounded(HUB_KEEP_MAX);
    // Each `_no*` set caches accounts known to hold no receipt of its kind; writing such a receipt must clear
    // the set.
    this._noGateRcpt = new Bounded(HUB_KEEP_MAX);
    this._noSdRcpt = new Bounded(HUB_KEEP_MAX);
    this._noKtRcpt = new Bounded(HUB_KEEP_MAX);
    this._noEgRc = new Bounded(HUB_KEEP_MAX);
    this._noSerpentRcpt = new Bounded(HUB_KEEP_MAX);
    this._noRaidRcpt = new Bounded(HUB_KEEP_MAX);
    this._noStarRcpt = new Bounded(HUB_KEEP_MAX);
    this._worldMemo = undefined;
    this._parks = null;
    this._wardenAt = undefined;
    this._attachedAt = new WeakMap();
    this._roomChat = null;
    this._travFan = null;
    this._travClearFan = null;
    this._travOwed = new Map();
    this._partyChat = null;
    this._roomFoes = null;
    this._roomFoesIn = null;
    this._roomOwn = null;
    this._roomOwnIn = null;
    this._roomActs = null;
    this._roomWho = null;
    this._looks = new Map();
    this._roomActBytes = null;
    this._roomQuestBytes = null;
    this._roomWorld = null;
    this._roomSocial = null;
    this._roomRenown = null;
    this._acctIdx = null;
    this._idxSeq = new WeakMap(); this._idxN = 0;
    this._idIdx = null;
    this._giIdx = null;
    this._folds = new WeakMap();
    this._findRoom = null;
    this._everyone = null;
    this._busKey = undefined;
    this._hostMemo = undefined;
    this._seatSaid = undefined;
    this._relayCfg = undefined;
    this._relayCfgAt = -Infinity;
    this._relayCfgP = null;
    this._rfSaid = false;
    this._vsocks = new Map();
    this._vhid = new Set();
    // Only `hd: 1` in a verified token puts a hello here; fields in the frame itself come from the client.
    this._hidHellos = new WeakSet();
    this._vper = new Map();
    this._cper = new Map();
    this._vshut = new Bounded(HUB_KEEP_MAX);
    this._down = new Map();
    this._downT = null;
    this._outbox = new Map();
    this._polls = new Map();
    this._rsBoot = null;
    this._pollWake = null;
    this._toldN = new Map();
    this._countT = null;
    this._up = [];
    this._upGate = new WeakMap();
    this._upT = null;
    this._upBusy = null;
    this._vidIdx = new Map();
    this._vidIdxFull = false;
    this._hubKey = undefined;
    this._hubTotal = null;
    this._hubTotalSaid = null;
    this._hubCountT = null;
    this._hubSyncAt = 0;
    this._hubAlarmed = false;
    this._vseq = 0;
    // Hand-ups and deliveries are numbered under the sender's `_boot`, and a receiver runs each number once, so a
    // resend after a lost answer never runs twice.
    this._boot = crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    this._upSeq = 0;
    this._upRetry = null;
    this._upInFlight = null;
    this._upHoldUntil = 0;
    this._upBytes = 0;
    this._upSeen = new Map();
    this._downSeq = new Map();
    this._downSeen = null;
    this._downGone = new Set();
    this._pollOn = false;
    this._shardSeen = new Map();
    this._silentAt = 0;
    this._hubKeyKept = null;
    this._swept = false;
    this._subIdx = null;
    this._parties = new Bounded(PARTIES_MAX);
    this._recs = new Bounded(RECS_MAX);
    this._alarmArmed = false;
    this._cool = new Bounded(COOL_MAX);
    this._dead = new Set();
    this._gone = new WeakSet();
    // Meters live on the instance, not the attachment: the runtime refuses a whole attachment write past 2 KiB,
    // and a meter whose write was refused would never advance.
    this._meters = new WeakMap();
    this._fight = undefined;
    this._fightSavedAt = 0;
    this._trails = null;
    this._trailsAt = Date.now();
    this._siege = undefined;
    this._siegeSavedAt = 0;
    this._helloBy = new Map();
    this._receiptKey = undefined;
    this._leaseKey = undefined;
    this._grants = null;
    this._gateFell = undefined;
    this._serpentSiteRec = undefined;
    this._serpentFells = undefined;
    this._event = undefined;
    this._raids = new Bounded(RAID_CACHE_MAX);
    this._raidSavedAt = new Map();
    // A frame that lands while a cleanse is minted is ignored: the input gate holds only for storage, and the
    // mint awaits crypto.
    this._raidCleaning = new Set();
    this._raidSlots = new Map();
    this._raidDays = new Map();
    this._raidTownsKept = undefined;
    this._raidDayRolls = new Map();
    this._stars = new Bounded(4 * STAR_LEDGERS_MAX);
    this._starSavedAt = new Bounded(4 * STAR_LEDGERS_MAX);
    this._starHolding = new Set();
    this._starHeld = undefined;
    this._raidTownsUp = new Map();
    this._raidCleans = undefined;
    this._wdun = null;
    this._wdunSavedAt = 0;
    this._wdunRate = new WeakMap();
    this._wdunKin = new Map();
    this._instanceKin = new Map();
    this._wildLoad = null;
    this._owLoad = null;
    this._roomOw = null;
    this._herald = undefined;
    this._gateSiteRec = undefined;
    this._serpents = undefined;
    this._serpentSavedAt = new Map();
    this._serpentFalling = new Map();
    this._serpentArmedTo = 0;
    this._serpentRestAt = 0;
    try {
      if (state.setWebSocketAutoResponse && typeof WebSocketRequestResponsePair === 'function') state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
    } catch {  }
  }
}
installParts(Room, GrantPart);
installParts(Room, OverworldPart);
installParts(Room, AccountsPart);
installParts(Room, PartiesPart);
installParts(Room, FriendsPart);
installParts(Room, GambitPart);
installParts(Room, IliacPart);
installParts(Room, HoldemPart);
installParts(Room, ArenaPart);
installParts(Room, SessionPart);
installParts(Room, SiegePart);
installParts(Room, DuelPart);
installParts(Room, RoyalPart);
installParts(Room, RaidPart);
installParts(Room, RitePart);
installParts(Room, StarPart);
installParts(Room, EnginePart);   // BUNNYFALL (2026-12-01, engine fall)
installParts(Room, BossPart);
installParts(Room, WildPart);
installParts(Room, SeaPart);
installParts(Room, WdunPart);
installParts(Room, SdPart);
installParts(Room, SdFightPart);
installParts(Room, EgPart);
installParts(Room, KetchPart);
installParts(Room, MinePart);   // BUNNYFALL (2026-11-25, caverns)
installParts(Room, MineWidowPart);   // BUNNYFALL (2026-12-03, cavern boss)
installParts(Room, ConfigPart);
installParts(Room, LeasePart);
installParts(Room, BodyPart);
installParts(Room, GatePart);
installParts(Room, SerpentPart);
installParts(Room, HeraldPart);
installParts(Room, LawPart);
installParts(Room, MetersPart);
installParts(Room, CaravanPart);
installParts(Room, ParkPart);
installParts(Room, GuildWordsPart);
installParts(Room, ChatLinesPart);
installParts(Room, StorePart);
installParts(Room, FoesPart);
installParts(Room, SendPart);
installParts(Room, SeatsPart);
installParts(Room, ReadsPart);
installParts(Room, SocketsPart);
installParts(Room, FanPart);
installParts(Room, RepeatPart);
installParts(Room, PollPart);
installParts(Room, WhoPart);
installParts(Room, HubHelloPart);
installParts(Room, CourtPart);
installParts(Room, ShardPart);
installParts(Room, BusPart);
installParts(Room, LifecyclePart);
installParts(Room, EntryPart);
installParts(Room, PosePart);
installParts(Room, DispatchPart);
installParts(Room, AlarmPart);
installParts(Room, DoorsPart);
