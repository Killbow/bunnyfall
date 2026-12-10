// Regional quests of Sentinel, 2 of 10: the arena. Pythunnuweyn.
// Shazira al-Saif was the last swordsinger to teach in Pythunnuweyn. She will not teach a song to anyone who has not
// bled for it in front of a crowd. The quest's work is winning arena bouts (the act `arena-won`, src/arena/), then a
// lesson in the old way that ends with a choice of teacher's gift.

export default {
  slug: 'RQSE02',
  title: 'The Last Song of the Saif',
  switch: 'quests.sentinel',
  note: 'Sentinel region. Mechanic: arena bouts (arena-won), then a swordsinger\'s lesson and a gift to choose.',
  cast: {
    _home_: { place: 'building 428218329:2', name: 'The Swordsinger\'s House' },
    _shazira_: { person: 'group Resident4 female local', at: '_home_', name: 'Shazira al-Saif' },
    _blade_: { item: 'weapon' },
  },
  pickup: { by: 'giver', who: '_shazira_' },
  rumours: [
    'Shazira al-Saif still sings to her blade every morning at the Swordsinger\'s House. She has had no student for twenty years.',
    'The al-Saif were swordsingers before the Redguards crossed the sea, or so Shazira says. She is looking for someone worth a last lesson.',
    'Shazira al-Saif turned away the Queen\'s own nephew. Said he had never been cut.',
  ],
  messages: {
    1001: [
      'There is nothing in _home_ but a mat, a water jar, and a sword on two pegs. An old woman sits on the mat,',
      'singing under her breath.',
    ],
    1002: [
      'Shazira wants to hear that you have won in an arena, in front of a crowd, against someone who meant it. Twice.',
      'Any arena in the Bay will do.',
    ],
    1003: [
      'Word of your bouts reaches Pythunnuweyn before you do. Shazira al-Saif has cleared her mat at _home_.',
    ],
    1010: [
      'Somebody in Pythunnuweyn has learned the Song of the Third Step. Shazira al-Saif says she can die now, and has no intention of it.',
    ],
    1011: [
      'Shazira al-Saif still has no student.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the old swordsinger',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_shazira_', text: 'Talk to _shazira_' }],
      talk: {
        _shazira_: [
          { id: 'hello', by: '_shazira_', say: 'You have a sword. Everybody has a sword. Have you ever been cut in front of a thousand people and kept your feet? No? Then you cannot learn a song.', replies: [
            { text: 'Then I will be cut in front of a thousand people.', to: 'terms' },
            { text: 'Is the Ansei way not about the spirit, not the crowd?', gate: { skill: 'Mysticism', at: 30 }, to: 'spirit', else: 'terms' },
            { text: 'I learn by killing things. Good day.' },
          ] },
          { id: 'spirit', by: '_shazira_', say: 'The spirit is what is left when you are tired, and frightened, and everyone is watching. You find it in an arena faster than on a mountain.', replies: [
            { text: 'Then I will go and find it.', to: 'terms' },
          ] },
          { id: 'terms', by: '_shazira_', say: 'Win two bouts in an arena. Any arena. Then come back, and I will teach you the Song of the Third Step, which nobody alive knows but me.', replies: [
            { text: 'Two bouts.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'bouts' }],
    },
    {
      id: 'bouts',
      text: 'Win two arena bouts',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'won', kind: 'act', ref: 'arena-won', n: 2, text: 'Win two bouts in any arena of the Bay' }],
      ends: [{ when: 'done', to: 'lesson' }],
    },
    {
      id: 'lesson',
      text: 'Take the lesson of the Third Step',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'lesson', kind: 'choose', ref: 'gift', text: 'Learn the song from _shazira_' }],
      talk: {
        _shazira_: [
          { id: 'begin', by: '_shazira_', say: 'Stand. No. Stand like the ground owes you money. The Third Step is a step back. Everyone who ever beat me stepped forward. Sing it with me.', replies: [
            { text: 'Step back, and the blade comes round.', to: 'gift' },
            { text: 'Step back? That is retreat.', to: 'scold' },
          ] },
          { id: 'scold', by: '_shazira_', say: 'It is a door. You open it, they walk in, you close it. Again.', replies: [
            { text: 'Step back, and the blade comes round.', to: 'gift' },
          ] },
          { id: 'gift', by: '_shazira_', say: 'There. You have it, badly. That is how everyone has it at first. Now, a teacher gives a gift. My sword, which I cannot lift much longer, or my purse, which I can.', replies: [
            { text: 'The sword. It should be used.', do: [{ give: '_blade_' }, { choose: ['gift', 'sword'] }, { stage: 'success' }] },
            { text: 'Keep your sword, mother. Sing to it.', do: [{ choose: ['gift', 'gold'] }, { gold: 300 }, { stage: 'success' }] },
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
