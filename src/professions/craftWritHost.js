// @ts-check
import { craftWritDelivered } from '../guilds/bunnyServices.js';
import { realmGoldAct } from '../saves/realmSaves.js';
import { craftGoodsPick, craftGoodsHeld, craftPotHeld, pieceOf } from '../net/craftWritLaw.js';
import { recordCount } from '../net/realmTradeLaw.js';

/** @param {{ player: () => any, session: () => any, checkpoint: () => any, saved: () => void, book: () => any }} deps */
export function createCraftWritHost({ player, session, checkpoint, saved, book }) {
  const piecesOf = (/** @type {any} */ w) => {
    const ok = new Set(Array.isArray(w?.pieces) ? w.pieces : []);
    return (player()?.items ?? []).filter((it) => ok.has(it?.provenance) && pieceOf(it, w.product)).map((it) => String(it.provenance));
  };
  return {
    /** @param {any} w */
    held(w) {
      if (w?.kind === 'potion') {
        const pack = craftGoodsHeld(player()?.items ?? [], w);
        const made = Math.max(0, Number(w.brewed) || 0);
        return { pack, made, ready: pack >= w.qty && made >= w.qty };
      }
      const made = piecesOf(w).length;
      const potPack = craftPotHeld(player()?.items ?? [], w);
      const pot = Math.max(0, Number(w.pot) || 0);
      if (made < w.qty && w.kind === 'dish' && potPack >= w.qty && pot >= w.qty) return { pack: potPack, made: pot, ready: true, pot: true };
      return { pack: craftGoodsHeld(player()?.items ?? [], w), made: Math.max(made, Math.min(pot, potPack)), ready: made >= w.qty };
    },
    /** @param {any} w */
    async deliver(w) {
      const p = player();
      const pack = p?.items;
      const s = session();
      if (!s || !Array.isArray(pack)) return { ok: false, error: 'realm-needed' };
      const own = w.kind === 'potion' ? [] : piecesOf(w);
      const pieces = w.kind === 'potion' || (w.kind === 'dish' && own.length < w.qty) ? null : own.slice(0, w.qty);
      const pick = craftGoodsPick(pack, w, pieces);
      if (!pick) return { ok: false, error: w.kind === 'potion' ? 'craft-goods-gone' : 'craft-pieces' };
      // Records come out from the last index first and go back from the first, each where it was.
      const took = pick.map(({ at, n }) => ({ rec: pack[at], at, n, whole: recordCount(pack[at]) <= n })).sort((a, b) => b.at - a.at);
      const here = () => player() === p && p.items === pack;
      let out = false;
      const takeOut = () => {
        for (const t of took) {
          if (t.whole) { const i = pack.indexOf(t.rec); if (i >= 0) pack.splice(i, 1); } else t.rec.stackCount = recordCount(t.rec) - t.n;
        }
        out = true;
      };
      const putBack = () => {
        if (!out) return;
        for (const t of [...took].reverse()) {
          if (t.whole) { if (!pack.includes(t.rec)) pack.splice(Math.min(t.at, pack.length), 0, t.rec); } else t.rec.stackCount = recordCount(t.rec) + t.n;
        }
        out = false;
      };
      let r;
      try {
        r = await realmGoldAct({
          session: s, checkpoint: () => { if (here()) checkpoint(); },
          reserve: () => putBack,
          // An ok answer that moved no record, a repeated request, puts the goods back.
          apply: (/** @type {any} */ a) => { if (a.data?.repeat && a.data?.realm == null) putBack(); },
          call: (at) => {
            if (!here()) return Promise.resolve({ ok: false, error: 'elsewhere', elsewhere: true });
            if (!out) takeOut();
            return book().craftDeliver(w.id, pieces, at);
          },
        });
      } catch (e) {
        putBack();
        console.warn('[craft writ] the delivery would not ask', e);
        return { ok: false, error: 'offline' };
      }
      if (r?.ok) saved();
      // A repeat answer earns the crafters' guild hall no regard.
      if (r?.ok && !r.data?.repeat) craftWritDelivered(p, w.kind);
      // An act that landed with its answer lost carries no data, so the book is read again.
      if (r?.ok && !r.data) Promise.resolve(book()?.refresh?.({ force: true })).catch(() => {});
      return r;
    },
  };
}
