// @ts-check
// Camp law read by the client and the account service (server-account/src/camps.js). A camp is keyed by its map
// pixel (px, py) and the pixel-local place of the fire (at).
import { decorYardPieceOf, decorYardHighOk, decorPlaceOf } from './decorLaw.js';

export const CAMP_CAP = 100;
export const CAMP_RADIUS = 12;
export const CAMPS_MAX = 3;
export const CAMP_GAP = 2 * CAMP_RADIUS;
export const CAMP_NAME_MAX = 40;
export const CAMP_NEAR = 1;
export const CAMPS_READ_MAX = 60;
export const CAMP_ID_RE = /^[0-9a-f]{16}$/;
export const CAMP_FIRE_FLAT = Object.freeze([210, 1]);
export const CAMP_TENT_MODEL = 41606;
export const CAMP_TENT_BEHIND = 2.2;
export const CAMP_REC_RE = /^[A-Za-z0-9_.:-]{1,80}$/;
// Copy of TERRAIN_SIZE in src/world/terrainSampler.js, so the account service imports no terrain code.
export const CAMP_PIXEL_M = 819.2;
const TERRAIN_SIZE = CAMP_PIXEL_M;
const MAP_W = 1000, MAP_H = 500;

export function campNameOf(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, CAMP_NAME_MAX).trim();
  return s || null;
}

export const campPixelOk = (px, py) => Number.isSafeInteger(px) && Number.isSafeInteger(py) && px >= 0 && px < MAP_W && py >= 0 && py < MAP_H;

export function campAtOf(at) {
  if (!Array.isArray(at) || at.length !== 3 || !at.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  const [x, y, z] = at;
  if (x < -1 || x > TERRAIN_SIZE + 1 || z < -1 || z > TERRAIN_SIZE + 1 || Math.abs(y) > 20_000) return null;
  return [Math.round(x * 100) / 100, Math.round(y * 100) / 100, Math.round(z * 100) / 100];
}

export const campPlaceOk = (pl) => !!pl && Array.isArray(pl.pos) && Math.abs(pl.pos[0]) <= CAMP_RADIUS && Math.abs(pl.pos[2]) <= CAMP_RADIUS && decorYardHighOk(pl);

export function campPieceOf(raw) {
  const p = decorYardPieceOf(raw && typeof raw === 'object' ? { ...raw, paid: 0 } : raw);
  return p && campPlaceOk(p) ? p : null;
}

export function campMoveOf(place) {
  const pl = decorPlaceOf(place && typeof place === 'object' ? { ...place, paid: 0, light: null, storage: false, station: null } : null);
  return pl && campPlaceOk(pl) ? pl : null;
}

export function campKitPieces(yaw = 0) {
  const y = Number.isFinite(yaw) ? yaw : 0;
  const deg = ((y * 180 / Math.PI + 540) % 360) - 180;
  const fire = { id: 'kit-fire', model: null, flat: [...CAMP_FIRE_FLAT], pos: [0, 0, 0], rot: [0, 0, 0], scale: 1, light: null, storage: false, paid: 0 };
  const tent = { id: 'kit-tent', model: CAMP_TENT_MODEL, flat: null, pos: [-Math.sin(y) * CAMP_TENT_BEHIND, 0, -Math.cos(y) * CAMP_TENT_BEHIND], rot: [deg, 0, 0], scale: 1, light: null, storage: false, paid: 0 };
  return [fire, tent].map(campPieceOf).filter(Boolean);
}

export function campDistance(a, b) {
  if (!a || !b || Math.abs(a.px - b.px) > 1 || Math.abs(a.py - b.py) > 1) return Infinity;
  const dx = (a.px - b.px) * TERRAIN_SIZE + (a.at[0] - b.at[0]);
  const dz = -(a.py - b.py) * TERRAIN_SIZE + (a.at[2] - b.at[2]);
  return Math.hypot(dx, dz);
}

export const campMapPoint = (c) => ({ mx: c.px + c.at[0] / CAMP_PIXEL_M, my: c.py + 1 - c.at[2] / CAMP_PIXEL_M });

export function campOf(raw) {
  if (!raw || typeof raw.id !== 'string' || !CAMP_ID_RE.test(raw.id) || !campPixelOk(raw.px, raw.py)) return null;
  const at = campAtOf(raw.at);
  if (!at) return null;
  const pieces = (Array.isArray(raw.pieces) ? raw.pieces : []).map(campPieceOf).filter(Boolean).slice(0, CAMP_CAP);
  const mine = raw.mine === true;
  return {
    id: raw.id, name: campNameOf(raw.name) ?? 'Camp', owner: typeof raw.owner === 'string' ? raw.owner.slice(0, 40) : '', mine,
    px: raw.px, py: raw.py, at, yaw: Number.isFinite(raw.yaw) ? raw.yaw : 0,
    rec: typeof raw.rec === 'string' && CAMP_REC_RE.test(raw.rec) ? raw.rec : null,
    char: mine && typeof raw.char === 'string' ? raw.char.slice(0, 64) : null, pieces,
  };
}
