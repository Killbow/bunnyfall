// Regional quests of the Alik'r Desert, 5 of 10: a dowry blade. Ramehtor.
// By Ramehtor custom a bride's dowry holds a blade made for her by a hand outside the family. Khadija's family has no
// such friend. The quest's work is crafting a piece (the act `piece-crafted`), then presenting it, where the custom
// asks the maker to say a word over it.

export default {
  slug: 'RQAK05',
  title: 'A Blade for the Dowry',
  switch: 'quests.alikr',
  note: 'Alik\'r region. Mechanic: craft a piece (piece-crafted) for a bride\'s dowry, then the maker\'s blessing.',
  cast: {
    _home_: { place: 'building 123112886:5', name: 'The Bride\'s House' },
    _khadija_: { person: 'group Resident2 female local', at: '_home_', name: 'Khadija Rameh' },
  },
  pickup: { by: 'giver', who: '_khadija_' },
  rumours: [
    'Khadija Rameh is to be married, and her dowry wants a blade made by a stranger\'s hand. Her family knows nobody. The Bride\'s House.',
    'An old Ramehtor custom: a bride carries a blade into her marriage, made by someone who owes her nothing.',
    'The Rameh family came from the coast. They have no old friends in Ramehtor yet.',
  ],
  messages: {
    1001: [
      'Silks, brass pots and a carved chest fill _home_: a dowry, nearly complete. A young woman is folding linen into the',
      'chest, and there is an empty space at the top of it the length of a blade.',
    ],
    1002: [
      'Khadija wants a piece of your own making. Craft anything; the custom cares about the hand, not the thing.',
    ],
    1003: [
      'You have made something with your own hands. Khadija Rameh is waiting at _home_, with the dowry chest open.',
    ],
    1010: [
      'Khadija Rameh was married in Ramehtor, and her dowry chest held a stranger\'s blade, as the custom wants.',
    ],
    1011: [
      'There is an empty space at the top of Khadija Rameh\'s dowry chest.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the bride of Ramehtor',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_khadija_', text: 'Talk to _khadija_' }],
      talk: {
        _khadija_: [
          { id: 'hello', by: '_khadija_', say: 'The custom says the blade must be made by somebody who owes me nothing, so it does not bring old debts into the marriage. We have been here two years. Everybody owes us something.', replies: [
            { text: 'I owe you nothing. I will make it.', to: 'yes' },
            { text: 'Does it have to be a blade? The custom says "a made thing".', gate: { skill: 'Etiquette', at: 30 }, to: 'thing', else: 'yes' },
            { text: 'Buy one.' },
          ] },
          { id: 'thing', by: '_khadija_', say: 'A made thing. Is that right? My grandmother said blade. Then anything you make with your hands will do. Oh, that is easier.', replies: [
            { text: 'Then I will make something.', to: 'yes' },
          ] },
          { id: 'yes', by: '_khadija_', say: 'Make it yourself, anything, and bring it here. Then you say a word over it, for the marriage. That is the custom.', replies: [
            { text: 'I will make it.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'craft' }],
    },
    {
      id: 'craft',
      text: 'Make something for the dowry',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'craft', kind: 'act', ref: 'piece-crafted', n: 1, text: 'Craft a piece with your own hands' }],
      ends: [{ when: 'done', to: 'word' }],
    },
    {
      id: 'word',
      text: 'Say a word over the dowry',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'word', kind: 'choose', ref: 'word', text: 'Give _khadija_ your word for the marriage' }],
      talk: {
        _khadija_: [
          { id: 'ask', by: '_khadija_', say: 'It is beautiful. It goes here, on top. Now the word. What do you wish the marriage?', replies: [
            { text: 'Long years and short quarrels.', do: [{ choose: ['word', 'years'] }], to: 'done' },
            { text: 'Water in the well and a fire in the hearth.', do: [{ choose: ['word', 'water'] }], to: 'done' },
            { text: 'That you never need this.', do: [{ choose: ['word', 'never'] }], to: 'done' },
          ] },
          { id: 'done', by: '_khadija_', say: 'I will remember it. Mother is crying in the kitchen; she will pretend she is not. Here, the custom says the maker is paid in silver.', replies: [
            { text: 'Be happy, Khadija.', do: [{ gold: 200 }, { stage: 'success' }] },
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
