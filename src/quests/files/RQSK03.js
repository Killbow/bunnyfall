// Regional quests of Satakalaam, 3 of 10: the sword-school's yard. Lopadai.
// Rashid Quassar teaches the sword in Lopadai, in a yard the town lends him as long as one of his pupils wins in the
// arena each year. His knees are gone and his pupils are children. The quest's work is arena bouts (the act
// `arena-won`, src/arena/arenaBouts.js), fought for the school, then what he makes of how they were won.

export default {
  slug: 'RQSK03',
  title: 'Under the School\'s Name',
  switch: 'quests.satakalaam',
  note: 'Satakalaam region. Mechanic: arena bouts (arena-won) for a sword-school, then what its old master learns.',
  cast: {
    _home_: { place: 'building 5520678:8', name: 'The Sword-School' },
    _rashid_: { person: 'group Resident1 male local', at: '_home_', name: 'Rashid Quassar' },
  },
  pickup: { by: 'giver', who: '_rashid_' },
  rumours: [
    'The town wants the sword-school\'s yard back unless one of old Rashid\'s pupils wins in the arena this year. His oldest pupil is twelve.',
    'Rashid Quassar was a fine swordsman once. Now he teaches from a stool. Ask at the Sword-School if you can hold a blade.',
  ],
  messages: {
    1001: [
      'Wooden swords lean in a rack by the door of _home_. Out in the yard, a row of children are cutting at posts while',
      'an old man on a stool shouts the count.',
    ],
    1002: [
      'Three wins in any arena of the Bay, for the Lopadai sword-school.',
    ],
    1003: [
      'Three wins. Rashid Quassar will want to hear every one of them at _home_.',
    ],
    1010: [
      'The sword-school of Lopadai keeps its yard for another year.',
    ],
    1011: [
      'The sword-school of Lopadai has lost its yard.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the old swordmaster of Lopadai',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_rashid_', text: 'Talk to _rashid_' }],
      talk: {
        _rashid_: [
          { id: 'hello', by: '_rashid_', say: 'Elbow up, Tamir! Up! Sorry. You\'re not here to learn, are you? You have the look of somebody who already knows how.', replies: [
            { text: 'I heard you need a fighter.', to: 'yard' },
            { text: 'You still hold your shoulders like a fighter. What happened?', gate: { skill: 'Etiquette', at: 30 }, to: 'knees', else: 'yard' },
          ] },
          { id: 'knees', by: '_rashid_', say: 'My knees happened. Twenty years of lunging. I can still teach, but I can\'t stand up long enough to fight anyone.', replies: [
            { text: 'And the yard?', to: 'yard' },
          ] },
          { id: 'yard', by: '_rashid_', say: 'The town lends me this yard as long as someone from the school wins in the arena each year. My best pupil is twelve. I won\'t send a child into an arena.', replies: [
            { text: 'Then send me.', to: 'deal' },
            { text: 'I don\'t fight for other people\'s schools.' },
          ] },
          { id: 'deal', by: '_rashid_', say: 'Win three bouts, in any arena you like. I\'ll tell the council you fight for us. Then come back and tell me how you won.', replies: [
            { text: 'Three wins for the school.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'fight' }],
    },
    {
      id: 'fight',
      text: 'Win three arena bouts for the sword-school',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'won', kind: 'act', ref: 'arena-won', n: 3, text: 'Win three bouts in any arena of the Bay' }],
      ends: [{ when: 'done', to: 'back' }],
    },
    {
      id: 'back',
      text: 'Tell Rashid Quassar how you won',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'tell', kind: 'choose', ref: 'how', text: 'Tell _rashid_ how you won' }],
      talk: {
        _rashid_: [
          { id: 'back', by: '_rashid_', say: 'Three! Word came up from the coast. The yard\'s ours. Now tell me. How did you win them?', replies: [
            { text: 'Clean. Footwork, patience, and one good cut each time.', do: [{ choose: ['how', 'clean'] }], to: 'clean' },
            { text: 'Ugly. I hit first, kept hitting, and didn\'t stop.', do: [{ choose: ['how', 'ugly'] }], to: 'ugly' },
          ] },
          { id: 'clean', by: '_rashid_', say: 'Footwork and patience. That\'s what I teach, and nobody believes me. Now I can tell them a stranger won three bouts that way. Here, take this.', replies: [
            { text: 'Keep their elbows up.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'ugly', by: '_rashid_', say: 'Ha. Not what I teach, but a win\'s a win. Don\'t tell the children. Here, take this.', replies: [
            { text: 'Keep their elbows up.', do: [{ gold: 300 }, { stage: 'success' }] },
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
