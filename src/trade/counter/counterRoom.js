// @ts-check
// BUNNYFALL: the Merchant's Counter in the owner's home. Wires the shift's client host (counterHost.js) to the room:
// the trader the owner pressed, the shelf's names and items for the haggle window, the customers walking in
// (counterCustomers.js) and the haggle window (ui/counterWindow.js). The world modes host only constructs it, offers
// its row on the owner's trader, and calls enter, frame and draw.
import { createCounterHost } from './counterHost.js';
import { createCounterCustomers } from './counterCustomers.js';
import { createCounterWindow } from '../../ui/counterWindow.js';
import { createTravellerSprites } from '../../world/travellerSprites.js';
import { VENDOR_STATION } from '../../net/vendorLaw.js';
import { counterRuns } from '../../net/counterLaw.js';
import { t } from '../../ui/textManager.js';

/**
 * @param {{
 *   act: ((body: any, apply?: (reply: any) => void) => Promise<any>) | null, entity: () => any, hour: () => number,
 *   say: (line: string) => void, showOverlay: (overlay: any) => void,
 *   home: () => ({ map: number, pieces: any[], origin: number[] } | null),
 *   door: () => number[] | null, collider: () => any, residents: (map: number) => any[],
 *   stock: ((vendor: { map: number, id: string }) => Promise<any> | null) | null, nameOf: ((item: any) => string) | null,
 *   renderer: any, getTexture: (archive: number) => Promise<any>, uploadRecordFrame: (archive: number, record: number, frame: number) => void,
 *   runs?: () => boolean, stall?: boolean, houseName?: ((house: { map: number, building: number }) => string) | null,
 *   customers?: ((sprites: any) => { arrive(res: number, kind: string): void, leave(happy: boolean): void, clear(): void,
 *     frame(dt: number): void, draw(...a: any[]): void, batches(): any[] }) | null,
 * }} deps
 * `runs()`: whether the counter is switched on (default: counterRuns). Switched off, or offline (no `act`), entering a
 * home reads no shelf and asks the service nothing, and the trader offers no shop.
 * A market stall (Phase C, counterStallWorld.js) is kept through the same room: `home()` is the stall as a one-trader
 * home where the player stands at it, `stall` says so to the shift's host, and `customers(sprites)` makes the street's
 * walk-up customers (counterStreet.js) in place of the room's, who walk in from a door.
 */
