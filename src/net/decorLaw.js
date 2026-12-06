// @ts-check
// The client and server-account/src/decor.js read these shapes and bounds.
import { HONOR_MAID_ARCHIVE } from '../homes/honorShopLaw.js';
import { PROVENANCE_RE, makerName } from './recipeLaw.js';
import { TEMPLATES } from '../items/itemKinds.js';
import { isNpcFlat } from '../world/npcFlatArchives.js';
import { t } from '../ui/textManager.js';
import { TROPHY_TEMPLATE } from './trophyLaw.js';

export const DECOR_OWN_KEPT_BACK = Object.freeze(new Set([TEMPLATES.Spellbook, TEMPLATES.Letter_of_credit, TEMPLATES.House_Deed, TEMPLATES.Ship_Deed]));

export const DECOR_CAP = 400;
export const DECOR_HALL_CAP = 600;
export const DECOR_ID_RE = /^[A-Za-z0-9_-]{1,24}$/;
export const DECOR_MODEL_MAX = 999_999;
export const DECOR_ARCHIVE_MAX = 99_999;
export const DECOR_RECORD_MAX = 511;
export const DECOR_POS_MAX = 256;
export const DECOR_SCALE_MIN = 0.25;
export const DECOR_SCALE_MAX = 4;
export const DECOR_LIGHT_RANGE_MIN = 1;
export const DECOR_LIGHT_RANGE_MAX = 30;
export const DECOR_LIGHT_INTENSITY_MAX = 4;
export const DECOR_PRICE_PER_METRE = 150;
export const DECOR_PRICE_MIN = 20;
export const DECOR_PRICE_MAX = 400;
export const DECOR_OPS_MAX = 600;
export const DECOR_OPS_WINDOW_S = 3600;
export const DECOR_BATCH_OPS = DECOR_OPS_MAX;
export const DECOR_BATCH_BYTES = 128 * 1024;
export const DECOR_TXN_RE = /^[A-Za-z0-9_-]{16,64}$/;

const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const round = (v, places) => {
  const k = 10 ** places;
  return Math.round(v * k) / k;
};
const triple = (a, max) => Array.isArray(a) && a.length === 3 && a.every((v) => fin(v) && Math.abs(v) <= max);

export const DECOR_TEMPLATE_MAX = 9_999;
export const DECOR_ARTIFACT_UNKNOWN = 255;

export function decorItemOf(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { t, g = null, m = null, v = null, a = null, p = null, pv = null, mk = null } = raw;
  const small = (x, max) => x === null || (Number.isSafeInteger(x) && x >= 0 && x <= max);
  if (!Number.isSafeInteger(t) || t < 0 || t > DECOR_TEMPLATE_MAX) return null;
  if (!small(g, 63) || !small(m, 0xffff) || !small(v, 255) || !small(a, 255) || !small(p, 0xffff)) return null;
  if (pv !== null && (typeof pv !== 'string' || !PROVENANCE_RE.test(pv))) return null;
  if (mk !== null && makerName(mk) !== mk) return null;
  return { t, g, m, v, a, p, ...(pv ? { pv } : {}), ...(pv && mk ? { mk } : {}) };
}

export const DECOR_FURNITURE_GROUP = 8;
export const DECOR_WEAPONS_GROUP = 3;
export const DECOR_ARMOR_GROUP = 2;
export const DECOR_ARROW_TEMPLATE = 131;

export function decorIsMount(piece) {
  const it = piece?.item;
  if (!it || piece.model != null || !Array.isArray(piece.flat)) return false;
  return (it.g === DECOR_WEAPONS_GROUP && it.t !== DECOR_ARROW_TEMPLATE) || it.g === DECOR_ARMOR_GROUP || it.t === TROPHY_TEMPLATE;
}
export const decorIsTrophy = (piece) => decorIsMount(piece) && piece.item.t === TROPHY_TEMPLATE && Number.isSafeInteger(piece.item.p);

export function decorFlatMirrored(piece) {
  if (!piece || piece.model != null || !Array.isArray(piece.flat) || decorIsMount(piece)) return false;
  const yaw = Number(piece.rot?.[0]);
  return Number.isFinite(yaw) && Math.abs(yaw) > 90;
}

export function decorIsFigure(piece) {
  return !!piece && piece.model == null && !piece.item && Array.isArray(piece.flat) && (isNpcFlat(piece.flat[0]) || piece.flat[0] === HONOR_MAID_ARCHIVE);
}
export const decorDrawnScale = (piece) => (decorIsFigure(piece) ? 1 : piece?.scale ?? 1);
export const decorScaleOk = (piece) => !decorIsFigure(piece) || piece.scale === 1;

export const DECOR_MOUNT_LIFT = 0.02;
const RAD = Math.PI / 180;

