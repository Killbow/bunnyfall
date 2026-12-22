// @ts-check
// What a claimed kill gives (server-account/src/bestiary.js answers the spoils): `exclusive`, the boss's own item and
// trophy (its file's `rewards`, minted by its hook in bestiary/hooks/) and its ordinary spoils; `ordinary`, the spoils
// alone, rolled from its loot table at the player's level; `none`, nothing. The title is the account service's to grant
// (`boss_titles`). A boss's corpse is left empty (bossHost.js stand), so the claim is the one way to its spoils.
// Card: tools/codex/cards/bestiary-boss-rewards.md.
import { registry } from './registry.js';
import { generateItems } from '../items/loot.js';
import aldricSword from './hooks/aldricSword.js';
import shadowHunts from './hooks/shadowHunts.js';

/** Each reward hook by name: `item` mints the boss's item (told which boss and whose body, for a hook several bosses
 *  share), `trophies` its trophies by key.
 *  @type {Readonly<Record<string, { item: (rolls?: () => number, who?: { slug: string, gender: string }) => any, trophies: Readonly<Record<string, () => any>> }>>} */
export const BOSS_REWARD_HOOKS = Object.freeze({ aldricSword, shadowHunts });

/**
 * The items a claim answer gives, minted (nothing is added here).
 * @param {{ boss?: string, spoils?: string, item?: string, trophy?: string }} d the service's answer
 * @param {{ level: number, gender?: string|number, rolls?: () => number }} who
 */
export function bossSpoilItems(d, { level, gender = 0, rolls = Math.random }) {
  const f = typeof d?.boss === 'string' ? registry.bySlug(d.boss) : null;
  if (!f?.boss || (d.spoils !== 'exclusive' && d.spoils !== 'ordinary')) return [];
  const out = generateItems(f.drops.table, { level: Math.max(1, level | 0), gender }, rolls);
  if (d.spoils === 'exclusive') {
    const hook = BOSS_REWARD_HOOKS[f.boss.rewards.item];
    const item = hook?.item(rolls, { slug: f.slug, gender: gender === 'female' ? 'female' : 'male' });
    if (item) out.push(item);
    const trophy = hook?.trophies[f.boss.rewards.trophy];
    if (trophy) out.push(trophy());
  }
  return out;
}
