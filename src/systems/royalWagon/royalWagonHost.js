// @ts-check
// ROYAL WAGON (2026-12-02): the Royal Wagon's world side. It keeps the account's tiers (royalState.js), stands the
// Star Reader in my own royal wagon's room as something to press, opens the star menu on it, and buys a tier through
// the realm: the save's gold is held back while the service sells the tier (realmSaves.js realmGoldAct), the same seam
// onlineHomes.js buyOnlineHome uses, and given back on a refusal.
import { createRoyalState } from './royalState.js';
import { royalRuns, nextTierCost, ROYAL_TEXT } from '../../net/royalWagon/royalWagonLaw.js';
import { payableOf, walletReserve } from '../../net/realmGoldLaw.js';
import { accountRefusalText } from '../../net/accountClient.js';
import { starReaderBox } from '../../travel/caravanRoomHost.js';
import { RAY_DISTANCE, DEFAULT_ACTIVATION_DISTANCE } from '../../player/activate.js';
import { starMenuRows, createStarMenu } from '../../ui/starMenuWindow.js';
import { t } from '../../ui/textManager.js';

export const STAR_READER_KEY = 'star:reader';
const FAILED = () => t('royal.failed', 'The Star Reader could not do that right now.');

/**
 * @param {{
 *   api: { read: () => Promise<any>, buy: (body: any) => Promise<any> },
 *   online: () => boolean, registered: () => boolean, runs?: () => boolean, now?: () => number,
 *   realm: { act: (o: any) => Promise<any> } | null,
 *   player: () => any, character: () => (string | null),
 *   pay: (n: number) => ((() => void) | void), credit: (n: number) => void,
 *   room: () => any, visit: () => any, fromNative: (p: number[]) => number[],
 *   say: (s: string) => void, show: (w: any) => void,
 * }} deps
 */
export function createRoyalWagonHost(deps) {
  const runs = deps.runs ?? royalRuns;
  const state = createRoyalState({ api: deps.api, online: deps.online, registered: deps.registered, runs, ...(deps.now ? { now: deps.now } : {}) });
  // payableOf with no region, as the service pays (purse and letters of credit, no bank).
  const purse = () => payableOf(deps.player());
  const rows = () => starMenuRows(state.tiers(), state.balance(), purse());
  let busy = false, win = /** @type {any} */ (null);

  /** My own royal wagon's room, while I stand in it. */
  const myRoyalRoom = () => { const r = deps.room(); return runs() && r?.kind === 'royal' && !deps.visit() ? r : null; };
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

  function open() {
    if (win && !win.done) return;
    win = createStarMenu({ purse, balance: state.balance, rows, buy, load: () => state.refresh(), onClose: () => { win = null; } });
    if (win) deps.show(win);
  }

  return {
    state,
    buy,
    open,
    /** The Star Reader, pressable in my own royal wagon's room. */
    roomTargets() {
      const room = myRoyalRoom();
      const box = room ? starReaderBox(room, deps.fromNative) : null;
      return box ? [{ key: STAR_READER_KEY, aabb: box, distance: RAY_DISTANCE, reach: DEFAULT_ACTIVATION_DISTANCE }] : [];
    },
    roomHoverName: (/** @type {any} */ key) => (key === STAR_READER_KEY && myRoyalRoom() ? { title: t('royal.reader', 'Star Reader') } : null),
    activateRoom(/** @type {any} */ key) {
      if (key !== STAR_READER_KEY) return false;
      const no = refusal();
      if (no) deps.say(no); else open();
      return true;
    },
  };
}
