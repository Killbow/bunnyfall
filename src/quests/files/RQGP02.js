// Regional quests of Glenpoint, 2 of 10: a star on the Firmament. Aldingwick.
// Maela Kerbrat has charted the sky over the Glenpoint moors for fifty years, and now her eyes are going. She can't
// read the stars any more, so she wants to hear about one from someone who has just taken it. The quest's work is
// taking a star on the Firmament (the act `star-taken`, src/net/firmament/firmamentBook.js), then what goes on her
// last chart.

export default {
  slug: 'RQGP02',
  title: 'The Last Chart',
  switch: 'quests.glenpoint',
  note: 'Glenpoint region. Mechanic: taking a star on the Firmament (star-taken) for a half-blind star-reader, then her last chart.',
  cast: {
    _home_: { place: 'building 443693823:1', name: 'The Star-Reader\'s House' },
    _maela_: { person: 'group Resident2 female local', at: '_home_', name: 'Maela Kerbrat' },
  },
  pickup: { by: 'giver', who: '_maela_' },
  rumours: [
    'Old Maela Kerbrat used to sit on her roof every clear night with a brass tube to her eye. Not any more. Her eyes have gone cloudy.',
    'The star-reader of Aldingwick is asking travellers about the Firmament. She wants to hear from someone who\'s taken a star. Try the Star-Reader\'s House.',
    'Half the sky charts in Glenpoint were drawn by Maela Kerbrat. She says she has one chart left in her.',
  ],
  messages: {
    1001: [
      'Charts cover every wall of _home_, pinned one over another. An old woman sits by the cold hearth with a brass',
      'telescope across her lap. She turns her head toward the door, not her eyes.',
    ],
    1002: [
      'Maela wants a star that is new to you, taken on the Firmament, while it is still fresh in your mind. Any star',
      'will do, she says, as long as it\'s yours.',
    ],
    1003: [
      'The new star sits on your Firmament now. Maela Kerbrat is waiting to hear about it at _home_.',
    ],
    1010: [
      'Maela Kerbrat has finished her last chart. It hangs by her door in Aldingwick, and she tells anyone who asks about',
      'the star in the middle of it.',
    ],
    1011: [
      'The star-reader of Aldingwick still sits by her cold hearth with an empty chart.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the star-reader of Aldingwick',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_maela_', text: 'Talk to _maela_' }],
      talk: {
        _maela_: [
          { id: 'hello', by: '_maela_', say: 'Come closer, I can\'t see past the end of the table. Fifty years I\'ve charted the sky over these moors. Now I can\'t tell a star from a candle flame.', replies: [
            { text: 'How can I help?', to: 'ask' },
            { text: 'You chart the Firmament too? Not just the sky?', gate: { skill: 'Mysticism', at: 30 }, to: 'both', else: 'ask' },
            { text: 'I\'m sorry. I can\'t help with eyes.' },
          ] },
          { id: 'both', by: '_maela_', say: 'They\'re the same sky, dear. One is over our heads and one is inside us. I always charted both. My teacher said I was mad.', replies: [
            { text: 'What do you want me to do?', to: 'ask' },
          ] },
          { id: 'ask', by: '_maela_', say: 'I have one chart left in me. I want it to be of a star someone took while I was alive to hear about it. Take a new star on your Firmament, then come and tell me what it felt like.', replies: [
            { text: 'I\'ll take one and come back.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Maybe another time.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'star' }],
    },
    {
      id: 'star',
      text: 'Take a new star on the Firmament',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'star', kind: 'act', ref: 'star-taken', text: 'Take a star on the Firmament' }],
      ends: [{ when: 'done', to: 'tell' }],
    },
    {
      id: 'tell',
      text: 'Tell _maela_ about your new star',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'tell', kind: 'choose', ref: 'told', text: 'Describe the star to _maela_' }],
      talk: {
        _maela_: [
          { id: 'back', by: '_maela_', say: 'You\'ve done it. I can hear it in how you walk. Sit down. Tell me. Was it bright or quiet?', replies: [
            { text: 'Quiet. Like a door opening somewhere far off.', do: [{ choose: ['told', 'quiet'] }], to: 'quiet' },
            { text: 'Bright. It burned for a moment, then it settled.', do: [{ choose: ['told', 'bright'] }], to: 'bright' },
            { text: 'Honestly? I didn\'t feel much at all.', do: [{ choose: ['told', 'plain'] }], to: 'plain' },
          ] },
          { id: 'quiet', by: '_maela_', say: 'A quiet one. Those are the stars that last. I\'ll draw it small, with a lot of dark around it. Thank you. Take this, I won\'t be needing coin where I\'m going.', replies: [
            { text: 'Draw it well, Maela.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
          { id: 'bright', by: '_maela_', say: 'Burned, then settled. Yes. That\'s how mine felt, sixty years ago. I\'ll put it right in the middle. Here, for your trouble.', replies: [
            { text: 'Draw it well, Maela.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
          { id: 'plain', by: '_maela_', say: 'Ha! An honest one. Most people lie to an old woman. Not much at all, then. I\'ll draw it plain, and write "honest" under it. Here.', replies: [
            { text: 'Fair enough.', do: [{ gold: 200 }, { stage: 'success' }] },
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
