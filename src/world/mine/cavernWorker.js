// @ts-check
// BUNNYFALL (2026-12-03, deep caverns): the module worker that builds a cavern (cavernBuild.js has the job and the why).
import { cavernBuildMessage } from './cavernBuild.js';

globalThis.onmessage = (/** @type {MessageEvent} */ ev) => {
  const { msg, transfer } = cavernBuildMessage(ev.data ?? {});
  /** @type {any} */ (globalThis).postMessage(msg, transfer);
};
