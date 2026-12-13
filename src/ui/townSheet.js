// @ts-check
import { hallTypeOf } from '../guilds/bunnyGuilds.js';
import { boundarySegments, linkSegments, fitView, toPaper, viewCentredOn, SCALE_MAX, NAME_FACE } from './inkMap.js';
import {
  townBytes, townChains, quarterChains, quarterOfType, isBuilt, QUARTERS, sheetY,
  paintTownStatic, paintTownOverlay, BLOCK_PX, TOWN_MARK_HALF, QUARTER_INK, TOWN_PEN, TOWN_TRACK_INK, TOWN_FIND_INK,
} from './inkTown.js';
import { townFindRows, townFind, townFindNote } from './townFind.js';
import { t } from './textManager.js';
import { nameplateAnchor, resolveNameplates, WORLD_PER_PX, STAR_PLATE } from './nameplateLayout.js';
import { readPartyBodies, PARTY_MARK_CSS } from './partyMapMarks.js';
import { readTownBoards, readTownHomes, TOWN_MARK_REACH } from './townMapMarks.js';

export { FIT_MARGIN } from './inkMap.js';

export const NAME_SIZE = 13;
export const NAME_SIZE_MIN = 9;
export const NAME_SIZE_MAX = 20;
export const NAME_WEIGHT = Object.freeze({ temple: 1.12, tavern: 1.12, shop: 1, house: 1 });
export const QUEST_WEIGHT = 1.2;
export const NAME_ZOOM_MIN = 0.55;
export const FIND_ME_BLOCKS = 2;

const EMPTY_SIZE = Object.freeze({ width: 1, height: 1 });

/**
 * @typedef {{buildingKey?: number, blockX?: number, blockY?: number, position?: number[],
 *            name?: string, isResidence?: boolean, questName?: string, questMarked?: boolean,
 *            buildingType?: number}} Summary
 * @typedef {{buildingKey?: number, displayName?: string, customUserDisplayName?: string,
 *            isOverrideName?: boolean}} Discovered
 */
const PARTY_REACH = 12;

