// Regional quests of the Ilessan Hills, 8 of 10: crafting. Charcester.
// Tam Hobbs has been a tinker for fifty years. His guild mark lapses unless a piece is made under it this year, and his
// hands shake too much to make one. The quest's work is crafting (the act `piece-crafted`, src/net/profBook.js); then
// the player decides whether the old man's mark goes on a piece he didn't make, or he lays it down.

export default {
  slug: 'RQIH08',
  title: 'The Tinker\'s Mark',
  switch: 'quests.ilessan',
  note: 'Ilessan Hills. Mechanic: crafting a piece (piece-crafted) under an old tinker\'s mark, then stamp it or let him retire.',
  cast: {
    _home_: { place: 'building 78709438:65536', name: 'The Tinker\'s House' },
    _tam_: { person: 'group Smith male local', at: '_home_', name: 'Tam Hobbs' },
  },
  pickup: { by: 'giver', who: '_tam_' },
  rumours: [
    'Tam Hobbs has mended every pot in Charcester for fifty years. Now he can\'t hold a hammer still. Ask at the Tinker\'s House.',
    'If old Tam Hobbs doesn\'t make a piece this year, the guild takes his mark away. He\'s more scared of that than of dying.',
    'Tam Hobbs\'s mark is a little hare, stamped on the bottom. Half the kettles in the Ilessan Hills have one.',
  ],
  messages: {
    1001: [
      'Pots, kettles and pans hang from every hook in _home_, each with a little hare stamped on the bottom. The old',
      'man at the bench is trying to thread a rivet. His hands won\'t let him.',
    ],
    1002: [
      'Tam doesn\'t mind what you make, as long as it\'s good work. Craft any piece, as long as it isn\'t a potion or a',
      'meal, then bring it back to show him.',
    ],
    1003: [
      'The piece is done, and it\'s good work. Tam Hobbs is waiting at _home_ with his stamp.',
    ],
    1010: [
      'In Charcester they say the Tinker\'s House has a new piece on the shelf, and old Tam won\'t sell it.',
    ],
    1011: [
      'Tam Hobbs sits in the sun outside the Tinker\'s House in Charcester, and doesn\'t work any more.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the old tinker of Charcester',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_tam_', text: 'Talk to _tam_' }],
      talk: {
        _tam_: [
          { id: 'hello', by: '_tam_', say: 'Blast it. Fifty years, and I can\'t thread a rivet. Don\'t stand there grinning, come and hold this. No, it\'s no use.', replies: [
            { text: 'What are you trying to make?', to: 'mark' },
            { text: 'That\'s a guild mark on those pots, isn\'t it?', gate: { skill: 'Mercantile', at: 25 }, to: 'trade', else: 'mark' },
            { text: 'Sorry, I can\'t help.' },
          ] },
          { id: 'trade', by: '_tam_', say: 'You\'ve stood behind a counter, I can tell. You know the guild, then. You know what happens to a mark nobody uses.', replies: [
            { text: 'Tell me.', to: 'mark' },
          ] },
          { id: 'mark', by: '_tam_', say: 'The guild says a mark has to go on a new piece once a year or it lapses. Fifty years, that hare. If it lapses, it\'s gone. Make me something, anything, good work. Then we\'ll see about the hare.', replies: [
            { text: 'I\'ll make you something.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'I\'m no tinker.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'make' }],
    },
    {
      id: 'make',
      text: 'Make a piece for Tam Hobbs',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'craft', kind: 'act', ref: 'piece-crafted', n: 1, text: 'Craft any piece (potions and meals don\'t count)' }],
      ends: [{ when: 'done', to: 'stamp' }],
    },
    {
      id: 'stamp',
      text: 'Decide about the hare',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'stamp', kind: 'choose', ref: 'hare', text: 'Let _tam_ stamp his mark on your piece, or tell him to lay it down' }],
      talk: {
        _tam_: [
          { id: 'back', by: '_tam_', say: 'Let\'s see it. Hm. Hm! That\'s honest work. The guild would take that. So. Do I put my hare on it?', replies: [
            { text: 'Stamp it. Nobody needs to know whose hands made it.', do: [{ choose: ['hare', 'stamped'] }], to: 'stamped' },
            { text: 'Fifty years is enough, Tam. Let the hare rest.', do: [{ choose: ['hare', 'rest'] }], to: 'rest' },
          ] },
          { id: 'stamped', by: '_tam_', say: 'There. One more year for the hare. Maybe I\'ll find an apprentice before the next one. Here, for the work. It\'s yours, really.', replies: [
            { text: 'Look after that hare.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
          { id: 'rest', by: '_tam_', say: 'Rest. Yes. I suppose that\'s what I\'ve been too scared to say. I\'ll write to the guild myself. They can retire it properly, with my name on it. Here, for the work.', replies: [
            { text: 'You\'ve earned it, Tam.', do: [{ gold: 200 }, { stage: 'success' }] },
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
