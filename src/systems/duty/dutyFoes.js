// @ts-check
// BUNNYFALL: a Duty Finder run's bosses stand in the dungeon's own enemy list (scenes/dungeonContext.js), so the room's
// seat runs them and every client sees the same fight, as an elite dungeon's enemies do (eliteDungeons/edFoes.js).
// In a hall (world/duty/dutyHall.js) each boss is added at its arena's spot; in the older classic row it took the place
// of the layout enemy nearest its block's centre. Its corpse is empty: each fighter's drops
// come from systems/duty/dutyHost.js. Card: tools/codex/cards/duty-finder.md.
import { registry } from '../../bestiary/registry.js';
import { dutyOf, dutyBossHealth } from '../../net/duty/dutyLaw.js';
import { isDutyRun } from '../../world/duty/dutyLocation.js';
import { RDB_SIDE } from '../../world/rdbLayout.js';
import { dutyHall } from '../../world/duty/dutyHall.js';

// A hall boss's LoadID: past any the hall's own markers take (world/duty/dutyHallModel.js numbers them from 1).
export const DUTY_BOSS_LOAD_ID = 0x7d0000;

/** The bosses of a run, by the layout index each stands at, in the order of the duty's list. Pure: every client
 *  gets the same answer from the same list. @param {any} dfLocation @param {any[]} list @param {any[]} blocks */
export function dutyBossSpots(dfLocation, list, blocks) {
  const duty = isDutyRun(dfLocation) ? dutyOf(dfLocation.duty.key) : null;
  if (!duty || !Array.isArray(list)) return [];
  const taken = new Set(), out = [];
  for (const b of duty.bosses) {
    const file = registry.bySlug(b.slug);
    if (!file || !registry.on(file)) continue;
    const blk = blocks?.[b.block];
    const cx = (blk?.x ?? b.block) * RDB_SIDE + RDB_SIDE / 2, cz = (blk?.z ?? 0) * RDB_SIDE + RDB_SIDE / 2;
    let best = -1, bestD = Infinity;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e || taken.has(i) || e.allied || e.reaction === 'passive') continue;
      // A foe of the boss's own block wins over any other; inside one block, the nearest the centre.
      const d = Math.hypot(e.x - cx, e.z - cz) + (e.blockIndex === b.block ? 0 : 1e6);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0) continue;
    taken.add(best);
    out.push({ at: best, slug: b.slug, id: file.id, level: file.body.level[1] });
  }
  return out;
}

/** A hall's bosses as layout entries: each at its arena's spot, in its arena's block. @param {any} dfLocation */
export function dutyHallFoes(dfLocation) {
  const hall = isDutyRun(dfLocation) && dfLocation.duty.hall ? dutyHall(dfLocation.duty.key) : null;
  if (!hall) return [];
  const out = [];
  hall.arenas.forEach((a, i) => {
    const file = registry.bySlug(a.slug);
    if (!file || !registry.on(file)) return;
    out.push({
      x: a.boss[0], y: a.boss[1] + 0.3, z: a.boss[2], mobileType: file.id, level: file.body.level[1], fixed: true, reaction: 'hostile',
      gender: 'unspecified', spawnDistanceType: 0, loadID: DUTY_BOSS_LOAD_ID + i, blockIndex: a.block, dutyBoss: file.slug, eliteFoe: false,
    });
  });
  return out;
}

/** Puts the run's bosses into the layout list (after the list is built, before any foe stands), at their files' level.
 *  @param {any} dfLocation @param {any[]} list */
export function dutyLayoutFoes(dfLocation, list) {
  if (isDutyRun(dfLocation) && dfLocation.duty.hall) { list.push(...dutyHallFoes(dfLocation)); return; }
  for (const s of dutyBossSpots(dfLocation, list, dfLocation?.dungeon?.blocks)) {
    list[s.at] = { ...list[s.at], mobileType: s.id, level: s.level, fixed: true, reaction: 'hostile', dutyBoss: s.slug, eliteFoe: false };
  }
}

/** A boss as it stands: its phase starts at 0, its health is the run's (the runner's copy only), its corpse is empty.
 *  @param {any} dfLocation @param {any} entity @param {any} e @param {{ puppet?: boolean }} [o] */
export function dutyFoeStood(dfLocation, entity, e, { puppet = false } = {}) {
  if (!entity || !e?.dutyBoss || !isDutyRun(dfLocation) || entity.dutyBoss) return;
  const file = registry.bySlug(e.dutyBoss);
  if (!file) return;
  entity.dutyBoss = file.slug;
  entity.kitBoss = file.slug;
  entity.kitPhase = 0;
  entity.items = [];
  if (!puppet) {
    entity.maxHealth = dutyBossHealth(file.body.health[1], dfLocation.duty.n);
    entity.health = entity.maxHealth;
  }
}
