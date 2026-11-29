// @ts-check
import { isEnhanced } from './uiSkin.js';
import { getPref } from './uiPrefs.js';
import { timeLeftWords } from './questRail.js';
import { t } from './textManager.js';

export const MARKS_PREF = 'questMarks';
export const QUEST_MARK_CSS = '#c9962c';
export const QUEST_LEGEND_TEXT = 'Quest';
// Equals RAID_HIT_PX in eventMapMarks.js, the location marks' own reach.
export const QUEST_HIT_PX = 16;
export const QUEST_MARK_LIFT = 17;
// Over a raided town the diamond sits clear of the raid's blades and their hover reach.
export const QUEST_RAID_LIFT = 42;
export const QUEST_FOLLOWED_TEXT = 'Followed quest';
// This and QUEST_TIP_TEXT equal TIP_LINES_MAX and TIP_TEXT_MAX in eventMapMarks.js.
export const QUEST_TIP_LINES = 5;
export const QUEST_TIP_TEXT = 80;
export const QUEST_LABEL_MAX = 120;

function fitHead(head, tail, max, sep = ' - ') {
  const room = max - (tail ? tail.length + sep.length : 0);
  let h = String(head ?? '');
  if (h.length > room) {
    const cut = h.lastIndexOf(' ', Math.max(0, room - 1));
    h = `${h.slice(0, cut > room / 2 ? cut : Math.max(0, room - 1)).replace(/[\s,;:/-]+$/, '')}\u2026`;
  }
  return tail ? (h ? `${h}${sep}${tail}` : tail) : h;
}

export const marksOn = () => isEnhanced() && !!getPref(MARKS_PREF) && typeof document !== 'undefined';

/**
 * @param {ReadonlyArray<any>|null|undefined} views
 * @param {string|null} trackedId
 * @param {(find: any) => ({x:number, y:number}|null)} pixelOf
 */
export function questMapMarks(views, trackedId, pixelOf) {
  const byPixel = new Map();
  for (const v of views ?? []) {
    const find = v?.target?.find;
    if (!find) continue;
    let p = null;
    try { p = pixelOf(find); } catch { p = null; }
    if (!p || !Number.isInteger(p.x) || !Number.isInteger(p.y)) continue;
    const key = `${p.x},${p.y}`;
    const tracked = v.id != null && v.id === trackedId;
    const at = byPixel.get(key) ?? { px: p.x, py: p.y, town: v.words?.town || find.locationName, quests: [], tracked: false };
    at.quests.push({ title: String(v.title ?? ''), clockSeconds: v.clockSeconds, tracked, building: v.target?.buildingName ?? null, where: v.words?.where || find.locationName });
    at.tracked = at.tracked || tracked;
    byPixel.set(key, at);
  }
  const left = (q) => (Number.isFinite(q.clockSeconds) ? timeLeftWords(q.clockSeconds) : '');
  return [...byPixel.values()].map((m) => {
    const quests = [...m.quests].sort((a, b) => Number(b.tracked) - Number(a.tracked));
    const titles = quests.map((q) => q.title).filter(Boolean);
    const one = quests.length === 1;
    const place = one ? quests[0].where : m.town;
    const lineOf = (q) => fitHead(q.building ? `${q.title} (${q.building})` : q.title, left(q), QUEST_TIP_TEXT);
    const room = QUEST_TIP_LINES - 1;
    const listed = quests.length <= room ? quests : quests.slice(0, room - 1);
    const more = quests.length - listed.length;
    return {
      key: `quest:${m.px},${m.py}`,
      px: m.px,
      py: m.py,
      tracked: m.tracked,
      label: titles.length ? fitHead(titles.join(' / '), place, QUEST_LABEL_MAX) : place,
      tip: one
        ? { title: fitHead(titles[0] || QUEST_LEGEND_TEXT, '', QUEST_TIP_TEXT), lines: [fitHead(place, '', QUEST_TIP_TEXT), left(quests[0])].filter(Boolean) }
        : { title: t('quest.mark.many', '{n, plural, one {# quest} other {# quests}}', { n: quests.length }), lines: [fitHead(place, '', QUEST_TIP_TEXT), ...listed.map(lineOf), ...(more ? [t('quest.mark.more', '+{n} more', { n: more })] : [])] },
      quests: quests.map((q) => ({ title: q.title, left: left(q) })),
    };
  });
}

/**
 * @param {(() => any) | undefined} fn
 * @param {{width:number, height:number}} size
 */
export function readQuestMarks(fn, size) {
  let list = null;
  try { list = typeof fn === 'function' ? fn() : null; } catch { return []; }
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const m of list) {
    if (!m || typeof m !== 'object') continue;
    const { px, py } = m;
    if (!Number.isInteger(px) || !Number.isInteger(py) || px < 0 || py < 0 || px >= size.width || py >= size.height) continue;
    const quests = (Array.isArray(m.quests) ? m.quests : []).slice(0, 12).map((q) => ({ title: String(q?.title ?? '').slice(0, QUEST_TIP_TEXT), left: String(q?.left ?? '').slice(0, 40) }));
    out.push({ key: String(m.key ?? `quest:${px},${py}`), px, py, x: px + 0.5, y: py + 0.5, tracked: !!m.tracked, label: String(m.label ?? '').slice(0, QUEST_LABEL_MAX), tip: m.tip ?? null, quests, lift: QUEST_MARK_LIFT });
  }
  return out;
}

export const questMarksKey = (marks) => marks.map((m) => `${m.key}@${m.px},${m.py}|${m.tracked ? 1 : 0}|${m.label}`).join(';');
