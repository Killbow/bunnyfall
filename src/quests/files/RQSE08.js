// Regional quests of Sentinel, 8 of 10: a gem socket. Berbinbia.
// Leyla the gem-cutter has two apprentices and one place at her bench. She sets a stranger the same test she set them:
// fit a gem into a piece of gear. The quest's work is socketing a gem (the act `gem-socketed`, src/items/reforge.js),
// then judging the apprentices' work, where an eye for stones sees what Leyla did not.

export default {
  slug: 'RQSE08',
  title: 'The Third Setting',
  switch: 'quests.sentinel',
  note: 'Sentinel region. Mechanic: socket a gem (gem-socketed), then judge two apprentices\' work for the gem-cutter.',
  cast: {
    _home_: { place: 'building 500577136:65538', name: 'The Gem-Cutter\'s House' },
    _leyla_: { person: 'group Shopkeeper female local', at: '_home_', name: 'Leyla Sarrah' },
  },
  pickup: { by: 'giver', who: '_leyla_' },
  rumours: [
    'Leyla Sarrah has two apprentices and one bench. She says she will let a stranger decide. The Gem-Cutter\'s House in Berbinbia.',
    'Leyla\'s apprentices have not spoken to each other in a month. One of them will be gone by summer.',
    'Leyla Sarrah cut the stones in the Queen\'s second crown. Or so Leyla Sarrah says.',
  ],
  messages: {
    1001: [
      'Loupes, files and tiny hammers lie in rows on the bench in _home_. Two young people sit at either end of it, not',
      'looking at each other. The gem-cutter between them looks very tired.',
    ],
    1002: [
      'Leyla wants to see you set a stone yourself first, so you know what you are judging. Socket a gem into any piece',
      'of gear.',
    ],
    1003: [
      'Your setting holds, and you know now how hard it is to get the claws even. Leyla Sarrah has laid out her',
      'apprentices\' two pieces at _home_.',
    ],
    1010: [
      'Leyla Sarrah has chosen her apprentice, and the other one has a letter of introduction to a jeweller in Sentinel.',
    ],
    1011: [
      'Leyla Sarrah still has two apprentices and one bench.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the gem-cutter',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_leyla_', text: 'Talk to _leyla_' }],
      talk: {
        _leyla_: [
          { id: 'hello', by: '_leyla_', say: 'I love them both, and I can only keep one. I have looked at their settings until my eyes hurt. A stranger\'s eye, that is what I need. But not an ignorant eye.', replies: [
            { text: 'What would make my eye less ignorant?', to: 'test' },
            { text: 'You are too close to it. Anyone would be.', gate: { skill: 'Etiquette', at: 25 }, to: 'close', else: 'test' },
            { text: 'Choose by drawing straws.' },
          ] },
          { id: 'close', by: '_leyla_', say: 'Yes. I taught them both. I see my own hands in their work, not theirs.', replies: [
            { text: 'Then let me look.', to: 'test' },
          ] },
          { id: 'test', by: '_leyla_', say: 'Set a stone yourself. Any gem, any piece of gear. Then you will know what a good setting costs. Come back and judge.', replies: [
            { text: 'I will set a stone.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'set' }],
    },
    {
      id: 'set',
      text: 'Set a gem yourself',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'gem', kind: 'act', ref: 'gem-socketed', n: 1, text: 'Socket a gem into a piece of gear' }],
      ends: [{ when: 'done', to: 'judge' }],
    },
    {
      id: 'judge',
      text: 'Judge the apprentices\' work',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'judge', kind: 'choose', ref: 'pick', text: 'Tell _leyla_ which apprentice to keep' }],
      talk: {
        _leyla_: [
          { id: 'show', by: '_leyla_', say: 'Samir\'s ring, Hana\'s brooch. Samir\'s is brighter. Hana\'s is plainer. Which would you keep?', replies: [
            { text: 'Samir\'s. It shines.', do: [{ choose: ['pick', 'samir'] }], to: 'samir' },
            { text: 'Hana\'s. Samir cut his stone thin to make it shine; it will crack.', gate: { skill: 'Mercantile', at: 35 }, else: 'samir', to: 'hana' },
          ] },
          { id: 'samir', by: '_leyla_', say: 'Samir, then. He will be pleased. I will find Hana a place somewhere; she deserves one. Here, for your eye.', replies: [
            { text: 'Good luck to them both.', do: [{ choose: ['pick', 'samir'] }, { gold: 200 }, { stage: 'success' }] },
          ] },
          { id: 'hana', by: '_leyla_', say: 'Thin. Gods. You are right, look, you can see the light through the back of it. I would have sold that. Hana stays. Here, and thank you.', replies: [
            { text: 'Good luck to them both.', do: [{ choose: ['pick', 'hana'] }, { gold: 300 }, { stage: 'success' }] },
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
