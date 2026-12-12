// Regional quests of the Wayrest region, 10 of 10: three keepsakes. Blackbeth.
// When the widow Ottilie Grane sold her furniture to pay her husband's debts, she forgot what she had hidden in it.
// Three keepsakes are now in three of her neighbours' houses. The quest's work is a search through three houses for
// three items placed there (three find objectives in turn), then what she does with them.

export default {
  slug: 'RQWR10',
  title: 'What Was in the Drawers',
  switch: 'quests.wayrest',
  note: 'Wayrest region. Mechanic: a search of three houses for three hidden keepsakes, one after another.',
  cast: {
    _home_: { place: 'building 673432754:3', name: 'The Grane House' },
    _ottilie_: { person: 'group Resident4 female local', at: '_home_', name: 'Ottilie Grane' },
    _h1_: { place: 'local house2' },
    _h2_: { place: 'local house3' },
    _h3_: { place: 'local house4' },
    _letter_: { item: 'letter' },
    _locket_: { item: 'amulet' },
    _ring_: { item: 'ring' },
  },
  pickup: { by: 'giver', who: '_ottilie_' },
  rumours: [
    'Old Ottilie Grane sold every stick of furniture to pay her husband\'s debts, and now she remembers what she hid in it. The Grane House, on the green.',
    'Half of Blackbeth is sitting on the Grane furniture. Ottilie Grane would like a word with their drawers.',
    'Ottilie Grane\'s husband gambled away the house twice. She won it back both times. Do not play cards with her.',
  ],
  messages: {
    1001: [
      'The rooms of _home_ are empty: pale squares on the floor where a dresser stood, a bed, a chest. An old woman sits',
      'on the only chair, which is a milking stool.',
    ],
    1002: [
      'The writing desk went to _h1_. There is a letter in the back of it, tied with blue thread.',
    ],
    1003: [
      'The dresser went to _h2_. There is a locket taped under the bottom drawer.',
    ],
    1004: [
      'The bed went to _h3_. There is a ring sewn into the corner of the mattress.',
    ],
    1005: [
      'A letter, a locket, a ring. Ottilie Grane is waiting at _home_.',
    ],
    1010: [
      'Ottilie Grane of Blackbeth has her keepsakes back, and has started to buy her furniture back too, a stick at a time.',
    ],
    1011: [
      'Ottilie Grane\'s keepsakes are still somewhere in Blackbeth.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the widow of Blackbeth',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_ottilie_', text: 'Talk to _ottilie_' }],
      talk: {
        _ottilie_: [
          { id: 'hello', by: '_ottilie_', say: 'I sold it all to pay his debts, and the day after, I remembered. Forty years of hiding things in furniture, because he would sell anything he found. Three things.', replies: [
            { text: 'What three things?', to: 'what' },
            { text: 'And you would rather the neighbours did not know you are searching their houses.', gate: { skill: 'Streetwise', at: 30 }, to: 'quiet', else: 'what' },
            { text: 'Ask the neighbours.' },
          ] },
          { id: 'quiet', by: '_ottilie_', say: 'If I ask, they look, and then they have them. Quietly, please. Nobody needs to know.', replies: [
            { text: 'Quietly.', to: 'what' },
          ] },
          { id: 'what', by: '_ottilie_', say: 'A letter in the desk, a locket in the dresser, a ring in the bed. I know who bought each one. Bring them back, and I will pay you from the first thing I sell that is mine.', replies: [
            { text: 'A letter, a locket, a ring.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'desk' }],
    },
    {
      id: 'desk',
      text: 'Find the letter in the old desk',
      tasks: [{ do: ['place item _letter_ at _h1_', 'say 1002'] }],
      objectives: [{ id: 'letter', kind: 'find', ref: '_letter_', text: 'Find the letter in _h1_' }],
      ends: [{ when: 'done', to: 'dresser' }],
    },
    {
      id: 'dresser',
      text: 'Find the locket under the dresser drawer',
      tasks: [{ do: ['place item _locket_ at _h2_', 'say 1003'] }],
      objectives: [{ id: 'locket', kind: 'find', ref: '_locket_', text: 'Find the locket in _h2_' }],
      ends: [{ when: 'done', to: 'bed' }],
    },
    {
      id: 'bed',
      text: 'Find the ring sewn into the mattress',
      tasks: [{ do: ['place item _ring_ at _h3_', 'say 1004'] }],
      objectives: [{ id: 'ring', kind: 'find', ref: '_ring_', text: 'Find the ring in _h3_' }],
      ends: [{ when: 'done', to: 'home' }],
    },
    {
      id: 'home',
      text: 'Bring the keepsakes to _ottilie_',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'home', kind: 'choose', ref: 'keep', text: 'Give the keepsakes to _ottilie_' }],
      talk: {
        _ottilie_: [
          { id: 'back', by: '_ottilie_', say: 'All three. His first letter to me. My mother\'s locket. And the ring, which he never knew I still had. I could sell the ring. Should I?', replies: [
            { text: 'Sell it. Buy your bed back.', do: [{ take: '_letter_' }, { take: '_locket_' }, { take: '_ring_' }, { choose: ['keep', 'sold'] }], to: 'sold' },
            { text: 'Keep it. You kept it from him for forty years.', do: [{ take: '_letter_' }, { take: '_locket_' }, { take: '_ring_' }, { choose: ['keep', 'kept'] }], to: 'kept' },
          ] },
          { id: 'sold', by: '_ottilie_', say: 'My bed. Yes. I am too old for a milking stool. Here: half of what it will fetch, now, from what I have.', replies: [
            { text: 'Sleep well, Ottilie.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'kept', by: '_ottilie_', say: 'Forty years. Yes. I will keep it. I will sit on my stool and wear it. Here, what little I have.', replies: [
            { text: 'Wear it well.', do: [{ gold: 150 }, { stage: 'success' }] },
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
