// @ts-check
import { territoriesRead, charterFound, charterInvite, charterAnswer, charterLeave } from '../net/accountClient.js';
import { territoryRadius, inTerritory, TERRITORY_YIELD_PCT } from '../net/territoryLaw.js';
import { charterRadius } from '../net/charterLaw.js';
import { HERALDRY_COLOURS } from '../net/heraldryLaw.js';

export const TERRITORY_REFRESH_MS = 5 * 60_000;
export const TERRITORY_RETRY_MS = 60_000;
const DEFAULT_COLOUR = '#8a8a8a';
const hexOf = (key) => HERALDRY_COLOURS.find((c) => c.key === key)?.hex ?? null;

/**
 * @param {{ io: () => any, townOf: (mapId: number) => ({ px: number, py: number, name?: string } | null | undefined),
 *   capitalOf?: (region: number) => ({ mapId: number, name: string } | null), myGuildId: () => (string | null),
 *   character?: () => (string | null), here: () => ({ x: number, y: number } | null), nowMs?: () => number }} deps
 */
export function createCompanyTerritory({ io, townOf, capitalOf = () => null, myGuildId, character = () => null, here, nowMs = Date.now }) {
  /** @type {any[]} */
  let rows = [];
  /** @type {any[]} */
  let charters = [];
  let nextAt = 0;
  /** @type {Promise<any>|null} */
  let asking = null;
  let version = 0;
  /** @type {{ today: number, max: number }|null} */
  let work = null;
  /** @type {any[]|null} */
  let placed = null;
  /** @type {any[]|null} */
  let placedCharters = null;

  function refresh(force = false) {
    const t = nowMs();
    if (asking) return asking;
    if (!force && t < nextAt) return Promise.resolve(null);
    const door = io?.();
    if (!door) { nextAt = t + TERRITORY_RETRY_MS; return Promise.resolve(null); }
    asking = territoriesRead(door).then((r) => {
      if (r?.ok && Array.isArray(r.data?.territories)) {
        rows = r.data.territories;
        // The service sends null for Charters it could not read; the last list stays.
        if (Array.isArray(r.data.charters)) charters = r.data.charters;
        work = r.data.work && Number.isFinite(r.data.work.today) && Number.isFinite(r.data.work.max) ? { today: r.data.work.today, max: r.data.work.max } : null;
        placed = null;
        placedCharters = null;
        version++;
        nextAt = nowMs() + TERRITORY_REFRESH_MS;
      } else nextAt = nowMs() + TERRITORY_RETRY_MS;
      return r;
    }, () => { nextAt = nowMs() + TERRITORY_RETRY_MS; return null; }).finally(() => { asking = null; });
    return asking;
  }

  function marks() {
    refresh();
    if (!placed) {
      placed = [];
      for (const t of rows) {
        const town = townOf(Number(t.mapId) >>> 0);
        if (!town || !Number.isFinite(town.px) || !Number.isFinite(town.py)) continue;
        placed.push({
          id: t.id, mapId: Number(t.mapId) >>> 0, tag: t.tag, name: t.name, x: town.px + 0.5, y: town.py + 0.5, r: territoryRadius(t.strength), strength: t.strength,
          weeks: Array.isArray(t.weeks) ? t.weeks.map((n) => Math.max(0, Number(n) || 0)) : null,
          fill: hexOf(t.field) ?? DEFAULT_COLOUR, ring: hexOf(t.border) ?? hexOf(t.field) ?? DEFAULT_COLOUR,
        });
      }
      placed.sort((a, b) => b.r - a.r);
    }
    const mineId = myGuildId?.() ?? null;
    return placed.map((m) => ({ ...m, mine: !!mineId && m.id === mineId }));
  }

  const companyOf = (id) => rows.find((t) => t.id === id) ?? null;

  function charterMarks() {
    refresh();
    if (!placedCharters) {
      placedCharters = [];
      for (const c of charters) {
        const town = townOf(Number(c.mapId) >>> 0);
        if (!town || !Number.isFinite(town.px) || !Number.isFinite(town.py)) continue;
        const members = (c.members ?? []).map((id) => companyOf(id) ?? { id, tag: '?', name: 'A Company', region: null, strength: 0 });
        const counted = members.filter((m) => m.region === c.region).map((m) => m.strength);
        placedCharters.push({
          mapId: c.mapId, region: c.region, name: c.name, town: town.name ?? '', x: town.px + 0.5, y: town.py + 0.5, r: charterRadius(counted),
          strength: counted.reduce((a, s) => a + (Number(s) || 0), 0),
          members: members.map((m) => ({ id: m.id, tag: m.tag, name: m.name, fill: hexOf(m.field) ?? DEFAULT_COLOUR })),
          invites: (c.invites ?? []).map((i) => ({ ...i, tag: companyOf(i.id)?.tag ?? '?', name: companyOf(i.id)?.name ?? 'A Company' })),
        });
      }
    }
    const mineId = myGuildId?.() ?? null;
    return placedCharters.map((c) => ({ ...c, mine: !!mineId && c.members.some((m) => m.id === mineId) }));
  }

  function mine() {
    const id = myGuildId?.() ?? null;
    return id ? marks().find((m) => m.id === id) ?? null : null;
  }
  const myCharter = () => charterMarks().find((c) => c.mine) ?? null;

  function inMine() {
    const t = mine(), c = myCharter();
    if (!t && !c) return false;
    const p = here?.();
    return !!p && (inTerritory(p.x, p.y, t) || inTerritory(p.x, p.y, c));
  }

  async function act(fn, body) {
    const door = io?.();
    const ch = character?.() ?? null;
    if (!door || !ch) return { ok: false, error: 'offline' };
    const r = await fn(door, { character: ch, ...body });
    if (r?.ok) await refresh(true);
    return r?.ok ? { ok: true, ...(r.data ?? {}) } : r;
  }

  return {
    refresh,
    marks,
    charterMarks,
    mine,
    myCharter,
    inMine,
    invitesToMe: () => { const id = myGuildId?.() ?? null; return id ? charterMarks().flatMap((c) => c.invites.filter((i) => i.id === id).map((i) => ({ mapId: c.mapId, name: c.name, town: c.town, by: i.by }))) : []; },
    foundingAt: () => {
      const t = rows.find((r) => r.id === (myGuildId?.() ?? null));
      if (!t || !Number.isSafeInteger(t.region)) return null;
      const cap = capitalOf(t.region);
      if (!cap) return null;
      return { mapId: cap.mapId >>> 0, name: cap.name, region: t.region, held: charters.some((c) => c.region === t.region) };
    },
    found: (name, at) => act(charterFound, { name, mapId: at.mapId, region: at.region }),
    invite: (tag) => act(charterInvite, { tag }),
    answer: (mapId, accept) => act(charterAnswer, { mapId, accept: accept === true }),
    leave: () => act(charterLeave, {}),
    loaded: () => version > 0,
    townName: (mapId) => townOf(Number(mapId) >>> 0)?.name ?? null,
    /** The account's gathering, crafting and farm work banked toward territory today, as the service counts it. */
    work: () => work,
    yieldMult: () => (inMine() ? 1 + TERRITORY_YIELD_PCT / 100 : 1),
    sig: () => `${version}|${myGuildId?.() ?? ''}`,
  };
}
