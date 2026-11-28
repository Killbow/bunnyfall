// @ts-check
import { raidActive, raidKey, raidTypeName } from '../worldEvents/raidingParties.js';
import { MAP_WIDTH, MAP_HEIGHT } from '../formats/woodsFile.js';
import { t } from './textManager.js';

const BAY = Object.freeze({ width: MAP_WIDTH, height: MAP_HEIGHT });

export const RAID_MARK_CSS = '#d8284b';
export const RAID_LEGEND_TEXT = 'Town under attack';
export const FESTIVAL_MARK_CSS = '#1fa6a0';
export const FESTIVAL_LEGEND_TEXT = 'Festival';
export const RAID_TIP_TITLE = 'Raiding Party';
export const TIP_LINES_MAX = 5;
export const TIP_TEXT_MAX = 80;
export const SEAT_TIP_TEXT_MAX = 160;
export const TOWN_TIP_LINES_MAX = 7;
export const RAID_HIT_PX = 16;

const clockText = (minute) => {
  const m = ((Math.floor(minute) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

export const raidPartyWord = (type) => { const w = raidTypeName(type); return w[0].toUpperCase() + w.slice(1); };

/**
 * @param {ReadonlyArray<any>|null|undefined} raids
 * @param {number} nowMinutes
 * @param {{regionName?: (r: number) => string, localTime?: ((minute: number) => string|null)|null, relay?: ((key: string) => any)|null}} [o]
 */
export function raidMapMarks(raids, nowMinutes, { regionName = () => '', localTime = null, relay = null } = {}) {
  const out = [];
  for (const r of raids ?? []) {
    if (!r || !raidActive(r, nowMinutes) || !Number.isInteger(r.px) || !Number.isInteger(r.py)) continue;
    const town = String(r.locationName ?? '') || t('raid.mark.townFallback', 'A town');
    const region = String(regionName(r.regionIndex) ?? '');
    const lines = [region ? `${town}, ${region}` : town, `${raidPartyWord(r.type)} attacking`];
    const led = typeof relay === 'function' ? relay(raidKey(r)) : null;
    const killed = Number.isInteger(led?.n) ? led.n : r.killed;
    const target = Number.isInteger(led?.tg) && led.tg > 0 ? led.tg : r.attackAmount;
    if (killed > 0 && target > 0) lines.push(`${Math.min(killed, target)} of ${target} driven off`);
    const local = typeof localTime === 'function' ? localTime(r.endMinute) : null;
    lines.push(local ? `Withdraws at ${local} your time` : `Withdraws at ${clockText(r.endMinute)}`);
    out.push({ key: raidKey(r), px: r.px, py: r.py, label: `${town} · under attack`, tip: { title: RAID_TIP_TITLE, lines } });
  }
  return out;
}

export function readTip(tip, { textMax = TIP_TEXT_MAX, linesMax = TIP_LINES_MAX } = {}) {
  if (!tip || typeof tip !== 'object') return null;
  const title = String(tip.title ?? '').slice(0, TIP_TEXT_MAX);
  if (!title) return null;
  const lines = (Array.isArray(tip.lines) ? tip.lines : []).slice(0, linesMax).map((l) => String(l ?? '').slice(0, textMax)).filter(Boolean);
  return Object.freeze({ title, lines: Object.freeze(lines) });
}

export const tipKey = (tip) => (tip ? `${tip.title}\n${tip.lines.join('\n')}` : '');

/**
 * @param {(() => any) | undefined} fn
 * @param {{width:number, height:number}} [size]
 */
export function readRaidMarks(fn, size = BAY) {
  let list = null;
  try { list = typeof fn === 'function' ? fn() : null; } catch { return []; }
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const m of list) {
    if (!m || typeof m !== 'object') continue;
    const { px, py } = m;
    if (!Number.isInteger(px) || !Number.isInteger(py) || px < 0 || py < 0 || px >= size.width || py >= size.height) continue;
    out.push(Object.freeze({ key: String(m.key ?? `${px},${py}`), px, py, x: px + 0.5, y: py + 0.5, label: String(m.label ?? '').slice(0, TIP_TEXT_MAX), tip: readTip(m.tip) }));
  }
  return out;
}

export const raidMarksKey = (marks) => marks.map((m) => `${m.key}@${m.px},${m.py}|${m.label}|${tipKey(m.tip)}`).join(';');

export function placeTip(x, y, w, h, vw, vh, gap = 16, edge = 8) {
  let left = x + gap, top = y + gap;
  if (left + w > vw - edge) left = x - gap - w;
  if (top + h > vh - edge) top = y - gap - h;
  return { left: Math.max(edge, Math.min(left, vw - edge - w)), top: Math.max(edge, Math.min(top, vh - edge - h)) };
}
