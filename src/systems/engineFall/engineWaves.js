// @ts-check
// BUNNYFALL (2026-12-02, engine fall): the waves. The relay names one encounter owner (`ow`); that client stands each
// wave's `wz` foes at level `lv`, held to the circle, and says each kill and the clear. Everyone tints the fall's
// foes star-touched. The spawning is Starfall's owner's (systems/starfall/starfallHost.js stand, claim and tend):
// placed foes on the fall's site, granted under the relay's `star` kind, claimed again when handed over.
import { EF_CIRCLE_R } from '../../net/engineFall/engineFallLaw.js';
import { EF_PHASES } from '../../net/engineFall/engineLedgerLaw.js';
import { engineWaveFoes, engineStandPlaces } from './engineFallClient.js';

export const EF_RESTAND_MS = 4000;
// A foe this far inside the line already walks back in and drops its chase, so neither it nor the loot it drops ends
// outside the circle, where a fighter could not step without going out.
export const EF_LEASH_IN_M = 2;
export const EF_CLEAR_RESAY_MS = 1000;
// BUNNYFALL (2026-12-02, the owner: two foes ran out and the engine was lost): a wave foe never flees, never fights
// its own wave, and one outside the circle this long (stuck on a tree, knocked out, fallen) is put back inside, at
// EF_PUT_BACK_AT of the radius on its own side of the heart.
export const EF_PUT_BACK_MS = 5000;
export const EF_PUT_BACK_AT = 0.5;
export const EF_ORPHAN_MS = 15_000; // a peer's word that it holds the site is believed this long
// An owner that cannot act for a moment (its socket reconnecting, a halo not yet welcomed, the ground not read) keeps
// its foes this long before it lets them go, as Starfall's owner does (STAR_ORPHAN_MS).
export const EF_AWAY_MS = 15_000;
// A red ember wash over the foe's lit colour (net batch tint, as the Wroth Reach washes its blighted foes purple);
// it breathes, so the foes seem to smoulder.
export const EF_EMBER_TINT = Object.freeze([1.45, 0.62, 0.42]);
export const EF_EMBER_PULSE = 0.12;

const NONE = Object.freeze([]);
const P_WAVE = EF_PHASES.indexOf('wave'), P_BOSS = EF_PHASES.indexOf('boss');
const dist2 = (a, x, z) => Math.hypot(a[0] - x, a[2] - z);

/**
 * @param {{ foes: any, now: () => number, grantOk: () => boolean, standOn: (x: number, z: number) => ({ y: number, hitDist: number|null } | null),
 *   camp: { peerSprang?: (s: string) => boolean, peerHeldAgo?: (s: string) => number, forgetPeer?: (s: string) => void, sprang?: (s: string) => void, unsprang?: (s: string) => void },
 *   say: (word: { k: string, w: number }) => boolean }} o
 */
