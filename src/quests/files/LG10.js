// The Legend of the Bay, chapter 10: The Sorcerer of Cromwark. Legend rank 10, the last.
// Started by the Legend host (src/systems/legend/legendHost.js) once a character has earned rank 10's XP past Renown
// 50, not by a giver. Ilsabet's people know the servants' ways into Rodney's castle. Selantha gathers everyone the
// player has met in the back room of a tavern, and each sends something for the last fight; what the player did in
// chapters 1 and 6 (`badge`, `road`, kept through legendMemory.js) changes what she says. Veyl's Mageslayers come only
// if the player asks (`slayers`, kept for the arena). The way in runs through the Heart of the Cromwark reach (the act
// `cromwark-heart`) and up the servants' stair to the throne room (src/systems/legend/rodney*.js), where the
// Wabbajack is passed hand to hand and loosed at Rodney until Nyxaratah cracks. The player chooses what becomes of him
// there (`fate`, kept by the arena: guild, city or left), and Selantha hears it. Each act is credited to the whole
// party through party credit. Finishing the chapter claims Legend 10 (`legend chapter 10`).

export default {
  slug: 'LG10',
  title: 'The Sorcerer of Cromwark',
  switch: 'quests.legend',
  note: 'The Legend of the Bay, chapter 10, the last. Boss: Rodney, the Sorcerer of Cromwark, with Nyxaratah.',
  cast: {
    _tav_: { place: 'local tavern' },
    _selantha_: { person: 'group Noble female local', at: '_tav_', name: 'Selantha Virelith' },
  },
  messages: {
    1001: [
      'A Guild courier finds you. "Ilsabet\'s people know the servants\' ways into Rodney\'s castle. Selantha Virelith',
      'has taken the Wabbajack out of the vault, and she\'s gathering everyone you\'ve met in the back room of _tav_',
      'in __tav_."',
    ],
    1002: [
      'Ilsabet\'s people will meet you in the Heart of the Cromwark reach, high in the Wrothgarian Mountains, and',
      'take you up the servants\' stair. Walk into the Heart.',
    ],
    1003: [
      'In the Heart, Ilsabet\'s people are waiting with their lanterns, and Ysmay\'s door opens onto a narrow stair.',
      'Selantha carries the Wabbajack up it in a case, as if it might bite.',
    ],
    1004: [
      'The castle is coming apart behind you. Selantha will be waiting to write the last page, at _tav_ in __tav_.',
    ],
    1010: [
      'Selantha reads your last page aloud in the back room of _tav_ and has it copied for every Guild hall in the',
      'Bay. Her account of Cromwark, the first true one, ends with your name. In the Guild halls, they\'re already',
      'calling you a Legend of the Bay.',
    ],
    1011: [
      'High in the Wrothgarian Mountains, Rodney still waits on his throne for someone to come.',
    ],
  },
  stages: [
    {
      id: 'muster',
      text: 'Go to Selantha Virelith, who is gathering everyone',
      tasks: [{ do: ['say 1001', 'legend recall badge', 'legend recall road'] }],
      objectives: [{ id: 'reach', kind: 'go', ref: '_tav_', text: 'Go to _tav_ in __tav_' }],
      ends: [{ when: 'done', to: 'gather' }],
    },
    {
      id: 'gather',
      text: 'Hear who is coming to the last fight',
      objectives: [{ id: 'ask', kind: 'talk', ref: '_selantha_', text: 'Talk to _selantha_ in the back room' }],
      talk: {
        _selantha_: [
          { id: 'all', by: '_selantha_', say: 'Everyone came, or sent word. Odile will sing, if the staff gives her a stage. Corvin left a line in his papers for whoever went after Rodney: don\'t look up while it turns. The Society sent the names of Hulda\'s crew. And Aldous wrote, from wherever he ran to.', replies: [
            { text: 'What did Aldous write?', to: 'aldous' },
          ] },
          { id: 'aldous', by: '_selantha_', say: '"Don\'t hold it long. It changes whoever holds it. Pass it on before it decides what you are." He signed it with his own name. I think that\'s the bravest thing he\'s ever done.', replies: [
            { text: 'And Hale\'s Post?', to: 'post-guild', gate: { choice: ['road', 'guild'] } },
            { text: 'And Hale\'s Post?', to: 'post-me', gate: { choice: ['road', 'me'] } },
            { text: 'And Hale\'s Post?', to: 'post-unknown', gate: { choice: ['road', 'unknown'] } },
          ] },
          { id: 'post-guild', by: '_selantha_', say: 'You told Edrin the Guild holds the road, so the Guild is sending its crossbowmen from the Post. They\'ll stand wherever the staff puts their wall.', replies: [{ text: 'And Veyl?', to: 'veyl' }] },
          { id: 'post-me', by: '_selantha_', say: 'You told Edrin you hold the road, and the crossbowmen at the Post took it to heart. They\'re coming for you, not for the Guild.', replies: [{ text: 'And Veyl?', to: 'veyl' }] },
          { id: 'post-unknown', by: '_selantha_', say: 'The Guild holds Hale\'s Post now. Its crossbowmen are coming.', replies: [{ text: 'And Veyl?', to: 'veyl' }] },
          { id: 'veyl', by: '_selantha_', say: 'Brannoc Veyl says his Mageslayers will stand in that hall and smother Rodney\'s magic, if you ask him. He wants to see the Wabbajack with his own eyes. You know he\'ll come for it one day.', replies: [
            { text: 'Ask Veyl to come.', do: [{ choose: ['slayers', 'asked'] }] },
            { text: 'We go without the Mageslayers.', do: [{ choose: ['slayers', 'refused'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice slayers is asked', to: 'way' }, { when: 'choice slayers is refused', to: 'way' }],
    },
    {
      id: 'way',
      text: 'Walk into the Heart of the Cromwark reach',
      tasks: [{ do: ['say 1002', 'legend keep slayers'] }],
      objectives: [{ id: 'heart', kind: 'act', ref: 'cromwark-heart', text: 'Walk into the Heart of the Cromwark reach, in the Wrothgarian Mountains.' }],
      ends: [{ when: 'done', to: 'castle' }],
    },
    {
      id: 'castle',
      text: 'Go up the servants\' stair to Rodney\'s throne room',
      tasks: [{ do: ['say 1003', 'legend arena rodney'] }],
      objectives: [{ id: 'fallen', kind: 'act', ref: 'rodney-fallen', text: 'Turn the Wabbajack on Rodney until Nyxaratah cracks, then decide what becomes of him.' }],
      talk: {
        _selantha_: [
          { id: 'back', by: '_selantha_', say: 'He\'s still up there, and so is the staff. Will you go back?', replies: [
            { text: 'Take me back up the stair.', do: [{ stage: 'castle' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'after' }],
    },
    {
      id: 'after',
      text: 'Tell Selantha how it ended',
      tasks: [{ do: ['say 1004', 'legend recall fate'] }],
      objectives: [{ id: 'told', kind: 'choose', ref: 'told', text: 'Tell _selantha_ what became of Rodney' }],
      talk: {
        _selantha_: [
          { id: 'end', by: '_selantha_', say: 'Sit down. Tell me all of it, from the first letter. Then tell me what became of him.', replies: [
            { text: 'The Guild has him. He\'ll write it all down, every room.', gate: { choice: ['fate', 'guild'] }, do: [{ choose: ['told', 'yes'] }, { gold: 2000 }, { stage: 'success' }] },
            { text: 'I gave him to Ilsabet\'s people. They\'ll feed him, and he\'ll have to look at them every day.', gate: { choice: ['fate', 'city'] }, do: [{ choose: ['told', 'yes'] }, { gold: 2000 }, { stage: 'success' }] },
            { text: 'I left him on the steps of his throne, and the castle came down.', gate: { choice: ['fate', 'left'] }, do: [{ choose: ['told', 'yes'] }, { gold: 2000 }, { stage: 'success' }] },
            { text: 'He\'s a man again. That\'s all he is.', gate: { choice: ['fate', 'unknown'] }, do: [{ choose: ['told', 'yes'] }, { gold: 2000 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
  ],
  outcomes: {
    success: { say: 1010, do: ['legend chapter 10'] },
    failure: { say: 1011 },
  },
};
