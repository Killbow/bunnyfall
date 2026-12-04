// @ts-check
// BUNNYFALL: the haggling shift at a market stall, and what pressing a stall does (Merchant's Counter, Phase C). The shift
// is the home shop's (counterRoom.js and counterHost.js) with the stall as its trader: while the character stands within
// the service's reach of their own standing stall, the stall is a one-trader "home" whose vendor is the stall, the shop
// opens with that vendor and the haggle window, and its customers are the street's (counterStreet.js), who walk up to the
// counter's front instead of in from a door. Pressing a stall opens the owner window for its own character and the
// single-trader page for anyone else (ui/counterStallWindow.js counterStallUse). counterStallWorld.js creates it.
import { createCounterRoom } from './counterRoom.js';
import { createCounterStreet } from './counterStreet.js';
import { counterStallUse } from '../../ui/counterStallWindow.js';
import { VENDOR_STATION } from '../../net/vendorLaw.js';
import { STALL_REACH_M } from '../../net/counterStallLaw.js';
import { t } from '../../ui/textManager.js';

/** A close for a shift whose stall is gone, unanswered, is sent again after this many seconds. */
const CLOSE_RETRY_S = 5;

/**
 * @param {{
 *   stall: ReturnType<typeof import('./counterStall.js').createCounterStall>,
 *   pose: () => ({ pos: number[], yaw: number } | null), feet: () => (number[] | null), outside?: () => boolean,
 *   groundY?: ((x: number, z: number) => (number | null)) | null,
 *   act: ((body: any, apply?: (reply: any) => void) => Promise<any>) | null, entity: () => any, hour: () => number,
 *   say: (line: string) => void, showOverlay?: ((overlay: any) => void) | null,
 *   stock?: ((vendor: { map: number, id: string }) => (Promise<any> | null)) | null, take?: ((row: any) => Promise<any>) | null,
 *   nameOf?: ((item: any) => string) | null, traderPage?: ((o: { vendor: { map: number, id: string }, own: boolean, owner: string }) => any) | null,
 *   homes?: (() => Promise<Array<{ mapId: number, buildingKey: number, title?: string, town?: string }>>) | null,
 *   residents?: ((map: number) => any[]) | null, bandOf: (map: number) => (string | null),
 *   renderer: any, getTexture: (archive: number) => Promise<any>, uploadRecordFrame?: ((archive: number, record: number, frame: number) => void) | null,
 *   now?: () => number, runs?: () => boolean,
 * }} d
 * `pose()` is where the character's own standing stall stands in the scene now, and its yaw (null with none in sight).
 * `act` sends /v1/counter/shift; `stock`, `take` and `traderPage` are the trader machinery's (trade/vendorHost.js).
 */
