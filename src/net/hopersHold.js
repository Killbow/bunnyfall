export const HOLD_NAME = "Hoper's Hold";
export const HOLD_X = 21305186 / 32768;
export const HOLD_Y = 500 - 10021903 / 32768;
export const REWARDS = [
  { id: 'dreamwalker', name: 'Dreamwalker', kind: 'title', price: 500 },
  { id: 'hoppingfantastic', name: 'Hopping Fantastic', kind: 'title', price: 1200 },
  { id: 'trailstep', name: 'Trailstep', kind: 'imprint', price: 800, power: { kind: 'echo', chance: 12, name: 'Trailstep', brief: '12% chance to strike twice', text: 'Each hit has a 12% chance to strike twice.' } },
  { id: 'streamsong', name: 'Streamsong', kind: 'imprint', price: 1000, power: { kind: 'conduit', less: 12, mana: 2, name: 'Streamsong', brief: '12% lower spell cost and 2 magicka per hit', text: 'Spells cost 12% less magicka. Each hit restores 2 magicka.' } },
  { id: 'islandhero', name: 'Island Hero', kind: 'aura', price: 2000 },
];

export const SUPPLY_TARGET = 25000;
