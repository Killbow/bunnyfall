import { buildIntroCity, introCityTransfers } from './introCity.js';
import { buildTamrielField } from './introTamriel.js';

globalThis.onmessage = (event) => {
  if (event.data?.t !== 'build') return;
  try {
    const city = buildIntroCity();
    globalThis.postMessage({ t: 'city', city }, introCityTransfers(city));
    const field = buildTamrielField();
    globalThis.postMessage({ t: 'field', field }, [field.rgba.buffer, field.border.buffer, field.province.buffer]);
  } catch (error) {
    globalThis.postMessage({ t: 'error', message: String(error?.message ?? error) });
  }
};
