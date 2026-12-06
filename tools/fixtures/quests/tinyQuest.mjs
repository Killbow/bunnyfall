// @ts-check
// The smallest whole quest file: two stages, one conversation with a skill gate, one choice, two endings.

/**
 * @param {{ placed?: boolean }} [opts] placed: false leaves the keeper unplaced, for a machine with no world
 * @returns {import('../../../src/quests/questLaw.js').QuestFile}
 */
export function tinyQuest({ placed = true } = {}) {
  const q = {
    slug: 'TINY01',
    title: 'A Small Errand',
    switch: 'quests.tiny01',
    note: 'Test fixture.',
    cast: {
      _keeper_: { person: 'factiontype Province local', ...(placed ? { at: '_inn_' } : {}) },
      _inn_: { place: 'local tavern' },
      _ring_: { item: 'ring' },
    },
    pickup: { by: 'giver', who: '_keeper_' },
    messages: {
      1000: 'Bring back the ring, %pcf.',
      1001: 'The keeper thanks you.',
    },
    stages: [
      {
        id: 'ask',
        text: 'Hear what the keeper wants',
        objectives: [{ id: 'hear', kind: 'talk', ref: '_keeper_', text: 'Talk to _keeper_' }],
        talk: {
          _keeper_: [
            { id: 'hello', by: '_keeper_', say: 'You look like someone who finds things.', replies: [
              { text: 'I might be. What did you lose?', to: 'ring' },
              { text: 'I know who took it.', gate: { skill: 'Streetwise', at: 40 }, to: 'thief', else: 'ring' },
              { text: 'Not my business.', do: [{ stage: 'failure' }] },
            ] },
            { id: 'ring', by: '_keeper_', say: 'My ring. Find it.', replies: [
              { text: 'I will.', do: [{ choose: ['help', 'yes'] }, { stage: 'find' }] },
            ] },
            { id: 'thief', by: '_keeper_', say: 'Then you know where to look.', replies: [
              { text: 'I do.', do: [{ choose: ['help', 'yes'] }, { stage: 'find' }] },
            ] },
          ],
        },
        ends: [{ when: 'choice help is yes', to: 'find' }],
      },
      {
        id: 'find',
        text: 'Find the ring',
        objectives: [{ id: 'ring', kind: 'find', ref: '_ring_', text: 'Find the ring' }],
        ends: [{ when: 'done', to: 'success' }],
      },
    ],
    outcomes: { success: { say: 1001 }, failure: {} },
  };
  return /** @type {any} */ (q);
}
