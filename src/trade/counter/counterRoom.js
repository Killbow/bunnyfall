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
import { t } from '../../ui/textManager.js';

/**
 * @param {{
 *   act: ((body: any, apply?: (reply: any) => void) => Promise<any>) | null, entity: () => any, hour: () => number,
 *   say: (line: string) => void, showOverlay: (overlay: any) => void,
 *   home: () => ({ map: number, pieces: any[], origin: number[] } | null),
 *   door: () => number[] | null, collider: () => any, residents: (map: number) => any[],
 *   stock: ((vendor: { map: number, id: string }) => Promise<any> | null) | null, nameOf: ((item: any) => string) | null,
 *   renderer: any, getTexture: (archive: number) => Promise<any>, uploadRecordFrame: (archive: number, record: number, frame: number) => void,
 * }} deps
 */
export function createCounterRoom(deps) {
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

  /** The owner's trader in the home stood in, with where it stands; null anywhere else. */
  function trader() {
    const h = deps.home();
    if (!h || !(h.map > 0)) return null;
    const traders = (h.pieces ?? []).filter((p) => p?.station === VENDOR_STATION && typeof p.id === 'string' && Array.isArray(p.pos));
    const piece = traders.find((p) => p.id === pressed) ?? traders[0];
    if (!piece) return null;
    const o = h.origin ?? [0, 0, 0];
    return { vendor: { map: h.map >>> 0, id: piece.id }, at: [o[0] + piece.pos[0], o[1] + piece.pos[1], o[2] + piece.pos[2]] };
  }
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
      sprites ??= createTravellerSprites({ renderer: deps.renderer, getTexture: deps.getTexture, uploadRecordFrame: deps.uploadRecordFrame, laneName: 'counter' });
      sprites.sync(list, o);
    },
    drawBodies: (/** @type {any[]} */ ...a) => sprites?.drawBodies(...a),
    batches: () => sprites?.batches() ?? [],
    clear: () => sprites?.clear(),
  };
  const customers = createCounterCustomers({
    sprites: lazySprites,
    residents: () => { const v = here?.vendor; return v ? deps.residents(v.map) ?? [] : []; },
    door: deps.door, counter: () => here?.at ?? null, collider: deps.collider,
  });

  /** @type {any} */ let overlay = null;
  const host = createCounterHost({
    entity: deps.entity, hour: deps.hour, act: deps.act, say: deps.say,
    vendor: () => here?.vendor ?? null,
    nameOfWant, itemOfWant: (id) => shelf.get(id) ?? null,
    showWindow: (props) => {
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
      return { lines: [t('counter.trader', 'Your trader'), ...(row.disabled ? [row.label] : [])],
        options: [{ code: 'KeyT', label: t('counter.shelf', "T: the trader's shelf"), action: openShelf }, ...shop] };
    },
    /** Entering an owned home: once its trader stands, the shift is read and a customer at the counter walks back in. */
    enter() { pressed = null; readDue = true; },
    frame(/** @type {number} */ dt) {
      const was = !!here;
      here = trader();
      if (here && readDue) { readDue = false; void readShelf().then(() => host.read()); }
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
