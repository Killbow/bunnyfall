// Regional quests of Sentinel, 3 of 10: Kings' Gambit. Beraja.
// General Rashad served three kings of Sentinel and lost one battle, at Betony. Bedridden now, he has worked out the
// opening that would have won it, and wants it tested at a real table by someone who does not know his name. The
// quest's work is winning Kings' Gambit games (the act `gambit-won`, src/cards/gambitTableGame.js), then an honest or
// a kind report.

export default {
  slug: 'RQSE03',
  title: 'Rashad\'s Gate',
  switch: 'quests.sentinel',
  note: 'Sentinel region. Mechanic: Kings\' Gambit table games (gambit-won), then an honest or a kind report to an old general.',
  cast: {
    _home_: { place: 'building 270918990:2', name: 'The Old General\'s House' },
    _rashad_: { person: 'group Noble male local', at: '_home_', name: 'General Rashad' },
    _map_: { item: 'map' },
  },
  pickup: { by: 'giver', who: '_rashad_' },
  rumours: [
    'General Rashad lost at Betony and has been fighting the battle again on a game board ever since. The Old General\'s House, in Beraja.',
    'The old general wants somebody to play Kings\' Gambit for him. Not against him. For him. Strange old man.',
    'They say General Rashad has found how Betony could have been won. The Queen has not asked him.',
  ],
  messages: {
    1001: [
      'A Kings\' Gambit board stands beside the bed in _home_, the pieces set out in a pattern nobody in Beraja',
      'recognises. The old man in the bed does not take his eyes off it.',
    ],
    1002: [
      'Rashad\'s Gate: the king behind two walls, the cavalry held back until the enemy commits. Win two games of',
      'Kings\' Gambit with it, at any table.',
    ],
    1003: [
      'Two games won. Whether the Gate won them or you did is something only you know. General Rashad is waiting at',
      '_home_.',
    ],
    1010: [
      'General Rashad has written a letter to Queen Akorithi about Betony. Nobody knows if she will read it.',
    ],
    1011: [
      'General Rashad has put his game board away.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the old general',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_rashad_', text: 'Talk to _rashad_' }],
      talk: {
        _rashad_: [
          { id: 'hello', by: '_rashad_', say: 'Betony. Thirty years, and I have it now. The king behind two walls, the horse held back. I call it the Gate. But I cannot sit at a table, and anybody who plays me lets me win.', replies: [
            { text: 'You want it tested by a stranger.', to: 'yes' },
            { text: 'At Betony you lost the left flank, not the king.', gate: { skill: 'Etiquette', at: 35 }, to: 'flank', else: 'yes' },
            { text: 'It is a board game, general.' },
          ] },
          { id: 'flank', by: '_rashad_', say: 'You read the histories. Yes, the flank, because I kept the horse with the king. The Gate holds the king with walls, so the horse is free. Will you play it?', replies: [
            { text: 'I will play it.', to: 'yes' },
          ] },
          { id: 'yes', by: '_rashad_', say: 'Two games. At a real table, against people who want your money. Take my notes. And tell me the truth after, whatever it is.', replies: [
            { text: 'Two games, with the Gate.', do: [{ give: '_map_' }, { choose: ['help', 'yes'] }] },
            { text: 'Not my war.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'play' }],
    },
    {
      id: 'play',
      text: 'Win at Kings\' Gambit with Rashad\'s Gate',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'won', kind: 'act', ref: 'gambit-won', n: 2, text: 'Win two games of Kings\' Gambit, at any table' }],
      ends: [{ when: 'done', to: 'report' }],
    },
    {
      id: 'report',
      text: 'Report to General Rashad',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'report', kind: 'choose', ref: 'word', text: 'Tell _rashad_ whether the Gate held' }],
      talk: {
        _rashad_: [
          { id: 'back', by: '_rashad_', say: 'Well? Did it hold? Do not spare me. I was spared at Betony and it has cost me thirty years.', replies: [
            { text: 'It held. Both games.', do: [{ choose: ['word', 'held'] }], to: 'held' },
            { text: 'I won, but not with the Gate. It broke on the first push.', do: [{ choose: ['word', 'broke'] }], to: 'broke' },
          ] },
          { id: 'held', by: '_rashad_', say: 'It held. It held! Then I was right and I was too slow. Both of those are true. Take this, and leave me my notes. I have a letter to write.', replies: [
            { text: 'Write it, general.', do: [{ take: '_map_' }, { gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'broke', by: '_rashad_', say: 'On the first push. Then the walls are too thin. Thirty years and I still had it wrong. Thank you. Truly. Nobody has told me the truth since Betony.', replies: [
            { text: 'Try again, general.', do: [{ take: '_map_' }, { gold: 250 }, { stage: 'success' }] },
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
