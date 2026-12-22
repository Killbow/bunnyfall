// Regional quests of Dwynnen, 7 of 10: a squire's colours. Uphead Moor.
// Rowan Ashdown, a squire, must show his order's colours in the arena this season or lose his place, and his sword arm
// is broken. He asks the player to fight in his colours. The quest's work is winning arena bouts (the act `arena-won`),
// then whether Rowan tells his knight the truth.

export default {
  slug: 'RQDW07',
  title: 'Fighting in Borrowed Colours',
  switch: 'quests.dwynnen',
  note: 'Dwynnen region. Mechanic: arena bouts (arena-won) in a squire\'s colours; then whether he owns up to it.',
  cast: {
    _home_: { place: 'building 294699417:7', name: 'The Ashdown House' },
    _rowan_: { person: 'group Resident3 male local', at: '_home_', name: 'Rowan Ashdown' },
  },
  pickup: { by: 'giver', who: '_rowan_' },
  rumours: [
    'Young Rowan Ashdown broke his arm falling off the church roof, and now he\'s going to lose his place as a squire. He\'s moping at the Ashdown House.',
    'Every squire of the order has to show its colours in the arena once a season. Rowan Ashdown can\'t hold a spoon.',
    'Rowan Ashdown asked my brother to fight in his place. My brother laughed. Rowan didn\'t.',
  ],
  messages: {
    1001: [
      'A green and white surcoat lies folded on the bed in _home_. Its owner sits beside it with his right arm strapped',
      'to his chest.',
    ],
    1002: [
      'Rowan\'s colours are green and white with a black hound. Win two bouts in an arena wearing them. The big arena',
      'in Daggerfall is closest.',
    ],
    1003: [
      'Two wins in green and white. The heralds wrote the name of Rowan\'s order down both times. Rowan Ashdown is',
      'waiting at _home_.',
    ],
    1010: [
      'The squires of Uphead Moor say Rowan Ashdown is the luckiest of them all.',
    ],
    1011: [
      'Rowan Ashdown is still waiting for his arm to mend.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the squire of Uphead Moor',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_rowan_', text: 'Talk to _rowan_' }],
      talk: {
        _rowan_: [
          { id: 'hello', by: '_rowan_', say: 'Don\'t ask about the arm. Everybody asks about the arm. A squire has to fight in the order\'s colours once a season, and the season ends soon. If I don\'t, I\'m out.', replies: [
            { text: 'So you want someone to fight for you.', to: 'ask' },
            { text: 'Orders allow a proxy for a wounded squire. It\'s an old rule.', gate: { skill: 'Etiquette', at: 35 }, to: 'rule', else: 'ask' },
            { text: 'Sounds like you\'re out.' },
          ] },
          { id: 'rule', by: '_rowan_', say: 'Is it? Nobody told me that. Sir Gerrit never tells me anything. So it\'s allowed. Good. Then I\'m not asking you to cheat.', replies: [
            { text: 'What do you need?', to: 'ask' },
          ] },
          { id: 'ask', by: '_rowan_', say: 'Wear my colours in the arena and win two bouts. Just two. The heralds write down the order, not the face under the helm.', replies: [
            { text: 'Give me the surcoat.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Fight your own bouts.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'bouts' }],
    },
    {
      id: 'bouts',
      text: 'Win two arena bouts in Rowan\'s colours',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'won', kind: 'act', ref: 'arena-won', n: 2, text: 'Win two bouts in an arena' }],
      ends: [{ when: 'done', to: 'truth' }],
    },
    {
      id: 'truth',
      text: 'Tell _rowan_ about the bouts',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'truth', kind: 'choose', ref: 'own', text: 'Tell _rowan_ the bouts are won' }],
      talk: {
        _rowan_: [
          { id: 'back', by: '_rowan_', say: 'Two wins! In my colours! Sir Gerrit will be over the moon. Should I tell him it wasn\'t me?', replies: [
            { text: 'Tell him. He\'ll respect you more for it.', do: [{ choose: ['own', 'truth'] }], to: 'truth' },
            { text: 'Say nothing. The heralds wrote down your order. That\'s what counts.', do: [{ choose: ['own', 'quiet'] }], to: 'quiet' },
          ] },
          { id: 'truth', by: '_rowan_', say: 'You\'re right. I\'ll tell him tonight, before I lose my nerve. Here, it\'s my squire\'s purse for the season. You earned it more than I did.', replies: [
            { text: 'Mend that arm.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'quiet', by: '_rowan_', say: 'Nothing, then. It\'ll be our secret. Take half my purse. I\'ll need the rest for a new helm.', replies: [
            { text: 'Mend that arm.', do: [{ gold: 150 }, { stage: 'success' }] },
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
