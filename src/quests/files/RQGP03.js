// Regional quests of Glenpoint, 3 of 10: champions of the Elite Dungeons. Grayleigh.
// Dame Aourell Guivarch trained knights for forty years. Her last pupil, Yann, went down into the Elite Dungeons and
// never came back, and she has stopped teaching. The quest's work is killing two gold-lit champions there (the act
// `elite-foe-slain`, src/systems/questlines/qlEliteFoe.js), then telling her what it's really like.

export default {
  slug: 'RQGP03',
  title: 'The Dame\'s Last Pupil',
  switch: 'quests.glenpoint',
  note: 'Glenpoint region. Mechanic: slaying gold-lit champions (elite-foe-slain) for an old swordmistress, then whether she teaches again.',
  cast: {
    _home_: { place: 'building 190950013:65540', name: 'The Swordmistress\'s House' },
    _aourell_: { person: 'group Noble female local', at: '_home_', name: 'Dame Aourell Guivarch' },
  },
  pickup: { by: 'giver', who: '_aourell_' },
  rumours: [
    'Dame Aourell Guivarch used to train half the young knights in Glenpoint. She hasn\'t picked up a practice sword since her last pupil died.',
    'There\'s a sword on the wall of the Swordmistress\'s House that nobody is allowed to touch. It belonged to a boy named Yann.',
    'The old Dame is asking if anyone has been down to the Elite Dungeons and come back. She wants to hear it from them.',
  ],
  messages: {
    1001: [
      'Practice swords lean in a rack by the door of _home_, dusty. Above the hearth hangs a real one, clean and oiled.',
      'An old woman with a stiff leg sits under it, watching you come in.',
    ],
    1002: [
      'Dame Aourell wants to know if a fighter can face the gold-lit champions of the Elite Dungeons and live. Kill two',
      'of them and come back to tell her.',
    ],
    1003: [
      'Two gold-lit champions are dead, and you are not. Dame Aourell Guivarch is waiting at _home_.',
    ],
    1010: [
      'In Grayleigh they say Dame Aourell Guivarch has started sleeping through the night again.',
    ],
    1011: [
      'The practice swords in Dame Aourell\'s rack are still gathering dust.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the old swordmistress of Grayleigh',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_aourell_', text: 'Talk to _aourell_' }],
      talk: {
        _aourell_: [
          { id: 'hello', by: '_aourell_', say: 'That\'s Yann\'s sword. Best pupil I ever had. He went down into the Elite Dungeons to fight the gold-lit champions, because I told him he was ready. He wasn\'t.', replies: [
            { text: 'What do you want from me?', to: 'ask' },
            { text: 'Nobody is ever ready for those. That isn\'t on you.', gate: { skill: 'LongBlade', at: 50 }, to: 'ready', else: 'ask' },
            { text: 'I\'m sorry for your loss.' },
          ] },
          { id: 'ready', by: '_aourell_', say: 'You talk like someone who\'s held a blade for a while. Maybe you\'re right. I still need to hear it from someone who\'s been.', replies: [
            { text: 'Then let me go.', to: 'ask' },
          ] },
          { id: 'ask', by: '_aourell_', say: 'I want to know if it can be done. Kill two of those champions and come back alive. If you can, maybe I didn\'t send him to his death. Maybe I just sent him too soon.', replies: [
            { text: 'Two champions. I\'ll be back.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'That\'s beyond me for now.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'champions' }],
    },
    {
      id: 'champions',
      text: 'Kill two gold-lit champions in the Elite Dungeons',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'slay', kind: 'act', ref: 'elite-foe-slain', n: 2, text: 'Kill two gold-lit champions in the Elite Dungeons' }],
      ends: [{ when: 'done', to: 'report' }],
    },
    {
      id: 'report',
      text: 'Tell _aourell_ what you found in the Elite Dungeons',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'report', kind: 'choose', ref: 'report', text: 'Tell _aourell_ what it took' }],
      talk: {
        _aourell_: [
          { id: 'back', by: '_aourell_', say: 'You came back. Sit. Don\'t make it pretty. What was it like?', replies: [
            { text: 'It can be done. But only by someone who\'s been taught well. You should teach again.', do: [{ choose: ['report', 'teach'] }], to: 'teach' },
            { text: 'Hard. Too hard for anyone young. Don\'t send another one down there.', do: [{ choose: ['report', 'warn'] }], to: 'warn' },
          ] },
          { id: 'teach', by: '_aourell_', say: 'Taught well. Yann was taught well. He just needed another year. Fine. I\'ll take pupils again, and this time I\'ll make them wait. Here. Take this, and take care of yourself.', replies: [
            { text: 'They\'re lucky to have you.', do: [{ gold: 400 }, { stage: 'success' }] },
          ] },
          { id: 'warn', by: '_aourell_', say: 'That\'s what I thought. It\'s good to hear it said plainly. I\'ll keep the swords on the rack. Take this. You\'ve earned more than I can pay.', replies: [
            { text: 'Look after yourself, Dame Aourell.', do: [{ gold: 400 }, { stage: 'success' }] },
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
