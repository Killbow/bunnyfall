// @ts-check
import { SAVE_VERSION, dungeonPixelFor } from './save.js';
import { savedLanding } from './mineSaveLanding.js';
import { wakeSpotFor } from '../world/wakeSpot.js';

/**
 * @param {any} snap
 * @param {{ locationIndex: Map<string, any>, toPixel: (mt: any) => {x:number,y:number}, online: boolean, startCell: {x:number,y:number}, startLoc?: any, maps?: any }} deps
 * @returns {{ teleports: boolean, place: string | null, homeTowns: any[] }}
 */
export function bootLoadPlan(snap, { locationIndex, toPixel, online, startCell, startLoc = null, maps = null }) {
  const savedAt = snap?.locationKey === 'world' ? snap.world?.pixel : null;
  const saved = savedAt ? locationIndex.get(`${savedAt.x},${savedAt.y}`) ?? null : null;
  if (!snap || snap.v !== SAVE_VERSION) return { teleports: false, place: null, homeTowns: [startLoc, saved] };
  const dungeon = String(snap.locationKey ?? '').startsWith('dungeon:');
  const landing = savedLanding(snap, { startCell });
  if (landing) return { teleports: true, place: landing.why === 'mine' ? 'Mine' : null, homeTowns: [saved] };
  const at = snap.locationKey === 'world' ? snap.world?.pixel
    : dungeon ? snap.dungeon?.pixel ?? dungeonPixelFor(snap.locationKey, locationIndex.values(), toPixel) : null;
  if (!at) return { teleports: false, place: null, homeTowns: [startLoc, saved] };
  const wakes = dungeon && online && !(at.x === startCell.x && at.y === startCell.y);
  const wake = wakes && maps ? wakeSpotFor(maps, at, snap.modData) : null;
  const wakeTown = wake?.kind === 'city' ? locationIndex.get(`${wake.mapPixel.x},${wake.mapPixel.y}`) ?? null : null;
  return { teleports: true, place: wakes ? null : locationIndex.get(`${at.x},${at.y}`)?.name ?? null, homeTowns: [saved, wakeTown] };
}
