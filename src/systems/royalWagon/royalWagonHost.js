// @ts-check
// ROYAL WAGON (2026-12-02): the Royal Wagon's world side. It keeps the account's tiers (royalState.js), stands the
// Star Reader in my own royal wagon's room as something to press, opens the star menu on it, and buys a tier through
// the realm: the save's gold is held back while the service sells the tier (realmSaves.js realmGoldAct), the same seam
// onlineHomes.js buyOnlineHome uses, and given back on a refusal. In play the tiers count only for a royal wagon:
// Speed through the upkeep's ride scale, Security when the wagon goes on the journey, and the Homing star
// (homingStar.js) to its parked door.
import { createRoyalState } from './royalState.js';
import { royalRuns, nextTierCost, royalAvoid, ROYAL_TEXT } from '../../net/royalWagon/royalWagonLaw.js';
import { PARTY_TRAVEL_TEXT } from '../../party/partyTravelLaw.js';
import { createHomingStar, homingLanding, homingText } from './homingStar.js';
import { eventGroundAt } from '../../worldEvents/eventGround.js';
import { activeWagonKind } from '../../travel/wagonKinds.js';
import { payableOf, walletReserve } from '../../net/realmGoldLaw.js';
import { accountRefusalText } from '../../net/accountClient.js';
import { starReaderBox } from '../../travel/caravanRoomHost.js';
import { roomToSaved } from '../../travel/caravanRoom.js';
import { royalPlaceWhyNot } from './royalFurnish.js';
import { createRoyalRoomDraw, GAZE_DIM } from './royalRoomDraw.js';
import { RAY_DISTANCE, DEFAULT_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { starMenuRows, createStarMenu } from '../../ui/starMenuWindow.js';
import { createStarReaderMenu } from '../../ui/starReaderMenu.js';
import { createStarChart } from '../../ui/starChartWindow.js';
import { skyReading } from './starReading.js';
import { t } from '../../ui/textManager.js';
import { royalGateVerdict, ROYAL_ROAD_TEXT } from '../../travel/royalRoad.js';
import { TRANSPORT } from '../../travel/horseCartLaw.js';

export const STAR_READER_KEY = 'star:reader';
const FAILED = () => t('royal.failed', 'The Star Reader could not do that right now.');
const HOMING_PLACE = () => t('royal.homing.place', 'your Royal Caravan');

/** `overlay` gives the windows in the overlay slots (townTalk.overlay and the interior's own slot, worldModes.js
 * interiorWin: pause, automap, character sheet, books, chests), one or a list, so another window ends Stargazing.
 * `minutes` is the world clock in classic minutes (world.js playerTicker.classicMinutes, as worldMinutes; the dome's
 * sky draws its own skyMinutes), for tonight's sky chart. `windows` swaps the
 * windows the Star Reader opens (tests).
 * @param {{ api: { read: () => Promise<any>, buy: (body: any) => Promise<any>, homing?: () => Promise<any> }, now?: () => number, minutes?: () => number, overlay?: () => any,
 *   windows?: { starMenu?: typeof createStarMenu, reader?: typeof createStarReaderMenu, chart?: typeof createStarChart },
 *   online: () => boolean, registered: () => boolean, runs?: () => boolean, realm: { act: (o: any) => Promise<any> } | null,
 *   player: () => any, character: () => (string | null), pay: (n: number) => ((() => void) | void), credit: (n: number) => void,
 *   room: () => any, visit: () => any, fromNative: (p: number[]) => number[], say: (s: string) => void, show: (w: any) => void,
 *   wagonGoes?: () => boolean, hold?: () => (string | null), afloat?: () => (string | null), seated?: () => boolean, park?: () => any, feet?: () => (number[] | null), collider?: () => any,
 *   localOf?: (x: number, z: number) => number[], gate?: (pixel: { x: number, y: number }) => boolean,
 *   hcc?: () => any, jump?: (pick: { pixel: { x: number, y: number }, name: string }, arrive: (fallback: number[]) => any) => Promise<any>,
 *   party?: (pick: { pixel: { x: number, y: number }, name: string }, round: { launch: () => Promise<boolean>, refuse: () => (string | null) }) => (boolean | string),
 *   land?: (pick: any, fallback: number[]) => Promise<{ landing: any }>,
 *   pulled?: () => ({ hitch: { x: number, z: number }, cabin: { x: number, z: number } } | null), townWalled?: (n: { x: number, z: number }) => boolean,
 *   townRect?: (n: { x: number, z: number }) => (number[] | null), walk?: () => boolean, transport?: (mode: string) => void, edgePark?: (at: number[]) => boolean, fits?: () => boolean,
 *   cartPool?: () => ({ drawGlass: () => number } | null) }} deps
 * The road (phase D): `pulled` gives my team's hitch and its body's origin over the rear axle (`cabin`), in native
 * coordinates, while I drive it (else null),
 * `townWalled` whether a native point is inside a walled city's walls, `walk` walk mode outside the travel view,
 * `transport` sets the transport mode, and `edgePark` moves my parked wagon past the town's edge (the Warden's throw).
 * `fits` swaps whether the rig fits the city gate (royalRoad.js rigFitsGate; tests).
 * `cartPool` gives the horse cart pool, whose near royals' dome glass `drawGlass` draws in the translucent pass.
 */
export function createRoyalWagonHost(deps) {
  const runs = deps.runs ?? royalRuns;
  const state = createRoyalState({ api: deps.api, online: deps.online, registered: deps.registered, runs, ...(deps.now ? { now: deps.now } : {}) });
  // payableOf with no region, as the service pays (purse and letters of credit, no bank).
  const purse = () => payableOf(deps.player());
  const rows = () => starMenuRows(state.tiers(), state.balance(), purse());
  let busy = false, win = /** @type {any} */ (null);
  const kind = () => activeWagonKind(deps.player()?.items ?? []);
  const sceneAt = (/** @type {{ x: number, z: number }} */ d) => { const [x, z] = /** @type {any} */ (deps.localOf)(d.x, d.z); return [x, 0, z]; };
  const now = deps.now ?? (() => Date.now());
  const homing = createHomingStar({
    state, api: { homing: deps.api.homing ?? (async () => ({ ok: false, error: 'server' })) },
    hold: deps.hold ?? (() => null), afloat: deps.afloat, seated: deps.seated, park: deps.park ?? (() => null), kind, nowS: () => Math.floor(now() / 1000),
    // Standing on an event's ground, or a wagon parked on one, holds the star (eventGround.js, scene coordinates).
    inEvent: (door) => !!eventGroundAt(deps.feet?.() ?? null) || !!(door && deps.localOf && eventGroundAt(sceneAt(door))),
    gate: deps.gate,
    go,
    // Tier 4+: the party round (partyTravel.js proposeHoming); a refused launch is said here.
    party: deps.party ? (door, round) => /** @type {NonNullable<typeof deps.party>} */ (deps.party)({ pixel: door.pixel, name: HOMING_PLACE() }, {
      launch: async () => { const r = await round.launch(); if (r.text) deps.say(r.text); return r.ok; },
      refuse: round.refuse,
    }) : null,
  });
  /** A Portal Stone's arrival (world.js portalArrive), not a journey: no time passes and no crime is cleared. */
  async function go(/** @type {any} */ door) {
    if (!deps.jump || !deps.localOf) return false;
    const localOf = deps.localOf, hcc = deps.hcc?.();
    hcc?.handlePreFastTravel?.();
    try {
      return !!(await deps.jump({ pixel: door.pixel, name: HOMING_PLACE() },
        (fallback) => homingLanding(door, fallback, { localOf, collider: deps.collider?.() })));
    } finally { hcc?.handlePostFastTravel?.(); }
  }

  /** A follower's own hold on the homing jump: no tier and no cooldown, only what holds a portal. With the switch off
   * a homing round is off, whatever the leader's pose says (partyTravel.js never asks it then). */
  function followRefusal() {
    if (!runs()) return PARTY_TRAVEL_TEXT.off;
    const why = deps.hold?.() || deps.afloat?.() || (deps.seated?.() ? 'seated' : null);
    if (why) return homingText(why);
    return eventGroundAt(deps.feet?.() ?? null) ? ROYAL_TEXT.event : null;
  }
  /**
   * A party member follows their leader's Homing star (tier 4+) as a Portal Stone arrives, never as a journey: the hcc
   * hooks around the teleport, landing beside the leader at the wagon's door (partyArrival.js) or at the pixel's own.
   * @param {{ pixel: { x: number, y: number }, name: string }} pick
   */
  async function followHome(pick) {
    const no = followRefusal();
    if (no) { deps.say(no); return false; }
    if (!deps.jump) return false;
    // The world's gates speak their own words; the member is told they stay behind.
    if (deps.gate?.(pick.pixel)) { deps.say(`${ROYAL_TEXT.gated} ${PARTY_TRAVEL_TEXT.stay}`); return false; }
    const land = deps.land, hcc = deps.hcc?.();
    hcc?.handlePreFastTravel?.();
    try {
      return !!(await deps.jump(pick, async (fallback) => {
        try { return land ? (await land(pick, fallback)).landing : { pos: fallback }; } catch { return { pos: fallback }; }
      }));
    } catch (e) {
      console.warn('[royal-wagon] the homing follow failed:', e);
      return false;
    } finally { hcc?.handlePostFastTravel?.(); }
  }

  /** My own royal wagon's room, while I stand in it. */
  const myRoyalRoom = () => { const r = deps.room(); return runs() && r?.kind === 'royal' && !deps.visit() ? r : null; };
  /** The royal room shown, mine or one I visit: the drawing follows the room (a guest sees the dome too). */
  const shownRoyalRoom = () => { const r = deps.room(); return runs() && r?.kind === 'royal' ? r : null; };
  // The room drawn each frame: the ribs, the turning Star Reader and the dome's glass over the sky (royalRoomDraw.js).
  const roomDraw = createRoyalRoomDraw({ room: () => shownRoyalRoom(), fromNative: deps.fromNative, gazing: () => stargazing() });
  const refusal = () => (!deps.registered() ? ROYAL_TEXT.guest : !deps.online() || !deps.realm ? ROYAL_TEXT.offline : null);

  // A refusal comes back as a 200 with `{ ok: false, why }`; told to the realm as a refusal, it gives the gold back.
  const unwrap = (/** @type {any} */ r) => (r?.ok && r.data?.ok === false ? { ok: false, error: r.data.why ?? 'server' } : r);

  /** @param {string} track @returns {Promise<{ ok: boolean, text: string }>} */
  async function buy(track) {
    const no = refusal();
    if (no) return { ok: false, text: no };
    if (busy) return { ok: false, text: FAILED() };
    const row = rows().find((r) => r.track === track);
    if (!row || row.buy === 'locked') return { ok: false, text: FAILED() };
    if (row.buy !== 'ok') return { ok: false, text: ROYAL_TEXT[row.buy] };
    const from = state.tiers()[/** @type {'speed'} */ (track)];
    const cost = nextTierCost(track, from);
    const character = deps.character();
    if (!cost || !character || !deps.realm) return { ok: false, text: FAILED() };
    busy = true;
    try {
      const r = await deps.realm.act({
        reserve: walletReserve({ pay: deps.pay, credit: deps.credit }, cost.gold).reserve,
        call: async (/** @type {any} */ at) => unwrap(await deps.api.buy({ track, from, character, realm: at })),
      });
      if (r?.ok) {
        // A buy whose answer was lost but whose seq moved has landed, with no tiers in it: read them again.
        if (r.data?.tiers) state.adopt(r.data); else await state.refresh();
        return { ok: true, text: t('royal.bought', '{track} is now tier {n}.', { track: row.title, n: from + 1 }) };
      }
      if (r?.unknown || r?.error === 'stale') void state.refresh();
      const text = r?.unknown ? FAILED() : ROYAL_TEXT[/** @type {'stale'} */ (r?.error)] ?? accountRefusalText(r?.error);
      return { ok: false, text };
    } catch { return { ok: false, text: FAILED() }; } finally { busy = false; }
  }

  const makeStarMenu = deps.windows?.starMenu ?? createStarMenu;
  const makeReader = deps.windows?.reader ?? createStarReaderMenu;
  const makeChart = deps.windows?.chart ?? createStarChart;
  /** Today's star menu: the owner's upgrades. */
  function open() {
    if (win && !win.done) return;
    setStargazing(false);
    win = makeStarMenu({ purse, balance: state.balance, rows, buy, load: () => state.refresh(), onClose: () => { win = null; } });
    if (win) deps.show(win);
  }
  // STARGAZING: a local look, never sent. It belongs to the royal room it started in, and ends when that room is no
  // longer shown, on leaveRoom, when the player opens another window (any overlay but the Star Reader's own menu), on
  // Read the Stars or the upgrades, or on the toggle again.
  let gazeRoom = /** @type {any} */ (null);
  /** Is the player stargazing? Checked each frame (roomLights, roomDim), so a lost room or a stranger window ends it. */
  function stargazing() {
    if (!gazeRoom) return false;
    const other = [deps.overlay?.()].flat().some((o) => o && !o.done && o !== win);
    if (shownRoyalRoom() !== gazeRoom || other) gazeRoom = null;
    return !!gazeRoom;
  }
  /** @param {boolean} on */
  function setStargazing(on) {
    const was = stargazing();
    gazeRoom = on ? shownRoyalRoom() : null;
    if (gazeRoom && !was) deps.say(t('royal.gaze.hint', 'Stargazing: press the Star Reader again to stop.'));
    return !!gazeRoom;
  }
  const toggleStargazing = () => setStargazing(!stargazing());
  /** The Star Reader's root menu: Read the Stars, Stargazing, Royal upgrades (mine alone), Close. */
  function openReader() {
    if (win && !win.done) return;
    const owner = !!myRoyalRoom();
    win = makeReader({
      owner,
      gazing: stargazing(),
      onRead: () => readStars(),
      onGaze: () => toggleStargazing(),
      // The refusal checks (guest or offline) gate the upgrades alone.
      onUpgrades: () => { if (!owner || !myRoyalRoom()) return; const no = refusal(); if (no) deps.say(no); else open(); },
      onClose: () => { win = null; },
    });
    if (win) deps.show(win);
  }
  /** Tonight's sky chart; the player's Close returns to the menu while the room is still shown. Another window taking
   * the overlay (a dispose) never reopens the menu, or the menu would push that window out. */
  function readStars() {
    // Relies on the menu's choose() closing the menu (win = null) before this action runs.
    setStargazing(false);
    const reading = skyReading(deps.minutes?.() ?? 0);
    win = makeChart({ reading, nowMs: () => now(), onClose: (why) => { win = null; if (why === 'back' && shownRoyalRoom()) openReader(); } });
    if (win) deps.show(win);
  }

  // THE ROAD: a Royal Caravan too big for the city gate is parked where it stands when its team passes a city wall,
  // or past the town's edge when its cabin is found inside. Judged at most 4 times a second. Parked at a gate, it is
  // parked there once per crossing: remounted with its team still inside the walls it may turn back out; its team must
  // leave the walls before the gate parks it again. A cabin inside the walls is always moved out.
  const ROAD_JUDGE_MS = 250, EDGE_TRY_MS = 5000;
  let judgedAt = -Infinity, crossed = false, edgeAt = /** @type {number[] | null} */ (null), edgeSince = 0;
  /** @param {number} nowMs @param {number} [_dt] */
  function roadTick(nowMs, _dt = 0) {
    // The edge park waits for the park to land (the transport change applies on the next frame).
    if (edgeAt) {
      if (deps.edgePark?.(edgeAt) || nowMs - edgeSince > EDGE_TRY_MS) edgeAt = null;
      return;
    }
    if (!runs() || nowMs - judgedAt < ROAD_JUDGE_MS) return;
    judgedAt = nowMs;
    const rig = deps.pulled?.() ?? null;
    if (!rig || !deps.townWalled || !deps.transport) return;
    const hitchWalled = deps.townWalled(rig.hitch);
    if (!hitchWalled) crossed = false;
    const verdict = royalGateVerdict({
      kind: kind(), pulled: true, walk: !!deps.walk?.(), runs: runs(), fits: deps.fits?.(),
      hitchWalled, cabinWalled: deps.townWalled(rig.cabin),
    });
    if (verdict === 'none' || (verdict === 'parkHere' && crossed)) return;
    crossed = true;
    deps.transport(TRANSPORT.Foot);
    if (verdict === 'parkAtEdge') { edgeAt = [rig.cabin.x, rig.cabin.z]; edgeSince = nowMs; }
    deps.say(verdict === 'parkAtEdge' ? ROYAL_ROAD_TEXT.edge : ROYAL_ROAD_TEXT.gate);
  }

  return {
    state,
    buy,
    roadTick,
    /** The dome glass of the royals drawn near this frame (worldAddons translucentDraw); the count drawn. */
    drawGlass: () => deps.cartPool?.()?.drawGlass() ?? 0,
    /** The world's dispose (worldAddons): the room's meshes and any edge park still waiting. */
    dispose() { edgeAt = null; setStargazing(false); roomDraw.leaveRoom(); },
    open,
    homing,
    followHome,
    followRefusal,
    /** The Homing star from the travel map: a guest or an offline player is told why; any other answer is said. */
    async useHoming() {
      const no = !deps.registered() ? ROYAL_TEXT.guest : !deps.online() ? ROYAL_TEXT.offline : null;
      const r = no ? { ok: false, text: no } : await homing.use();
      if (r.text) deps.say(r.text);
      return r;
    },
    /** Security's encounter bonus, cap lift and safe seconds: zeros unless my royal wagon goes on the journey. */
    royalAvoidNow: () => royalAvoid(kind() === 'royal' && deps.wagonGoes?.() ? state.tiers().security : 0),
    /** Speed's tier for the ride scale: 0 unless my active wagon is royal. */
    royalSpeedTier: () => (kind() === 'royal' ? state.tiers().speed : 0),
    /** The Star Reader, pressable in any royal room shown: mine, or one I visit (its menu has no upgrades then). */
    roomTargets() {
      const room = shownRoyalRoom();
      const box = room ? starReaderBox(room, deps.fromNative) : null;
      return box ? [{ key: STAR_READER_KEY, aabb: box, distance: RAY_DISTANCE, reach: DEFAULT_ACTIVATION_DISTANCE }] : [];
    },
    /** The game's own sky through the dome: in any royal room shown, mine or a visit (worldModes.js's interior frame asks). */
    skyIndoors: () => !!shownRoyalRoom(),
    drawRoom: roomDraw.drawRoom,
    roomLights: roomDraw.roomLights,
    /** Leaving any room (world.js onInteriorLeave) releases the room's meshes and ends Stargazing. */
    leaveRoom() { setStargazing(false); roomDraw.leaveRoom(); },
    stargazing,
    setStargazing,
    /** The interior frame's own room lights scale by this (worldModes.js): GAZE_DIM while stargazing, else 1. */
    roomDim: () => (stargazing() ? GAZE_DIM : 1),
    /** The decorator's placeOk (decorTool.js whyNotHere): in my own royal room, why a piece may not stand here, or
     * null. `piece.pos` is from the room's origin and `foot` holds `[dx, dz]` corners, in scene axes; both are turned
     * into the room's own unturned frame (as turnCaravanScene saves) and judged by royalFurnish.js. */
    placeOk(/** @type {any} */ piece, /** @type {number[][]} */ foot) {
      const room = myRoyalRoom();
      if (!room) return null;
      const turn = room.turn ?? 0;
      const corners = (foot ?? []).map(([dx, dz]) => { const p = roomToSaved([dx, 0, dz], turn); return [p[0], p[2]]; });
      return royalPlaceWhyNot(roomToSaved(piece.pos, turn), corners);
    },
    roomHoverName: (/** @type {any} */ key) => (key === STAR_READER_KEY && shownRoyalRoom() ? { title: t('royal.reader', 'Star Reader') } : null),
    activateRoom(/** @type {any} */ key) {
      if (key !== STAR_READER_KEY) return false;
      if (shownRoyalRoom()) openReader();
      return true;
    },
  };
}
