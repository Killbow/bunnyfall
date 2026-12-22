// Regional quests of Glenpoint, 6 of 10: telling the bees. Singvale.
// Old Fanch Caradec kept bees behind his cottage for fifty years, and he died last week. By Glenpoint custom someone
// has to tell the bees, or they leave. His daughter Nolwenn can't face it. The quest's work is using an item in the
// right place (the objective kind `use`): the player reads her note aloud at the hives behind his house, then helps
// her decide what happens to them.

export default {
  slug: 'RQGP06',
  title: 'Telling the Bees',
  switch: 'quests.glenpoint',
  note: 'Glenpoint region. Mechanic: use an item in place to tell a dead beekeeper\'s bees, then who keeps the hives.',
  cast: {
    _home_: { place: 'building 2166310:2', name: 'The Beekeeper\'s Daughter\'s House' },
    _nolwenn_: { person: 'group Resident2 female local', at: '_home_', name: 'Nolwenn Caradec' },
    _hives_: { place: 'local house2' },
    _note_: { item: 'letter' },
  },
  pickup: { by: 'giver', who: '_nolwenn_' },
  rumours: [
    'Fanch Caradec\'s bees are still humming behind his cottage, and he\'s a week in the ground. Somebody has to tell them.',
    'Nolwenn Caradec won\'t go near her father\'s hives. She says if she starts talking to them, she won\'t stop crying. Try the Beekeeper\'s Daughter\'s House.',
    'If nobody tells the bees their keeper has died, they\'ll pack up and leave. Everybody in Singvale knows that.',
  ],
  messages: {
    1001: [
      'Every surface in _home_ has a jar of honey on it, some full, some half-eaten. A young woman in a black shawl is',
      'tying a strip of black cloth into a bow, badly, for the third time.',
    ],
    1002: [
      'Nolwenn gives you a folded note in her careful hand, and the black bow. Her father\'s cottage, with the hives',
      'behind it, is _hives_.',
    ],
    1003: [
      'The humming is loud here, all around the hives. Read the note to them.',
    ],
    1004: [
      'You read the note out, every word, and tie the bow to the nearest hive. The humming drops to a low, steady sound,',
      'and the bees go back in. Nolwenn Caradec is waiting at _home_.',
    ],
    1010: [
      'The bees behind old Fanch Caradec\'s cottage stayed. There\'ll be Singvale honey this autumn.',
    ],
    1011: [
      'The hives behind Fanch Caradec\'s cottage are empty.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the beekeeper\'s daughter in Singvale',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_nolwenn_', text: 'Talk to _nolwenn_' }],
      talk: {
        _nolwenn_: [
          { id: 'hello', by: '_nolwenn_', say: 'My father died last week. His bees don\'t know yet. Somebody has to go and tell them, or they\'ll swarm and leave. It should be me. I can\'t.', replies: [
            { text: 'What do I have to do?', to: 'how' },
            { text: 'You tell them everything, don\'t you? Not just the death.', gate: { skill: 'Etiquette', at: 25 }, to: 'all', else: 'how' },
            { text: 'They\'re bees. They\'ll manage.' },
          ] },
          { id: 'all', by: '_nolwenn_', say: 'You know the custom. Yes, everything. Who died, who keeps them now, that they\'re still loved. I wrote it all down. I just can\'t say it out loud.', replies: [
            { text: 'I\'ll say it for you.', to: 'how' },
          ] },
          { id: 'how', by: '_nolwenn_', say: 'I wrote them a note. Read it to them at the hives, all of it, and tie this bow on. That\'s all. Would you?', replies: [
            { text: 'I\'ll go and tell them.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not today.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'go' }],
    },
    {
      id: 'go',
      text: 'Go to Fanch Caradec\'s cottage',
      tasks: [{ do: ['get item _note_', 'say 1002'] }],
      objectives: [{ id: 'in', kind: 'go', ref: '_hives_', text: 'Go to _hives_' }],
      ends: [{ when: 'done', to: 'tell' }],
    },
    {
      id: 'tell',
      text: 'Tell the bees',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'read', kind: 'use', ref: '_note_', text: 'Use Nolwenn\'s note to read it to the bees' }],
      ends: [{ when: 'done', to: 'keep' }],
    },
    {
      id: 'keep',
      text: 'Tell _nolwenn_ the bees have heard',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'keep', kind: 'choose', ref: 'keep', text: 'Tell _nolwenn_ how the bees took it' }],
      talk: {
        _nolwenn_: [
          { id: 'back', by: '_nolwenn_', say: 'Did they listen? Are they staying? Now I don\'t know what to do with them. I\'ve never kept a hive in my life. Old Perrine next door has been asking for them.', replies: [
            { text: 'They went quiet when I read your name. Keep them. They know you.', do: [{ take: '_note_' }, { choose: ['keep', 'nolwenn'] }], to: 'mine' },
            { text: 'Let Perrine have them, and buy your honey from her. No shame in that.', do: [{ take: '_note_' }, { choose: ['keep', 'perrine'] }], to: 'perrine' },
          ] },
          { id: 'mine', by: '_nolwenn_', say: 'My name? He must have talked about me out there. All right. I\'ll learn. I\'ll get stung a hundred times, but I\'ll learn. Take this, and a jar on your way out.', replies: [
            { text: 'Good luck with them.', do: [{ gold: 150 }, { stage: 'success' }] },
          ] },
          { id: 'perrine', by: '_nolwenn_', say: 'You\'re right. She\'ll be good to them, and they\'ll still be just over the wall. Here. Take a jar on your way out, too.', replies: [
            { text: 'Look after yourself.', do: [{ gold: 150 }, { stage: 'success' }] },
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
