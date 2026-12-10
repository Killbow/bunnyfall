// Regional quests of the Wayrest region, 9 of 10: a wager on a board. Reydale.
// Two old friends, the miller and the vintner of Reydale, have played Kings' Gambit every week for forty years. The
// miller has died, and the vintner says he owed him a rematch. The quest's work is winning Kings' Gambit games in the
// dead man's name (the act `gambit-won`), then a choice of what goes on his stone.

export default {
  slug: 'RQWR09',
  title: 'The Rematch',
  switch: 'quests.wayrest',
  note: 'Wayrest region. Mechanic: Kings\' Gambit games (gambit-won) won in a dead man\'s name, then words for his grave.',
  cast: {
    _home_: { place: 'building 590589265:3', name: 'The Vintner\'s House' },
    _hob_: { person: 'group Resident1 male local', at: '_home_', name: 'Hob Farrant' },
  },
  pickup: { by: 'giver', who: '_hob_' },
  rumours: [
    'Hob Farrant and the old miller played Kings\' Gambit every week for forty years. The miller died owing Hob a rematch. Hob is not taking it well.',
    'The Vintner\'s House in Reydale has a Kings\' Gambit board with one chair pushed in and one pulled out.',
    'Hob Farrant says the miller cheated every game for forty years and he never minded.',
  ],
  messages: {
    1001: [
      'A Kings\' Gambit board stands in the window of _home_, a game half-played on it. Dust lies on the pieces. An old',
      'man sits by it, not touching anything.',
    ],
    1002: [
      'Hob wants two games won at a real table, in the miller\'s name: say "for Aldo Pemm" when you sit down.',
    ],
    1003: [
      'Two games won for Aldo Pemm. Hob Farrant is waiting at _home_.',
    ],
    1010: [
      'The miller of Reydale has a stone now, and the board in the Vintner\'s House has been put away.',
    ],
    1011: [
      'There is a game of Kings\' Gambit in the window of the Vintner\'s House that nobody will finish.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the vintner of Reydale',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_hob_', text: 'Talk to _hob_' }],
      talk: {
        _hob_: [
          { id: 'hello', by: '_hob_', say: 'Forty years. Every Fredas. And he goes and dies on a Turdas with me a game down. Somebody has to win for him; I cannot. I would let myself lose.', replies: [
            { text: 'I will win for him.', to: 'yes' },
            { text: 'He was a game down? Then you are a game up.', gate: { skill: 'Etiquette', at: 25 }, to: 'up', else: 'yes' },
            { text: 'Play somebody else.' },
          ] },
          { id: 'up', by: '_hob_', say: 'That is the trouble. I cannot stand it. Aldo hated being a game down. He would want it squared, and more.', replies: [
            { text: 'Then it will be squared, and more.', to: 'yes' },
          ] },
          { id: 'yes', by: '_hob_', say: 'Two games, at a real table, against strangers. Say "for Aldo Pemm" when you sit. Then come and tell me.', replies: [
            { text: 'For Aldo Pemm.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'play' }],
    },
    {
      id: 'play',
      text: 'Win two games for Aldo Pemm',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'won', kind: 'act', ref: 'gambit-won', n: 2, text: 'Win two games of Kings\' Gambit, at any table' }],
      ends: [{ when: 'done', to: 'stone' }],
    },
    {
      id: 'stone',
      text: 'Tell _hob_ the score',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'stone', kind: 'choose', ref: 'stone', text: 'Help _hob_ choose words for the stone' }],
      talk: {
        _hob_: [
          { id: 'back', by: '_hob_', say: 'Two! Then he is one up on me. He would be insufferable. Now the stonecutter wants words for his stone, and I cannot think of any.', replies: [
            { text: '"Aldo Pemm. One game up."', do: [{ choose: ['stone', 'game'] }], to: 'laugh' },
            { text: '"Aldo Pemm, miller of Reydale. A good friend."', do: [{ choose: ['stone', 'friend'] }], to: 'quiet' },
          ] },
          { id: 'laugh', by: '_hob_', say: 'One game up. Ha! Ha. He would love that. He would make me read it every week. Take this, and thank you.', replies: [
            { text: 'Good game, Hob.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
          { id: 'quiet', by: '_hob_', say: 'A good friend. Yes. Plain. He was plain. Take this, and thank you.', replies: [
            { text: 'Good game, Hob.', do: [{ gold: 200 }, { stage: 'success' }] },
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
