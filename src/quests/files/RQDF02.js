// Regional quests of the Daggerfall region, 2 of 10: cards. Charing.
// Edric Wyndham lost the deed to his family's orchard at cards to a sharp called Sallow Pike, who drinks at the town's
// tavern. Pike will stake the deed against a player who has proved they can win: the quest's work is winning hands at
// any card table in the Bay (the act `cards-won`, src/cards/). At the last table a Streetwise eye sees the marked
// deck; without it, Pike's hired arm settles things.

export default {
  slug: 'RQDF02',
  title: 'The Orchard on the Table',
  switch: 'quests.daggerfall',
  note: 'Daggerfall region. Mechanic: card games (cards-won), then a showdown: Streetwise spots the marked deck, or a fight.',
  cast: {
    _home_: { place: 'building 4326545:131334', name: 'Wyndham House' },
    _edric_: { person: 'group Resident1 male local', at: '_home_', name: 'Edric Wyndham' },
    _tav_: { place: 'local tavern' },
    _pike_: { person: 'group Resident3 male local', at: '_tav_', name: 'Sallow Pike' },
    _deed_: { item: 'deed' },
    _arm_: { foe: 'is 1 Rogue' },
  },
  pickup: { by: 'giver', who: '_edric_' },
  rumours: [
    'Young Wyndham bet his father\'s orchard on a pair of knights. Sallow Pike had three. Ask at Wyndham House if you want the rest.',
    'Sallow Pike has never lost a hand in Charing. Some say that is skill. Edric Wyndham says otherwise.',
    'The Wyndham orchard has fed Charing since King Camaron\'s day. Now a card player owns it.',
  ],
  messages: {
    1001: [
      'Wyndham House is too big for the one young man living in it. Half the rooms are shut. He is sitting in the',
      'one that is not, at _home_.',
    ],
    1002: [
      'Sallow Pike drinks at _tav_ every night, Edric says, with the deed in his coat.',
    ],
    1003: [
      'Word moves fast among card players. By the time you have won your third hand, Sallow Pike knows your name, and',
      'he has sent word that he will play you for the deed tonight at _tav_.',
    ],
    1004: [
      'The deed to the Wyndham orchard is yours to give or keep. Edric Wyndham is waiting at _home_.',
    ],
    1010: [
      'There are apples at the Charing market again this autumn.',
    ],
    1011: [
      'The Wyndham orchard has a new owner, and Wyndham House is up for sale.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the heir of Wyndham House',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_edric_', text: 'Talk to _edric_' }],
      talk: {
        _edric_: [
          { id: 'hello', by: '_edric_', say: 'Three hundred years my family has grown apples on the west road. I lost the deed in one evening, on one hand, to one man.', replies: [
            { text: 'Then win it back.', to: 'cannot' },
            { text: 'Were you cheated?', gate: { skill: 'Streetwise', at: 30 }, to: 'cheat', else: 'cannot' },
            { text: 'A gambler\'s debt is a gambler\'s debt.' },
          ] },
          { id: 'cannot', by: '_edric_', say: 'I cannot play him again. I have nothing left to stake, and he only sits down with people who win. Pike likes a winner. He likes taking their money most of all.', replies: [
            { text: 'Then I will become a winner he wants to play.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Good luck to you.' },
          ] },
          { id: 'cheat', by: '_edric_', say: 'I think so. He never shuffles. He lets you shuffle, and smiles. But I could never see how.', replies: [
            { text: 'I will see how.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'meet' }],
    },
    {
      id: 'meet',
      text: 'Find Sallow Pike at the tavern',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'meet', kind: 'talk', ref: '_pike_', text: 'Talk to _pike_ at _tav_' }],
      talk: {
        _pike_: [
          { id: 'hello', by: '_pike_', say: 'The Wyndham boy sent you. I can smell apples on you. No, I will not hand you the deed. I might play you for it, if you were anybody.', replies: [
            { text: 'What would make me anybody?', to: 'terms' },
          ] },
          { id: 'terms', by: '_pike_', say: 'Win three hands. Anywhere in the Bay, any table, any game. Do that and come back with your purse, and we will see.', replies: [
            { text: 'Three hands. Then you play me.', do: [{ choose: ['terms', 'set'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice terms is set', to: 'win' }],
    },
    {
      id: 'win',
      text: 'Make a name at the card tables',
      objectives: [{ id: 'hands', kind: 'act', ref: 'cards-won', n: 3, text: 'Win three hands of cards, at any table' }],
      ends: [{ when: 'done', to: 'showdown' }],
    },
    {
      id: 'showdown',
      text: 'Play Sallow Pike for the deed',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'play', kind: 'choose', ref: 'hand', text: 'Play _pike_ for the deed at _tav_' }],
      talk: {
        _pike_: [
          { id: 'deal', by: '_pike_', say: 'There you are. Sit. The deed against everything in your purse. You shuffle, friend. I insist.', replies: [
            { text: 'Your deck is marked. Pinpricks on the knights.', gate: { skill: 'Streetwise', at: 45 }, to: 'caught', else: 'lose' },
            { text: 'Deal.', to: 'lose' },
            { text: 'Not tonight.' },
          ] },
          { id: 'caught', by: '_pike_', say: 'Keep your voice down. Half this room has lost to me. Take the paper and go, and we never met.', replies: [
            { text: 'Gladly.', do: [{ give: '_deed_' }, { choose: ['hand', 'caught'] }] },
          ] },
          { id: 'lose', by: '_pike_', say: 'Three knights. Again. Oh, do not look at me like that. Rennick, see our friend out.', replies: [
            { text: 'I am not leaving without that deed.', do: [{ choose: ['hand', 'fight'] }] },
          ] },
        ],
      },
      ends: [
        { when: 'choice hand is caught', to: 'return' },
        { when: 'choice hand is fight', to: 'brawl' },
      ],
    },
    {
      id: 'brawl',
      text: 'Deal with Sallow Pike\'s hired arm',
      tasks: [{ do: ['create foe _arm_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'arm', kind: 'defeat', ref: '_arm_', n: 1, text: 'Defeat _pike_\'s hired arm' }],
      ends: [{ when: 'done', to: 'return', do: ['give pc _deed_'] }],
    },
    {
      id: 'return',
      text: 'Bring the deed back to Wyndham House',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'fate', kind: 'choose', ref: 'deed', text: 'Give the deed to _edric_, or keep it' }],
      talk: {
        _edric_: [
          { id: 'back', by: '_edric_', say: 'Is that it? Is that my grandfather\'s hand on it?', replies: [
            { text: 'It is. Keep it out of card games.', do: [{ take: '_deed_' }, { choose: ['deed', 'returned'] }, { gold: 300 }, { stage: 'success' }] },
            { text: 'It is, and I won it fairly. I am keeping it.', do: [{ choose: ['deed', 'kept'] }], to: 'kept' },
          ] },
          { id: 'kept', by: '_edric_', say: 'Then you are no better than him. Go on. Get out of my house while it is still mine.', replies: [
            { text: 'Good day.', do: [{ stage: 'failure' }] },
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
