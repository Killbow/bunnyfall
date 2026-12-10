// Regional quests of the Daggerfall region, 9 of 10: a witch's charm. Ripmore.
// Dora Penhallow's dead mother knocks on the walls of her old house next door every night. Dora went to the Glenmoril
// witches, who gave her a charm and named their price: the charm comes back to them afterwards, with what it caught.
// The quest's work is using an item in the right place (the objective kind `use`): the charm draws the ghost out, it
// fights, and then the player decides whether the witches get their price or the mother goes free.

export default {
  slug: 'RQDF09',
  title: 'The Glenmoril Price',
  switch: 'quests.daggerfall',
  note: 'Daggerfall region. Mechanic: use a given item inside a haunted house; a ghost fight; pay the Glenmoril witches or free the ghost.',
  cast: {
    _home_: { place: 'building 1299398949:65792', name: 'The Seamstress\'s House' },
    _dora_: { person: 'group Resident2 female local', at: '_home_', name: 'Dora Penhallow' },
    _old_: { place: 'local house2' },
    _charm_: { item: 'talisman' },
    _ghost_: { foe: 'is 1 Ghost' },
    _hut_: { place: 'local house3' },
    _witch_: { person: 'factiontype Witches_Coven female local', at: '_hut_', name: 'Morwen Glenmoril' },
  },
  pickup: { by: 'giver', who: '_dora_' },
  rumours: [
    'Dora Penhallow\'s mother has been dead a year and still knocks on her walls. Dora went to the witches about it. The Seamstress\'s House, if you want to know more.',
    'A witch of the Glenmoril coven was seen in Ripmore. Somebody must have gone to them for help. They always come to collect.',
    'Nobody will rent the old Penhallow house. Ask Dora Penhallow why, at the Seamstress\'s House.',
  ],
  messages: {
    1001: [
      'Pins and thread everywhere in _home_, and every candle lit in the middle of the day. Through the wall, from the',
      'house next door, something knocks three times.',
    ],
    1002: [
      'Dora puts the witches\' charm in your hand: a thimble carved out of bone, warm as if somebody had just been',
      'wearing it. Her mother\'s old house is _old_.',
    ],
    1003: [
      'The knocking is loudest here. Use the charm.',
    ],
    1004: [
      'The ghost goes into the thimble like smoke into a bottle. It is heavy now, and cold, and you can feel it knocking',
      'from the inside. The witch who gave it waits at _hut_; Dora Penhallow waits at _home_.',
    ],
    1010: [
      'The walls of the old Penhallow house are quiet.',
    ],
    1011: [
      'The walls of the old Penhallow house are quiet, and Dora Penhallow will not speak to the woman who quieted them.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the seamstress of Ripmore',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_dora_', text: 'Talk to _dora_' }],
      talk: {
        _dora_: [
          { id: 'hello', by: '_dora_', say: 'Do you hear it? Three knocks. My mother always knocked three times. She has been dead a year and she has not stopped.', replies: [
            { text: 'What do you want done?', to: 'charm' },
            { text: 'The dead knock when something is left undone.', gate: { skill: 'Mysticism', at: 30 }, to: 'undone', else: 'charm' },
            { text: 'Ask a priest.' },
          ] },
          { id: 'undone', by: '_dora_', say: 'Something left undone. A hundred things. She was a hard woman, and I was not a good daughter. That is why I went to the witches and not the temple.', replies: [
            { text: 'What did the witches give you?', to: 'charm' },
          ] },
          { id: 'charm', by: '_dora_', say: 'A charm. Use it in her house and it takes what is in there. The witches want it back after, with whatever it holds. That is their price. I cannot go in there. Will you?', replies: [
            { text: 'I will go in.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Witches\' bargains are not mine to keep.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'go' }],
    },
    {
      id: 'go',
      text: 'Go into the old Penhallow house',
      tasks: [{ do: ['get item _charm_', 'say 1002'] }],
      objectives: [{ id: 'in', kind: 'go', ref: '_old_', text: 'Go into _old_' }],
      ends: [{ when: 'done', to: 'use' }],
    },
    {
      id: 'use',
      text: 'Use the witches\' charm where the knocking is',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'use', kind: 'use', ref: '_charm_', text: 'Use the bone thimble' }],
      ends: [{ when: 'done', to: 'ghost' }],
    },
    {
      id: 'ghost',
      text: 'The ghost will not go quietly',
      tasks: [{ do: ['create foe _ghost_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'ghost', kind: 'defeat', ref: '_ghost_', n: 1, text: 'Weaken the ghost until the charm can take it' }],
      ends: [{ when: 'done', to: 'price' }],
    },
    {
      id: 'price',
      text: 'Pay the witches\' price, or break the charm',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'price', kind: 'choose', ref: 'price', text: 'Give the charm to _witch_, or tell _dora_ you will break it' }],
      talk: {
        _witch_: [
          { id: 'hello', by: '_witch_', say: 'You have something of ours. I can hear her knocking from here. Hand it over, and the coven will remember who keeps their bargains.', replies: [
            { text: 'A bargain is a bargain. Take it.', do: [{ take: '_charm_' }, { choose: ['price', 'paid'] }, { gold: 200 }, { stage: 'success' }] },
            { text: 'Not yet.' },
          ] },
        ],
        _dora_: [
          { id: 'back', by: '_dora_', say: 'It is quiet. For the first time in a year it is quiet. Is she in there? In that little thing?', replies: [
            { text: 'She is. I am going to break it and let her go, whatever the witches say.', do: [{ choose: ['price', 'broken'] }], to: 'broken' },
            { text: 'Not yet.' },
          ] },
          { id: 'broken', by: '_dora_', say: 'And bring the coven down on Ripmore? You fool. You kind fool. Go on, then. Let her go. And go, before they come to collect from me.', replies: [
            { text: 'She is free.', do: [{ take: '_charm_' }, { gold: 100 }, { stage: 'success' }] },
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
