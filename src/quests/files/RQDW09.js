// Regional quests of Dwynnen, 9 of 10: something in the hayloft. Ipswood.
// Something has moved into the Hobb family's house: milk turns, the cat won't go in, and tools go missing. Tamsin
// Oake, the village wise woman, has made a rowan charm to drive it out but won't go in herself. The quest's work is
// using an item in the right place (the objective kind `use`); the charm drives out an imp, which has to be killed.

export default {
  slug: 'RQDW09',
  title: 'Rowan Over the Door',
  switch: 'quests.dwynnen',
  note: 'Dwynnen region. Mechanic: use a wise woman\'s rowan charm in a neighbour\'s house to flush out an imp, then kill it.',
  cast: {
    _home_: { place: 'building 237021668:2', name: 'The Wise Woman\'s Cottage' },
    _tamsin_: { person: 'group Resident4 female local', at: '_home_', name: 'Tamsin Oake' },
    _hobb_: { place: 'local house2' },
    _charm_: { item: 'talisman' },
    _imp_: { foe: 'is 1 Imp' },
  },
  pickup: { by: 'giver', who: '_tamsin_' },
  rumours: [
    'Something\'s got into the Hobbs\' house. The milk sours overnight and their cat won\'t set foot inside. Tamsin Oake at the Wise Woman\'s Cottage says she knows what it is.',
    'Tamsin Oake has been tying rowan twigs together for three days. She says it\'s for the Hobbs. She also says she isn\'t going in there.',
    'Old Hobb lost his good knife, then his boots, then his teeth. The ones he keeps in a cup.',
  ],
  messages: {
    1001: [
      'Bunches of drying herbs hang so low in _home_ you have to duck. A small woman with red hands is binding twigs',
      'together with red thread.',
    ],
    1002: [
      'Tamsin presses the rowan charm into your hand: twigs and red thread, still green, smelling of sap. The Hobbs\'',
      'house is _hobb_.',
    ],
    1003: [
      'It smells of sour milk in here, and something is giggling in the rafters. Use the rowan charm.',
    ],
    1004: [
      'The rowan twigs have gone black and brittle. The Hobbs\' house smells only of old hay now. Tamsin Oake is',
      'waiting at _home_.',
    ],
    1010: [
      'The Hobbs\' milk keeps fresh again, and their cat sleeps by the fire.',
    ],
    1011: [
      'Nobody in Ipswood will go into the Hobbs\' house.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the wise woman of Ipswood',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_tamsin_', text: 'Talk to _tamsin_' }],
      talk: {
        _tamsin_: [
          { id: 'hello', by: '_tamsin_', say: 'You\'ll have heard about the Hobbs. Sour milk, stolen boots, a cat that won\'t go home. That\'s not a ghost. Ghosts don\'t steal boots.', replies: [
            { text: 'Then what is it?', to: 'what' },
            { text: 'An imp. They like warm houses and shiny things.', gate: { skill: 'Daedric', at: 25 }, to: 'imp', else: 'what' },
            { text: 'Get a better cat.' },
          ] },
          { id: 'imp', by: '_tamsin_', say: 'You know your little devils. Yes, an imp, and a fat one by now. Rowan makes them sick. They can\'t stand to be near it.', replies: [
            { text: 'So you want it smoked out.', to: 'what' },
          ] },
          { id: 'what', by: '_tamsin_', say: 'Something small and nasty. I\'ve made a rowan charm. Take it inside and use it, and whatever\'s hiding in there will come out. Then deal with it. I\'m too old to be clawed.', replies: [
            { text: 'Give me the charm.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not my house.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'go' }],
    },
    {
      id: 'go',
      text: 'Go into the Hobbs\' house',
      tasks: [{ do: ['get item _charm_', 'say 1002'] }],
      objectives: [{ id: 'in', kind: 'go', ref: '_hobb_', text: 'Go into _hobb_' }],
      ends: [{ when: 'done', to: 'use' }],
    },
    {
      id: 'use',
      text: 'Use the rowan charm',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'use', kind: 'use', ref: '_charm_', text: 'Use the rowan charm' }],
      ends: [{ when: 'done', to: 'imp' }],
    },
    {
      id: 'imp',
      text: 'Kill what comes out of the rafters',
      tasks: [{ do: ['create foe _imp_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'imp', kind: 'defeat', ref: '_imp_', n: 1, text: 'Kill the imp' }],
      ends: [{ when: 'done', to: 'back' }],
    },
    {
      id: 'back',
      text: 'Tell _tamsin_ the house is clear',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'back', kind: 'choose', ref: 'clear', text: 'Tell _tamsin_ the house is clear' }],
      talk: {
        _tamsin_: [
          { id: 'back', by: '_tamsin_', say: 'Is it gone? Did it say anything? They talk, sometimes, when they\'re cornered.', replies: [
            { text: 'It called you a name I won\'t repeat.', do: [{ choose: ['clear', 'name'] }], to: 'paid' },
            { text: 'It just screamed. Then it was dead.', do: [{ choose: ['clear', 'quiet'] }], to: 'paid' },
          ] },
          { id: 'paid', by: '_tamsin_', say: 'Ha! Good riddance. The Hobbs sent this along. They\'ll want their boots back, but I expect those are a lost cause.', replies: [
            { text: 'Keep the rowan handy.', do: [{ take: '_charm_' }, { gold: 200 }, { stage: 'success' }] },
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
