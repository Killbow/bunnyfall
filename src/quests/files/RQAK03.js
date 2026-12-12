// Regional quests of the Alik'r Desert, 3 of 10: a debt at cards. Anteliiga.
// Caravan master Bashir lost his best camel at cards to a trader who will not sell it back, but will stake it again
// against a known winner. The quest's work is winning card hands (the act `cards-won`), then a last hand against the
// trader, where Mercantile reads his bluff and Streetwise sees his signal to a partner.

export default {
  slug: 'RQAK03',
  title: 'The Camel Called Patience',
  switch: 'quests.alikr',
  note: 'Alik\'r region. Mechanic: card games (cards-won), then a last hand read by Mercantile or Streetwise, or lost.',
  cast: {
    _home_: { place: 'building 347574925:262402', name: 'The Caravan House' },
    _bashir_: { person: 'group Resident1 male local', at: '_home_', name: 'Bashir Antel' },
    _tav_: { place: 'local tavern' },
    _trader_: { person: 'group Shopkeeper male local', at: '_tav_', name: 'Qadir the Trader' },
    _deed_: { item: 'deed' },
  },
  pickup: { by: 'giver', who: '_bashir_' },
  rumours: [
    'Bashir Antel lost his lead camel at cards. Patience, she is called. Forty crossings of the Alik\'r and she never lost the road. The Caravan House, if you can play.',
    'Qadir the Trader won a camel at cards and is asking twice its price. Bashir cannot pay it.',
    'A caravan without its lead camel does not cross the Alik\'r. Bashir\'s men are sitting idle.',
  ],
  messages: {
    1001: [
      'Saddles, water skins and rope fill the courtyard of _home_, all packed and going nowhere. A caravan master sits',
      'on a saddle with his head in his hands.',
    ],
    1002: [
      'Qadir the Trader drinks at _tav_. He holds the bill of sale for Patience.',
    ],
    1003: [
      'You have won three hands, and the card tables talk. Qadir the Trader has sent word: one hand, Patience against',
      'your purse, tonight at _tav_.',
    ],
    1004: [
      'The bill of sale for Patience is in your pack. Bashir Antel is waiting at _home_.',
    ],
    1010: [
      'Bashir Antel\'s caravan has left Anteliiga with Patience at its head.',
    ],
    1011: [
      'Bashir Antel\'s caravan is still in Anteliiga, and Qadir the Trader has a camel to sell.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the caravan master',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_bashir_', text: 'Talk to _bashir_' }],
      talk: {
        _bashir_: [
          { id: 'hello', by: '_bashir_', say: 'Patience. My lead camel. Forty crossings. I bet her on a hand I was sure of, and Qadir was surer. Now he wants twice her price, and my caravan sits.', replies: [
            { text: 'Then I will win her back.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Buy another camel.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'meet' }],
    },
    {
      id: 'meet',
      text: 'Find Qadir the Trader',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'meet', kind: 'talk', ref: '_trader_', text: 'Talk to _trader_ at _tav_' }],
      talk: {
        _trader_: [
          { id: 'hello', by: '_trader_', say: 'Bashir sent you? He is a bad player and a good man. I will stake the camel, yes. Against someone who has won. Win three hands, anywhere, and come back.', replies: [
            { text: 'Three hands.' },
          ] },
        ],
      },
      ends: [{ when: 'talked _trader_', to: 'win' }],
    },
    {
      id: 'win',
      text: 'Win three hands of cards',
      objectives: [{ id: 'hands', kind: 'act', ref: 'cards-won', n: 3, text: 'Win three hands of cards, at any table' }],
      ends: [{ when: 'done', to: 'hand' }],
    },
    {
      id: 'hand',
      text: 'Play Qadir for Patience',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'hand', kind: 'choose', ref: 'hand', text: 'Play _trader_ for Patience at _tav_' }],
      talk: {
        _trader_: [
          { id: 'deal', by: '_trader_', say: 'Sit. One hand. Patience against your purse. I raise. Your move.', replies: [
            { text: 'You touched your ear before you raised. That was not for me; it was for your friend behind me.', gate: { skill: 'Streetwise', at: 40 }, else: 'lost', to: 'caught' },
            { text: 'You are bluffing. A man with a hand does not raise that fast.', gate: { skill: 'Mercantile', at: 40 }, else: 'lost', to: 'called' },
            { text: 'I fold.', to: 'lost' },
          ] },
          { id: 'caught', by: '_trader_', say: 'Ah. You saw that. Then you saw too much. Take the paper. Tell Bashir I said he plays better than he thinks.', replies: [
            { text: 'Thank you, Qadir.', do: [{ give: '_deed_' }, { choose: ['hand', 'won'] }] },
          ] },
          { id: 'called', by: '_trader_', say: 'Two sixes. You are right; it was a bluff. A good one, I thought. Take the camel. Here is her paper.', replies: [
            { text: 'Good game.', do: [{ give: '_deed_' }, { choose: ['hand', 'won'] }] },
          ] },
          { id: 'lost', by: '_trader_', say: 'Three crowns. Your purse is mine, friend, and Patience is still mine. Better luck in the morning.', replies: [
            { text: 'Good game.', do: [{ choose: ['hand', 'lost'] }] },
          ] },
        ],
      },
      ends: [
        { when: 'choice hand is won', to: 'home' },
        { when: 'choice hand is lost', to: 'tell' },
      ],
    },
    {
      id: 'home',
      text: 'Bring Patience back to Bashir',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'home', kind: 'talk', ref: '_bashir_', text: 'Give the bill of sale to _bashir_' }],
      talk: {
        _bashir_: [
          { id: 'back', by: '_bashir_', say: 'That is her paper! Patience! The caravan goes tomorrow. Here, your share of the first crossing, paid now.', replies: [
            { text: 'Safe roads.', do: [{ take: '_deed_' }, { gold: 300 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
    {
      id: 'tell',
      text: 'Tell Bashir you lost',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'tell', kind: 'talk', ref: '_bashir_', text: 'Tell _bashir_ the hand was lost' }],
      talk: {
        _bashir_: [
          { id: 'lost', by: '_bashir_', say: 'You lost too. Well. Now we are both bad players. I will save for her price. It will take a year.', replies: [
            { text: 'I am sorry.', do: [{ stage: 'failure' }] },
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
