// @ts-check
// BUNNYFALL (2026-12-02, engine fall): the waves. The relay names one encounter owner (`ow`); that client stands each
// wave's `wz` foes at level `lv`, held to the circle, and says each kill and the clear. Everyone tints the fall's
// foes star-touched. The spawning is Starfall's owner's (systems/starfall/starfallHost.js stand, claim and tend):
// placed foes on the fall's site, granted under the relay's `star` kind, claimed again when handed over.
import { EF_CIRCLE_R } from '../../net/engineFall/engineFallLaw.js';
import { EF_PHASES } from '../../net/engineFall/engineLedgerLaw.js';
import { engineWaveFoes, engineStandPlaces } from './engineFallClient.js';

export const EF_RESTAND_MS = 4000;
export const EF_LEASH_M = 6; // a foe this far past the line walks back in and drops its chase
export const EF_CLEAR_RESAY_MS = 1000;
export const EF_ORPHAN_MS = 15_000; // a peer's word that it holds the site is believed this long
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
    mine: new WeakSet(), counted: new WeakSet(), unsaid: 0, clearAt: -Infinity, saidClear: 0, heart: [0, 0, 0],
  };
  const live = () => foes?.foes ?? NONE;

  function leash(f) {
    const ai = f.ai;
    if (!ai?.feet) return;
    const d = dist2(W.heart, ai.feet[0], ai.feet[2]);
    if (!ai.follow && d > EF_CIRCLE_R + EF_LEASH_M) ai.follow = { feet: () => W.heart, stop: EF_CIRCLE_R * 0.4, leash: 0, efLeash: true };
    else if (ai.follow?.efLeash && d <= EF_CIRCLE_R * 0.5) ai.follow = null;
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
    W.own = false; W.stood = 0; W.waveFoes.clear(); W.handed.clear(); W.unsaid = 0;
  }
  function own(st) {
    if (!W.own) {
      if (!holds()) return;
      W.own = true;
      foes?.reclaimSite?.(W.site); camp.sprang?.(W.site);
    }
    if (!W.pending) claim();
    if (W.pending) return;
    const t = now();
    if (W.stood === st.w && !W.waveFoes.size && t - W.standAt >= EF_RESTAND_MS) W.stood = 0;
    if (W.stood !== st.w) {
      W.stood = st.w; W.waveFoes.clear(); W.unsaid = 0; W.saidClear = 0;
      for (const f of W.handed) if (!f.dead) W.waveFoes.add(f);
      W.handed.clear();
      const count = Math.max(0, st.wz - st.kn - W.waveFoes.size);
      const careers = engineWaveFoes(st.n, st.w, count, st.lv);
      stand(careers, engineStandPlaces(st.n, st.w, careers.length), st.lv);
      return;
    }
    for (const f of W.waveFoes) {
      if (f.dead) { if (!W.counted.has(f)) { W.counted.add(f); W.unsaid++; } continue; }
      leash(f);
    }
    while (W.unsaid > 0 && say({ k: 'kill', w: st.w })) W.unsaid--;
    const cleared = W.waveFoes.size > 0 && !W.unsaid && [...W.waveFoes].every((f) => f.dead);
    if (cleared && W.saidClear !== st.w && t - W.clearAt >= EF_CLEAR_RESAY_MS) {
      W.clearAt = t;
      if (say({ k: 'clear', w: st.w })) W.saidClear = st.w;
    }
  }

  return {
    /**
     * One frame of the waves at a fall. `st` is the relay's state of it (or null); `owner` that this client spawns.
     * @param {string} site the fall's foe site (engineSiteId)
     * @param {number[]} heart the circle's centre, in scene metres
     * @param {any} st
     * @param {boolean} owner
     */
    tick(site, heart, st, owner) {
      if (site !== W.site) { letGo(); W.site = site; W.stood = 0; }
      W.heart = heart;
      const phase = st?.p;
      if (owner && st && phase === P_WAVE) own(st);
      else if (!owner || !st || phase >= P_BOSS) letGo();
      // Everyone's copy of the fall's foes smoulders, the owner's and the ones streamed to this client.
      const k = 1 + EF_EMBER_PULSE * Math.sin(now() / 260);
      tint[0] = EF_EMBER_TINT[0] * k; tint[1] = EF_EMBER_TINT[1] * k; tint[2] = EF_EMBER_TINT[2] * k;
      for (const f of live()) if (f.site === site && f.batch) f.batch.tint = tint;
    },
    drop() { letGo(); W.site = ''; },
    state: () => ({ site: W.site, own: W.own, stood: W.stood, pending: W.pending, wave: W.waveFoes.size, alive: [...W.waveFoes].filter((f) => !f.dead).length, unsaid: W.unsaid, saidClear: W.saidClear }),
  };
}
