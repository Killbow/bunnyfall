// Regional quests of the Alik'r Desert, 10 of 10: sacred fish. Syrogubu.
// The oasis pool of Syrogubu once held sacred fish, and the priestess Nia says they are gone because the town forgot
// them. The quest's work is fishing (the act `fish-caught`) to restock the pool, then whether the catch goes into the
// pool or to the hungry family down the lane.

export default {
  slug: 'RQAK10',
  title: 'Fish for the Oasis',
  switch: 'quests.alikr',
  note: 'Alik\'r region. Mechanic: fishing (fish-caught) to restock a sacred pool, then the pool or the hungry.',
  cast: {
    _home_: { place: 'building 189193190:2', name: 'The Oasis Shrine' },
    _nia_: { person: 'group Cleric female local', at: '_home_', name: 'Priestess Nia' },
  },
  pickup: { by: 'giver', who: '_nia_' },
  rumours: [
    'The sacred fish of the Syrogubu oasis are all gone. Priestess Nia at the Oasis Shrine says it\'s because nobody remembered to feed them.',
    'When there were fish in the oasis, the dates grew fat. That\'s what the old people say.',
    'Priestess Nia is the last of the oasis keepers. She\'s looking for someone who can fish.',
  ],
  messages: {
    1001: [
      'A shallow pool lies in the middle of _home_, clear as glass and empty. A priestess kneels beside it, scattering',
      'crumbs on the water for nothing.',
    ],
    1002: [
      'Nia wants four live fish, from any water in the Bay. "The pool does not care where they were born," she says.',
    ],
    1003: [
      'Four fish, flapping in a wet sack. Priestess Nia is waiting at _home_.',
    ],
    1010: [
      'There are fish in the oasis pool at Syrogubu again, or there is a family down the lane that ate well. The town argues about which.',
    ],
    1011: [
      'The oasis pool at Syrogubu is empty.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the oasis priestess',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_nia_', text: 'Talk to _nia_' }],
      talk: {
        _nia_: [
          { id: 'hello', by: '_nia_', say: 'Morwha\'s fish. They lived in this pool for three hundred years, and the town fed them, and the dates were fat. Then the town forgot, and the fish died, and look at the dates now.', replies: [
            { text: 'I can catch more.', to: 'yes' },
            { text: 'Fish keep a pool clean. Without them the water goes bad, and so do the trees.', gate: { skill: 'Medical', at: 25 }, to: 'clean', else: 'yes' },
            { text: 'Dates are dates.' },
          ] },
          { id: 'clean', by: '_nia_', say: 'Morwha\'s blessing, or clean water. It comes to the same thing. You understand.', replies: [
            { text: 'I\'ll bring fish.', to: 'yes' },
          ] },
          { id: 'yes', by: '_nia_', say: 'Four fish, alive, from any water. Bring them here and we\'ll put them in.', replies: [
            { text: 'Four fish.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'fish' }],
    },
    {
      id: 'fish',
      text: 'Catch fish for the oasis',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'fish', kind: 'act', ref: 'fish-caught', n: 4, text: 'Catch four fish, anywhere' }],
      ends: [{ when: 'done', to: 'pool' }],
    },
    {
      id: 'pool',
      text: 'Bring the fish to the Oasis Shrine',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'pool', kind: 'choose', ref: 'fish', text: 'Give the fish to _nia_' }],
      talk: {
        _nia_: [
          { id: 'back', by: '_nia_', say: 'Alive! Give them here, quickly. Though... the Sefa family down the lane haven\'t eaten fish in a year. Morwha would understand if you took them there instead. I\'m not sure I would.', replies: [
            { text: 'Into the pool.', do: [{ choose: ['fish', 'pool'] }], to: 'pool' },
            { text: 'To the Sefas. The pool can wait for the next catch.', do: [{ choose: ['fish', 'family'] }], to: 'family' },
          ] },
          { id: 'pool', by: '_nia_', say: 'Look at them go. Look! Morwha\'s pool has fish in it. Here, from the shrine\'s alms; the goddess pays her debts.', replies: [
            { text: 'Fat dates, priestess.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'family', by: '_nia_', say: 'The Sefas. Yes. Morwha is a mother; she would feed children first. I\'ll pray it was right. Here, from the alms.', replies: [
            { text: 'Bring them the next catch.', do: [{ gold: 150 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
  ],
  outcomes: {
    success: { say: 1010 },
    failure: { say: 1011 },
  },
};
