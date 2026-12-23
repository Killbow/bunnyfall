// Regional quests of Satakalaam, 2 of 10: the mail by sea. Pheonirila.
// Hasan Mazrui writes and reads letters for half of Pheonirila, and every one of them goes out with his brother-in-law's
// caravan, slowly. A ship's master has offered to carry the mail instead. Hasan won't trust a sailor's word on how
// fast the sea is. The quest's work is one voyage from a port to another (the act `port-reached`,
// src/systems/naval/harbourOffice.js), then telling him which way the letters should go.

export default {
  slug: 'RQSK02',
  title: 'The Mail by Sea',
  switch: 'quests.satakalaam',
  note: 'Satakalaam region. Mechanic: sail from one port to another (port-reached), then advise a letter-writer: sea, caravan or both.',
  cast: {
    _home_: { place: 'building 102016646:131330', name: 'The Letter-Writer\'s House' },
    _hasan_: { person: 'group Resident1 male local', at: '_home_', name: 'Hasan Mazrui' },
  },
  pickup: { by: 'giver', who: '_hasan_' },
  rumours: [
    'A letter from Pheonirila takes three weeks to reach Sentinel by caravan. Hasan the letter-writer wants to know if a ship can beat that. Ask at the Letter-Writer\'s House.',
    'Hasan Mazrui\'s brother-in-law runs the caravan that carries the town\'s mail. Hasan says it\'s slow. His brother-in-law says Hasan is ungrateful.',
    'If you can\'t write, Hasan Mazrui will do it for you, and he won\'t tell a soul what you said. Not even his wife, and she\'s asked.',
  ],
  messages: {
    1001: [
      'Letters are tied in bundles all over _home_, each with a name on a tag. A thin man with ink on his fingers',
      'is trying to fit one more bundle into a sack that is already full.',
    ],
    1002: [
      'Hasan wants to know how the sea really goes. Sail from one harbour to another, on a ship of your own, and',
      'come back and tell him.',
    ],
    1003: [
      'You\'ve made the run from port to port and you know what the sea is like. Hasan Mazrui is waiting at _home_.',
    ],
    1010: [
      'The letters of Pheonirila go out faster than they used to. Hasan Mazrui is very pleased with himself.',
    ],
    1011: [
      'The letters of Pheonirila still go by caravan, slowly.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the letter-writer of Pheonirila',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_hasan_', text: 'Talk to _hasan_' }],
      talk: {
        _hasan_: [
          { id: 'hello', by: '_hasan_', say: 'A woman came in yesterday. Her son wrote from Sentinel to say he\'d be home for her birthday. The letter got here a week after he did. That\'s my brother-in-law\'s caravan for you.', replies: [
            { text: 'So send them by ship.', to: 'ship' },
            { text: 'A ship\'s faster in good weather. In bad, a letter can sit in port for days.', gate: { skill: 'Mercantile', at: 30 }, to: 'weather', else: 'ship' },
            { text: 'Sounds like a family matter.' },
          ] },
          { id: 'weather', by: '_hasan_', say: 'You see? That\'s exactly what nobody will tell me straight. The captain says the sea is always quick. My brother-in-law says it\'s always drowning. Someone has to go and look.', replies: [
            { text: 'And that someone is me.', to: 'ship' },
          ] },
          { id: 'ship', by: '_hasan_', say: 'A captain has offered to carry the mail. But a captain will say anything to get paid. Sail from one harbour to another yourself, and tell me how it really went. I\'ll pay for the trouble.', replies: [
            { text: 'I\'ll make the run.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'I don\'t have a ship to spare.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'sail' }],
    },
    {
      id: 'sail',
      text: 'Sail from one port to another',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'run', kind: 'act', ref: 'port-reached', n: 1, text: 'Sail your ship from one harbour into another' }],
      ends: [{ when: 'done', to: 'advise' }],
    },
    {
      id: 'advise',
      text: 'Tell _hasan_ how the mail should go',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'advise', kind: 'choose', ref: 'route', text: 'Tell _hasan_ whether to send the letters by sea' }],
      talk: {
        _hasan_: [
          { id: 'back', by: '_hasan_', say: 'Well? Don\'t spare my feelings. Or my brother-in-law\'s, come to that. Which way should the letters go?', replies: [
            { text: 'By sea. It\'s faster, and the ship got there in one piece.', do: [{ choose: ['route', 'sea'] }], to: 'sea' },
            { text: 'Keep the caravan. It\'s slow, but it gets there.', do: [{ choose: ['route', 'caravan'] }], to: 'caravan' },
            { text: 'Send the urgent ones by sea and the rest by caravan. Everyone gets paid.', gate: { skill: 'Mercantile', at: 35 }, do: [{ choose: ['route', 'both'] }], else: 'caravan', to: 'both' },
          ] },
          { id: 'sea', by: '_hasan_', say: 'Then the sea it is. My brother-in-law won\'t speak to me at supper for a month. That\'s a month of quiet suppers. Here, with my thanks.', replies: [
            { text: 'Enjoy the quiet.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'caravan', by: '_hasan_', say: 'Slow and sure. Well, I asked, and you went and looked, which is more than anyone else did. Here. Don\'t tell my brother-in-law you agreed with him.', replies: [
            { text: 'I won\'t.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'both', by: '_hasan_', say: 'Urgent by sea, the rest by road. And I charge a little more for urgent. Why didn\'t I think of that? Take this, and a bit extra. You\'ve just paid for it.', replies: [
            { text: 'Glad to help.', do: [{ gold: 350 }, { stage: 'success' }] },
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
