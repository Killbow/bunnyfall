// Regional quests of Dwynnen, 3 of 10: a new ferry. Longbrone.
// The spring flood broke Jory Wendell's ferry raft against the weir, and half of Longbrone now walks a day round to
// the bridge. He needs timber and has no one to fell it. The quest's work is woodcutting (the act `wood-chopped`),
// then naming the new ferry.

export default {
  slug: 'RQDW03',
  title: 'Timber for the Crossing',
  switch: 'quests.dwynnen',
  note: 'Dwynnen region. Mechanic: woodcutting (wood-chopped) for a ferry raft; then the raft gets a name.',
  cast: {
    _home_: { place: 'building 736218876:65541', name: 'The Ferryman\'s House' },
    _jory_: { person: 'group Resident1 male local', at: '_home_', name: 'Jory Wendell' },
  },
  pickup: { by: 'giver', who: '_jory_' },
  rumours: [
    'Jory Wendell\'s ferry went down the river in the spring flood, raft, rope and all. Now it\'s a day\'s walk round by the bridge. Ask at the Ferryman\'s House.',
    'Jory Wendell has the rope and the nails for a new raft. What he hasn\'t got is the timber, or the arms to cut it.',
    'Since the ferry broke, the market at Longbrone is half empty. Nobody from across the river can get here.',
  ],
  messages: {
    1001: [
      'Coils of new rope fill one corner of _home_, and a keg of nails sits by the door. The ferryman has his arm in',
      'a sling.',
    ],
    1002: [
      'Jory needs good straight logs for the raft. Fell trees anywhere you like; he\'ll send a cart for the timber.',
    ],
    1003: [
      'You\'ve felled enough for a raft and a spare. Jory Wendell is waiting at _home_.',
    ],
    1010: [
      'The ferry crosses at Longbrone again, and the market is full on market day.',
    ],
    1011: [
      'There is still no ferry at Longbrone.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the ferryman of Longbrone',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_jory_', text: 'Talk to _jory_' }],
      talk: {
        _jory_: [
          { id: 'hello', by: '_jory_', say: 'Broke my arm pulling the raft off the weir. Didn\'t save the raft, either. Forty years my family\'s run that ferry, and now look.', replies: [
            { text: 'What do you need?', to: 'need' },
            { text: 'A raft that size needs oak for the deck and ash for the poles.', gate: { skill: 'Mercantile', at: 25 }, to: 'wood', else: 'need' },
            { text: 'Build a bridge.' },
          ] },
          { id: 'wood', by: '_jory_', say: 'You\'ve worked a river, then. Aye, oak and ash, if you can find them. Pine if you can\'t. It floats, that\'s the main thing.', replies: [
            { text: 'How much?', to: 'need' },
          ] },
          { id: 'need', by: '_jory_', say: 'Timber. Six good loads of it. I\'ve the rope and the nails, and my nephew can lash it together. I just can\'t swing an axe one-handed.', replies: [
            { text: 'I\'ll cut it for you.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not today.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'chop' }],
    },
    {
      id: 'chop',
      text: 'Fell timber for the ferry',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'logs', kind: 'act', ref: 'wood-chopped', n: 6, text: 'Fell trees for six loads of timber' }],
      ends: [{ when: 'done', to: 'name' }],
    },
    {
      id: 'name',
      text: 'Tell _jory_ the timber is cut',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'name', kind: 'choose', ref: 'raft', text: 'Tell _jory_ the timber is ready' }],
      talk: {
        _jory_: [
          { id: 'back', by: '_jory_', say: 'The cart\'s been back twice already, piled high. Good wood, too. My nephew wants to know what to paint on the side. Every Wendell ferry has had a name.', replies: [
            { text: 'Name it after your father.', do: [{ choose: ['raft', 'father'] }], to: 'father' },
            { text: 'Call it the Second Try.', do: [{ choose: ['raft', 'second'] }], to: 'second' },
          ] },
          { id: 'father', by: '_jory_', say: 'Old Tobias. He\'d have liked that. He\'d have said it was a waste of paint, but he\'d have liked it. Here, for your back.', replies: [
            { text: 'Mind the weir this time.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
          { id: 'second', by: '_jory_', say: 'Ha! The Second Try. Folk will laugh. Let them laugh, as long as they pay the fare. Here, for your back.', replies: [
            { text: 'Mind the weir this time.', do: [{ gold: 200 }, { stage: 'success' }] },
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
