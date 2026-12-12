// @ts-check
// BUNNYFALL (2026-12-12, mine traits): what the page says about a mine's traits (src/net/mine/mineTraits.js) - at its
// entrance when the mine's reset is known, and on arrival inside.
import { t } from '../../ui/textManager.js';

/** @type {Readonly<Record<string, { name: () => string, line: () => string }>>} */
export const MINE_TRAIT_TEXT = Object.freeze({
  motherlode: { name: () => t('mine.trait.motherlode', 'Motherlode'), line: () => t('mine.trait.motherlodeLine', 'A rich seam runs through the deepest workings.') },
  brittle: { name: () => t('mine.trait.brittle', 'Brittle'), line: () => t('mine.trait.brittleLine', 'The rock crumbles fast and planks hold less, but the ore comes thick.') },
  echoing: { name: () => t('mine.trait.echoing', 'Echoing'), line: () => t('mine.trait.echoingLine', 'Every sound carries and draws bigger crowds, but you hear them coming, and the ore is good.') },
  infested: { name: () => t('mine.trait.infested', 'Infested'), line: () => t('mine.trait.infestedLine', 'Vermin swarm every tunnel. A lit lamp keeps a chamber clear of them.') },
  haunted: { name: () => t('mine.trait.haunted', 'Haunted'), line: () => t('mine.trait.hauntedLine', 'The dead walk here, but never into lamplight. The ore is good.') },
  orcHeld: { name: () => t('mine.trait.orcHeld', 'Orc-held'), line: () => t('mine.trait.orcHeldLine', 'Orcs hold these workings and they are already on edge. Their ore is worth the trouble.') },
  settled: { name: () => t('mine.trait.settled', 'Settled'), line: () => t('mine.trait.settledLine', 'Old, quiet workings: the rock holds and little stirs, though the seams are thin.') },
});

/** The traits' names together, for a hover plaque: "Brittle, Echoing". */
export const mineTraitNames = (/** @type {string[]} */ traits) => traits.map((id) => MINE_TRAIT_TEXT[id]?.name() ?? id).join(', ');

/** What a player is told on arrival: one sentence a trait. */
export const mineTraitArrival = (/** @type {string[]} */ traits) =>
  traits.map((id) => MINE_TRAIT_TEXT[id] && t('mine.trait.arrival', '{name} mine: {line}', { name: MINE_TRAIT_TEXT[id].name(), line: MINE_TRAIT_TEXT[id].line() })).filter(Boolean);

export const MINE_TRAIT_WORDS = Object.freeze({
  /** an Echoing mine's wave, heard before it comes */
  heard: () => t('mine.trait.heard', 'The tunnels carry it to you: something is coming, and fast.'),
  /** the entrance's inspect line when the mine's current state is not known */
  unknown: () => t('mine.trait.unknown', 'You cannot tell from out here what waits inside.'),
});
