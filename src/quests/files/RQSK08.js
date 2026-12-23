// Regional quests of Satakalaam, 8 of 10: the borrowed ewer. Baghenaria.
// Nabila Farouk's late mother had a copper ewer that every wedding in Baghenaria borrowed. A year of weddings later
// nobody knows who has it. The quest's work is a trail from house to house, each neighbour pointing to the next, and
// at the end a choice about who should keep it.

export default {
  slug: 'RQSK08',
  title: 'The Borrowed Ewer',
  switch: 'quests.satakalaam',
  note: 'Satakalaam region. Mechanic: a trail from house to house, each neighbour sending you to the next.',
  cast: {
    _home_: { place: 'building 160750933:5', name: 'The Farouk House' },
    _nabila_: { person: 'group Resident2 female local', at: '_home_', name: 'Nabila Farouk' },
    _h1_: { place: 'local house2' },
    _groom_: { person: 'group Resident1 male local', at: '_h1_', name: 'Yusuf the Groom' },
    _h2_: { place: 'local house3' },
    _aunt_: { person: 'group Resident3 female local', at: '_h2_', name: 'Auntie Hafsa' },
    _h3_: { place: 'local house4' },
    _widow_: { person: 'group Resident4 female local', at: '_h3_', name: 'Old Rukhsana' },
    _ewer_: { item: 'decanter' },
  },
  pickup: { by: 'giver', who: '_nabila_' },
  rumours: [
    'Nabila Farouk is going door to door asking after her mother\'s copper ewer. Half the town drank wedding sherbet out of it this year. The Farouk House, by the well.',
    'Every bride in Baghenaria wants the Farouk ewer on her table. Nobody remembers giving it back.',
  ],
  messages: {
    1001: [
      'An empty shelf in _home_ still has a clean ring in the dust where something round used to stand. A woman keeps',
      'looking at it.',
    ],
    1002: [
      'The last wedding Nabila remembers it at was Yusuf the Groom\'s. He lives at _h1_.',
    ],
    1003: [
      'Yusuf says he gave the ewer to Auntie Hafsa, who cooked for his wedding. She lives at _h2_.',
    ],
    1004: [
      'Auntie Hafsa says she lent it to Old Rukhsana, who lives alone at _h3_.',
    ],
    1005: [
      'The ewer\'s whereabouts are settled. Nabila Farouk is waiting at _home_.',
    ],
    1010: [
      'The Farouk ewer has found its place in Baghenaria.',
    ],
    1011: [
      'The Farouk ewer is still missing.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to Nabila Farouk of Baghenaria',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_nabila_', text: 'Talk to _nabila_' }],
      talk: {
        _nabila_: [
          { id: 'hello', by: '_nabila_', say: 'My mother had a copper ewer. Every wedding in town borrowed it for the sherbet. She\'s gone now, and so is the ewer, and nobody remembers who had it last.', replies: [
            { text: 'I\'ll ask around.', to: 'start' },
            { text: 'Weddings are a good place to lose things. Who cooked at the last few?', gate: { skill: 'Streetwise', at: 30 }, to: 'cooks', else: 'start' },
            { text: 'It\'s only a jug.' },
          ] },
          { id: 'cooks', by: '_nabila_', say: 'Hafsa cooks for everybody. If anyone knows, she does. But start with Yusuf. His wedding was the last one I saw it at.', replies: [
            { text: 'I\'ll start with Yusuf.', do: [{ choose: ['help', 'yes'] }] },
          ] },
          { id: 'start', by: '_nabila_', say: 'Start with Yusuf. His was the last wedding I saw it at. Follow it from there. I\'d go myself, but everyone gets so embarrassed.', replies: [
            { text: 'I\'ll follow it.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'groom' }],
    },
    {
      id: 'groom',
      text: 'Ask Yusuf the Groom about the ewer',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'groom', kind: 'talk', ref: '_groom_', text: 'Ask _groom_ at _h1_' }],
      talk: {
        _groom_: [
          { id: 'hello', by: '_groom_', say: 'The ewer? Oh no. I gave it to Auntie Hafsa after the wedding, to take back. I was sure she had. I was a bit drunk, but I was sure.', replies: [
            { text: 'I\'ll ask her.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'aunt' }],
    },
    {
      id: 'aunt',
      text: 'Ask Auntie Hafsa about the ewer',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'aunt', kind: 'talk', ref: '_aunt_', text: 'Ask _aunt_ at _h2_' }],
      talk: {
        _aunt_: [
          { id: 'hello', by: '_aunt_', say: 'Yusuf said he gave it to me? He did. And I meant to take it back. But Rukhsana was poorly, so I took her soup in it. I suppose she still has it. Don\'t be hard on her.', replies: [
            { text: 'I won\'t.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'widow' }],
    },
    {
      id: 'widow',
      text: 'Find the ewer at Old Rukhsana\'s',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'ewer', kind: 'choose', ref: 'ewer', text: 'Ask _widow_ about the ewer at _h3_' }],
      talk: {
        _widow_: [
          { id: 'hello', by: '_widow_', say: 'The copper one? It\'s right there. I\'ve been taking soup round in it to the sick ones on my street. I should have given it back. I just liked carrying something pretty.', replies: [
            { text: 'Nabila needs it back. I\'ll take it to her.', do: [{ give: '_ewer_' }, { choose: ['ewer', 'back'] }] },
            { text: 'Keep it a little longer. I\'ll tell Nabila what it\'s been doing.', do: [{ choose: ['ewer', 'kept'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice ewer set', to: 'home' }],
    },
    {
      id: 'home',
      text: 'Go back to Nabila Farouk',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'home', kind: 'choose', ref: 'end', text: 'Tell _nabila_ where the ewer went' }],
      talk: {
        _nabila_: [
          { id: 'ask', by: '_nabila_', say: 'You found it? Where was it?', replies: [
            { text: 'Here it is. Old Rukhsana had it. She was taking soup to the sick in it.', gate: { choice: ['ewer', 'back'] }, do: [{ take: '_ewer_' }, { choose: ['end', 'back'] }], to: 'back' },
            { text: 'Old Rukhsana has it. She\'s been taking soup to the sick in it. I told her she could keep it a while.', gate: { choice: ['ewer', 'kept'] }, do: [{ choose: ['end', 'kept'] }], to: 'kept' },
          ] },
          { id: 'back', by: '_nabila_', say: 'Soup for the sick. My mother would have liked that. I\'ll put it back on the shelf. Thank you for following it round. This is yours. Don\'t argue.', replies: [
            { text: 'Mind who borrows it next.', do: [{ gold: 180 }, { stage: 'success' }] },
          ] },
          { id: 'kept', by: '_nabila_', say: 'Soup for the sick. That\'s more use than it ever got on my shelf. Let her keep it. My mother would have done the same. This is yours. Don\'t argue.', replies: [
            { text: 'She\'ll be glad.', do: [{ gold: 180 }, { stage: 'success' }] },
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
