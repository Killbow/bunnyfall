// Regional quests of the Ilessan Hills, 7 of 10: a grave-gift. Lammore Commons.
// Every seventh year a Ferrow carries a bronze torc back to the barrow of the old hill chief, and lays it down so he
// can wear it again. Nan Ferrow is too old to go and her son lives in Wayrest. The quest's work is going to a place
// and using an item there (the objective kinds `go` and `use`): the player lays the torc down inside the barrow, and
// the chief's guard rises to test whoever brought it.

export default {
  slug: 'RQIH07',
  title: 'The Seventh-Year Torc',
  switch: 'quests.ilessan',
  note: 'Ilessan Hills. Mechanic: carry a grave-gift into a barrow and lay it down there (go + use), then face the guard that rises.',
  cast: {
    _home_: { place: 'building 211887609:1', name: 'The Barrow-Keeper\'s House' },
    _nan_: { person: 'group Resident4 female local', at: '_home_', name: 'Nan Ferrow' },
    _dng_: { place: 'remote dungeon' },
    _torc_: { item: 'torc' },
    _guard_: { foe: 'is 1 Skeletal_warrior' },
  },
  pickup: { by: 'giver', who: '_nan_' },
  rumours: [
    'It\'s the seventh year, and Nan Ferrow has nobody to carry the torc. Her boy went off to Wayrest. Ask at the Barrow-Keeper\'s House.',
    'The Ferrows have looked after the old chief\'s barrow since before there was a Lammore Commons. Nan says he gets cold without his torc.',
    'They say the old chief sends his guard up to meet whoever brings the torc back. Nan Ferrow\'s father came home with a scar every seventh year.',
  ],
  messages: {
    1001: [
      'There\'s a bronze torc on a cushion in the middle of the table at _home_, green with age and polished where hands',
      'have held it. An old woman sits beside it, keeping it company.',
    ],
    1002: [
      'Nan wraps the torc in a clean cloth and puts it in your hands. It\'s heavier than it looks. The old chief\'s barrow is',
      'a long walk into the hills: _dng_. You mark it on your map.',
    ],
    1003: [
      'The air is cold and very still. Somewhere in here the old chief is waiting. Find a quiet spot and lay the torc down.',
    ],
    1004: [
      'You set the torc down on the stone. For a moment nothing happens. Then something behind you stands up.',
    ],
    1005: [
      'The guard falls to pieces and stays there. The torc is where you left it, and it looks warmer somehow. Nan Ferrow is',
      'waiting at _home_.',
    ],
    1010: [
      'The torc is back with the old chief for another seven years. Nan Ferrow tells the story to anyone in Lammore Commons',
      'who\'ll sit still for it.',
    ],
    1011: [
      'The old chief\'s torc is still on Nan Ferrow\'s table.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the barrow-keeper of Lammore Commons',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_nan_', text: 'Talk to _nan_' }],
      talk: {
        _nan_: [
          { id: 'hello', by: '_nan_', say: 'Don\'t mind me, I\'m just sitting with it. It goes back in a few days. Seven years it stays with us, and then it goes back to him. It\'s always been that way.', replies: [
            { text: 'Back to who?', to: 'chief' },
            { text: 'A hill chief\'s torc. The old folk lent their dead nothing they didn\'t mean to take back.', gate: { skill: 'Etiquette', at: 30 }, to: 'lend', else: 'chief' },
            { text: 'I\'ll leave you to it.' },
          ] },
          { id: 'lend', by: '_nan_', say: 'That\'s it, you understand. It\'s a loan both ways. He lends it to us for luck, and we take it back so he can wear it a while. Nobody remembers who started it.', replies: [
            { text: 'Who takes it back?', to: 'chief' },
          ] },
          { id: 'chief', by: '_nan_', say: 'The old chief, in his barrow up in the hills. A Ferrow always carries it. But my knees are done and my son\'s in Wayrest selling buttons. You\'ve got good legs. Would you take it for me?', replies: [
            { text: 'I\'ll take it to him.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'I don\'t go into barrows.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'go' }],
    },
    {
      id: 'go',
      text: 'Carry the torc to the old chief\'s barrow',
      tasks: [{ do: ['get item _torc_', 'reveal _dng_', 'say 1002'] }],
      objectives: [{ id: 'in', kind: 'go', ref: '_dng_', text: 'Go into _dng_' }],
      ends: [{ when: 'done', to: 'lay' }],
    },
    {
      id: 'lay',
      text: 'Lay the torc down in the barrow',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'lay', kind: 'use', ref: '_torc_', text: 'Use the torc to lay it down' }],
      ends: [{ when: 'done', to: 'guard' }],
    },
    {
      id: 'guard',
      text: 'The old chief\'s guard has risen',
      tasks: [{ do: ['say 1004', 'take _torc_ from pc', 'create foe _guard_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'guard', kind: 'defeat', ref: '_guard_', n: 1, text: 'Defeat the chief\'s guard' }],
      ends: [{ when: 'done', to: 'back' }],
    },
    {
      id: 'back',
      text: 'Tell _nan_ the torc is home',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'back', kind: 'choose', ref: 'told', text: 'Go back to _nan_' }],
      talk: {
        _nan_: [
          { id: 'back', by: '_nan_', say: 'You\'re back! And in one piece, mostly. Did he send his guard up to meet you?', replies: [
            { text: 'He did. It put up a fight.', do: [{ choose: ['told', 'guard'] }], to: 'guard' },
            { text: 'He did. In seven years, I\'ll carry it again if you want.', gate: { skill: 'Etiquette', at: 40 }, do: [{ choose: ['told', 'promise'] }], to: 'promise', else: 'guard' },
          ] },
          { id: 'guard', by: '_nan_', say: 'He always does. My father came home with a cut over his eye every seventh year and was proud of every one. Here. It\'s from the Ferrow box, for the carrier.', replies: [
            { text: 'Thank you, Nan.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'promise', by: '_nan_', say: 'You would? A stranger? Then you\'re a Ferrow as far as I\'m concerned. Here, from the Ferrow box. And come and see me before then, so I know you\'re still alive.', replies: [
            { text: 'I will.', do: [{ gold: 300 }, { stage: 'success' }] },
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
