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
import { createRoyalRoomDraw } from './royalRoomDraw.js';
import { RAY_DISTANCE, DEFAULT_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { starMenuRows, createStarMenu } from '../../ui/starMenuWindow.js';
import { createStarReaderMenu } from '../../ui/starReaderMenu.js';
import { createStarChart } from '../../ui/starChartWindow.js';
import { skyReading } from './starReading.js';
import { t } from '../../ui/textManager.js';

export const STAR_READER_KEY = 'star:reader';
const FAILED = () => t('royal.failed', 'The Star Reader could not do that right now.');
const HOMING_PLACE = () => t('royal.homing.place', 'your Royal Caravan');

/** `minutes` is the world clock in classic minutes (world.js playerTicker.classicMinutes, as worldMinutes; the dome's
 * sky draws its own skyMinutes), for tonight's sky chart. `windows` swaps the
 * windows the Star Reader opens (tests).
 * @param {{ api: { read: () => Promise<any>, buy: (body: any) => Promise<any>, homing?: () => Promise<any> }, now?: () => number, minutes?: () => number,
 *   windows?: { starMenu?: typeof createStarMenu, reader?: typeof createStarReaderMenu, chart?: typeof createStarChart },
 *   online: () => boolean, registered: () => boolean, runs?: () => boolean, realm: { act: (o: any) => Promise<any> } | null,
 *   player: () => any, character: () => (string | null), pay: (n: number) => ((() => void) | void), credit: (n: number) => void,
 *   room: () => any, visit: () => any, fromNative: (p: number[]) => number[], say: (s: string) => void, show: (w: any) => void,
 *   wagonGoes?: () => boolean, hold?: () => (string | null), afloat?: () => (string | null), seated?: () => boolean, park?: () => any, feet?: () => (number[] | null), collider?: () => any,
 *   localOf?: (x: number, z: number) => number[], gate?: (pixel: { x: number, y: number }) => boolean,
 *   hcc?: () => any, jump?: (pick: { pixel: { x: number, y: number }, name: string }, arrive: (fallback: number[]) => any) => Promise<any>,
 *   party?: (pick: { pixel: { x: number, y: number }, name: string }, round: { launch: () => Promise<boolean>, refuse: () => (string | null) }) => (boolean | string),
 *   land?: (pick: any, fallback: number[]) => Promise<{ landing: any }> }} deps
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
  const roomDraw = createRoyalRoomDraw({ room: () => shownRoyalRoom(), fromNative: deps.fromNative });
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
    win = makeStarMenu({ purse, balance: state.balance, rows, buy, load: () => state.refresh(), onClose: () => { win = null; } });
    if (win) deps.show(win);
  }
  // STARGAZING (Task 3 fills this): the local flag the menu shows, and its toggle. A stub until then.
  let gazing = false;
  function toggleStargazing() { /* Task 3: Stargazing. */ }
  /** The Star Reader's root menu: Read the Stars, Stargazing, Royal upgrades (mine alone), Close. */
  function openReader() {
    if (win && !win.done) return;
    const owner = !!myRoyalRoom();
    win = makeReader({
      owner,
      gazing,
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
    const reading = skyReading(deps.minutes?.() ?? 0);
    win = makeChart({ reading, nowMs: () => now(), onClose: (why) => { win = null; if (why === 'back' && shownRoyalRoom()) openReader(); } });
    if (win) deps.show(win);
  }

  return {
    state,
    buy,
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
    /** Leaving any room (world.js onInteriorLeave) releases the room's meshes. */
    leaveRoom: roomDraw.leaveRoom,
    roomHoverName: (/** @type {any} */ key) => (key === STAR_READER_KEY && shownRoyalRoom() ? { title: t('royal.reader', 'Star Reader') } : null),
    activateRoom(/** @type {any} */ key) {
      if (key !== STAR_READER_KEY) return false;
      if (shownRoyalRoom()) openReader();
      return true;
    },
  };
}
