// Regional quests of Dwynnen, 4 of 10: a lamed horse. Oxborne.
// The night before the Oxborne tourney, someone drove a nail into the hoof of Sir Aldwin Crewe's grey. Three people
// were near the stall: the farrier who shod it, the rival knight's squire, and the stable girl. The quest's work is
// questioning them and naming the guilty one; a wrong name fails. The answer is the farrier, Mott Harker, who had
// money on the other knight.

export default {
  slug: 'RQDW04',
  title: 'A Nail in the Grey',
  switch: 'quests.dwynnen',
  note: 'Dwynnen region. Mechanic: questioning three suspects about a lamed horse, then naming one; a wrong name fails.',
  cast: {
    _home_: { place: 'building 511785611:131333', name: 'The Crewe Lodging' },
    _aldwin_: { person: 'group Noble male local', at: '_home_', name: 'Aldwin Crewe' },
    _h1_: { place: 'local house2' },
    _mott_: { person: 'group Smith male local', at: '_h1_', name: 'Mott Harker' },
    _h2_: { place: 'local house3' },
    _lisle_: { person: 'group Resident3 male local', at: '_h2_', name: 'Lisle Brandt' },
    _h3_: { place: 'local house4' },
    _gwen_: { person: 'group Resident2 female local', at: '_h3_', name: 'Gwen Tarr' },
  },
  pickup: { by: 'giver', who: '_aldwin_' },
  rumours: [
    'Sir Aldwin Crewe\'s grey went lame the night before the tourney. A nail in the hoof, they say, and not by accident. He\'s at the Crewe Lodging, looking for someone to find out who.',
    'Half of Oxborne lost money when Sir Aldwin couldn\'t ride. The other half made some.',
    'The squire of Sir Pellam Ostry has been drinking very well since the tourney. Make of that what you like.',
  ],
  messages: {
    1001: [
      'A saddle sits on a stand in _home_, polished for a tourney that went on without it. The knight beside it has',
      'a horseshoe in his hand and keeps turning it over.',
    ],
    1002: [
      'Mott Harker shod the grey the day before the tourney. He lives at _h1_.',
    ],
    1003: [
      'Mott says Sir Pellam\'s squire was hanging round the stalls that night. Lisle Brandt lodges at _h2_.',
    ],
    1004: [
      'Lisle says the stable girl had the stall key. Gwen Tarr lives at _h3_.',
    ],
    1005: [
      'You\'ve heard from all three. Sir Aldwin Crewe wants a name. He\'s waiting at _home_.',
    ],
    1010: [
      'Mott Harker doesn\'t shoe horses in Oxborne any more.',
    ],
    1011: [
      'The wrong person was run out of Oxborne over Sir Aldwin\'s horse. The farrier still works there.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out Sir Aldwin Crewe',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_aldwin_', text: 'Talk to _aldwin_' }],
      talk: {
        _aldwin_: [
          { id: 'hello', by: '_aldwin_', say: 'Somebody put a horseshoe nail up into Ashes\' hoof. Clean, right into the quick. She was sound at supper and couldn\'t stand at dawn. I had to withdraw.', replies: [
            { text: 'Who was near her?', to: 'who' },
            { text: 'A nail into the quick is a farrier\'s trick. Anyone else would have bungled it.', gate: { skill: 'Medical', at: 30 }, to: 'trick', else: 'who' },
            { text: 'Buy a new horse.' },
          ] },
          { id: 'trick', by: '_aldwin_', say: 'You think so? Then it\'s someone who knows horses. Which in Oxborne is half the town. Still, it\'s a start.', replies: [
            { text: 'Who was near her?', to: 'who' },
          ] },
          { id: 'who', by: '_aldwin_', say: 'Three people. The farrier who shod her. Pellam Ostry\'s squire, who had no business in my stable. And the stable girl, who has the key. Find out which. I can\'t ask them myself. They all go quiet when I walk in.', replies: [
            { text: 'I\'ll ask.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not my horse.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'mott' }],
    },
    {
      id: 'mott',
      text: 'Question the farrier',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'mott', kind: 'choose', ref: 'mott', text: 'Talk to _mott_ at _h1_' }],
      talk: {
        _mott_: [
          { id: 'hello', by: '_mott_', say: 'I shod her and she walked out sound. You can ask anyone. I\'ve shod Sir Aldwin\'s horses for eight years.', replies: [
            { text: 'Did you see anyone near the stall that night?', to: 'saw' },
            { text: 'Did you have money on the tourney?', gate: { skill: 'Streetwise', at: 35 }, to: 'bet', else: 'saw' },
          ] },
          { id: 'bet', by: '_mott_', say: 'Everyone had money on the tourney. A few coins. Who told you that? It\'s nobody\'s business what I bet.', replies: [
            { text: 'And that night?', to: 'saw' },
          ] },
          { id: 'saw', by: '_mott_', say: 'Pellam Ostry\'s squire. Brandt. Hanging round the stalls with a lantern after dark. Ask him what he wanted.', replies: [
            { text: 'I will.', do: [{ choose: ['mott', 'asked'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice mott set', to: 'lisle' }],
    },
    {
      id: 'lisle',
      text: 'Question the rival\'s squire',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'lisle', kind: 'choose', ref: 'lisle', text: 'Talk to _lisle_ at _h2_' }],
      talk: {
        _lisle_: [
          { id: 'hello', by: '_lisle_', say: 'I was in the stables, yes. Looking at the grey. Sir Pellam wanted to know what he was riding against. That\'s not a crime.', replies: [
            { text: 'Did you go into the stall?', to: 'key' },
            { text: 'You\'ve been buying a lot of rounds since.', gate: { skill: 'Etiquette', at: 35 }, to: 'rounds', else: 'key' },
          ] },
          { id: 'rounds', by: '_lisle_', say: 'Sir Pellam won. He paid me a bonus. Ask him. And I\'ll tell you something else: the farrier was back in that stable after I left. Said he\'d forgotten his rasp.', replies: [
            { text: 'And the stall?', to: 'key' },
          ] },
          { id: 'key', by: '_lisle_', say: 'It was locked. The stable girl has the only key. Go and ask her who she let in.', replies: [
            { text: 'Thank you.', do: [{ choose: ['lisle', 'asked'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice lisle set', to: 'gwen' }],
    },
    {
      id: 'gwen',
      text: 'Question the stable girl',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'gwen', kind: 'choose', ref: 'gwen', text: 'Talk to _gwen_ at _h3_' }],
      talk: {
        _gwen_: [
          { id: 'hello', by: '_gwen_', say: 'I love that horse. I\'d never hurt her. I locked up at dark and I opened up at dawn and she was standing on three legs.', replies: [
            { text: 'Did you let anyone in that night?', to: 'let' },
            { text: 'Who else has a key?', gate: { skill: 'Streetwise', at: 30 }, to: 'keys', else: 'let' },
          ] },
          { id: 'keys', by: '_gwen_', say: 'Nobody. Well. The farrier keeps one for when he comes early. Sir Aldwin gave it to him years ago.', replies: [
            { text: 'And that night?', to: 'let' },
          ] },
          { id: 'let', by: '_gwen_', say: 'Only Master Harker. He came back late for his rasp. He wasn\'t long. He told me to go to bed.', replies: [
            { text: 'Thank you, Gwen.', do: [{ choose: ['gwen', 'asked'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice gwen set', to: 'accuse' }],
    },
    {
      id: 'accuse',
      text: 'Name the one who lamed the grey',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'name', kind: 'choose', ref: 'named', text: 'Tell _aldwin_ who lamed his horse' }],
      talk: {
        _aldwin_: [
          { id: 'ask', by: '_aldwin_', say: 'Well? Who was it?', replies: [
            { text: 'Lisle Brandt, Sir Pellam\'s squire.', do: [{ choose: ['named', 'lisle'] }], to: 'wrong' },
            { text: 'Gwen Tarr. She had the key.', do: [{ choose: ['named', 'gwen'] }], to: 'wrong' },
            { text: 'Mott Harker. He had money on Sir Pellam and came back with his own key.', do: [{ choose: ['named', 'mott'] }], to: 'right' },
            { text: 'I need more time.' },
          ] },
          { id: 'right', by: '_aldwin_', say: 'Mott. Eight years he\'s shod my horses. Well, he won\'t shoe another in this town. Take this, and my thanks. Ashes thanks you too, I expect.', replies: [
            { text: 'I hope she runs again.', do: [{ gold: 350 }, { stage: 'success' }] },
          ] },
          { id: 'wrong', by: '_aldwin_', say: 'Then I\'ll see they answer for it. You had better be right.', replies: [
            { text: 'I am.', do: [{ stage: 'failure' }] },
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