export function createEngineWaves({ foes, now, grantOk, standOn, camp, say }) {
  const tint = [...EF_EMBER_TINT];
  const W = {
    site: '', n: -1, own: false, stood: 0, pending: 0, standAt: -Infinity, waveFoes: new Set(), handed: new Set(),
    mine: new WeakSet(), counted: new WeakSet(), outAt: new WeakMap(), unsaid: 0, clearAt: -Infinity, saidClear: 0, heart: [0, 0, 0], need: 0, awayAt: NaN,
  };
  const live = () => foes?.foes ?? NONE;

  function leash(f) {
    const ai = f.ai;
    if (!ai?.feet) return;
    const d = dist2(W.heart, ai.feet[0], ai.feet[2]);
    if (!ai.follow && d > EF_CIRCLE_R - EF_LEASH_IN_M) ai.follow = { feet: () => W.heart, stop: EF_CIRCLE_R * 0.4, leash: 0, efLeash: true };
    else if (ai.follow?.efLeash && d <= EF_CIRCLE_R * 0.5) ai.follow = null;
  }
  // Held to the fight: no flight, no quarrel with its own wave.
  function hold(f) {
    if (f.ai) { f.ai.neverFlees = true; if (f.ai.fleeLeft > 0) f.ai.fleeLeft = 0; }
    f.holdTogether = W.site;
  }
  function putBack(f) {
    const ai = f.ai, feet = ai?.feet;
    if (!feet) return false;
    let dx = feet[0] - W.heart[0], dz = feet[2] - W.heart[2];
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const r = EF_CIRCLE_R * EF_PUT_BACK_AT;
    let x = W.heart[0] + dx * r, z = W.heart[2] + dz * r, at = standOn(x, z);
    if (!at) { x = W.heart[0]; z = W.heart[2]; at = standOn(x, z); }
    if (!at) return false;
    feet[0] = x; feet[1] = at.y; feet[2] = z;
    ai.follow = null; ai.fleeLeft = 0; ai.knockbackSpeed = 0; ai.walkGoal = null; ai._returning = false;
    ai.destination = [x, at.y, z];
    return true;
  }
  // A foe outside the circle for EF_PUT_BACK_MS is put back; the leash walks back one that is merely near the line.
  function bound(f, t) {
    const feet = f.ai?.feet;
    if (!feet) return;
    if (dist2(W.heart, feet[0], feet[2]) <= EF_CIRCLE_R) { W.outAt.delete(f); return; }
    const since = W.outAt.get(f);
    if (since === undefined) { W.outAt.set(f, t); return; }
    if (t - since >= EF_PUT_BACK_MS && putBack(f)) W.outAt.delete(f);
  }
  function mark(f) {
    W.mine.add(f);
    if (W.stood && !f.dead) W.waveFoes.add(f); else W.handed.add(f);
  }
  function claim() {
    for (const f of live()) if (!f.puppet && !f.dead && f.site === W.site && !W.mine.has(f)) mark(f);
  }
  function stand(careers, places, lv) {
    if (!foes?.spawnFoe) return;
    W.standAt = now();
    careers.forEach((career, i) => {
      const [dx, dz, yaw] = places[i % places.length];
      const x = W.heart[0] + dx, z = W.heart[2] + dz;
      const at = standOn(x, z);
      if (!at) return;
      W.pending++;
      const site = W.site, stood = W.stood;
      const landed = (f) => {
        W.pending--;
        if (!f) return;
        if (W.site !== site || !W.own || W.stood !== stood) { foes.removeFoe?.(f); return; }
        W.mine.add(f);
        W.waveFoes.add(f);
        hold(f);
      };
      Promise.resolve(foes.spawnFoe(career, [x, at.y, z], { yaw, placed: true, groundAlign: { hitDist: at.hitDist }, site, transient: true, eliteFoe: false, level: lv, grantKind: grantOk() ? 'star' : undefined }))
        .then(landed, () => landed(null));
    });
  }
  // A peer that still says it holds the site keeps it, unless its word is older than the orphan time.
  function holds() {
    if (!camp.peerSprang?.(W.site)) return true;
    if (!(camp.peerHeldAgo?.(W.site) >= EF_ORPHAN_MS)) return false;
    camp.forgetPeer?.(W.site);
    return true;
  }
  function letGo() {
    if (!W.own) return;
    for (const f of [...live()]) if (!f.puppet && !f.dead && f.site === W.site) foes.removeFoe?.(f);
    camp.unsprang?.(W.site);
    W.own = false; W.stood = 0; W.waveFoes.clear(); W.handed.clear(); W.unsaid = 0; W.need = 0; W.awayAt = NaN;
  }
  // The wave's dead are counted and its living held to the circle, whether or not this frame can speak. A foe gone
  // from the live set without dying (claimed elsewhere, culled) counts as dead too, or the clear would never come; but
  // only while this owner can act, since a jump away clears the live set without the wave being fought.
  function keep(gone = null) {
    const t = now();
    for (const f of W.waveFoes) {
      if (f.dead || (gone && !gone.has(f))) { if (!W.counted.has(f)) { W.counted.add(f); W.unsaid++; } continue; }
      hold(f);
      bound(f, t);
      leash(f);
    }
  }
  function own(st) {
    if (!W.own) {
      if (!holds()) return;
      W.own = true;
      foes?.reclaimSite?.(W.site); camp.sprang?.(W.site);
    }
    if (!W.pending) claim();
    if (W.pending) return;
    const t = now(), here = new Set(live());
    // Foes that never landed are stood again; a wave that needed none is not.
    if (W.stood === st.w && W.need > 0 && !W.waveFoes.size && t - W.standAt >= EF_RESTAND_MS) W.stood = 0;
    if (W.stood !== st.w) {
      W.stood = st.w; W.waveFoes.clear(); W.unsaid = 0; W.saidClear = 0;
      for (const f of W.handed) if (!f.dead && here.has(f)) W.waveFoes.add(f);
      W.handed.clear();
      // `kn` is this wave's kills (the ledger law counts each wave from 0)
      W.need = Math.max(0, st.wz - st.kn - W.waveFoes.size);
      const careers = engineWaveFoes(st.n, st.w, W.need, st.lv);
      stand(careers, engineStandPlaces(st.n, st.w, careers.length), st.lv);
      if (W.need > 0) return;
    }
    keep(here);
    while (W.unsaid > 0 && say({ k: 'kill', w: st.w })) W.unsaid--;
    // Cleared once every foe it stood or took over is dead, or at once when the wave needed none (an owner taking
    // over after every kill was said, before the clear was).
    const cleared = !W.pending && !W.unsaid && (W.waveFoes.size > 0 || W.need === 0) && [...W.waveFoes].every((f) => f.dead || !here.has(f));
    if (cleared && W.saidClear !== st.w && t - W.clearAt >= EF_CLEAR_RESAY_MS) {
      W.clearAt = t;
      if (say({ k: 'clear', w: st.w })) W.saidClear = st.w;
    }
  }

  return {
    /**
     * One frame of the waves at a fall. `owner`: the relay's `ow` while this client is in and alive (false lets the
     * foes go at once). `able`: it can act this frame (false for longer than EF_AWAY_MS lets them go).
     * @param {string} site the fall's foe site (engineSiteId) @param {number[]} heart the circle's centre (scene m)
     * @param {any} st the relay's state of the fall, or null
     * @param {boolean} owner
     * @param {boolean} [able]
     */
    tick(site, heart, st, owner, able = true) {
      if (site !== W.site) { letGo(); W.site = site; W.stood = 0; }
      W.heart = heart;
      const phase = st?.p;
      if (owner && st && phase === P_WAVE) {
        if (able) { W.awayAt = NaN; own(st); }
        else if (W.own) {
          if (!Number.isFinite(W.awayAt)) W.awayAt = now();
          if (now() - W.awayAt >= EF_AWAY_MS) letGo(); else keep();
        }
      } else if (!owner || !st || phase >= P_BOSS) letGo();
      // Everyone's copy of the fall's foes smoulders, the owner's and the ones streamed to this client.
      const k = 1 + EF_EMBER_PULSE * Math.sin(now() / 260);
      tint[0] = EF_EMBER_TINT[0] * k; tint[1] = EF_EMBER_TINT[1] * k; tint[2] = EF_EMBER_TINT[2] * k;
      for (const f of live()) if (f.site === site && f.batch) f.batch.tint = tint;
    },
    drop() { letGo(); W.site = ''; },
    state: () => ({ site: W.site, own: W.own, stood: W.stood, pending: W.pending, wave: W.waveFoes.size, alive: [...W.waveFoes].filter((f) => !f.dead).length, unsaid: W.unsaid, saidClear: W.saidClear, need: W.need }),
  };
}
