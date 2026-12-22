// Regional quests of Dwynnen, 2 of 10: the thing in the water. Vanborne.
// Maura Fenwick's husband and son went out on the Bay in the Marigold and did not come back. A survivor of another
// boat saw the sea serpent. Maura wants it dead. The quest's work is slaying the sea serpent when it rises (the act
// `serpent-slain`, src/net/serpentClaims.js: a kill recorded for the player), then what to tell her.

export default {
  slug: 'RQDW02',
  title: 'What Took the Marigold',
  switch: 'quests.dwynnen',
  note: 'Dwynnen region. Mechanic: slay the sea serpent (serpent-slain); then how much of it to tell a widow.',
  cast: {
    _home_: { place: 'building 502348397:65539', name: 'The Fenwick House' },
    _maura_: { person: 'group Resident2 female local', at: '_home_', name: 'Maura Fenwick' },
  },
  pickup: { by: 'giver', who: '_maura_' },
  rumours: [
    'The Marigold went out from the coast with Tam Fenwick and his boy aboard. Only a bit of her rail came back. His widow wants a word with anyone who fights for pay. The Fenwick House.',
    'Maura Fenwick says it wasn\'t a storm that took her men. She says it was the serpent, and she\'ll pay to see it dead.',
    'They say a sea serpent comes up in the Bay some mornings, just before dawn. Most people who see it don\'t say so for long.',
  ],
  messages: {
    1001: [
      'A broken piece of painted rail leans by the door of _home_, a yellow flower still on it. The woman inside',
      'hasn\'t lit the fire.',
    ],
    1002: [
      'On the mornings it hunts, the sea serpent surfaces somewhere on the shipping lanes around dawn. The map shows',
      'the waters where it was seen. You will need a boat and good company.',
    ],
    1003: [
      'The serpent has gone down for the last time. Maura Fenwick is waiting to hear about it at _home_.',
    ],
    1010: [
      'Maura Fenwick has painted a new yellow flower on the Marigold\'s rail and hung it over her door.',
    ],
    1011: [
      'Maura Fenwick still hasn\'t lit her fire.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the widow of Vanborne',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_maura_', text: 'Talk to _maura_' }],
      talk: {
        _maura_: [
          { id: 'hello', by: '_maura_', say: 'People keep telling me it was a squall. There was no squall. Jory Pike was out the same morning and he saw it. Big as a church, he said, and it went straight for the Marigold.', replies: [
            { text: 'What do you want from me?', to: 'ask' },
            { text: 'Serpents don\'t usually go for small boats. Something drove it.', gate: { skill: 'Medical', at: 30 }, to: 'hunger', else: 'ask' },
            { text: 'I\'m sorry. I can\'t help.' },
          ] },
          { id: 'hunger', by: '_maura_', say: 'Jory said the same. Said it was thin, ribs showing, like it hadn\'t eaten in a year. I don\'t care why. I care that it\'s still out there.', replies: [
            { text: 'Then let\'s end it.', to: 'ask' },
          ] },
          { id: 'ask', by: '_maura_', say: 'I want it dead. I\'ve sold the nets and Tam\'s good coat. It\'s not much, but it\'s yours if you kill that thing.', replies: [
            { text: 'I\'ll kill it.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Keep your money.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'hunt' }],
    },
    {
      id: 'hunt',
      text: 'Slay the sea serpent',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'slay', kind: 'act', ref: 'serpent-slain', n: 1, text: 'Kill the sea serpent when it next rises in the Bay' }],
      ends: [{ when: 'done', to: 'tell' }],
    },
    {
      id: 'tell',
      text: 'Tell _maura_ the serpent is dead',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'tell', kind: 'choose', ref: 'told', text: 'Tell _maura_ how the serpent died' }],
      talk: {
        _maura_: [
          { id: 'back', by: '_maura_', say: 'Is it done? Tell me. Did it suffer?', replies: [
            { text: 'It did. It took a long time to die.', do: [{ choose: ['told', 'hard'] }], to: 'hard' },
            { text: 'It\'s dead. That\'s all that matters now. Light your fire, Maura.', gate: { skill: 'Etiquette', at: 35 }, do: [{ choose: ['told', 'gentle'] }], else: 'hard', to: 'gentle' },
          ] },
          { id: 'hard', by: '_maura_', say: 'Good. I hoped it would. Here. Every coin I have. I don\'t want it in the house.', replies: [
            { text: 'Take care of yourself.', do: [{ gold: 400 }, { stage: 'success' }] },
          ] },
          { id: 'gentle', by: '_maura_', say: 'My fire. I haven\'t... No. You\'re right. Tam would\'ve had it roaring by now. Take this, and thank you. I think I\'ll sleep tonight.', replies: [
            { text: 'Sleep well.', do: [{ gold: 400 }, { stage: 'success' }] },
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
