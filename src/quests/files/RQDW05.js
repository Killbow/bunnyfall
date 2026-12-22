// Regional quests of Dwynnen, 5 of 10: an old hunting horn. Warville.
// Every autumn the Warville hunt rode out at the sound of one horn. Last winter thieves broke into the huntsman's house
// and took it, and the hunt has not ridden since. The quest's work is a dungeon delve for one item; afterwards the
// player gives the horn back or keeps it, which is a failure.

export default {
  slug: 'RQDW05',
  title: 'The Warville Horn',
  switch: 'quests.dwynnen',
  note: 'Dwynnen region. Mechanic: dungeon delve for a hunting horn; give it back or keep it.',
  cast: {
    _home_: { place: 'building 684828646:65551', name: 'The Huntsman\'s House' },
    _wat_: { person: 'group Resident3 male local', at: '_home_', name: 'Wat Ellery' },
    _dng_: { place: 'remote dungeon' },
    _horn_: { item: 'horn' },
  },
  pickup: { by: 'giver', who: '_wat_' },
  rumours: [
    'The Warville hunt didn\'t ride this autumn. Somebody stole the horn, and old Wat Ellery won\'t blow any other. Ask at the Huntsman\'s House.',
    'Wat Ellery\'s horn is older than Warville itself, he says. Carved from something that isn\'t a cow, anyway.',
    'Thieves took the hunting horn and left the silver plate. That tells you they knew what they were after.',
  ],
  messages: {
    1001: [
      'Antlers cover every wall of _home_. Above the fire there\'s an empty pair of hooks where something long and',
      'curved used to hang.',
    ],
    1002: [
      'A peddler sold Wat the news for a silver piece: the men who took the horn are holed up in _dng_. You mark',
      'it on your map.',
    ],
    1003: [
      'The horn is pale and heavier than it looks, carved with running hounds all the way round. Wat Ellery is',
      'waiting at _home_.',
    ],
    1010: [
      'The Warville hunt rides again, and you can hear the horn from three villages off.',
    ],
    1011: [
      'The Warville hunt hasn\'t ridden for two years now. Wat Ellery has taken down the empty hooks.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the huntsman of Warville',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_wat_', text: 'Talk to _wat_' }],
      talk: {
        _wat_: [
          { id: 'hello', by: '_wat_', say: 'Fifty-one autumns I\'ve blown that horn to start the hunt. My father before me, and his mother before him. This year I stood in the square with nothing in my hands.', replies: [
            { text: 'Why not blow another horn?', to: 'other' },
            { text: 'That\'s not cow horn on your wall. Is it the same beast?', gate: { skill: 'Medical', at: 30 }, to: 'beast', else: 'other' },
            { text: 'It\'s a horn. Buy one.' },
          ] },
          { id: 'beast', by: '_wat_', say: 'Sharp eyes. No, it\'s not cow. My great-grandmother took it off a beast in the Wrothgarians. Nobody can say what it was. The hounds know the sound, that\'s what matters.', replies: [
            { text: 'Where is it now?', to: 'where' },
          ] },
          { id: 'other', by: '_wat_', say: 'The hounds won\'t run to another. I\'ve tried. They sit there and look at me like I\'ve gone simple.', replies: [
            { text: 'Then where is it?', to: 'where' },
          ] },
          { id: 'where', by: '_wat_', say: 'Thieves have it, in some hole out in the hills. I\'m too old to go crawling about in the dark. Bring it home and I\'ll pay what I can.', replies: [
            { text: 'I\'ll bring it home.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not my hunt.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'delve' }],
    },
    {
      id: 'delve',
      text: 'Find the stolen horn',
      tasks: [{ do: ['place item _horn_ at _dng_', 'reveal _dng_', 'say 1002'] }],
      objectives: [{ id: 'horn', kind: 'find', ref: '_horn_', text: 'Find the Warville horn in _dng_' }],
      ends: [{ when: 'done', to: 'home' }],
    },
    {
      id: 'home',
      text: 'Decide what to do with the horn',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'home', kind: 'choose', ref: 'horn', text: 'Give the horn back to _wat_, or keep it' }],
      talk: {
        _wat_: [
          { id: 'back', by: '_wat_', say: 'Is that... let me see it. Let me see it.', replies: [
            { text: 'Here. It\'s yours.', do: [{ take: '_horn_' }, { choose: ['horn', 'given'] }], to: 'given' },
            { text: 'I\'ve grown fond of it. What\'s it worth to you?', do: [{ choose: ['horn', 'kept'] }], to: 'kept' },
          ] },
          { id: 'given', by: '_wat_', say: 'Not a scratch on it. You\'ll ride with us this autumn, I hope. In front, next to me. And take this. Don\'t argue with an old man.', replies: [
            { text: 'I\'ll be there.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'kept', by: '_wat_', say: 'Worth? It was worth everything. Get out of my house. Keep it, then. Blow it and see if a single hound comes.', replies: [
            { text: 'Suit yourself.', do: [{ stage: 'failure' }] },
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
