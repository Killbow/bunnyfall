// @ts-check
// ROYAL-WAGON wiring: the royal host's deps, built from the world's getter bag (scenes/world.js hands it over in one
// line), and the host registered as a world addon, so the gate rule (royalWagonHost.js roadTick) runs in the exterior
// frame, the dome glass draws in the translucent pass (royalWagonHost.js drawGlass), and the host is freed with the world.
import { createRoyalWagonHost } from './royalWagonHost.js';
import { accountRoyal, storedSession } from '../../net/accountClient.js';
import { appStorage } from '../../platform/appStorage.js';
import { realmGoldAct } from '../../saves/realmSaves.js';
import { payUndoable, addGold } from '../../justice/court.js';
import { landingsOf, strayOf } from '../../travel/wagonWarden.js';
import { mapPixelOfWire, cellRoomOfWire } from '../../net/wire.js';
import { TRANSPORT, WAGON_MODE } from '../../travel/horseCartLaw.js';
import { NAV_CELL } from '../../world/cityNavigation.js';

/**
 * The deps `createRoyalWagonHost` takes, from `w`: the world's values, and getters for those set later or changed.
 * @param {any} w
 */
export function royalWagonDeps(w) {
  const realm = w.realmSession;
  const native = (/** @type {number[]} */ p) => { const c = w.state.worldCoords(p); return { x: c.x, z: c.z }; };
  /** The location rect the Wagon Warden lands a thrown wagon past, in native coordinates, or null off a town grid. */
  const townRect = (/** @type {{ x: number, z: number }} */ n) => {
    const at = w.campToScene([n.x, 0, n.z]), t = w.wardenTownAt(at[0], at[2]);
    if (!t) return null;
    const [a, b] = [t.toScene(0, 0), t.toScene(t.nav.width * NAV_CELL, t.nav.height * NAV_CELL)].map((s) => w.campToWire([s[0], 0, s[1]]));
    return [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])];
  };
  /** Where the Warden would land my parked wagon past the town's edge, as wagonWardenHost.js stampAt does: the landing
   * in the town grid's own metres, then to the scene and to wire (native) coordinates, preferring the anchor's map pixel
   * (a parked wagon is drawn only there), then its cell. Null off a town grid. */
  const edgeLanding = (/** @type {number[]} */ anchor) => {
    const at = w.campToScene([anchor[0], 0, anchor[1]]), t = w.wardenTownAt(at[0], at[2]);
    if (!t?.local) return null;
    const lands = landingsOf([0, 0, t.nav.width * NAV_CELL, t.nav.height * NAV_CELL], t.local, strayOf(anchor)).map((l) => {
      const sc = t.toScene(l[0], l[1]), wire = w.campToWire([sc[0], 0, sc[1]]);
      return [Math.round(wire[0]), Math.round(wire[2])];
    });
    const px = mapPixelOfWire(anchor[0], anchor[1]), cell = cellRoomOfWire(anchor[0], anchor[1]);
    return lands.find((l) => { const q = mapPixelOfWire(l[0], l[1]); return q[0] === px[0] && q[1] === px[1]; })
      ?? lands.find((l) => cellRoomOfWire(l[0], l[1]) === cell) ?? lands[0];
  };
  return {
    api: accountRoyal({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }),
    online: () => w.onlineOn,
    registered: () => storedSession(appStorage())?.kind === 'linked',
    realm: realm ? { act: (/** @type {any} */ o) => realmGoldAct({ ...o, session: realm, checkpoint: () => w.onlineCheckpoint() }) } : null,
    player: () => w.playerEntity,
    character: () => realm?.id ?? null,
    pay: (/** @type {number} */ n) => payUndoable(w.playerEntity, n),
    credit: (/** @type {number} */ n) => addGold(w.playerEntity, n),
    room: () => w.modes?.caravanRoom ?? null,
    visit: () => w.modes?.caravanVisit ?? null,
    fromNative: (/** @type {number[]} */ p) => w.caravanRooms.fromNative(p),
    say: (/** @type {string} */ s) => w.townTalk.say(s),
    show: (/** @type {any} */ win) => w.townTalk.showOverlay(win),
    overlay: () => [w.townTalk.overlay, w.modes?.interiorWin],
    minutes: () => w.playerTicker.classicMinutes,
    wagonGoes: () => !!w.hccRuntimeOn()?.wagonGoesOnJourney?.(),
    hold: () => w.portalHoldNow(),
    afloat: () => w.portalAfloatNow(),
    seated: () => !!w.wagonRiders?.seated(),
    park: () => w.hccRuntimeOn()?.view?.()?.state ?? null,
    feet: () => (w.walkMode ? w.player.pos : w.cam.pos),
    localOf: (/** @type {number} */ x, /** @type {number} */ z) => w.state.localFromWorld(x, z),
    collider: () => w.collider,
    gate: (/** @type {any} */ px) => w.wildTeleportRefused(px) || w.veilRefused(px) || !w.wildTravelGate(px).ok,
    hcc: () => w.hccRuntimeOn(),
    jump: (/** @type {any} */ pick, /** @type {any} */ arrive) => w.teleportTo(pick, { resolveArrival: arrive }),
    party: (/** @type {any} */ pick, /** @type {any} */ round) => (w.socialLink()?.royalWagonOk ? w.partyTravel?.proposeHoming(pick, round) ?? false : false),
    land: (/** @type {any} */ pick, /** @type {number[]} */ fallback) => w.partyLanding.land(pick, fallback),
    // THE ROAD (phase D): my driven team's hitch and its body's origin over the rear axle (`cabin`), native, from the
    // trailing pose. Null with physical persistence off: no wagon stands in the world to park.
    pulled: () => {
      const v = w.hccRuntimeOn()?.view?.(), pose = v?.moving?.pose;
      if (v?.persistence === false || w.player.transportMode !== TRANSPORT.Cart || v?.state?.Mode !== WAGON_MODE.WithPlayer || !pose?.active) return null;
      return { hitch: native(pose.hitch), cabin: native(pose.position) };
    },
    townWalled: (/** @type {{ x: number, z: number }} */ n) => !!w.townWalk?.townWalled(n),
    townRect,
    walk: () => !!w.walkMode && !w.travelView?.active,
    // Getting down parks a driven wagon where it stands, from its trailing pose (horseCart.js observeTransportMode).
    transport: (/** @type {string} */ mode) => w.setTransport(mode),
    // As the Warden's local throw (horseCart.js adoptYeet): my parked wagon, moved past the town's edge.
    // `at` is where the rig was judged; the wagon is moved from where it parked.
    edgePark: (/** @type {number[]} */ _at) => {
      const rt = w.hccRuntimeOn(), st = rt?.view?.()?.state;
      if (!st || st.Mode !== WAGON_MODE.Deployed) return false;
      const from = [st.WorldX, st.WorldZ], to = edgeLanding(from);
      return !!to && !!rt.adoptYeet?.(from, to);
    },
    edgeLanding,
    // The horse cart pool, for the royals' dome glass (horseCartPool.js drawGlass).
    cartPool: () => w.hcc ?? null,
  };
}

/**
 * Creates the royal host and registers it with the world's addons.
 * @param {any} w
 * @param {{ register: (addon: Record<string, any>) => void }} worldAddons
 */
export function wireRoyalWagon(w, worldAddons) {
  const host = createRoyalWagonHost(/** @type {any} */ (royalWagonDeps(w)));
  worldAddons.register({ exteriorSim: host.roadTick, translucentDraw: () => host.drawGlass(), dispose: host.dispose });
  return host;
}
