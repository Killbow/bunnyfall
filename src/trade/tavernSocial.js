// @ts-check
import { t } from '../ui/textManager.js';
import { addGoldPieces, goldPiecesOf } from '../items/inventory.js';
import { drinkRound, roundPrice, buskShare, tavernWords, TAVERN_NEAR_M } from './tavern/tavernLaw.js';

export const BUSK_HOLD_MS = 60_000;

// The tip payer (tipPay.js), set where the realm session lives; without one a tip is not offered as paid.
/** @type {null | ((o: { to: string, gold: number, venue?: { mapId: number, buildingKey: number } }) => Promise<any>)} */
let _tipPay = null;
export function setTipPayer(/** @type {unknown} */ fn) { _tipPay = typeof fn === 'function' ? /** @type {any} */ (fn) : null; }
/** A tip to a venue's owner or staff (venueHost.js), through the same payer; null when no payer is set. */
export const payVenueTip = (/** @type {{ to: string, gold: number, venue: { mapId: number, buildingKey: number } }} */ o) => (_tipPay ? _tipPay(o) : null);

/** @param {{ entity: () => any, online: () => boolean, peers: () => Array<{ id: string, feet: number[] }> | null, peerPose: (id: string) => any, accountOfPeer: (id: string) => string | null, myAccount: () => string | null, nameOf: (id: string) => string | null, feet: () => number[], indoors: () => boolean, say: (s: string) => void, sent: () => void }} deps */
export function createTavernSocial(deps) {
  let rounds = 0;
  let playingUntil = 0;
  /** @type {{ to: string, n: number, g: number } | null} */
  let tip = null;
  let tips = 0;
  const heardRound = new Map();
  const beside = new Set();
  const seen = new Map();

  const near = () => {
    const me = deps.feet();
    return (deps.peers() ?? []).filter((p) => me && p.feet && Math.hypot(p.feet[0] - me[0], p.feet[2] - me[2]) <= TAVERN_NEAR_M && Math.abs(p.feet[1] - me[1]) < 6);
  };
  const playing = () => performance.now() < playingUntil;

  return {
    poseField() {
      const out = {};
      if (rounds) out.tq = rounds;
      if (playing()) out.bp = 1;
      if (tip) { out.tt = tip.to; out.tn = tip.n; out.tg = tip.g; }
      return out;
    },
    on: () => deps.online() && deps.indoors(),
    price: () => roundPrice(near().length),
    buyRound() {
      const e = deps.entity();
      const gold = roundPrice(near().length);
      if (!e || goldPiecesOf(e) < gold) return [tavernWords.poor()];
      addGoldPieces(e, -gold);
      rounds = rounds >= 255 ? 1 : rounds + 1;
      const had = drinkRound(e);
      deps.sent();
      return [tavernWords.bought(), tavernWords.luck(), ...(had?.quenched ? [tavernWords.quenched()] : [])];
    },
    bardsNear: () => near().filter((p) => deps.peerPose(p.id)?.bp === 1).map((p) => ({ id: p.id, name: deps.nameOf(p.id) ?? '?' })),
    /** Pays through the account service first; the pose line the bard sees is sent only once the tip is paid. */
    async tipBard(/** @type {string} */ id, /** @type {number} */ gold) {
      const e = deps.entity();
      const to = deps.accountOfPeer(id);
      if (!e || !to || goldPiecesOf(e) < gold) return [tavernWords.poor()];
      if (!_tipPay) return [tavernWords.tipNoRealm()];
      const r = await _tipPay({ to, gold });
      if (!r?.ok) return [r?.unknown ? tavernWords.tipUnknown() : (typeof r?.text === 'string' ? r.text : tavernWords.tipFailed())];
      tips = tips >= 255 ? 1 : tips + 1;
      tip = { to, n: tips, g: gold };
      deps.sent();
      return [tavernWords.tipped(deps.nameOf(id) ?? '?', gold)];
    },
    startPlaying() { playingUntil = performance.now() + BUSK_HOLD_MS; beside.clear(); deps.sent(); },
    stopPlaying() {
      playingUntil = 0;
      deps.sent();
      const crowd = near().filter((p) => deps.peerPose(p.id)?.bp !== 1).length;
      const bards = beside.size;
      beside.clear();
      return { share: buskShare(bards, crowd), lines: [...(bards ? [tavernWords.together(bards)] : []), ...(crowd ? [tavernWords.crowd(crowd)] : [])] };
    },
    frame() {
      if (!deps.online()) return;
      const me = deps.myAccount();
      const close = new Set(near().map((p) => p.id));
      for (const p of deps.peers() ?? []) {
        const pose = deps.peerPose(p.id);
        if (!pose) continue;
        const was = seen.get(p.id);
        const now = { tq: pose.tq | 0, tn: pose.tn | 0 };
        seen.set(p.id, now);
        if (pose.bp === 1 && playing() && close.has(p.id)) beside.add(p.id);
        // A pose's count when first seen is from before this client, so it is never acted on.
        if (!was) continue;
        // A round is heard from one player once in twenty seconds, because the count rides the pose and a client
        // could flip it every frame.
        if (now.tq && now.tq !== was.tq && close.has(p.id) && deps.indoors() && performance.now() - (heardRound.get(p.id) ?? -Infinity) > 20000) {
          heardRound.set(p.id, performance.now());
          const had = drinkRound(deps.entity());
          deps.say(tavernWords.heard(deps.nameOf(p.id) ?? '?'));
          if (had?.quenched) deps.say(tavernWords.quenched());
        }
        if (now.tn && now.tn !== was.tn && me && pose.tt === me && pose.tg > 0) {
          // The pose only announces a tip; the gold is the letter in the mailbox, which a pose alone cannot make.
          deps.say(tavernWords.tipHeard(deps.nameOf(p.id) ?? '?', pose.tg));
        }
      }
    },
  };
}

/**
 * @param {any} p
 * @param {(id: string) => any} poseOf
 */
export function performingTag(p, poseOf) {
  if (!p?.id || poseOf?.(p.id)?.bp !== 1) return p;
  return { ...p, title: t('tavern.busk.performing', 'Performing for the house') };
}
