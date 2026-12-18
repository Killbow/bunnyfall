const pilot = new Map([
  ['utility.trailblazer', { cooldownMs: 30000, effect: 9, subType: 6, rounds: 6, combatPercent: 12, safePace: true,
    description: 'Gain 12% Speed for travel when no enemy is nearby. Recovers in 30 seconds.' }],
  ['utility.unbound-will', { cooldownMs: 60000, effect: 26, rounds: 4, perLevel: { rounds: 2, every: 5 }, description: 'Move through paralysis and resist it, using the Free Action effect, for 2 seconds a level (10 seconds at level 5, 50 at level 25). Recovers in 60 seconds.' }],
  ['utility.featherstep', { cooldownMs: 45000, effect: 25, rounds: 5, description: 'Slow your descent and protect yourself from falls with Slowfall. Recovers in 45 seconds.' }],
  ['utility.wayfarers-anchor-mark', { cooldownMs: 60000, travel: 'mark', description: 'Set a Wayfarer’s Anchor where you stand and leave a lit lantern on the ground to mark it. Recovers in 60 seconds.' }],
  ['utility.wayfarers-anchor-recall', { cooldownMs: 120000, travel: 'recall', description: 'Return to your Wayfarer’s Anchor lantern and consume it on arrival. Recovers in 120 seconds.' }],
  // detectRange is a placeholder for owner review; the classic Detect Enemy spell keeps its 14 m.
  ['utility.hunters-awareness', { cooldownMs: 30000, effect: 39, subType: 1, rounds: 5, detectRange: 40,
    description: 'Sense hostile creatures within 40 m, even through walls: each one is marked on screen and on your compass. Recovers in 30 seconds.' }],
  ['utility.deepwater-training', { cooldownMs: 30000, effect: 30, rounds: 8, description: 'Breathe underwater with the Water Breathing effect. Recovers in 30 seconds.' }],
  ['utility.riverstride', { cooldownMs: 30000, effect: 31, rounds: 6, description: 'Walk across the water’s surface with Water Walking. Recovers in 30 seconds.' }],
  ['utility.breakaway', { effects: [{ effect: 9, subType: 6, rounds: 1, combatPercent: 18 }, { effect: 23, subType: 0, rounds: 1 }],
    cooldownMs: 22000, description: 'Gain 18% Speed and blend into your surroundings to escape. Recovers in 22 seconds.' }],
  ['utility.field-antidote', { cooldownMs: 45000, effect: 3, subType: 1, description: 'Remove active poisons with the Cure Poison effect. Recovers in 45 seconds.' }],
  ['utility.lockbreaker', { cooldownMs: 30000, effect: 17, description: 'Arm Open for the next eligible lock you activate. The normal lock and quest rules apply. Recovers in 30 seconds.' }],
]);

// Every utility has a cooldown (ABL-13): Field Antidote and Lockbreaker no longer give free Cure Poison and Open.
export const utilityProfile =id => pilot.get(id) ?? null;
