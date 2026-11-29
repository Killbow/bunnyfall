// @ts-check
// Draws the figure as net/remotePlayers.js _composeDoll does: cropped front picture, upright, at the skin height.
import { PEER_ARCHIVE, PEER_HEIGHT, alphaBounds, cropRgba } from '../net/remotePlayers.js';
import { skinArtOf } from '../characters/customSkins.js';
import { skinShownFor } from '../characters/skinHide.js';
import { skinIdOk } from '../net/skinLaw.js';

/**
 * @param {{ renderer: any, people: () => any[], npcId: (pn: any) => string,
 *   skinArt?: (id: string) => any }} deps
 */
export function createTavernPatronSkins({ renderer, people, npcId, skinArt = skinArtOf }) {
  const textures = new Map();
  const placed = new Map();

  function textureOf(skin) {
    const have = textures.get(skin);
    if (have) return have;
    const art = skinArt(skin);
    if (!art || !skinShownFor(art.owner)) return null;
    const r = alphaBounds(art.front, art.w, art.h);
    if (!r) return null;
    // The billboard samples bottom-up.
    const crop = cropRgba(art.front, art.w, r, { bottomUp: true });
    const rec = `tpatron_${skin}`;
    renderer.uploadTexture(PEER_ARCHIVE, rec, { width: r.w, height: r.h, colors: new Uint32Array(crop.buffer) });
    const hs = Number(art.height) || 1;
    const made = { rec, size: { w: PEER_HEIGHT * hs * (r.w / r.h), h: PEER_HEIGHT * hs } };
    textures.set(skin, made);
    return made;
  }

  function drop(key) {
    const e = placed.get(key);
    if (e?.batch) renderer.destroyBillboardBatch?.(e.batch);
    placed.delete(key);
  }

  return {
    sync(skins) {
      if (!renderer?.createBillboardBatch) return;
      const want = skins ?? {};
      for (const key of [...placed.keys()]) if (!skinIdOk(want[key])) drop(key);
      for (const [key, skin] of Object.entries(want)) {
        if (!skinIdOk(skin)) continue;
        const pn = people().find((p) => npcId(p) === key);
        if (!pn) { drop(key); continue; }
        const have = placed.get(key);
        if (have && have.skin === skin && have.pn === pn) {
          const art = skinArt(skin);
          if (art && skinShownFor(art.owner)) continue;
          drop(key);
          const old = textures.get(skin);
          if (old) renderer.releaseTexture?.(PEER_ARCHIVE, old.rec);
          textures.delete(skin);
          continue;
        }
        drop(key);
        const tex = textureOf(skin);
        if (!tex) continue;
        const batch = renderer.createBillboardBatch(PEER_ARCHIVE, tex.rec, tex.size, [[pn.x, pn.y, pn.z]]);
        // The customer's own figure still casts the shadow.
        batch.noShadow = true;
        batch.frame = 0;
        placed.set(key, { skin, pn, batch });
      }
    },
    has: (pn) => { const e = placed.get(npcId(pn)); return !!e && e.pn === pn; },
    batches: () => [...placed.values()].map((e) => e.batch),
    clear() {
      for (const key of [...placed.keys()]) drop(key);
      for (const { rec } of textures.values()) renderer?.releaseTexture?.(PEER_ARCHIVE, rec);
      textures.clear();
    },
  };
}
