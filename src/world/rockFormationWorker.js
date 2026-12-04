// WILD LANDS: builds rock formations (rockFormationMesh.js) off the main thread for rockFormationClient.js.
// Pure imports only: a worker has no DOM.
import { buildFormation } from './rockFormationMesh.js';

globalThis.onmessage = (ev) => {
  const { id, o } = ev.data ?? {};
  try {
    const f = buildFormation(o);
    globalThis.postMessage({ id, f }, [f.positions.buffer, f.normals.buffer, f.uvs.buffer, f.indices.buffer, f.solid.positions.buffer, f.solid.indices.buffer]);
  } catch (e) {
    globalThis.postMessage({ id, error: e?.message ?? String(e) });
  }
};
