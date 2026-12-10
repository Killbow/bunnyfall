// Regional quests of the Daggerfall region, 8 of 10: making and carrying. Westhead Moor.
// Corwin Fell made blades for the Knights of the Dragon for forty years. His granddaughter Rowan is to be made a squire,
// and the custom is that a squire's first blade is a gift from a stranger's hand. Corwin's hands shake too much now.
// The quest's work is crafting a piece at any workshop (the act `piece-crafted`, src/net/profBook.js), then carrying a
// letter of presentation to the knight who will take her, in another town of the region.

export default {
  slug: 'RQDF08',
  title: 'A Stranger\'s Hand',
  switch: 'quests.daggerfall',
  note: 'Daggerfall region. Mechanic: crafting (piece-crafted), then a courier run to a knight in another town of the region.',
  cast: {
    _home_: { place: 'building 1368614887:65794', name: 'The Old Forge House' },
    _corwin_: { person: 'group Smith male local', at: '_home_', name: 'Corwin Fell' },
    _hall_: { place: 'remote tavern' },
    _knight_: { person: 'group Noble female remote', at: '_hall_', name: 'Dame Isolde Garrow' },
    _letter_: { item: 'letter' },
  },
  pickup: { by: 'giver', who: '_corwin_' },
  rumours: [
    'Corwin Fell\'s granddaughter is to be squired to a knight of the Dragon. The old smith is looking for a stranger to make her first blade, as the custom goes.',
    'Corwin Fell made swords for the Knights of the Dragon when King Lysandus was a boy. The Old Forge House, on the moor road.',
    'They say a squire\'s first blade must come from a stranger\'s hand, or it will turn in a fight. Corwin Fell believes it.',
  ],
  messages: {
    1001: [
      'The forge in _home_ has been cold a long time. An old man in a leather apron sits by it anyway, out of habit.',
    ],
    1002: [
      'Corwin does not care what you make or where you make it, only that your hands make it. Any workshop in the Bay',
      'will do. He will set the blade himself.',
    ],
    1003: [
      'Corwin turns your work over in his hands for a long time and says nothing. Then he writes a letter, seals it with',
      'a dragon pressed in wax, and gives it to you. Dame Isolde Garrow of the Knights of the Dragon is lodging at',
      '_hall_ in __hall_. You mark the town on your map.',
    ],
    1004: [
      'Dame Isolde has read Corwin\'s letter. Corwin Fell is waiting to hear her answer at _home_.',
    ],
    1005: [
      'The piece is finished, mistakes and all. Corwin Fell is waiting to see it at _home_.',
    ],
    1010: [
      'Rowan Fell rode out of Westhead Moor this spring behind Dame Isolde Garrow, with a stranger\'s blade on her hip.',
    ],
    1011: [
      'The Knights of the Dragon took no squire from Westhead Moor this year.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the old smith of Westhead Moor',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_corwin_', text: 'Talk to _corwin_' }],
      talk: {
        _corwin_: [
          { id: 'hello', by: '_corwin_', say: 'You have a working hand. I can always tell. My granddaughter is to squire for the Knights of the Dragon, and her first blade must come from a stranger\'s hand. Mine shake. Look.', replies: [
            { text: 'What would you have me make?', to: 'make' },
            { text: 'An old custom. Do the knights still keep it?', gate: { skill: 'Etiquette', at: 30 }, to: 'custom', else: 'make' },
            { text: 'I am no smith.' },
          ] },
          { id: 'custom', by: '_corwin_', say: 'The old ones do. Dame Isolde does. She will ask who made it, and if I say I did, she will send Rowan home.', replies: [
            { text: 'Then I will make it.', to: 'make' },
          ] },
          { id: 'make', by: '_corwin_', say: 'Make anything at a workshop. Anything at all. It is the hand that matters, not the steel. Bring me what you make and I will see it done right.', replies: [
            { text: 'I will.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Another time.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'craft' }],
    },
    {
      id: 'craft',
      text: 'Make something with your own hands',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'piece', kind: 'act', ref: 'piece-crafted', n: 1, text: 'Craft a piece at any workshop' }],
      ends: [{ when: 'done', to: 'show' }],
    },
    {
      id: 'show',
      text: 'Show your work to _corwin_',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'show', kind: 'talk', ref: '_corwin_', text: 'Show your work to _corwin_' }],
      talk: {
        _corwin_: [
          { id: 'look', by: '_corwin_', say: 'Let me see. Hm. Hm. Yes. A stranger\'s hand, a stranger\'s mistakes. That is the point of it. Sit while I write.', replies: [
            { text: 'Write your letter.', do: [{ choose: ['made', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice made is yes', to: 'carry' }],
    },
    {
      id: 'carry',
      text: 'Carry Corwin\'s letter to Dame Isolde',
      tasks: [{ do: ['get item _letter_', 'reveal _hall_', 'say 1003'] }],
      objectives: [{ id: 'carry', kind: 'choose', ref: 'answer', text: 'Give the letter to _knight_ at _hall_ in __hall_' }],
      talk: {
        _knight_: [
          { id: 'hello', by: '_knight_', say: 'A dragon seal. Corwin Fell\'s. Give it here. Hm. And the blade is yours? Then tell me true: did the old man so much as touch it before you made it?', replies: [
            { text: 'Not once. It is my hand and my mistakes.', do: [{ take: '_letter_' }, { choose: ['answer', 'yes'] }], to: 'yes' },
            { text: 'He told me how. Every stroke.', do: [{ take: '_letter_' }, { choose: ['answer', 'no'] }], to: 'no' },
          ] },
          { id: 'yes', by: '_knight_', say: 'Then the girl rides with me at the turn of the season. Tell Corwin so. And tell him the Order has not forgotten his blades.', replies: [
            { text: 'I will.' },
          ] },
          { id: 'no', by: '_knight_', say: 'Then it is his blade, not yours, and the custom is broken. I am sorry. Tell him so.', replies: [
            { text: 'I will.' },
          ] },
        ],
      },
      ends: [{ when: 'choice answer set', to: 'home' }],
    },
    {
      id: 'home',
      text: 'Bring Dame Isolde\'s answer back to _corwin_',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'home', kind: 'talk', ref: '_corwin_', text: 'Tell _corwin_ what Dame Isolde said' }],
      talk: {
        _corwin_: [
          { id: 'back', by: '_corwin_', say: 'Well? What did she say? Do not make an old man wait.', replies: [
            { text: 'Rowan rides with her at the turn of the season.', gate: { choice: ['answer', 'yes'] }, to: 'glad' },
            { text: 'She said the custom was broken.', gate: { choice: ['answer', 'no'] }, to: 'sad' },
          ] },
          { id: 'glad', by: '_corwin_', say: 'Ha! Forty years of Dragon blades and the one that counts is yours. Here. I was saving it for the girl\'s armour, and Dame Isolde will see to that now.', replies: [
            { text: 'Good forging, Corwin.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'sad', by: '_corwin_', say: 'Honest, at least. Honest is something. Go on, now. I want to sit by my forge a while.', replies: [
            { text: 'I am sorry.', do: [{ stage: 'failure' }] },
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