export function createTownSheet(deps = {}) {
  let field = null;
  let plan = null;
  let plates = null;
  let lastView = null;
  let lastPaper = 0;
  let paintedHomes = null;

  function ensureField() {
    if (field) return field;
    field = townBytes(deps.gridW ?? 0, deps.gridH ?? 0, deps.blocks ?? []);
    plan = {
      chains: townChains(field, { segments: boundarySegments, link: linkSegments, pick: isBuilt }),
      quarters: quarterChains(field, { segments: boundarySegments, link: linkSegments }),
    };
    return field;
  }

  function discoveredBy() {
    const m = new Map();
    for (const d of deps.discovered?.() ?? []) if (d?.buildingKey != null) m.set(d.buildingKey, d);
    return m;
  }

  function named() {
    const found = discoveredBy();
    const reveal = !!deps.revealAll?.();
    const out = [];
    for (const b of deps.buildings?.() ?? []) {
      const rec = found.get(b.buildingKey);
      let text = '';
      let quest = false;
      if (rec) {
        if (!b.isResidence || rec.isOverrideName) {
          text = rec.customUserDisplayName || rec.displayName || b.name || '';
          quest = !!b.questMarked;
        } else if (b.questName) {
          text = b.questName;
          quest = true;
        }
      } else if (reveal) {
        text = b.name || '';
      }
      if (!text) continue;
      const [ax, ay] = nameplateAnchor(b.blockX ?? 0, b.blockY ?? 0, b.position ?? [0, 0, 0]);
      const sy = sheetY(ensureField().h, ay);
      out.push({ text, quest, x: ax, y: sy, key: b.buildingKey, local: [ax * WORLD_PER_PX, ay * WORLD_PER_PX], quarter: quarterOfType(hallTypeOf(b)) });
    }
    for (const bl of deps.blocks ?? []) {
      for (const lm of [bl?.landmark, ...(bl?.places ?? [])]) {
        if (!lm?.name) continue;
        const [ax, ay] = nameplateAnchor(bl.x ?? 0, bl.y ?? 0, lm.position ?? [0, 0, 0]);
        out.push({ text: lm.name, quest: false, x: ax, y: sheetY(ensureField().h, ay), key: null, local: [ax * WORLD_PER_PX, ay * WORLD_PER_PX], quarter: quarterOfType(lm.buildingType) });
      }
    }
    return out;
  }

  function playerOnSheet() {
    const p = deps.player?.() ?? null;
    if (!p) return null;
    return { ...p, y: sheetY(ensureField().h, p.y) };
  }

  function partyOnSheet() {
    const h = ensureField().h;
    return readPartyBodies(deps.party).map((m) => ({
      x: m.feet[0] / WORLD_PER_PX, y: sheetY(h, m.feet[2] / WORLD_PER_PX), yaw: m.yaw, name: m.name,
    }));
  }

  // TOWN-GO: the picked building's door ring and street route, town-local points turned onto the sheet.
  function trackOnSheet() {
    const tr = deps.track?.() ?? null;
    if (!tr) return null;
    const h = ensureField().h;
    const on = (p) => [p[0] / WORLD_PER_PX, sheetY(h, p[1] / WORLD_PER_PX)];
    return { ring: tr.door ? on(tr.door) : null, route: (tr.route ?? []).map(on) };
  }
  let paintedTrack = null;

  // TOWN-FIND: the places matching the find box, ringed on the plan, and the one picked from its list.
  let finds = [];
  let picked = null;
  let findVersion = 0, paintedFind = -1;

  function findRows() {
    const h = ensureField().h;
    const buildings = (deps.buildings?.() ?? []).map((b) => {
      const [ax, ay] = nameplateAnchor(b.blockX ?? 0, b.blockY ?? 0, b.position ?? [0, 0, 0]);
      return { buildingKey: b.buildingKey, buildingType: hallTypeOf(b), isResidence: !!b.isResidence,
        x: ax, y: sheetY(h, ay), local: [ax * WORLD_PER_PX, ay * WORLD_PER_PX] };
    });
    return townFindRows(named(), buildings);
  }

  /** The find box: rows for the held map's result list, nearest first. Picking one centres it and offers the walk. */
  function search(query) {
    const me = playerOnSheet();
    finds = townFind(findRows(), query, me);
    findVersion++;
    return finds.map((r) => ({
      name: r.text,
      regionName: townFindNote(r, r.far == null ? null : r.far * WORLD_PER_PX),
      pt: [r.x, r.y],
      pick: (at) => {
        picked = r;
        findVersion++;
        deps.pickBuilding?.({ key: r.key > 0 ? r.key : null, name: r.known ? r.text : t('town.find.the', 'the {0}').replace('{0}', r.text.toLowerCase()), local: r.local }, at);
      },
    }));
  }

  function findsOnSheet() {
    if (!finds.length && !picked) return null;
    return { at: finds.map((r) => [r.x, r.y]), picked: picked ? [picked.x, picked.y] : null };
  }

  function plateAt(px, py) {
    for (const p of plates?.rows ?? []) {
      if (Math.abs(p.x - px) <= p.size * p.text.length * 0.3 && Math.abs(p.y - py) <= p.size) return p;
    }
    return null;
  }

  function boardsOnSheet() {
    const h = ensureField().h;
    return readTownBoards(deps.boards).map((b) => ({ x: b.feet[0] / WORLD_PER_PX, y: sheetY(h, b.feet[2] / WORLD_PER_PX), label: b.label }));
  }

  function homesOnSheet() {
    const rows = readTownHomes(deps.homes);
    if (!rows.length) return [];
    const at = new Map();
    for (const b of deps.buildings?.() ?? []) if (b?.buildingKey != null) at.set(b.buildingKey, b);
    const h = ensureField().h;
    const out = [];
    for (const r of rows) {
      const b = at.get(r.buildingKey);
      if (!b) continue;
      const [x, y] = nameplateAnchor(b.blockX ?? 0, b.blockY ?? 0, b.position ?? [0, 0, 0]);
      out.push({ x, y: sheetY(h, y), own: r.own, label: r.label });
    }
    return out;
  }

  function questMarks() {
    const found = discoveredBy();
    const named = new Set((deps.questBuildings?.() ?? []).map((q) => q?.buildingKey).filter((k) => k > 0));
    const out = [];
    for (const b of deps.buildings?.() ?? []) {
      if (!named.has(b?.buildingKey) && (!(b?.questName || b?.questMarked) || !found.has(b.buildingKey))) continue;
      const [x, y] = nameplateAnchor(b.blockX ?? 0, b.blockY ?? 0, b.position ?? [0, 0, 0]);
      out.push({ x, y: sheetY(ensureField().h, y) });
    }
    return out;
  }

  function nameSize(view, n = null) {
    const weight = n?.quest ? QUEST_WEIGHT : (NAME_WEIGHT[n?.quarter ?? ''] ?? 1);
    const base = Math.max(NAME_SIZE_MIN, Math.min(NAME_SIZE_MAX, NAME_SIZE * Math.sqrt(view.scale)));
    // The weight applies after the clamp, so a landmark stays proud of the shops beside it at every zoom.
    return base * weight;
  }

  function ensurePlates(view, paperW, paperH, measure, reserveTop = 0, hands = null) {
    const marked = new Set(readTownHomes(deps.homes).map((r) => r.buildingKey));
    // The marked buildings are in the key, because a home glyph moves the name of its building.
    const key = [Math.round(view.ox), Math.round(view.oy), Math.round(view.scale * 100),
      Math.round(paperW), Math.round(paperH), Math.round(reserveTop), hands?.length ?? 0, [...marked].join(',')].join('|');
    if (plates?.key === key) return plates.rows;
    const rows = [];
    if (view.scale >= NAME_ZOOM_MIN) {
      const raw = named().map((n) => {
        const [x, y] = toPaper(view, n.x, n.y);
        const size = nameSize(view, n);
        const w = measure ? measure(n.text, size) : n.text.length * size * 0.52;
        const h = size * 1.15;
        if (marked.has(n.key)) return { ...n, size, px: x, py: y + TOWN_MARK_HALF + 1 + h / 2, foot: y + TOWN_MARK_HALF, marked: true, w, h };
        return { ...n, size, px: x, py: y, w, h };
        }).filter((n) => n.px > -n.w && n.px < paperW + n.w
          && n.py - n.h / 2 > reserveTop && n.py < paperH + n.h
          && !(hands ?? []).some((r) => n.px + n.w / 2 > r.x0 && n.px - n.w / 2 < r.x1
            && n.py + n.h / 2 > r.y0 && n.py - n.h / 2 < r.y1));
      const solved = resolveNameplates(raw.map((n) => ({ x: n.px - n.w / 2, y: n.py - n.h / 2, w: n.w, h: n.h })));
      raw.forEach((n, i) => {
        const s = solved[i];
        if (!s) return;
        // A plate the solver gave up on shows DFU's star and keeps its name for the pointer.
        rows.push({
          text: s.replaced ? STAR_PLATE : n.text, name: n.text, key: n.key, local: n.local, quest: n.quest, quarter: n.quarter, size: n.size,
          x: n.px, y: n.py + (s.offY ?? 0), anchorY: n.marked ? n.foot : n.py,
          ...(n.marked ? { marked: true } : {}),
        });
      });
    }
    plates = { key, rows };
    return rows;
  }

  return {
    id: 'town',

    size() {
      const f = ensureField();
      if (!f || f.w <= 1) return EMPTY_SIZE;
      return { width: f.w, height: f.h };
    },

    ensure() {
      ensureField();
      return plan?.chains?.length ? plan : null;
    },

    staticKey() {
      const f = ensureField();
      const q = QUARTERS.map((n) => plan?.quarters?.[n]?.length ?? 0).join(',');
      return `${f.w}x${f.h}|${plan?.chains?.length ?? 0}|${q}`;
    },

    paintStatic(ctx, env) {
      paintTownStatic(ctx, env.model ?? plan, env.view, {
        paperW: env.paperW, paperH: env.paperH, dpr: env.dpr,
      });
      lastView = env.view;
      lastPaper = env.paperW;
    },

    paintOverlay(ctx, env) {
      lastView = env.view;
      lastPaper = env.paperW;
      paintTownOverlay(ctx, env.view, {
        paperW: env.paperW, paperH: env.paperH, dpr: env.dpr, pulse: env.pulse,
        quests: questMarks(),
        plates: ensurePlates(env.view, env.paperW, env.paperH,
          ctx?.measureText ? (t, s) => { ctx.font = `${Math.round(s)}px ${NAME_FACE}`; return ctx.measureText(t).width; } : null,
          env.reserveTop ?? 0, env.reserveHands ?? null),
        player: playerOnSheet(),
        party: partyOnSheet(),
        partyFill: PARTY_MARK_CSS,
        homes: homesOnSheet(),
        boards: boardsOnSheet(),
        track: trackOnSheet(),
        finds: findsOnSheet(),
      });
      paintedHomes = deps.homesVersion?.() ?? null;
      paintedTrack = deps.trackVersion?.() ?? null;
      paintedFind = findVersion;
    },

    search,

    /** Forgets the matches (the box was emptied or the map left); the picked place keeps its ring. */
    clearFinds(all = false) {
      finds = [];
      if (all) picked = null;
      findVersion++;
    },

    /** The legend under the plan: the colours of the quarters and of the marks. */
    legend() {
      return [
        { css: QUARTER_INK.temple, text: t('town.legend.temples', 'Temples') },
        { css: QUARTER_INK.shop, text: t('town.legend.shops', 'Shops') },
        { css: QUARTER_INK.tavern, text: t('town.legend.taverns', 'Taverns') },
        { css: QUARTER_INK.house, text: t('town.legend.houses', 'Houses') },
        { css: TOWN_PEN.caret, text: t('town.legend.you', 'You') },
        { css: TOWN_PEN.quest, ring: true, text: t('town.legend.quest', 'Quest') },
        { css: TOWN_TRACK_INK, ring: true, text: t('town.legend.tracked', 'Tracked') },
        { css: TOWN_FIND_INK, ring: true, text: t('town.legend.found', 'Found') },
      ];
    },

    /**
     * A press on a name offers to track the place or walk there (TOWN-GO); `cx, cy` are client pixels. A building
     * carries its key (its door is found from it); a landmark only its town-local point.
     */
    pickAt(px, py, cx = null, cy = null) {
      const p = plateAt(px, py);
      if (!p?.local) return;
      deps.pickBuilding?.({ key: p.key > 0 ? p.key : null, name: p.name ?? p.text, local: p.local }, cx != null && cy != null ? { x: cx, y: cy } : null);
    },

    hoverLabel(px, py) {
      if (lastView) {
        for (const m of partyOnSheet()) {
          const [x, y] = toPaper(lastView, m.x, m.y);
          if ((x - px) ** 2 + (y - py) ** 2 <= PARTY_REACH * PARTY_REACH) return { label: m.name, cursor: '' };
        }
        for (const m of [...boardsOnSheet(), ...homesOnSheet()]) {
          const [x, y] = toPaper(lastView, m.x, m.y);
          if ((x - px) ** 2 + (y - py) ** 2 <= TOWN_MARK_REACH * TOWN_MARK_REACH) return { label: m.label, cursor: '' };
        }
        const p = plateAt(px, py);
        if (p) return { label: p.name ?? p.text, cursor: 'pointer' };
      }
      return { label: deps.title ?? '', cursor: '' };
    },

    breathes() {
      return readPartyBodies(deps.party).length > 0 || (!!deps.homesVersion && deps.homesVersion() !== paintedHomes)
        || (!!deps.trackVersion && deps.trackVersion() !== paintedTrack) || findVersion !== paintedFind;
    },

    mark() { },
    key() { return false; },
    tick() { },
    mount() { },
    unmount() { },
    context() { return false; },

    homeView(limits) {
      return fitView(limits, playerOnSheet());
    },

    me: playerOnSheet,

    /**
     * @param {{paperW:number, paperH:number}} limits
     * @param {{scale:number}|null} [view]
     */
    findMe(limits, view = null) {
      const me = playerOnSheet();
      if (!me) return null;
      const street = Math.min(limits.paperW, limits.paperH) / (FIND_ME_BLOCKS * BLOCK_PX);
      return viewCentredOn(me.x, me.y, Math.min(SCALE_MAX, Math.max(street, view?.scale ?? 0)), limits);
    },

    get field() { return ensureField(); },
    get plan() { ensureField(); return plan; },
    names: named,
    quests: questMarks,
    party: partyOnSheet,
    boards: boardsOnSheet,
    homes: homesOnSheet,
    platesAt: (view, paperW, paperH, measure, reserveTop = 0, hands = null) => ensurePlates(view, paperW, paperH, measure, reserveTop, hands),
    get paperW() { return lastPaper; },
    get blockPx() { return BLOCK_PX; },
  };
}
