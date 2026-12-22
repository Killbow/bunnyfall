// Regional quests of Satakalaam, 10 of 10: the red sash. Cudotu-Thar.
// Bilal Karrim, a caravan guard, killed a man in a fair duel, and the dead man's brothers have hired blades to settle
// it. Bilal hides at home. The quest's work is a pursuit: wearing his red sash, the player is hunted by hired blades
// who come one at a time, wherever the player is (a foe created on a repeat), then the player tells Bilal what next.

export default {
  slug: 'RQSK10',
  title: 'The Red Sash',
  switch: 'quests.satakalaam',
  note: 'Satakalaam region. Mechanic: draw off hired blades who come one at a time, then talk a man out of hiding.',
  cast: {
    _home_: { place: 'building 70553400:65538', name: 'The Guard\'s House' },
    _bilal_: { person: 'group Resident1 male local', at: '_home_', name: 'Bilal Karrim' },
    _sash_: { item: 'straps' },
    _blade_: { foe: 'is 1 Rogue' },
  },
  pickup: { by: 'giver', who: '_bilal_' },
  rumours: [
    'Bilal Karrim hasn\'t left his house in a week. They say there are hired blades looking for a man in a red sash. The Guard\'s House, if you\'re brave.',
    'The duel was fair. Everybody saw it. But the dead man had brothers, and brothers don\'t care about fair.',
    'Strangers with long knives have been asking for Bilal Karrim at the tavern. Nobody\'s told them a thing.',
  ],
  messages: {
    1001: [
      'The shutters of _home_ are closed in the middle of the day. A big man with a bandaged hand opens the door a crack,',
      'looks past you into the street, and lets you in.',
    ],
    1002: [
      'Bilal ties his red sash round your waist. The men hunting him have never seen his face, only the sash. Walk where',
      'you like. They\'ll find you.',
    ],
    1003: [
      'Three hired blades are dead, and nobody else is following you. Bilal Karrim is waiting at _home_.',
    ],
    1010: [
      'Bilal Karrim of Cudotu-Thar has opened his shutters again.',
    ],
    1011: [
      'Bilal Karrim of Cudotu-Thar is still hiding.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the caravan guard of Cudotu-Thar',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_bilal_', text: 'Talk to _bilal_' }],
      talk: {
        _bilal_: [
          { id: 'hello', by: '_bilal_', say: 'Shut the door. Thanks. I fought a man fair, in front of the whole caravan, and he died of it. Now his brothers have paid men to kill me.', replies: [
            { text: 'What do you want from me?', to: 'ask' },
            { text: 'Hired blades only know what they\'re told. What were they told?', gate: { skill: 'Streetwise', at: 30 }, to: 'told', else: 'ask' },
            { text: 'You should have thought of that before.' },
          ] },
          { id: 'told', by: '_bilal_', say: 'A big man in a red sash. That\'s all. They\'ve never seen my face. That\'s why I\'m asking you.', replies: [
            { text: 'Go on.', to: 'ask' },
          ] },
          { id: 'ask', by: '_bilal_', say: 'Wear my sash. Go anywhere you like. They\'ll come for you, one at a time, and you can handle them better than I can with this hand. Once they\'re dead, the brothers will have run out of money.', replies: [
            { text: 'Give me the sash.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'I\'m not dying for your duel.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'hunted' }],
    },
    {
      id: 'hunted',
      text: 'Wear the red sash and deal with the hired blades',
      tasks: [{ do: ['get item _sash_', 'say 1002', 'create foe _blade_ every 40 minutes 3 times with 100% success'] }],
      objectives: [{ id: 'blades', kind: 'defeat', ref: '_blade_', n: 3, text: 'Deal with the three hired blades who come after the red sash' }],
      ends: [{ when: 'done', to: 'back' }],
    },
    {
      id: 'back',
      text: 'Go back to Bilal Karrim',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'talk', kind: 'choose', ref: 'next', text: 'Give the sash back to _bilal_' }],
      talk: {
        _bilal_: [
          { id: 'back', by: '_bilal_', say: 'Three? All three? Then I can open the shutters. What do I do about the brothers? They\'ll hate me till they die.', replies: [
            { text: 'Go and see them. Take a gift for the family. A fair fight still leaves a widow.', gate: { skill: 'Etiquette', at: 35 }, else: 'wait', do: [{ take: '_sash_' }, { choose: ['next', 'peace'] }], to: 'peace' },
            { text: 'Let them hate you. Just don\'t go anywhere near them.', do: [{ take: '_sash_' }, { choose: ['next', 'apart'] }], to: 'apart' },
          ] },
          { id: 'wait', by: '_bilal_', say: 'Go and see them? They\'d have my head off before I got a word out. No. Let them hate me from a distance.', replies: [
            { text: 'Your choice.', do: [{ take: '_sash_' }, { choose: ['next', 'apart'] }], to: 'apart' },
          ] },
          { id: 'peace', by: '_bilal_', say: 'A widow. I never thought of it that way. I\'ll go, with something for her. Here, this is what I\'d saved to leave town. I don\'t need it now.', replies: [
            { text: 'Go carefully.', do: [{ gold: 320 }, { stage: 'success' }] },
          ] },
          { id: 'apart', by: '_bilal_', say: 'That I can do. Here, this is what I\'d saved to leave town. I don\'t need it now.', replies: [
            { text: 'Keep your head down.', do: [{ gold: 320 }, { stage: 'success' }] },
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
