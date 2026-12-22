// Regional quests of Sentinel, 7 of 10: a race against the tide. Damiriria.
// Zaida's son Tariq was pressed onto a ship that sails on tomorrow's tide. His release, signed by the harbour judge,
// must reach the ship's master before it sails. The quest's work is a courier run to another town against a deadline
// clock (`_tide_`, listed in ONLINE_DEADLINES); arriving late ends the quest as a failure.

export default {
  slug: 'RQSE07',
  title: 'Before the Tide',
  switch: 'quests.sentinel',
  note: 'Sentinel region. Mechanic: a timed courier run to another town (deadline clock); late is a failure.',
  cast: {
    _home_: { place: 'building 525745985:259', name: 'The Weaver\'s House' },
    _zaida_: { person: 'group Resident2 female local', at: '_home_', name: 'Zaida Mirra' },
    _hall_: { place: 'remote tavern' },
    _master_: { person: 'group Resident3 male remote', at: '_hall_', name: 'Master Okon Bel' },
    _release_: { item: 'letter' },
    _tide_: { clock: '18:00 0' },
  },
  pickup: { by: 'giver', who: '_zaida_' },
  rumours: [
    'A press gang took Zaida Mirra\'s boy off the street. She went to the harbour judge and got him a release. Now somebody has to carry it.',
    'The ship that took Tariq Mirra sails on the next tide. His mother at the Weaver\'s House has the paper that frees him and nobody fast enough to carry it.',
    'Press gangs are working the coast again. Keep your sons indoors.',
  ],
  messages: {
    1001: [
      'Cloth hangs half-woven on the loom in _home_. The weaver is not at it; she is at the door, holding a sealed',
      'paper in both hands.',
    ],
    1002: [
      'The ship\'s master, Okon Bel, drinks at _hall_ in __hall_ until the tide turns, eighteen hours from now. After',
      'that he and Tariq are at sea. Go now.',
    ],
    1003: [
      'Okon Bel reads the release twice, spits, and sends a boy to fetch Tariq up from the hold. Zaida Mirra is',
      'waiting at _home_.',
    ],
    1004: [
      'The tide turned while you were on the road. The ship is gone, and Tariq Mirra with it. Somebody should tell his',
      'mother, at _home_.',
    ],
    1010: [
      'Tariq Mirra is home in Damiriria, and his mother has not let him out of the house since.',
    ],
    1011: [
      'Zaida Mirra waits for a ship that will not be back for a year.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the weaver of Damiriria',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_zaida_', text: 'Talk to _zaida_' }],
      talk: {
        _zaida_: [
          { id: 'hello', by: '_zaida_', say: 'A press gang took my Tariq. He\'s fourteen! The judge signed his release, but the ship sails on the next tide, and I can\'t get there in time on these legs.', replies: [
            { text: 'Give it to me. I\'ll run.', to: 'yes' },
            { text: 'A press gang can\'t take a boy of fourteen. The master will know that.', gate: { skill: 'Etiquette', at: 30 }, to: 'law', else: 'yes' },
            { text: 'Not my business.' },
          ] },
          { id: 'law', by: '_zaida_', say: 'He knows. That\'s why the judge signed it so fast. But Okon Bel won\'t wait for a paper that hasn\'t arrived.', replies: [
            { text: 'Then it\'ll arrive.', to: 'yes' },
          ] },
          { id: 'yes', by: '_zaida_', say: 'Here. The seal is the judge\'s. Go, please, go now.', replies: [
            { text: 'I\'m going.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'run' }],
    },
    {
      id: 'run',
      text: 'Carry the release before the tide turns',
      tasks: [
        { do: ['get item _release_', 'reveal _hall_', 'start timer _tide_', 'say 1002'] },
        // The clock's own task, which it sets when it runs out.
        { head: '_tide_ task:', do: [] },
      ],
      objectives: [{ id: 'give', kind: 'choose', ref: 'freed', text: 'Give the release to _master_ at _hall_ in __hall_ before the tide' }],
      talk: {
        _master_: [
          { id: 'hello', by: '_master_', say: 'What\'s this? A paper. I don\'t read papers when the tide is near.', replies: [
            { text: 'Read this one. It has the judge\'s seal.', do: [{ take: '_release_' }, { choose: ['freed', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice freed is yes', to: 'home' }, { when: 'task _tide_', to: 'late' }],
    },
    {
      id: 'home',
      text: 'Tell _zaida_ her son is free',
      tasks: [{ do: ['stop timer _tide_', 'say 1003'] }],
      objectives: [{ id: 'home', kind: 'talk', ref: '_zaida_', text: 'Go back to _zaida_' }],
      talk: {
        _zaida_: [
          { id: 'back', by: '_zaida_', say: 'He\'s on the road behind you? He\'s coming home? Oh, thank you. Thank you. It\'s all I have.', replies: [
            { text: 'Keep him off the docks.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
    {
      id: 'late',
      text: 'The tide turned',
      tasks: [{ do: ['stop timer _tide_', 'say 1004'] }],
      objectives: [{ id: 'late', kind: 'talk', ref: '_zaida_', text: 'Go back to _zaida_' }],
      talk: {
        _zaida_: [
          { id: 'late', by: '_zaida_', say: 'Gone. A year at sea, if he lives. Give me the paper. I\'ll keep it for when he comes back.', replies: [
            { text: 'I\'m sorry.', do: [{ take: '_release_' }, { stage: 'failure' }] },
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
