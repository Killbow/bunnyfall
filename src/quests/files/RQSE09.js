// Regional quests of Sentinel, 9 of 10: a song in three taverns. Issaqeara.
// Kamal the poet wrote a song for the woman he loves, who left for the coast. He is too shy to sing it, and he thinks
// if it is sung in enough taverns it will reach her. The quest's work is winning over tavern crowds (the act
// `tavern-crowd`, src/guilds/bunnyServices.js: playing for a tavern or buying it a round, one tavern a day), then
// deciding whose name goes on the song.

export default {
  slug: 'RQSE09',
  title: 'A Song for Somebody Else',
  switch: 'quests.sentinel',
  note: 'Sentinel region. Mechanic: tavern crowds (tavern-crowd) in three taverns, then whose name goes on the song.',
  cast: {
    _home_: { place: 'building 532038381:65538', name: 'The Poet\'s House' },
    _kamal_: { person: 'group Resident1 male local', at: '_home_', name: 'Kamal Issa' },
  },
  pickup: { by: 'giver', who: '_kamal_' },
  rumours: [
    'Kamal Issa wrote a song for the girl who left him. He won\'t sing it. He wants a stranger to sing it for him. The Poet\'s House in Issaqeara.',
    'Somebody should tell Kamal Issa that songs don\'t bring people back. Nobody has the heart.',
    'Kamal\'s song is good. That\'s the worst of it. It\'s really good.',
  ],
  messages: {
    1001: [
      'Paper covers every surface of _home_: verses, crossed out, written again, crossed out. A young man sits in the',
      'middle of it all with ink to his elbows.',
    ],
    1002: [
      'Kamal\'s song is called "The Salt Road". He wants three tavern crowds to hear it. Play it for them, or at least',
      'buy them a round and tell them how it goes. Each tavern counts once a day.',
    ],
    1003: [
      'Three taverns have heard "The Salt Road", and people are humming it. Kamal Issa is waiting at _home_.',
    ],
    1010: [
      'They sing "The Salt Road" in taverns all along the coast now. Kamal Issa says he does not mind who they think wrote it.',
    ],
    1011: [
      'Kamal Issa has stopped writing songs.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the poet of Issaqeara',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_kamal_', text: 'Talk to _kamal_' }],
      talk: {
        _kamal_: [
          { id: 'hello', by: '_kamal_', say: 'Her name is Yasmin. She went to the coast with a caravan. I wrote her a song, and if it\'s sung in enough taverns, it\'ll find her. Songs travel. I don\'t.', replies: [
            { text: 'I\'ll sing it for you.', to: 'yes' },
            { text: 'Sing me the first verse.', gate: { skill: 'Etiquette', at: 25 }, to: 'verse', else: 'yes' },
            { text: 'Sing it yourself.' },
          ] },
          { id: 'verse', by: '_kamal_', say: '"The salt road is long and the salt road is white, and you took the last of the water and all of the light." It goes on. It gets worse. I mean, better.', replies: [
            { text: 'It\'s good. I\'ll carry it.', to: 'yes' },
          ] },
          { id: 'yes', by: '_kamal_', say: 'Three crowds. Not the same room twice in one day; that\'s the same people. Play it, or buy them a round and tell them how it goes. Just let them hear it.', replies: [
            { text: 'Three crowds.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'sing' }],
    },
    {
      id: 'sing',
      text: 'Bring "The Salt Road" to three tavern crowds',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'crowds', kind: 'act', ref: 'tavern-crowd', n: 3, text: 'Play for a tavern crowd or buy them a round, three times (each tavern counts once a day)' }],
      ends: [{ when: 'done', to: 'name' }],
    },
    {
      id: 'name',
      text: 'Tell _kamal_ how the song went',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'name', kind: 'choose', ref: 'credit', text: 'Tell _kamal_ whose name went with the song' }],
      talk: {
        _kamal_: [
          { id: 'back', by: '_kamal_', say: 'They liked it? Truly? Did you tell them who wrote it?', replies: [
            { text: 'Every time. "Kamal of Issaqeara, for Yasmin."', do: [{ choose: ['credit', 'kamal'] }], to: 'named' },
            { text: 'They assumed it was mine, and I let them.', do: [{ choose: ['credit', 'mine'] }], to: 'mine' },
          ] },
          { id: 'named', by: '_kamal_', say: 'For Yasmin. Then she\'ll know. Whatever she does with it, she\'ll know. Thank you.', replies: [
            { text: 'Write another one.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
          { id: 'mine', by: '_kamal_', say: 'Oh. Well. It travels faster with a famous name on it, I suppose. She\'ll know it\'s mine. She\'ll know the second verse.', replies: [
            { text: 'She will.', do: [{ gold: 100 }, { stage: 'success' }] },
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
