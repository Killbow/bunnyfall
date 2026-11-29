import { homeDoorTitle } from '../homes/onlineHomes.js';
import { unseenText } from '../net/boardLaw.js';

export const TOWN_BOARD_LABEL = 'Notice Board';
export const TOWN_HOUSE_LABEL = 'Your house';
export const TOWN_MARK_REACH = 12;

export const boardMarkLabel = (unseen = 0) => (unseen > 0 ? `${TOWN_BOARD_LABEL}: ${unseenText(unseen)}` : TOWN_BOARD_LABEL);

const finite3 = (v) => Array.isArray(v) && v.length >= 3 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);

export function readTownBoards(fn) {
  let rows = [];
  try { rows = typeof fn === 'function' ? fn() : []; } catch { rows = []; }
  if (!Array.isArray(rows)) return [];
  return rows.filter((r) => finite3(r?.feet))
    .map((r) => ({ feet: [r.feet[0], r.feet[1], r.feet[2]], label: typeof r.label === 'string' && r.label ? r.label : TOWN_BOARD_LABEL }));
}

export function readTownHomes(fn) {
  let rows = [];
  try { rows = typeof fn === 'function' ? fn() : []; } catch { rows = []; }
  if (!Array.isArray(rows)) return [];
  return rows.filter((r) => Number.isSafeInteger(r?.buildingKey) && r.buildingKey > 0 && typeof r.label === 'string')
    .map((r) => ({ buildingKey: r.buildingKey, own: r.own === true, label: r.label }));
}

export function townBoardRows(p, bountyAt, unseen = 0) {
  const o = p?.locOrigin;
  if (!Array.isArray(p?.boards) || !finite3(o)) return [];
  const label = boardMarkLabel(unseen);
  const out = [];
  p.boards.forEach((b, i) => {
    const box = b?.box;
    if (bountyAt?.has?.(i) || !Array.isArray(box) || box.length < 6) return;
    out.push({ feet: [(box[0] + box[3]) / 2 - o[0], box[1] - o[1], (box[2] + box[5]) / 2 - o[2]], label });
  });
  return out;
}

export function townHomeRows({ buildings = [], mapId, regionIndex, houses = null, homeAt = null }) {
  if (!Number.isFinite(Number(mapId))) return [];
  const id = Number(mapId) >>> 0;
  const slot = houses?.[regionIndex];
  const bought = slot?.buildingKey > 0 && Number.isFinite(Number(slot.mapId)) && (Number(slot.mapId) >>> 0) === id ? slot.buildingKey : 0;
  const out = [];
  for (const b of buildings ?? []) {
    const key = b?.buildingKey;
    if (!(key > 0)) continue;
    const home = homeAt ? homeAt(id, key) : null;
    if (home) out.push({ buildingKey: key, own: home.own === true, label: homeDoorTitle(home) });
    else if (key === bought) out.push({ buildingKey: key, own: true, label: TOWN_HOUSE_LABEL });
  }
  return out;
}
