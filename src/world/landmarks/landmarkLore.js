// @ts-check
// WORLD-04: a line about a landmark, said with its name when it is first reached. Built ones and the natural wonders
// describe what stands there, in the words of the landmarks spec (docs/superpowers/specs/2026-12-05-wild-lands-
// landmarks-design.md, "What stands there"); the named-only places (Orsinium, Scourg Barrow and the rest) keep
// their name alone until the owner writes their lines.
import { t } from '../../ui/textManager.js';

/** @type {Record<string, () => string>} */
const BY_ID = {
  sword: () => t('landmarks.lore.sword', 'A colossal stone sword stands driven into the sand, cracked with age, a ring of small shrines at its foot.'),
  leviathan: () => t('landmarks.lore.leviathan', 'The spine and ribs of something vast lie half sunk in the sand. You can walk into its skull.'),
  giants: () => t('landmarks.lore.giants', 'Standing stones shaped like hunched figures crowd the hillside, as if a band of giants had turned to stone.'),
  gates: () => t('landmarks.lore.gates', 'Two Orcish statues, tall as towers, flank the road through the pass.'),
  bridge: () => t('landmarks.lore.bridge', 'A broken bridge spans the valley, statues of kings on its piers. One span has fallen.'),
  crown: () => t('landmarks.lore.crown', 'A ruined fortress holds the hilltop, its walls shattered and its keep split. Ravens circle it by day.'),
  beacon: () => t('landmarks.lore.beacon', 'A tall lighthouse stands on the headland. Its flame burns at night and in storms, seen across the water.'),
  glass: () => t('landmarks.lore.glass', 'Jagged shards of black glass, some taller than a house, glint across the field.'),
  observatory: () => t('landmarks.lore.observatory', 'A ruined Redguard observatory: a broken dome, a great stone ring and sighting pillars.'),
  sails: () => t('landmarks.lore.sails', 'Old ship hulls lie stranded in a dry basin, tilted and broken, their masts like dead trees.'),
};
/** @type {Record<string, () => string>} */
const BY_KIND = {
  arch: () => t('landmarks.lore.arch', 'A stone arch, wide enough to ride through.'),
  splitPeak: () => t('landmarks.lore.splitPeak', 'A peak split in two from crown to foot.'),
  monolith: () => t('landmarks.lore.monolith', 'A lone pillar of stone rises where nothing else does.'),
  balancedRock: () => t('landmarks.lore.balancedRock', 'A great boulder rests on a narrow foot of rock.'),
  seaStacks: () => t('landmarks.lore.seaStacks', 'A ring of stone stacks rises from the water.'),
};

/** The line for a site, or null for a named-only place. @param {{ id: string, kind: string }} site */
export function landmarkLore(site) {
  return (BY_ID[site?.id] ?? BY_KIND[site?.kind])?.() ?? null;
}
