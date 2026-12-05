// WILD LANDS PART 4: builds landmarks (generators.js) off the main thread for landmarkClient.js. Pure imports only.
import { buildLandmark } from './generators.js';
import { transferList } from './landmarkBuffers.js';

globalThis.onmessage = (ev) => {
  const { id, site } = ev.data ?? {};
  try {
    const m = buildLandmark(site);
    globalThis.postMessage({ id, m }, transferList(m));
  } catch (e) {
    globalThis.postMessage({ id, error: e?.message ?? String(e) });
  }
};