export function decorMountFrame(rot) {
  const [yaw, pitch, spin] = [0, 1, 2].map((i) => (Number.isFinite(rot?.[i]) ? rot[i] * RAD : 0));
  const cp = Math.cos(pitch);
  const normal = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp];
  const r0 = [-Math.cos(yaw), 0, Math.sin(yaw)];
  const u0 = [r0[1] * normal[2] - r0[2] * normal[1], r0[2] * normal[0] - r0[0] * normal[2], r0[0] * normal[1] - r0[1] * normal[0]];
  const c = Math.cos(spin);
  const s = Math.sin(spin);
  return {
    normal,
    right: [r0[0] * c - u0[0] * s, r0[1] * c - u0[1] * s, r0[2] * c - u0[2] * s],
    up: [u0[0] * c + r0[0] * s, u0[1] * c + r0[1] * s, u0[2] * c + r0[2] * s],
  };
}

export function decorWhatOf(raw) {
  const model = raw?.model ?? null;
  const flat = raw?.flat ?? null;
  const item = raw?.item ?? null;
  if (flat === null && Number.isSafeInteger(model) && model > 0 && model <= DECOR_MODEL_MAX) {
    if (item === null) return { model, flat: null };
    const own = decorItemOf(item);
    return own && own.g === DECOR_FURNITURE_GROUP ? { model, flat: null, item: own } : null;
  }
  if (model === null && Array.isArray(flat) && flat.length === 2
    && Number.isSafeInteger(flat[0]) && flat[0] >= 0 && flat[0] <= DECOR_ARCHIVE_MAX
    && Number.isSafeInteger(flat[1]) && flat[1] >= 0 && flat[1] <= DECOR_RECORD_MAX) {
    if (item === null) return { model: null, flat: [flat[0], flat[1]] };
    if (isNpcFlat(flat[0])) return null;
    const own = decorItemOf(item);
    return own ? { model: null, flat: [flat[0], flat[1]], item: own } : null;
  }
  return null;
}

export function decorLightOf(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { color, range, intensity } = raw;
  if (!Array.isArray(color) || color.length !== 3 || !color.every((c) => fin(c) && c >= 0 && c <= 1)) return null;
  if (!fin(range) || range < DECOR_LIGHT_RANGE_MIN || range > DECOR_LIGHT_RANGE_MAX) return null;
  if (!fin(intensity) || intensity <= 0 || intensity > DECOR_LIGHT_INTENSITY_MAX) return null;
  return { color: color.map((c) => round(c, 3)), range: round(range, 2), intensity: round(intensity, 2) };
}

export const DECOR_STATIONS = Object.freeze(['alchemy', 'spells', 'enchant', 'forge', 'workbench', 'cooking', 'loom', 'mason', 'jeweller', 'vendor']);
export const DECOR_STATION_FEES = Object.freeze({ alchemy: 50_000, spells: 100_000, enchant: 200_000, forge: 50_000, workbench: 50_000, cooking: 50_000, loom: 50_000, mason: 50_000, jeweller: 50_000, vendor: 25_000 });
export const DECOR_STATION_SERVICES = Object.freeze({ alchemy: 'guildServicePotionMaker', spells: 'guildServiceSpellMaker', enchant: 'guildServiceItemMaker' });
export const DECOR_STATION_NAMES = Object.freeze({ alchemy: 'Alchemy station', spells: 'Spellmaking station', enchant: 'Enchanting station', forge: 'Forge', workbench: 'Workbench', get cooking() { return t('decor.station.cooking', 'Cooking station'); }, loom: 'Loom', mason: 'Mason\'s bench', jeweller: 'Jeweller\'s bench', vendor: 'Hired trader' });

export const DECOR_NAME_MAX = 32;
export function decorNameOf(raw) {
  if (raw == null || raw === '') return null;
  if (typeof raw !== 'string') return false;
  const name = raw.replace(/\s+/g, ' ').trim();
  if (!name) return null;
  if (name.length > DECOR_NAME_MAX || /[\u0000-\u001f\u007f<>]/.test(name)) return false;
  return name;
}

export function decorPlaceOf(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { pos, rot, scale, light = null, storage = false, paid, station = null } = raw;
  if (!triple(pos, DECOR_POS_MAX) || !triple(rot, 180)) return null;
  if (!fin(scale) || scale < DECOR_SCALE_MIN || scale > DECOR_SCALE_MAX) return null;
  if (typeof storage !== 'boolean') return null;
  if (station !== null && (!DECOR_STATIONS.includes(station) || storage)) return null;
  if (!Number.isSafeInteger(paid) || paid < 0 || paid > DECOR_PRICE_MAX) return null;
  const lit = light === null ? null : decorLightOf(light);
  if (light !== null && !lit) return null;
  const name = decorNameOf(raw.name);
  if (name === false) return null;
  return { pos: pos.map((v) => round(v, 3)), rot: rot.map((v) => round(v, 1)), scale: round(scale, 3), light: lit, storage, paid, ...(station ? { station } : {}), ...(name ? { name } : {}) };
}

