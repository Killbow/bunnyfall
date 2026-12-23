// @ts-check
// The druid kit's own pictures (public/art/bunnyfall-druid/, generated for the project; its README says how they
// were made), registered as a stand-in archive so they load and draw like classic flats: grove stones, the
// mushroom ring, the Commune flower, the Spore Bloom puff (four frames, looped) and the Grove Keeper. Records: DRUID_ART in druidIds.js.
import { addVendorTextures } from '../../render/textureReplacement.js';
import { APP_ROOT } from '../../platform/appRoot.js';
import { DRUID_ART_ARCHIVE } from './druidIds.js';

/** Record -> file names, one per frame. */
export const DRUID_ART_FILES = Object.freeze([
  ['stone-spiral'], ['stone-leaf'], ['stone-fallen'], ['mushroom-ring'],
  ['flower-open'], ['puff-0', 'puff-1', 'puff-2', 'puff-3'],
  ['flower-bud'], ['flower-half'], ['flower-picked'],
  ['keeper'], ['keeper-raise'],
]);

let _installed = false;
export function installDruidArt() {
  if (_installed) return;
  _installed = true;
  /** @type {Map<string, Promise<Uint8Array>>} */
  const bytes = new Map();
  const load = (/** @type {string} */ name) => async () => {
    if (!bytes.has(name)) {
      const url = new URL(`art/bunnyfall-druid/${name}.png`, APP_ROOT ?? globalThis.document?.baseURI ?? 'http://localhost/');
      bytes.set(name, fetch(url).then(async (r) => {
        if (!r.ok) throw new Error(`druid art ${name}: ${r.status}`);
        return new Uint8Array(await r.arrayBuffer());
      }).catch((e) => { bytes.delete(name); throw e; }));
    }
    return bytes.get(name);
  };
  const entries = [];
  DRUID_ART_FILES.forEach((frames, record) => frames.forEach((name, frame) => entries.push({
    archive: DRUID_ART_ARCHIVE, record, frame, map: 'Albedo', standIn: true, readOnly: true,
    fileName: `druid-${DRUID_ART_ARCHIVE}_${record}-${frame}`, load: load(name),
  })));
  addVendorTextures(entries);
}
