// The Legend of the Bay, chapter 2: The Unfinished Song. Legend rank 2.
// Started by the Legend host (src/systems/legend/legendHost.js) once a character reaches Renown 20, not by a giver.
// Odile Thrane, a young composer, touched the laughing staff where it lay on the road after James passed and has sung
// what she heard in every tavern on the road west since. Crowds that hear a busker or drink a bought round talk about
// the song (the act `tavern-crowd`, src/guilds/bunnyServices.js). The last stage is a rhythm duel on the stage of an
// empty hall, Odile's arena (src/systems/legend/odileStage*.js): she does not fight, the crowd does. Each act is
// credited to the whole party through party credit. Finishing the chapter claims Legend 2 (`legend chapter 2`).

export default {
  slug: 'LG02',
  title: 'The Unfinished Song',
  switch: 'quests.legend',
  note: 'The Legend of the Bay, chapter 2. Boss: Odile Thrane, the Unfinished Song, a rhythm duel on her stage.',
  cast: {
    _tav_: { place: 'local tavern' },
    _wren_: { person: 'group Resident2 female local', at: '_tav_', name: 'Wren Ashby' },
    _echo_: { foe: 'is 3 Wraith' },
    _hall_: { place: 'remote tavern' },
    _odile_: { person: 'group Resident1 female remote', at: '_hall_', name: 'Odile Thrane' },
    _sheet_: { item: 'letter' },
  },
  messages: {
    1001: [
      'Another Guild courier finds you, this time with a note in Selantha Virelith\'s own hand. "For three nights',
      'running, Nyx at the blue tavern has heard travellers singing the same song, and none of them can say where',
      'they learned it. It\'s about a staff that fell laughing from a sorcerer\'s hand. The Bards\' College keeps a',
      'master of songs at _tav_ in __tav_. Ask her whose song it is."',
    ],
    1002: [
      'The song leaves a trail, and something follows it. Echoes drift off the road behind you, repeating your',
      'footsteps a moment late, then your words.',
    ],
    1003: [
      'Odile Thrane stops singing and lowers her flute. The hall is empty again: no townsfolk, no crowd, only',
      'chairs and candles. She looks at you as if she has only just noticed you. "Odile," she says. "My name is',
      'Odile Thrane." She sings the last line once more, alone. "It rode the red star up. That\'s how it ends. I',
      'could never find that line on my own." She writes out the whole song for you and signs it. Wren Ashby is',
      'waiting for it at _tav_ in __tav_.',
    ],
    1004: [
      'The last Echo falls apart, and for a moment you hear the whole song, far off but clear. It\'s coming from',
      '_hall_, in __hall_. You mark the town on your map.',
    ],
    1010: [
      'Wren Ashby copies the song into the College\'s ledger under its composer\'s name, Odile Thrane, and hands the',
      'signed sheet back to you. Now Odile sings it all the way to the end, in every tavern in the Bay. Selantha',
      'Virelith adds the song to her account of Cromwark, next to your name.',
    ],
    1011: [
      'The taverns are quiet. Nobody hums the song anymore.',
    ],
  },
  stages: [
    {
      id: 'tune',
      text: 'Find out whose song the travellers are singing',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'reach', kind: 'go', ref: '_tav_', text: 'Go to _tav_ in __tav_' }],
      ends: [{ when: 'done', to: 'ledger' }],
    },
    {
      id: 'ledger',
      text: 'Ask the Bards\' College\'s master of songs',
      objectives: [{ id: 'ask', kind: 'talk', ref: '_wren_', text: 'Talk to _wren_, the College\'s master of songs' }],
      talk: {
        _wren_: [
          { id: 'song', by: '_wren_', say: 'The laughing staff song? It\'s not in the ledger. Nobody ever registered it, and in a month it\'s spread across the whole Bay.', replies: [
            { text: 'Who wrote it?', to: 'odile' },
          ] },
          { id: 'odile', by: '_wren_', say: 'Odile Thrane wrote it. She\'s a young composer. She found something on the west road after the messenger passed, touched it, and heard music. She\'s sung that song in every tavern on the road since.', replies: [
            { text: 'Where is she now?', to: 'crowds' },
          ] },
          { id: 'crowds', by: '_wren_', say: 'Ask the crowds. Play for a tavern, or buy the room a round, and they\'ll sing you a verse. The song changes every town that sings it, so each town knows a different piece. Three taverns should be enough to tell you where she went.', replies: [
            { text: 'I\'ll listen.', do: [{ choose: ['ledger', 'read'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice ledger is read', to: 'busk' }],
    },
    {
      id: 'busk',
      text: 'Listen to the song in three taverns',
      objectives: [{ id: 'heard', kind: 'act', ref: 'tavern-crowd', n: 3, text: 'Play for the crowd or buy a round in three different taverns, one a day' }],
      ends: [{ when: 'done', to: 'echoes' }],
    },
    {
      id: 'echoes',
      text: 'The song\'s Echoes follow you off the road',
      tasks: [{ do: ['say 1002', 'create foe _echo_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'quiet', kind: 'defeat', ref: '_echo_', n: 3, text: 'Silence the Echoes' }],
      ends: [{ when: 'done', to: 'hall' }],
    },
    {
      id: 'hall',
      text: 'Find the hall where Odile sings',
      tasks: [{ do: ['reveal _hall_', 'say 1004'] }],
      objectives: [{ id: 'reach', kind: 'go', ref: '_hall_', text: 'Go to _hall_ in __hall_' }],
      talk: {
        _odile_: [
          { id: 'sing', by: '_odile_', say: 'The song isn\'t finished. It never finishes. Someone has to sing the last line, and I\'ve forgotten it. I\'ve forgotten a lot of things.', replies: [
            { text: 'Then I\'ll sing it with you.', party: true, do: [{ choose: ['hall', 'joined'] }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'choice hall is joined', to: 'duel' }],
    },
    {
      id: 'duel',
      text: 'Finish the song on Odile\'s stage',
      tasks: [{ do: ['legend arena odile'] }],
      objectives: [{ id: 'sung', kind: 'act', ref: 'odile-song', text: 'Stand on the stage and press your attack button on the marks for five verses. Push the crowd back, but don\'t hurt them.' }],
      talk: {
        _odile_: [
          { id: 'again', by: '_odile_', say: 'From the top, then. The hall\'s waiting.', replies: [
            { text: 'From the top.', do: [{ stage: 'duel' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'after' }],
    },
    {
      id: 'after',
      text: 'Take Odile\'s finished song to the College',
      tasks: [{ do: ['say 1003', 'get item _sheet_'] }],
      objectives: [{ id: 'filed', kind: 'choose', ref: 'song', text: 'Bring the finished song to _wren_' }],
      talk: {
        _wren_: [
          { id: 'back', by: '_wren_', say: 'You found her. Is it finished?', replies: [
            { text: 'It is. She wrote it out and signed it: Odile Thrane. The staff rode the red star up.', do: [{ choose: ['song', 'filed'] }, { gold: 500 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
  ],
  outcomes: {
    success: { say: 1010, do: ['legend chapter 2'] },
    failure: { say: 1011 },
  },
};
