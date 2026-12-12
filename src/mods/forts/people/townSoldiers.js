// @ts-check
// BUNNYFALL: Forts of Daggerfall phase 3, soldiers of the region on the streets of cities (TownSoldiers.cs), behind its own
// setting `fortsofdaggerfall / TownSoldiers` (off: it walks into cities, which are being reworked). The street part only:
// 3..10 soldiers by the city's size (StreetCount), fixed per city and day, walking short legs between open street
// points; calm until one is struck, then the ones within ALERT_RADIUS turn on the player. Not in Orsinium, not in a
// fort's own town. Palace watches, guild-hall soldiers and Marshals are left for a later phase.
// They are not saved and not shared: each player sees the watch of their own town (the mod's LoadID 0).
import { LOCATION_TYPES, REGION_NAMES } from '../../../formats/mapsFile.js';
import { soldierForRegion, fortRng, fortMix } from './fortKinds.js';
import { ALERT_RADIUS } from './fortPeopleLaw.js';
import { fortSiteOfMapId } from '../fortSites.js';

/** TownSoldiers.StreetCount: 2 + blocks / 6, within 3..10. */
export const streetCount = (/** @type {number} */ blocks) => Math.max(3, Math.min(10, 2 + Math.floor(blocks / 6)));
/** Whether a place gets street soldiers: a city (TownCity), not Orsinium, not a fort's own town. */
export function streetEligible(/** @type {any} */ loc) {
  const t = loc?.mapTableData?.locationType;
  return t === LOCATION_TYPES.TownCity && !/^Orsinium/i.test(String(loc?.name ?? '')) && !fortSiteOfMapId((loc?.mapTableData?.mapId ?? 0) >>> 0);
}

/**
 * @param {{
 *   on: () => boolean, ready: () => boolean, feet: () => number[], town: () => ({ px: number, py: number, loc: any }) | null,
 *   street: (near: number[], r: number) => number[] | null, day: () => number,
 *   foes: { list: () => any[], spawn: (type: number, feet: number[], o: any) => Promise<any>, remove: (f: any) => void },
 * }} d
 */
export function createTownSoldiers(d) {
  let here = '', pending = false, serial = 0, acc = 0, alarmed = false;
  /** @type {any[]} */
  let street = [];
  const clear = () => { serial++; for (const f of street) if (!f.dead) d.foes.remove(f); street = []; here = ''; alarmed = false; };

  function man(/** @type {{ px: number, py: number, loc: any }} */ t) {
    const loc = t.loc, ex = loc.exterior?.exteriorData ?? {};
    const blocks = Math.max(1, (ex.width ?? 1) * (ex.height ?? 1));
    const region = REGION_NAMES[loc.regionIndex ?? -1] ?? loc.regionName ?? '';
    const kind = soldierForRegion(region, false);
    const rng = fortRng(fortMix('town-soldiers', ((loc.mapTableData?.mapId ?? 0) >>> 0) ^ Math.imul(d.day(), 2654435761)));
    const n = streetCount(blocks), feet = d.feet(), token = serial;
    pending = true;
    Promise.allSettled(Array.from({ length: n }, async (_, i) => {
      const a = rng() * Math.PI * 2, r = 12 + rng() * 40;
      const at = d.street([feet[0] + Math.sin(a) * r, feet[1], feet[2] + Math.cos(a) * r], 8);
      if (!at) return;
      const f = await d.foes.spawn(kind, at, { yaw: a, transient: true, managed: true, eliteFoe: false, champion: null });
      if (!f) return;
      if (token !== serial) { d.foes.remove(f); return; }
      f.ai.isHostile = false; f.fortCalm = true; f.townSoldier = i;
      f.townLeg = { at, next: 0 };
      f.ai.follow = { feet: () => f.townLeg.at, stop: 0.8, leash: 14 };
      street.push(f);
    })).finally(() => { pending = false; });
  }

  return {
    exteriorSim(/** @type {number} */ now, /** @type {number} */ dt) {
      if (!d.on()) { if (street.length || here) clear(); return; }
      if (!d.ready()) return;
      acc += dt;
      if (acc < 0.5) return;
      acc = 0;
      const t = d.town(), key = t && streetEligible(t.loc) ? `${t.px},${t.py}` : '';
      if (key !== here) { clear(); here = key; if (key && t) man(t); return; }
      if (!key || pending) return;
      street = street.filter((f) => !f.dead && d.foes.list().includes(f));
      const secs = now / 1000;
      const hurt = street.find((f) => f.fortCalm && (f.entity?.health ?? 0) < (f.entity?.maxHealth ?? 0));
      if (hurt && !alarmed) {
        alarmed = true;
        for (const f of street) if (Math.hypot(f.ai.feet[0] - hurt.ai.feet[0], f.ai.feet[2] - hurt.ai.feet[2]) <= ALERT_RADIUS) { f.fortCalm = false; f.ai.isHostile = true; f.ai.makeHostileToPlayer?.(undefined, d.feet()); }
      }
      for (const f of street) {
        if (f.fortCalm && f.ai.isHostile) { f.ai.isHostile = false; f.ai.target = null; f.ai.predictedTargetPos = null; f.ai.lastKnownTargetPos = null; }
        if (f.ai.target || secs < f.townLeg.next || Math.hypot(f.townLeg.at[0] - f.ai.feet[0], f.townLeg.at[2] - f.ai.feet[2]) > 1.5) continue;
        const next = d.street(f.ai.feet, 10);   // TownSoldiers.cs Roam: a street point within ten metres
        if (next) f.townLeg = { at: next, next: secs + 4 + Math.random() * 8 };
      }
    },
    soldiers: () => [...street],
    reset: clear,
    dispose: clear,
  };
}
