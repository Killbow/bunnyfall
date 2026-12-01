// @ts-check
// Dungeon Traps' seam with a dungeon: the host's values in, createDungeonTraps' doors out. Kept here so
// scenes/dungeonContext.js gives one call and four lines (the frame, the targets, the press and the name).
import { createDungeonTraps } from './dungeonTraps.js';
import { modSetting } from '../../mods/modSettings.js';
import { LOCATION_TYPES } from '../../formats/mapsFile.js';
import { savingThrow, careerTolerance, EFFECT_FLAGS, ELEMENTS } from '../../magic/spellcast.js';
import { startPoison } from '../../afflictions/poisons.js';
import { registerPlayerHold } from '../../characters/playerEntity.js';
import { liveStat } from '../../characters/statMods.js';
import { skillValue, tallySkill } from '../../characters/skills.js';

const VENDOR = 'dungeon-traps';

export function trapSettings() {
  return {
    enabled: !!modSetting(VENDOR, 'Enabled'),
    density: Number(modSetting(VENDOR, 'Density')) || 0,
    damage: Number(modSetting(VENDOR, 'Damage')) || 100,
    hidden: !!modSetting(VENDOR, 'HiddenTraps'),
  };
}

/** No traps in a city's castle, the made levels (the Burning Court, the Arena's floor, the Shattered Hour, a
 *  Super dungeon, the sky-ketch) or the Ocean Holes abyss: their floors are the levels' own designs. */
export function trapsBelongHere(location, { made = false } = {}) {
  if (made || !location) return false;
  const mt = location.mapTableData ?? {};
  if (mt.locationType === LOCATION_TYPES.TownCity) return false;
  if ((Number(mt.mapId) >>> 0) >= 0x60000000) return false;
  return true;
}

/**
 * @param {{
 *   renderer: any, audio?: any, collider: () => any, dynamicDraws: any[], fx?: any, blocks: any[], location: any, made?: boolean,
 *   entity: any, level: () => number, hurt: (n: number) => void, say: (line: string) => void, minute: () => number,
 *   spells: () => (Map<number, any> | null | undefined), castOnPlayer: (spell: any) => void, teleport?: (feet: number[]) => void,
 *   foes?: () => any[], waterAt?: (x: number, z: number) => (number | null),
 * }} h
 */
export function createDungeonTrapsHost(h) {
  const here = trapsBelongHere(h.location, { made: h.made });
  const entity = h.entity;
  const spellNamed = (names) => {
    const list = [...(h.spells?.()?.values?.() ?? [])];
    for (const n of names) {
      const s = list.find((x) => String(x?.name ?? '').trim().toLowerCase() === n.toLowerCase());
      if (s) return s;
    }
    return null;
  };
  return createDungeonTraps({
    renderer: h.renderer, audio: h.audio, collider: h.collider, dynamicDraws: h.dynamicDraws, fx: h.fx, blocks: h.blocks,
    seed: Number(h.location?.mapTableData?.mapId) >>> 0,
    waterAt: h.waterAt,
    settings: () => (here ? trapSettings() : { enabled: false, density: 0, damage: 100, hidden: true }),
    level: h.level,
    luck: () => liveStat(entity, 'luck'),
    skill: (id) => skillValue(entity, id),
    tally: (id) => tallySkill(entity, id, 1),
    hurt: h.hurt,
    say: h.say,
    // DFU's poisoning without the classic quirk that spares a level-1 character (the mod's Trap.Poison): immunity,
    // then a saving throw against poison, then the poison.
    poison: (type) => {
      if (careerTolerance(entity.career ?? {}, EFFECT_FLAGS.Poison) === 'Immune') return false;
      if (savingThrow(ELEMENTS.DiseaseOrPoison, EFFECT_FLAGS.Poison, entity, 0) === 0) return false;
      return !!startPoison(entity, type, h.minute());
    },
    firePercent: () => savingThrow(ELEMENTS.Fire, EFFECT_FLAGS.Fire, entity, 0),
    cast: (names) => {
      const spell = spellNamed(names);
      if (!spell) return false;
      h.castOnPlayer(spell);
      return true;
    },
    teleport: h.teleport,
    foes: h.foes,
    hold: (fn) => registerPlayerHold('dungeonTraps', fn),
  });
}