export function createCounterRoom(deps) {
  const runs = deps.runs ?? counterRuns;
  const usable = () => !!deps.act && runs();
  /** @type {string | null} the trader the owner last pressed, when the home stands more than one */
  let pressed = null;
  /** @type {Map<string, any>} the shelf's items by listing id */
  const shelf = new Map();
  /** @type {string | null} */ let shelfOf = null;
  // Listings the shelf was read again for and still did not hold: read once each, not on every window refresh.
  const missed = new Set();
  /** @type {Promise<void> | null} */ let reading = null;
  let readDue = false;
  /** @type {ReturnType<typeof trader>} the trader as this frame found it (the home's pieces are looked through once a frame) */
  let here = null;

  /** The owner's trader in the home stood in (the one pressed, else the first), with where every trader there
   *  stands; null anywhere else. */
  function trader() {
    const h = deps.home();
    if (!h || !(h.map > 0)) return null;
    const o = h.origin ?? [0, 0, 0];
    /** @type {Map<string, number[]>} */
    const traders = new Map();
    for (const p of h.pieces ?? []) {
      if (p?.station === VENDOR_STATION && typeof p.id === 'string' && Array.isArray(p.pos)) traders.set(p.id, [o[0] + p.pos[0], o[1] + p.pos[1], o[2] + p.pos[2]]);
    }
    const id = pressed != null && traders.has(pressed) ? pressed : traders.keys().next().value;
    if (id == null) return null;
    const map = h.map >>> 0;
    return { vendor: { map, id }, at: /** @type {number[]} */ (traders.get(id)), traders, map };
  }
  /** Where a trader stands in this home, or null when it stands in another. @param {{ map: number, id: string } | null} v */
  const traderAt = (v) => (v && here && v.map === here.map ? here.traders.get(v.id) ?? null : null);
  /** Reads the trader's shelf, so the haggle names the piece and the dial knows what a sale pays. */
  function readShelf(force = false) {
    const v = trader()?.vendor;
    if (!v || !deps.stock) return Promise.resolve();
    const key = `${v.map}:${v.id}`;
    if (reading) return reading;
    if (!force && shelfOf === key) return Promise.resolve();
    reading = (async () => {
      try {
        const r = await deps.stock?.(v);
        if (r?.ok) {
          shelf.clear(); shelfOf = key;
          for (const row of r.data?.rows ?? []) if (typeof row?.id === 'string' && row.item) shelf.set(row.id, row.item);
        }
      } catch { /* the window falls back to a plain name and the worth */ } finally { reading = null; }
    })();
    return reading;
  }
  const nameOfWant = (/** @type {string} */ id) => {
    const item = shelf.get(id);
    if (!item && !missed.has(id)) { missed.add(id); void readShelf(true); }
    if (!item) { return t('counter.somePiece', 'a piece from your shelf'); }
    try { return deps.nameOf?.(item) ?? t('counter.somePiece', 'a piece from your shelf'); } catch { return t('counter.somePiece', 'a piece from your shelf'); }
  };

  /** @type {any} */ let sprites = null;
  const lazySprites = {
    sync: (/** @type {any[]} */ list, /** @type {any} */ o) => {
      if (!list.length && !sprites) return;
      sprites ??= createTravellerSprites({ renderer: deps.renderer, getTexture: deps.getTexture, uploadRecordFrame: deps.uploadRecordFrame, laneName: deps.stall ? 'counterStall' : 'counter' });
      sprites.sync(list, o);
    },
    drawBodies: (/** @type {any[]} */ ...a) => sprites?.drawBodies(...a),
    batches: () => sprites?.batches() ?? [],
    clear: () => sprites?.clear(),
  };
  const residentsHere = () => { const v = here?.vendor; return v ? deps.residents(v.map) ?? [] : []; };
  const customers = deps.customers ? deps.customers(lazySprites) : createCounterCustomers({
    sprites: lazySprites, residents: residentsHere,
    door: deps.door, counter: () => traderAt(host.shop()) ?? here?.at ?? null, collider: deps.collider,
  });

  /** @type {any} */ let overlay = null;
  const host = createCounterHost({
    entity: deps.entity, hour: deps.hour, act: deps.act, say: deps.say,
    vendor: () => here?.vendor ?? null,
    standsHere: (v) => !!traderAt(v),
    nameOfWant, itemOfWant: (id) => shelf.get(id) ?? null,
    runs, stall: deps.stall === true, houseName: deps.houseName ?? null,
    showWindow: (props) => {
      if (!here) return;   // out of the home, no haggle window opens
      if (overlay && !overlay.done) { overlay.update(props); return; }
      overlay = createCounterWindow(props);
      if (overlay) deps.showOverlay(overlay);
    },
    closeWindow: () => { if (overlay && !overlay.done) overlay.dispose(); overlay = null; },
    customers,
  });

  return {
    host,
    /** The owner pressed a trader: the choice between its shelf and the shop, or null where the shop has no row. */
    choice(/** @type {string} */ pieceId, /** @type {() => void} */ openShelf) {
      pressed = pieceId; here = trader();
      const row = host.offerRow();
      if (!row) return null;
      const shop = row.disabled ? [] : [{ code: 'KeyO', label: row.label, action: () => { void readShelf().then(() => row.action()); } }];
      const level = host.shopLine();
      return { lines: [t('counter.trader', 'Your trader'), ...(level ? [level] : []), ...(row.disabled ? [row.label] : [])],
        options: [{ code: 'KeyT', label: t('counter.shelf', "T: the trader's shelf"), action: openShelf }, ...shop] };
    },
    /** Entering an owned home: once its trader stands, the shift is read and a customer at the counter walks back in. */
    enter() { pressed = null; readDue = usable(); },
    frame(/** @type {number} */ dt) {
      const was = !!here;
      here = trader();
      if (here && readDue) { readDue = false; if (usable()) void readShelf().then(() => host.read()); }
      if (here) customers.frame(dt);
      else if (was) customers.clear();   // out of the shop, the customer is gone; coming back in walks them in again
      host.frame(dt);
    },
    /** Same arguments as the living world's indoor drawBodies. */
    draw(/** @type {any} */ canvas, /** @type {any} */ proj, /** @type {any} */ view, /** @type {number[]} */ eye, /** @type {number} */ dt) {
      if (here) customers.draw(canvas, proj, view, eye, dt);
    },
    batches: () => (here ? customers.batches() : []),
  };
}
