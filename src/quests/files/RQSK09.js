// Regional quests of Satakalaam, 9 of 10: the sailmaker's debt. Appunnusia.
// Old Faisal Amari sewed the best sails on this coast, and sold a set to a captain who turned corsair with them. Now
// every merchant who loses a cargo blames him. The quest's work is a sea fight until an enemy ship strikes its colours
// (the act `ship-struck`, src/systems/naval/navalHost.js), then what to tell him about the crew.

export default {
  slug: 'RQSK09',
  title: 'The Sailmaker\'s Debt',
  switch: 'quests.satakalaam',
  note: 'Satakalaam region. Mechanic: beat a ship at sea until it strikes its colours (ship-struck), then mercy or a hard word.',
  cast: {
    _home_: { place: 'building 118797867:5', name: 'The Sail Loft' },
    _faisal_: { person: 'group Shopkeeper male local', at: '_home_', name: 'Faisal Amari' },
  },
  pickup: { by: 'giver', who: '_faisal_' },
  rumours: [
    'Faisal Amari sewed the sails for that corsair ship that\'s been robbing the coast. Nobody will buy from him now. The Sail Loft, if you\'ve got a ship.',
    'Old Faisal says he didn\'t know the man was a pirate when he sold him those sails. I believe him. Most people don\'t.',
    'If you can sail, Faisal Amari at the Sail Loft will pay you to make a corsair strike. He\'s not picky which one.',
  ],
  messages: {
    1001: [
      'Bolts of canvas fill _home_ from floor to rafters. An old man sits cross-legged in the middle of them with a needle,',
      'but he isn\'t sewing.',
    ],
    1002: [
      'Take a ship out and fight. Any corsair or enemy ship will do, as long as it strikes its colours to you.',
    ],
    1003: [
      'A ship has struck its colours to you. Faisal Amari is waiting at _home_.',
    ],
    1010: [
      'The merchants of Appunnusia are buying sails from Faisal Amari again.',
    ],
    1011: [
      'Nobody in Appunnusia will buy from Faisal Amari.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the sailmaker of Appunnusia',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_faisal_', text: 'Talk to _faisal_' }],
      talk: {
        _faisal_: [
          { id: 'hello', by: '_faisal_', say: 'You\'re not here to buy. Nobody\'s here to buy. Not since I sold a set of sails to a man who turned pirate the week after.', replies: [
            { text: 'You couldn\'t have known.', to: 'ask' },
            { text: 'A merchant pays half up front. A pirate pays it all in coin he shouldn\'t have. Didn\'t you notice?', gate: { skill: 'Mercantile', at: 30 }, to: 'coin', else: 'ask' },
            { text: 'Sounds like your problem.' },
          ] },
          { id: 'coin', by: '_faisal_', say: 'I noticed. I told myself he was just rich. I\'m an old fool, and now the whole coast knows it.', replies: [
            { text: 'What can I do?', to: 'ask' },
          ] },
          { id: 'ask', by: '_faisal_', say: 'Take a ship out. Beat one of those corsairs until it strikes its colours. Then the merchants can see somebody from Appunnusia fighting back, and maybe they\'ll stop spitting at my door.', replies: [
            { text: 'I\'ll make one strike.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'I don\'t have a ship.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'sea' }],
    },
    {
      id: 'sea',
      text: 'Make a ship strike its colours',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'strike', kind: 'act', ref: 'ship-struck', n: 1, text: 'Beat a ship at sea until it strikes its colours' }],
      ends: [{ when: 'done', to: 'back' }],
    },
    {
      id: 'back',
      text: 'Go back to the Sail Loft',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'tell', kind: 'choose', ref: 'crew', text: 'Tell _faisal_ about the fight' }],
      talk: {
        _faisal_: [
          { id: 'back', by: '_faisal_', say: 'It struck? You made it strike? What about the crew? Were they just boys, like they say?', replies: [
            { text: 'Some were boys. I let them row for shore.', do: [{ choose: ['crew', 'spared'] }], to: 'spared' },
            { text: 'They were pirates. They won\'t rob this coast again.', do: [{ choose: ['crew', 'hard'] }], to: 'hard' },
          ] },
          { id: 'spared', by: '_faisal_', say: 'Good. Good. Boys who row home might stay home. I\'ll tell the merchants what you did. Here. It\'s the pirate\'s own coin, the coin he paid me. I never wanted it.', replies: [
            { text: 'Get back to your sails.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'hard', by: '_faisal_', say: 'Then that\'s that. I\'ll tell the merchants. Here. It\'s the pirate\'s own coin, the coin he paid me. I never wanted it.', replies: [
            { text: 'Get back to your sails.', do: [{ gold: 300 }, { stage: 'success' }] },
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
