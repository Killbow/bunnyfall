// Regional quests of the Ilessan Hills, 2 of 10: the harvest supper hand. Gothmarket.
// Every harvest supper the Pruetts and the Dunnings play cards, and the losing family ploughs the winner's long field.
// Walt Pruett always played for his side. He died in the spring, and his widow Mab needs someone to sit in his chair.
// The quest's work is winning hands of cards at any table (the act `cards-won`), then the supper itself, where the
// player can win for the Pruetts or quietly let the Dunnings, whose barn burned this summer, take the hand.

export default {
  slug: 'RQIH02',
  title: 'Walt\'s Chair',
  switch: 'quests.ilessan',
  note: 'Ilessan Hills. Mechanic: card games (cards-won) as practice, then win the harvest hand or let a burned-out neighbour have it.',
  cast: {
    _home_: { place: 'building 495029104:1', name: 'The Pruett House' },
    _mab_: { person: 'group Resident2 female local', at: '_home_', name: 'Mab Pruett' },
  },
  pickup: { by: 'giver', who: '_mab_' },
  rumours: [
    'The Pruetts haven\'t lost the harvest hand in nine years. But Walt Pruett\'s gone, and Mab needs someone to play in his place. The Pruett House.',
    'Whoever loses the harvest hand in Gothmarket ploughs the other family\'s long field. The Dunnings say they\'ve ploughed it so often they could do it asleep.',
    'The Dunnings lost their barn to a lightning strike in high summer. They\'re still sleeping half the family in the hayloft of a neighbour.',
  ],
  messages: {
    1001: [
      'A chair stands empty by the hearth in _home_, a deck of worn cards on its seat. An old woman is knitting beside',
      'it and doesn\'t look at it once.',
    ],
    1002: [
      'Mab wants to know you can hold your own before you sit in Walt\'s chair. Win three hands of cards, at any table',
      'you like, then come back.',
    ],
    1003: [
      'You\'ve won your three hands. It\'s the night of the harvest supper, and the cards are dealt at _home_.',
    ],
    1010: [
      'In Gothmarket, they still talk about the harvest supper the year Walt Pruett\'s chair was filled.',
    ],
    1011: [
      'Walt Pruett\'s chair stayed empty at the harvest supper.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the widow of Gothmarket',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_mab_', text: 'Talk to _mab_' }],
      talk: {
        _mab_: [
          { id: 'hello', by: '_mab_', say: 'Walt played the harvest hand for forty years. Won it the last nine. Now the Dunnings are asking who\'ll sit in his chair, and I can\'t tell a knave from a nine.', replies: [
            { text: 'What happens if nobody plays?', to: 'stakes' },
            { text: 'Your sons can\'t play?', gate: { skill: 'Streetwise', at: 20 }, to: 'sons', else: 'stakes' },
            { text: 'Find someone from the village.' },
          ] },
          { id: 'sons', by: '_mab_', say: 'My sons can shear a ewe in the time it takes you to blink. Put cards in their hands and they hold them up so the whole room can see. Walt never could teach them.', replies: [
            { text: 'And if nobody plays?', to: 'stakes' },
          ] },
          { id: 'stakes', by: '_mab_', say: 'Then we forfeit and we plough the Dunnings\' field. I\'d rather not. Win three hands somewhere first, so I know you won\'t shame us, and the chair\'s yours.', replies: [
            { text: 'I\'ll go and win some hands.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'I\'m no card player.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'practise' }],
    },
    {
      id: 'practise',
      text: 'Win three hands of cards',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'hands', kind: 'act', ref: 'cards-won', n: 3, text: 'Win three hands of cards, at any table' }],
      ends: [{ when: 'done', to: 'supper' }],
    },
    {
      id: 'supper',
      text: 'Play the harvest hand at _home_',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'supper', kind: 'choose', ref: 'hand', text: 'Play the harvest hand for _mab_' }],
      talk: {
        _mab_: [
          { id: 'back', by: '_mab_', say: 'Sit, sit. That\'s old Gil Dunning across from you. He looks tired, doesn\'t he? Sleeping in someone else\'s hayloft will do that. Right. Last card. It\'s yours to play.', replies: [
            { text: 'Play the winning card. Walt\'s chair keeps its record.', do: [{ choose: ['hand', 'won'] }], to: 'won' },
            { text: 'Play the wrong card on purpose. Let the Dunnings have this one.', do: [{ choose: ['hand', 'let'] }], to: 'let' },
          ] },
          { id: 'won', by: '_mab_', say: 'Ten years! Walt would have stood on the table. Gil took it well enough. Here, this was Walt\'s winnings jar. He\'d want it to go to whoever kept his chair warm.', replies: [
            { text: 'Thank you, Mab.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
          { id: 'let', by: '_mab_', say: 'I saw that. Don\'t pretend you didn\'t. Gil Dunning went pink and couldn\'t speak. We\'ll plough his field this spring and he\'ll put his barn up quicker for it. Walt would have done the same. Here.', replies: [
            { text: 'He\'ll need the help.', do: [{ gold: 200 }, { stage: 'success' }] },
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
