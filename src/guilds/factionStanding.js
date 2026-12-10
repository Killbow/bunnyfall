// @ts-check
import { FACTION_TYPES } from '../formats/factionFile.js';
import { getReputation } from './factionRep.js';
import { DIVINES, getDivine, getDivineLocalized, isDivine, ORDERS } from './guildVariants.js';
import { GUILDS } from './guilds.js';
import { affiliations } from './affiliations.js';
import { RANDOM_RULER } from '../talk/npcSession.js';

/** @typedef {{ id: string, title: string, ids?: readonly number[], type?: number }} StandingGroup */
/** @type {readonly StandingGroup[]} */
export const ORG_STANDING_GROUPS = Object.freeze([
  Object.freeze({ id: 'guilds', title: 'Guilds', ids: Object.freeze(Object.values(GUILDS).map((g) => g.factionId)) }),
  Object.freeze({ id: 'temples', title: 'Temples', ids: Object.freeze(Object.values(DIVINES)) }),
  Object.freeze({ id: 'orders', title: 'Knightly orders', ids: Object.freeze(Object.values(ORDERS)) }),
  Object.freeze({ id: 'kingdoms', title: 'Kingdoms', type: FACTION_TYPES.Province }),
  Object.freeze({ id: 'covens', title: 'Witches\' covens', type: FACTION_TYPES.WitchesCoven }),
  Object.freeze({ id: 'clans', title: 'Vampire clans', type: FACTION_TYPES.VampireClan }),
  Object.freeze({ id: 'daedra', title: 'Daedric Princes', type: FACTION_TYPES.Daedra }),
]);

/** @param {any} entity */
export function standingGroups(entity) {
  const store = entity?.factionRep;
  const dict = store?.dict;
  if (!dict) return [];
  const member = new Set(affiliations(entity).map((a) => a.factionId));
  const out = [];
  for (const g of ORG_STANDING_GROUPS) {
    const ids = g.ids
      ? [...g.ids]
      : [...dict.values()].filter((f) => f.type === g.type && f.id !== RANDOM_RULER).sort((a, b) => String(a.name).localeCompare(String(b.name))).map((f) => f.id);
    const rows = [];
    for (const id of ids) {
      const f = dict.get(id);
      if (!f || member.has(id)) continue;
      // FACTION.TXT names Zenithar's temple "Zen"; a temple row shows its god's full name.
      const divine = isDivine(id) ? getDivine(dict, id) : null;
      rows.push({ factionId: id, name: divine ? getDivineLocalized(divine) : String(f.name ?? id), rep: getReputation(store, id) });
    }
    if (rows.length) out.push({ id: g.id, title: g.title, rows });
  }
  return out;
}
