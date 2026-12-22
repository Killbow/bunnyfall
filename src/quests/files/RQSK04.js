// Regional quests of Satakalaam, 4 of 10: a roof before the rain. Rhogaj-Hassi.
// The granary roof of Rhogaj-Hassi blew off in a dry wind, and the year's first rain is a day away. The carpenter
// Yasmin Barek has the men but not the timber. The quest's work is woodcutting (the act `wood-chopped`) against a
// deadline clock (`_rain_`, to be listed in ONLINE_DEADLINES); a late return ends the quest as a failure.

export default {
  slug: 'RQSK04',
  title: 'Beams Before the Rain',
  switch: 'quests.satakalaam',
  note: 'Satakalaam region. Mechanic: woodcutting against a deadline clock (wood-chopped), then help raise the roof.',
  cast: {
    _home_: { place: 'building 154456504:2', name: 'The Carpenter\'s House' },
    _yasmin_: { person: 'group Resident2 female local', at: '_home_', name: 'Yasmin Barek' },
    _rain_: { clock: '1.00:00 0' },
  },
  pickup: { by: 'giver', who: '_yasmin_' },
  rumours: [
    'The wind took the granary roof clean off last week. If it rains before it\'s fixed, the whole harvest rots. Yasmin Barek, the carpenter, is looking for anyone with an axe.',
    'Old men in Rhogaj-Hassi can smell rain coming. They say it\'s a day off, two at most.',
    'Yasmin Barek has the men to put up a roof, but not a single beam to put up. The Carpenter\'s House, if you can swing an axe.',
  ],
  messages: {
    1001: [
      'Saws and planes hang on the walls of _home_, but the timber rack under them is empty. A woman is drawing a roof',
      'frame in chalk on the floor.',
    ],
    1002: [
      'Six loads of timber from the hill woods, before the rain comes.',
    ],
    1003: [
      'You have the timber. Get it to Yasmin Barek at _home_ before the rain.',
    ],
    1004: [
      'The rain came while you were still in the woods. Yasmin Barek is at _home_.',
    ],
    1010: [
      'The granary of Rhogaj-Hassi has a new roof, and the harvest stayed dry.',
    ],
    1011: [
      'The granary of Rhogaj-Hassi stood open to the rain, and half the harvest has gone to mould.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the carpenter of Rhogaj-Hassi',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_yasmin_', text: 'Talk to _yasmin_' }],
      talk: {
        _yasmin_: [
          { id: 'hello', by: '_yasmin_', say: 'If you\'re selling something, I\'ve no money. If you\'ve got an axe, I\'ve got work.', replies: [
            { text: 'I\'ve got an axe. What\'s the work?', to: 'roof' },
            { text: 'Why not buy timber from the coast?', gate: { skill: 'Mercantile', at: 30 }, to: 'coast', else: 'roof' },
            { text: 'Just passing.' },
          ] },
          { id: 'coast', by: '_yasmin_', say: 'I tried. The carts take four days, and the coast merchants want twice what it\'s worth. The rain won\'t wait four days.', replies: [
            { text: 'So what do you need?', to: 'roof' },
          ] },
          { id: 'roof', by: '_yasmin_', say: 'The wind took the granary roof. The old men say rain\'s a day off, and they\'re never wrong. I need six loads of timber by then, or the harvest rots.', replies: [
            { text: 'Six loads, before the rain.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'A day isn\'t long enough.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'chop' }],
    },
    {
      id: 'chop',
      text: 'Cut six loads of timber before the rain',
      tasks: [
        { do: ['say 1002', 'start timer _rain_'] },
        // The clock's own task, which it sets when it runs out.
        { head: '_rain_ task:', do: [] },
      ],
      objectives: [{ id: 'logs', kind: 'act', ref: 'wood-chopped', n: 6, text: 'Chop six loads of wood, in any woods, before the rain' }],
      ends: [{ when: 'done', to: 'raise' }, { when: 'task _rain_', to: 'late' }],
    },
    {
      id: 'raise',
      text: 'Bring the timber to the carpenter before the rain',
      tasks: [{ do: ['stop timer _rain_', 'say 1003'] }],
      objectives: [{ id: 'raise', kind: 'choose', ref: 'roof', text: 'Bring the timber to _yasmin_' }],
      talk: {
        _yasmin_: [
          { id: 'back', by: '_yasmin_', say: 'That\'s timber! Proper timber! Lads, get the ropes. Will you help us get the beams up?', replies: [
            { text: 'Show me where to pull.', do: [{ choose: ['roof', 'pulled'] }], to: 'pull' },
            { text: 'I\'m done in. You\'ve got enough hands.', do: [{ choose: ['roof', 'rested'] }], to: 'rest' },
          ] },
          { id: 'pull', by: '_yasmin_', say: 'Heave! Again! There. Look at it. The first drops are coming down and not one of them is getting in. Here. The town council paid me, and I\'m paying you.', replies: [
            { text: 'Good roof.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'rest', by: '_yasmin_', say: 'Fair enough. Sit there and watch. Here, the council paid me for the timber, and the timber was yours.', replies: [
            { text: 'Good roof.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
    {
      id: 'late',
      text: 'Go back to the carpenter',
      tasks: [{ do: ['stop timer _rain_', 'say 1004'] }],
      objectives: [{ id: 'late', kind: 'talk', ref: '_yasmin_', text: 'Go back to _yasmin_' }],
      talk: {
        _yasmin_: [
          { id: 'late', by: '_yasmin_', say: 'It came down an hour ago. We threw sailcloth over it, but sailcloth doesn\'t stop much. We\'ll save what we can. It\'s not your fault. It\'s just rain.', replies: [
            { text: 'I\'m sorry.', do: [{ stage: 'failure' }] },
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
