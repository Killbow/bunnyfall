// The Legend of the Bay, chapter 1: The Last Plea. Legend rank 1.
// Started by the Legend host (src/systems/legend/legendHost.js) once a character reaches Renown 10, not by a giver.
// A messenger sent out of the city near Cromwark on the day it fell is still on the roads, delivering its plea to the
// dead. The chase at the coaching inn is James's arena (src/systems/legend/jamesChase*.js): each catch is an act,
// credited to the whole party through party credit. Finishing the chapter claims Legend 1 (`legend chapter 1`).

export default {
  slug: 'LG01',
  title: 'The Last Plea',
  switch: 'quests.legend',
  note: 'The Legend of the Bay, chapter 1. Boss: James, the Forgotten Messenger, a night chase in his own arena.',
  cast: {
    _fg_: { place: 'local fighters' },
    _hollis_: { person: 'faction The_Fighters_Guild male local', at: '_fg_', name: 'Hollis Grane' },
    _h1_: { place: 'local house2' },
    _h2_: { place: 'local house3' },
    _h3_: { place: 'local house4' },
    _l1_: { item: 'letter' },
    _l2_: { item: 'letter' },
    _l3_: { item: 'letter' },
    _tav_: { place: 'local tavern' },
    _orrin_: { person: 'group Resident1 male local', at: '_tav_', name: 'Orrin Vale' },
    _dead_: { foe: 'is 3 Ghost' },
    _inn_: { place: 'remote tavern' },
    _james_: { person: 'group Resident1 male remote', at: '_inn_', name: 'James' },
    _badge_: { item: 'trinket' },
  },
  messages: {
    1001: [
      'A courier in the green of the Adventurers Guild finds you and presses a sealed contract into your hand.',
      '"From Selantha Virelith, at the Adventurers Guild. Your name keeps coming up, and she has work for you.',
      'Travellers on the roads have seen a messenger delivering letters to people who are long dead. The letters',
      'come from Cromwark, and he wears a Fighters Guild badge. Start at _fg_ in __fg_. They keep a ledger of every',
      'messenger they ever sent out."',
    ],
    1002: [
      'Three letters to three dead people, all in the same hand. Together they make one plea, signed by the reeve',
      'of the city near Cromwark: send soldiers, send healers, send anyone. The messenger has written his own notes',
      'in the margins. On the first: "Road clear. Will deliver by nightfall." On the second: "They won\'t open the',
      'door. Why won\'t they open the door?" On the third there is only laughter, written out line after line. The',
      'letters came in along the west road, and the people who walk that road drink at _tav_.',
    ],
    1003: [
      'James stops at the stable door with his satchel empty, and for the first time he stands still. He watches',
      'you break the seal of the last letter. It is the end of the plea, in the reeve\'s hand: "We are still here."',
      '"Read it to me," he says. You do. "James," he says. "My name was James." Then the lantern light shines',
      'straight through him, and there is nobody at the stable door but you. His badge lies on the cobbles. Hollis',
      'Grane will want to hear about it, at _fg_ in __fg_.',
    ],
    1004: [
      'Hollis copies the three addresses out of the ledger for you. All three are houses in this town, and anyone',
      'in the street can point the way. The first letter went to _h1_.',
    ],
    1005: [
      'You mark the coaching inn on your map: _inn_, in __inn_. If Orrin is right, James stops in its yard every',
      'night with one letter left. But first, the Dead Letters on the road behind you.',
    ],
    1006: [
      'One letter found. The second address on Hollis\'s list is _h2_.',
    ],
    1007: [
      'Two letters found. The last address on Hollis\'s list is _h3_.',
    ],
    1010: [
      'Hollis writes two words next to James\'s name in the Fighters Guild ledger: round finished. At the',
      'Adventurers Guild, Selantha Virelith starts a new book, an account of Cromwark, and writes your name on the',
      'first page.',
    ],
    1011: [
      'The roads are quiet. Whatever was carrying the last plea has stopped.',
    ],
  },
  stages: [
    {
      id: 'contract',
      text: 'Answer the Adventurers Guild\'s first Legend contract',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'reach', kind: 'go', ref: '_fg_', text: 'Ask at the Fighters Guild about the messenger\'s badge' }],
      ends: [{ when: 'done', to: 'ledger' }],
    },
    {
      id: 'ledger',
      text: 'Read the Fighters Guild\'s ledger of messengers',
      objectives: [{ id: 'ask', kind: 'talk', ref: '_hollis_', text: 'Talk to _hollis_, who keeps the ledger' }],
      talk: {
        _hollis_: [
          { id: 'badge', by: '_hollis_', say: 'A messenger with our badge, delivering letters to the dead? Every messenger we\'ve ever sent out has a line in this book. Let me look.', replies: [
            { text: 'His letters come from Cromwark.', to: 'found' },
          ] },
          { id: 'found', by: '_hollis_', say: 'Here. Sent out of the city near Cromwark with its call for help, the day it fell. Never heard from again. The water got to the family name. All that\'s left is James.', replies: [
            { text: 'Where would he go now?', to: 'houses' },
          ] },
          { id: 'houses', by: '_hollis_', say: 'Three houses in this town have had a letter this month, each one addressed to someone long buried. Find those letters. If James is still on his round, they\'ll tell you where he\'s headed.', replies: [
            { text: 'I\'ll find them.', do: [{ choose: ['ledger', 'read'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice ledger is read', to: 'letters' }],
    },
    {
      id: 'letters',
      text: 'Find the three letters to the dead',
      // One house at a time, so the quest log, the map and the compass always point at the next one. All three letters
      // are placed now, and a letter picked up early counts when its stage comes.
      tasks: [{ do: ['place item _l1_ at _h1_', 'place item _l2_ at _h2_', 'place item _l3_ at _h3_', 'say 1004'] }],
      objectives: [{ id: 'first', kind: 'find', ref: '_l1_', text: 'Find the letter at _h1_' }],
      ends: [{ when: 'done', to: 'letters-2' }],
    },
    {
      id: 'letters-2',
      text: 'Find the second letter to the dead',
      tasks: [{ do: ['say 1006'] }],
      objectives: [{ id: 'second', kind: 'find', ref: '_l2_', text: 'Find the letter at _h2_' }],
      ends: [{ when: 'done', to: 'letters-3' }],
    },
    {
      id: 'letters-3',
      text: 'Find the last letter to the dead',
      tasks: [{ do: ['say 1007'] }],
      objectives: [{ id: 'third', kind: 'find', ref: '_l3_', text: 'Find the letter at _h3_' }],
      ends: [{ when: 'done', to: 'trail' }],
    },
    {
      id: 'trail',
      text: 'Follow James\'s route out of the city',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'heard', kind: 'talk', ref: '_orrin_', text: 'Ask the travellers at _tav_ about the messenger' }],
      talk: {
        _orrin_: [
          { id: 'road', by: '_orrin_', say: 'The messenger? I walked the west road with him once, years back, when he was still alive. Pale as paper. Said he\'d crossed paths with a staff that laughed, out on the road from the city. Nyx at the blue tavern says he still comes by her door, but he never drinks.', replies: [
            { text: 'Where is he headed?', to: 'inn' },
          ] },
          { id: 'inn', by: '_orrin_', say: 'The coaching inn, _inn_, in __inn_. Every night he stops in its yard with one letter left, and every night he runs before anyone can take it. Watch yourself on that road, too. The loose pages out there bite.', replies: [
            { text: 'Then I\'ll be waiting in that yard.', do: [{ choose: ['trail', 'heard'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice trail is heard', to: 'road' }],
    },
    {
      id: 'road',
      text: 'The Dead Letters come at you off the road',
      tasks: [{ do: ['reveal _inn_', 'say 1005', 'create foe _dead_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'scraps', kind: 'defeat', ref: '_dead_', n: 3, text: 'Put all three Dead Letters to rest' }],
      talk: {
        _james_: [
          { id: 'wait', by: '_james_', say: 'You brought the dead with you. Put them to rest first. Then come and take my letter.', replies: [
            { text: 'I\'ll be back.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'inn' }],
    },
    {
      id: 'inn',
      text: 'Meet James at the coaching inn',
      objectives: [{ id: 'yard', kind: 'go', ref: '_inn_', text: 'Go to _inn_ in __inn_' }],
      talk: {
        _james_: [
          { id: 'last', by: '_james_', say: 'One letter left. It\'s addressed to you. I\'ve carried it a long way. Take it, if you can.', replies: [
            { text: 'Give it here.', party: true, do: [{ choose: ['letter', 'taken'] }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'choice letter is taken', to: 'chase-market' }],
    },
    {
      id: 'chase-market',
      text: 'Catch James in the market',
      tasks: [{ do: ['legend arena james market'] }],
      objectives: [{ id: 'caught', kind: 'act', ref: 'james-market', text: 'Cut James off in the market and take a letter' }],
      talk: {
        _james_: [
          { id: 'again', by: '_james_', say: 'Still here? Then keep up.', replies: [
            { text: 'Run, then.', do: [{ stage: 'chase-market' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'chase-roofs' }],
    },
    {
      id: 'chase-roofs',
      text: 'Catch James on the rooftops',
      tasks: [{ do: ['legend arena james roofs'] }],
      objectives: [{ id: 'caught', kind: 'act', ref: 'james-roofs', text: 'Cut James off on the rooftops and take a letter' }],
      talk: {
        _james_: [
          { id: 'again', by: '_james_', say: 'Two letters left. You won\'t get them on the ground.', replies: [
            { text: 'Run, then.', do: [{ stage: 'chase-roofs' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'chase-stable' }],
    },
    {
      id: 'chase-stable',
      text: 'Catch James at the stable',
      tasks: [{ do: ['legend arena james stable'] }],
      objectives: [{ id: 'caught', kind: 'act', ref: 'james-stable', text: 'Corner James at the inn\'s stable and take the last letter' }],
      talk: {
        _james_: [
          { id: 'again', by: '_james_', say: 'The last one. The last one\'s the one that matters.', replies: [
            { text: 'Run, then.', do: [{ stage: 'chase-stable' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'badge' }],
    },
    {
      id: 'badge',
      text: 'Decide what becomes of James\'s badge',
      tasks: [{ do: ['say 1003', 'get item _badge_'] }],
      objectives: [{ id: 'fate', kind: 'choose', ref: 'badge', text: 'Return James\'s badge to _hollis_, or keep it' }],
      talk: {
        _hollis_: [
          { id: 'back', by: '_hollis_', say: 'You found him. I can see it on you. Did he finish his round?', replies: [
            { text: 'He did. Here\'s his badge, for the ledger.', do: [{ take: '_badge_' }, { choose: ['badge', 'returned'] }, { gold: 400 }, { stage: 'success' }] },
            { text: 'He did. I\'m keeping his badge.', do: [{ choose: ['badge', 'kept'] }, { gold: 400 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
  ],
  outcomes: {
    success: { say: 1010, do: ['legend keep badge', 'legend chapter 1'] },
    failure: { say: 1011 },
  },
};
