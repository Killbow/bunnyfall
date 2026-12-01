// @ts-check
// The world texture filter, the quality level's anisotropy and Ground sharpness are read when a texture is uploaded,
// and the caches keep their textures, so the renderer checks them once a frame. When one changed, every cached world
// texture, emission map, glass mask and ground array takes the new state before the frame draws, and every cut-out is
// re-cleaned for the filter (render/cutoutEdges.js), and the world programs follow Sharp (render/sharpWorldSets.js).
// Settings publish their changes and preferences do not, and the Quality preset writes a preference, so a key compared
// each frame covers every way in. DFU applies the quality level at once and MainFilterMode at the next start; both
// apply at once here.
import { getString } from '../platform/settings.js';
import { followSharpWorldSets } from './sharpWorldSets.js';
import { parseQualityLevel, worldFilterMode } from './worldTextureFilter.js';

const GROUND_TIERS = ['off', 'default', 'max'];
const DEFAULT_TIER = 1;

/** The three values as one number, read without allocating. @param {unknown} tier the Ground sharpness tier */
export function worldSamplingKey(tier) {
  const t = GROUND_TIERS.indexOf(String(tier));
  return worldFilterMode() * 100 + parseQualityLevel(getString('Video', 'QualityLevel')) * 10 + (t < 0 ? DEFAULT_TIER : t);
}

/**
 * Once a frame, before anything draws. The first frame only records the key: everything uploaded before it took the
 * settings of the time.
 * @param {any} renderer @param {unknown} tier
 */
export function refreshWorldSamplingOnChange(renderer, tier) {
  followSharpWorldSets(renderer);
  const key = worldSamplingKey(tier);
  if (renderer._samplingKey === key) return;
  const first = renderer._samplingKey === undefined;
  renderer._samplingKey = key;
  if (first) return;
  const unit1 = renderer.gl.TEXTURE1;
  renderer.refreshCutoutEdges();
  for (const tex of renderer.textures.values()) renderer._worldHit(tex);
  for (const tex of renderer.emissionTextures.values()) renderer._worldHit(tex, unit1);
  for (const tex of renderer.glassMasks.values()) renderer._worldHit(tex, unit1);
  if (renderer.tileArrays.size > 0) renderer.applyGroundSharpness(tier);
}
