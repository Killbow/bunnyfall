// @ts-check
import { storedSession, serviceBase } from '../net/accountClient.js';
import { mountSkinsPanel } from '../ui/skinsPanel.js';
import { wearKit } from '../ui/kit/page.js';

const storage = (() => { try { return globalThis.localStorage; } catch { return null; } })();
const io = () => { const s = storedSession(storage); return s ? { fetch: (/** @type {any[]} */ ...a) => globalThis.fetch(.../** @type {[any, any]} */ (a)), base: serviceBase(storage), secret: s.secret } : null; };
wearKit(document);
mountSkinsPanel(/** @type {HTMLElement} */ (document.getElementById('panel')), { io, manage: true });