export function createCounterStallShop(d) {
  // The stall as a one-trader home, made once and moved in place.
  const piece = { station: VENDOR_STATION, id: '', pos: [0, 0, 0] };
  const home = { map: 0, pieces: [piece], origin: [0, 0, 0] };
  /** The stall as a home while the player stands at it (within the reach the service checks), else null. */
  function stallHome() {
    if (d.outside && !d.outside()) return null;
    const s = d.stall.mine();
    if (!s || 'held' in s) return null;
    const p = d.pose(), f = d.feet();
    if (!p?.pos || !f || Math.hypot(f[0] - p.pos[0], f[2] - p.pos[2]) > STALL_REACH_M) return null;
    home.map = s.map; piece.id = s.id;
    piece.pos[0] = p.pos[0]; piece.pos[1] = p.pos[1]; piece.pos[2] = p.pos[2];
    return home;
  }
  const residents = () => { const s = d.stall.mine(); return s && !('held' in s) ? d.residents?.(s.map) ?? [] : []; };

  // The account's homes, read once the player comes to the stall, to name the house the stall counts as.
  /** @type {Map<string, { title?: string, town?: string }>} */ const homes = new Map();
  /** @type {Promise<void> | null} */ let homesRead = null;
  function readHomes() {
    if (homesRead || !d.homes) return;
    homesRead = Promise.resolve(d.homes()).then((list) => {
      for (const h of Array.isArray(list) ? list : []) homes.set(`${h.mapId}:${h.buildingKey}`, h);
    }).catch(() => { homesRead = null; });
  }
  /** @param {{ map: number, building: number }} house */
  function houseName(house) {
    readHomes();
    const kept = homes.get(`${house.map}:${house.building}`);
    const name = kept?.title || t('counter.clerk.house', 'Your house');
    return kept?.town ? t('counter.clerk.houseIn', '{name}, {town}', { name, town: kept.town }) : name;
  }

  /** @type {ReturnType<typeof createCounterStreet> | null} */ let street = null;
  const room = createCounterRoom({
    act: d.act, entity: d.entity, hour: d.hour, say: d.say, showOverlay: (o) => d.showOverlay?.(o),
    home: stallHome, door: () => null, collider: () => null, residents: () => residents(),
    stock: d.stock ?? null, nameOf: d.nameOf ?? null,
    renderer: d.renderer, getTexture: d.getTexture, uploadRecordFrame: d.uploadRecordFrame ?? (() => {}),
    ...(d.runs ? { runs: d.runs } : {}), stall: true, houseName,
    customers: (sprites) => {
      const s = createCounterStreet({ sprites, stall: d.pose, groundY: d.groundY ?? null, residents });
      street = s;
      return {
        arrive: (res, kind) => s.arrive(kind, res), leave: (happy) => s.leave(happy), clear: () => s.clear(),
        frame: (dt) => s.update(dt), draw: (canvas, proj, view, eye, dt) => s.draw(canvas, proj, view, eye, dt), batches: () => s.batches(),
      };
    },
  });

  const use = counterStallUse({
    host: d.stall, now: d.now, bandOf: d.bandOf, stock: d.stock ?? undefined, take: d.take ?? undefined, nameOf: d.nameOf ?? undefined,
    // Add from pack: the home trader's own page, with the stall as its vendor.
    stockPage: (vendor, s) => d.traderPage?.({ vendor, own: true, owner: s?.owner ?? '' }),
    shop: () => {
      // The room's shop row reads the stall's shelf before opening, so the first customer names the piece they want.
      const row = room.host.offerRow();
      const s = d.stall.mine();
      const read = row && !row.disabled && s && !('held' in s) ? room.choice(s.id, () => {})?.options.find((o) => o.code === 'KeyO') ?? null : null;
      return row && { label: row.label, disabled: !!row.disabled, action: read ? read.action : row.action };
    },
    traderPage: d.traderPage ?? undefined, showOverlay: d.showOverlay ?? undefined, say: d.say,
  });

  let at = false;
  // The stall this character last had standing, and when a close was last sent for a shift it outlived.
  /** @type {string | null} */ let ownId = null;
  let closingAt = -Infinity;
  const clock = d.now ?? (() => Date.now() / 1000);
  /** A shift kept at the character's stall ends with the stall: packed up, or its rental run out, the shift is closed
   *  (the service does not end it, and with no stall to stand at it could be closed nowhere else). */
  function closeOrphan() {
    const s = d.stall.mine();
    const id = s && !('held' in s) ? s.id : null;
    if (id) { ownId = id; return; }
    const kept = room.host.shop();
    if (!ownId || !kept || kept.id !== ownId) return;
    // One close at a time; one whose answer was lost is sent again a few seconds later.
    const t = clock();
    if (t - closingAt < CLOSE_RETRY_S) return;
    closingAt = t;
    void room.host.close();
  }
  return {
    room, use,
    /** The stall's shift, each exterior frame: coming up to the stall reads the shift, so a customer at the counter walks up again. */
    frame(/** @type {number} */ dt) {
      const here = !!stallHome();
      if (here && !at) { room.enter(); readHomes(); }
      at = here;
      room.frame(dt);
      closeOrphan();
    },
    /** The street's customers on the world's people pass: their bodies drawn, their billboards added to `batches`.
     *  @param {any[]} batches @param {any} canvas @param {{ proj: any, view: any, mwv?: { eye: number[] } }} fr @param {number} dt */
    people(batches, canvas, fr, dt) {
      if (!at) return;
      room.draw(canvas, fr.proj, fr.view, fr.mwv?.eye ?? /** @type {any} */ (null), dt);
      const list = room.batches();
      for (let i = 0; i < list.length; i++) batches.push(list[i]);
    },
    dispose() { street?.dispose(); at = false; },
  };
}
