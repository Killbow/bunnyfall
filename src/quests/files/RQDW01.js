// Regional quests of Dwynnen, 1 of 10: a blank page on the roll. Chesterlech.
// Rowena Tisdale is the town herald. She keeps the Roll of the Ford, where Chesterlech writes the name of anyone who
// stood with a town against raiders. Nothing has gone on it in eleven years, and the council wants to stop paying for
// the ink. The quest's work is turning back a raiding party anywhere in the Bay (the act `raid-repelled`,
// src/worldEvents/raidingParties.js), then telling the herald how it went: plainly, or the way a herald likes it.

export default {
  slug: 'RQDW01',
  title: 'A Line on the Roll',
  switch: 'quests.dwynnen',
  note: 'Dwynnen region. Mechanic: turn back a raiding party (raid-repelled); then tell a herald the plain story or a grand one.',
  cast: {
    _home_: { place: 'building 9453737:65794', name: 'The Herald\'s House' },
    _rowena_: { person: 'group Noble female local', at: '_home_', name: 'Rowena Tisdale' },
  },
  pickup: { by: 'giver', who: '_rowena_' },
  rumours: [
    'The council wants to stop paying Rowena Tisdale to keep the Roll of the Ford. Nobody\'s been written on it in eleven years. She\'s looking for someone to change that. The Herald\'s House.',
    'The Roll of the Ford lists everyone who ever stood with a town against raiders. Last name on it is old Sir Garet, and he\'s been dead nine years.',
    'Rowena Tisdale has read the whole Roll of the Ford aloud at every midwinter feast since she was sixteen. People bring cushions.',
  ],
  messages: {
    1001: [
      'A long scroll lies open across the table in _home_, held flat with candlesticks. The bottom third of it is',
      'blank. A woman in a herald\'s tabard is trimming a quill she has no use for.',
    ],
    1002: [
      'Raiders strike a different town most days, somewhere in the Bay, and the news travels fast. Find one under',
      'attack, fight beside its guards until the raiders break, and come back to Rowena.',
    ],
    1003: [
      'The raiders broke and ran, and you were there when they did. Rowena Tisdale has her best ink ready at _home_.',
    ],
    1010: [
      'There\'s a new name on the Roll of the Ford in Chesterlech. Rowena Tisdale reads it out last at every feast.',
    ],
    1011: [
      'The council in Chesterlech has stopped paying for the herald\'s ink.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the herald of Chesterlech',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_rowena_', text: 'Talk to _rowena_' }],
      talk: {
        _rowena_: [
          { id: 'hello', by: '_rowena_', say: 'Eleven years without a new line. The council says if nobody\'s worth writing down, nobody needs a herald. I\'d like to prove them wrong before they take my quill.', replies: [
            { text: 'What does it take to get on the roll?', to: 'how' },
            { text: 'A roll that size goes back a long way. Who started it?', gate: { skill: 'Etiquette', at: 30 }, to: 'history', else: 'how' },
            { text: 'Write yourself on it.' },
          ] },
          { id: 'history', by: '_rowena_', say: 'The knights who held the ford, two hundred years back. They wrote their own names first, then anyone who stood with them. Farmers, mostly. A miller. One very angry goose-girl.', replies: [
            { text: 'And now?', to: 'how' },
          ] },
          { id: 'how', by: '_rowena_', say: 'Same as ever. Stand with a town when raiders come, and don\'t leave till they run. Any town in the Bay counts. The ford was never fussy about where.', replies: [
            { text: 'I\'ll find a raid and see it through.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not today.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'raid' }],
    },
    {
      id: 'raid',
      text: 'Turn back a raiding party',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'raid', kind: 'act', ref: 'raid-repelled', n: 1, text: 'Help a town drive off a raiding party, anywhere in the Bay' }],
      ends: [{ when: 'done', to: 'tell' }],
    },
    {
      id: 'tell',
      text: 'Tell _rowena_ what happened',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'tell', kind: 'choose', ref: 'telling', text: 'Tell _rowena_ how the raid went' }],
      talk: {
        _rowena_: [
          { id: 'back', by: '_rowena_', say: 'You\'re back, and in one piece. Sit down. I need it all: where, how many, who ran first. Take your time.', replies: [
            { text: 'Tell it straight: what you saw, nothing added.', do: [{ choose: ['telling', 'plain'] }], to: 'plain' },
            { text: 'Let her write it the way heralds do.', do: [{ choose: ['telling', 'grand'] }], to: 'grand' },
          ] },
          { id: 'plain', by: '_rowena_', say: 'Good. The old lines are plain too. "Stood at the ford. Did not leave." That\'s all most of them say. You\'re in good company. The council\'s fee for the line goes to you.', replies: [
            { text: 'Thank you, Rowena.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'grand', by: '_rowena_', say: 'Forty raiders, then, and a storm, and you alone on the wall. Don\'t look at me like that. It\'ll be read at feasts. Nobody brings a cushion for "about a dozen". Here, the fee for the line.', replies: [
            { text: 'Make it fifty.', do: [{ gold: 300 }, { stage: 'success' }] },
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