export function decorPieceOf(raw) {
  if (typeof raw?.id !== 'string' || !DECOR_ID_RE.test(raw.id)) return null;
  const what = decorWhatOf(raw);
  const place = decorPlaceOf(raw);
  if (!what || !place || (what.item && (place.paid !== 0 || place.storage || place.station))) return null;
  return { id: raw.id, ...what, ...place };
}

export function decorPrice(radiusMetres, scale = 1) {
  if (!fin(radiusMetres) || radiusMetres <= 0 || !fin(scale) || scale <= 0) return 0;
  return Math.min(DECOR_PRICE_MAX, Math.max(DECOR_PRICE_MIN, Math.round(DECOR_PRICE_PER_METRE * radiusMetres * scale)));
}

export const decorRefund = (paid) => Math.trunc((Number.isSafeInteger(paid) && paid > 0 ? paid : 0) / 2);
export const decorSaleBack = (pieces) => (Array.isArray(pieces) ? pieces : []).reduce((n, p) => n + decorRefund(p?.paid), 0);

export function decorRescale(radiusMetres, paid, scale) {
  const now = decorPrice(radiusMetres, scale);
  const was = Number.isSafeInteger(paid) && paid > 0 ? paid : 0;
  if (now >= was) return { pay: now - was, refund: 0, paid: now };
  return { pay: 0, refund: Math.trunc((was - now) / 2), paid: now };
}

export function decorGoldMove(was, now, ledger = was?.paid) {
  const paidWas = was ? Math.max(0, Number(was.paid) || 0) : 0;
  const own = Math.min(paidWas, Math.max(0, Number(ledger) || 0));
  if (!now) return { delta: decorRefund(own), ledger: 0 };
  const paidNow = Math.max(0, Number(now.paid) || 0);
  let delta, next;
  if (paidNow >= paidWas) { delta = paidWas - paidNow; next = own + paidNow - paidWas; }
  else { const base = Math.min(paidWas - paidNow, own); delta = Math.trunc(base / 2); next = own - base; }
  if (now.station && now.station !== (was?.station ?? null)) delta -= DECOR_STATION_FEES[now.station] ?? 0;
  return { delta, ledger: next };
}
export const decorGoldDelta = (was, now, ledger = was?.paid) => decorGoldMove(was, now, ledger).delta;

export function mintDecorId(rand = Math.random) {
  let s = '';
  for (let i = 0; i < 12; i++) s += Math.floor(rand() * 36).toString(36);
  return s;
}

export const DECOR_BASE_KEY_RE = /^(?:m(?:0|[1-9]\d{0,3}):(?:0|[1-9]\d{0,5})|f(?:0|[1-9]\d{0,3}):(?:0|[1-9]\d{0,4})\.(?:0|[1-9]\d{0,2}))$/;
export const DECOR_HIDDEN_CAP = 200;
// Base-piece keys index world/interiorLayout.js's model and flat lists in block order, and are saved with the room.
export const decorBaseModelKey = (placement, model) => `m${placement}:${model}`;
export const decorBaseFlatKey = (flat, archive, record) => `f${flat}:${archive}.${record}`;
export function decorBaseWhat(key) {
  if (typeof key !== 'string' || !DECOR_BASE_KEY_RE.test(key)) return null;
  const at = key.indexOf(':');
  if (key[0] === 'm') return { model: Number(key.slice(at + 1)) };
  const [a, r] = key.slice(at + 1).split('.').map(Number);
  return { flat: [a, r] };
}
export function decorHiddenOf(raw) {
  if (!Array.isArray(raw) || raw.length > DECOR_HIDDEN_CAP) return null;
  const seen = new Set();
  for (const k of raw) {
    if (typeof k !== 'string' || !DECOR_BASE_KEY_RE.test(k) || seen.has(k)) return null;
    seen.add(k);
  }
  return [...seen].sort();
}

export const DECOR_YARD_CAP = 120;
export const DECOR_YARD_POS_MAX = 48;
// The client (src/homes/homeYards.js) and server-account/src/decor.js both refuse a yard piece past this height.
export const DECOR_YARD_HIGH = 4;
export const decorYardHighOk = (pl) => Array.isArray(pl?.pos) && Number(pl.pos[1]) <= DECOR_YARD_HIGH;
export const DECOR_YARD_HIGH_WHY = `Too high. Yard decorations can be at most ${DECOR_YARD_HIGH} m above the ground.`;
// Stays under KEPT_BOARD_MAX_BYTES / 216 (about 6,944 rows, server-account/src/keptBoard.js), or pieces are
// saved and never served.
export const DECOR_YARDS_TOWN_MAX = 6_500;

export function decorYardPlaceOf(raw) {
  const pl = decorPlaceOf(raw);
  if (!pl || pl.storage || pl.station || pl.light) return null;
  return pl.pos.every((v) => Math.abs(v) <= DECOR_YARD_POS_MAX) ? pl : null;
}
export function decorYardPieceOf(raw) {
  const p = decorPieceOf(raw);
  return p && !p.item && decorYardPlaceOf(p) ? p : null;
}
