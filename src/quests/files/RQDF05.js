// Regional quests of the Daggerfall region, 5 of 10: a deduction. Kirkley.
// Hamon Brack, a brewer, died at his own name-day feast. His sister Ottilie is sure he was poisoned. Three people
// handled the wine: his apprentice, his rival, his wife. The quest's work is questioning: each suspect is visited in
// turn, skill gates let a careful talker learn more, and the player names the poisoner. A wrong name fails the quest.
// The answer is the wife, Wenna: the datura was hers, bought for sleep, and she says more than she means to.

export default {
  slug: 'RQDF05',
  title: 'Salt in the Wine',
  switch: 'quests.daggerfall',
  note: 'Daggerfall region. Mechanic: deduction. Question three suspects (skill gates give clues), then accuse one; a wrong accusation fails.',
  cast: {
    _home_: { place: 'building 484613301:65539', name: 'The Brack House' },
    _ottilie_: { person: 'group Resident2 female local', at: '_home_', name: 'Ottilie Brack' },
    _h1_: { place: 'local house2' },
    _pell_: { person: 'group Resident1 male local', at: '_h1_', name: 'Pell Dunmore' },
    _h2_: { place: 'local house3' },
    _moss_: { person: 'group Resident3 male local', at: '_h2_', name: 'Garrick Moss' },
    _h3_: { place: 'local house4' },
    _wenna_: { person: 'group Resident4 female local', at: '_h3_', name: 'Wenna Brack' },
  },
  pickup: { by: 'giver', who: '_ottilie_' },
  rumours: [
    'Hamon Brack sat down to his name-day feast and never got up. Ottilie Brack says it was not his heart.',
    'Ottilie Brack is asking at the Brack House for someone with sharp ears. She thinks someone poisoned her brother.',
    'Garrick Moss and Hamon Brack fought over the same customers for twenty years. Now Moss has them all.',
  ],
  messages: {
    1001: [
      'Black cloth is still hung over the mirror at _home_. The woman at the table has a cup of her brother\'s last',
      'brew in front of her, untouched.',
    ],
    1002: [
      'Ottilie names three who touched the wine at the feast. First, the apprentice, who poured it. Pell Dunmore lodges',
      'at _h1_.',
    ],
    1003: [
      'Pell poured from a cask Garrick Moss sent as a gift. Moss lives at _h2_.',
    ],
    1004: [
      'Moss sent the cask sealed, and the seal was cut before the feast. The widow, Wenna Brack, has moved out of her',
      'husband\'s house since he died. She is staying at _h3_.',
    ],
    1005: [
      'You have spoken to everyone who touched the wine. Ottilie Brack is waiting for a name at _home_.',
    ],
    1010: [
      'The guard of Kirkley has taken Wenna Brack. Ottilie Brack has taken down the black cloth.',
    ],
    1011: [
      'The guard of Kirkley took the wrong person for Hamon Brack\'s death. By the time they knew it, Wenna Brack had',
      'left the kingdom.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out Ottilie Brack',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_ottilie_', text: 'Talk to _ottilie_' }],
      talk: {
        _ottilie_: [
          { id: 'hello', by: '_ottilie_', say: 'My brother drank one cup at his name-day feast and was dead before the bread came round. The priest says his heart. My brother\'s heart was fine. His wine was not.', replies: [
            { text: 'Who touched the wine?', to: 'who' },
            { text: 'What did he look like, at the end?', gate: { skill: 'Medical', at: 35 }, to: 'signs', else: 'who' },
            { text: 'Leave it to the guard.' },
          ] },
          { id: 'signs', by: '_ottilie_', say: 'His eyes. Black, all of them, no colour left. And he was talking to people who were not there.', replies: [
            { text: 'Datura. Thornapple. Someone put it in his cup.', to: 'who' },
          ] },
          { id: 'who', by: '_ottilie_', say: 'Three people touched that wine. His apprentice poured it. His rival sent it. His wife carried it in. Find out which.', replies: [
            { text: 'I will ask them.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not my business.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'pell' }],
    },
    {
      id: 'pell',
      text: 'Question the apprentice who poured',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'pell', kind: 'choose', ref: 'pell', text: 'Talk to _pell_ at _h1_' }],
      talk: {
        _pell_: [
          { id: 'hello', by: '_pell_', say: 'I poured. That is all I did. Master Hamon tasted it first, the way he always did, and said it was the best Moss ever made. He laughed about that.', replies: [
            { text: 'Where did the wine come from?', to: 'cask' },
            { text: 'You will have the brewery now, will you not?', gate: { skill: 'Streetwise', at: 35 }, to: 'brewery', else: 'cask' },
          ] },
          { id: 'brewery', by: '_pell_', say: 'Me? The widow has the brewery. She has already said she will sell it. I will be out on the road by spring.', replies: [
            { text: 'And the wine?', to: 'cask' },
          ] },
          { id: 'cask', by: '_pell_', say: 'A cask from Garrick Moss. A peace offering, the mistress said. She brought it up from the cellar herself.', replies: [
            { text: 'Thank you, Pell.', do: [{ choose: ['pell', 'asked'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice pell set', to: 'moss' }],
    },
    {
      id: 'moss',
      text: 'Question the rival who sent the wine',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'moss', kind: 'choose', ref: 'moss', text: 'Talk to _moss_ at _h2_' }],
      talk: {
        _moss_: [
          { id: 'hello', by: '_moss_', say: 'I sent Hamon a cask. Twenty years we were at each other\'s throats, and I sent him my best, sealed, with my own wax. Do I look like a man who poisons his own wine?', replies: [
            { text: 'Was it still sealed at the feast?', to: 'seal' },
            { text: 'Who else wanted him dead?', gate: { skill: 'Streetwise', at: 45 }, to: 'rumour', else: 'seal' },
          ] },
          { id: 'rumour', by: '_moss_', say: 'Wanted him dead? Nobody. Wanted him quiet? His wife bought thornapple off the Apothecaries all winter. For sleep, she said. He snored, you see.', replies: [
            { text: 'And the seal?', to: 'seal' },
          ] },
          { id: 'seal', by: '_moss_', say: 'Cut. I saw it on the table. Clean, with a knife, and pressed down again to look whole. Somebody opened my cask before it was poured.', replies: [
            { text: 'Thank you, Master Moss.', do: [{ choose: ['moss', 'asked'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice moss set', to: 'wenna' }],
    },
    {
      id: 'wenna',
      text: 'Question the widow who carried it in',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'wenna', kind: 'choose', ref: 'wenna', text: 'Talk to _wenna_ at _h3_' }],
      talk: {
        _wenna_: [
          { id: 'hello', by: '_wenna_', say: 'Ottilie sent you. Of course she did. I carried a cask up from the cellar. If that makes me a murderer, every serving girl in Kirkley is one.', replies: [
            { text: 'Did you open it?', to: 'open' },
            { text: 'You must be sleeping better, now.', gate: { skill: 'Etiquette', at: 40 }, to: 'slip', else: 'open' },
          ] },
          { id: 'slip', by: '_wenna_', say: 'Better than in twenty years. He would snore, and drink, and I would lie there. He should have stopped drinking when I told him to. I told him and told him.', replies: [
            { text: 'I see.', to: 'open' },
          ] },
          { id: 'open', by: '_wenna_', say: 'Open it? Moss\'s wax? I would not touch that man\'s wax with tongs. Ask him who he sent it with. Now leave me be.', replies: [
            { text: 'Good day, Mistress Brack.', do: [{ choose: ['wenna', 'asked'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice wenna set', to: 'accuse' }],
    },
    {
      id: 'accuse',
      text: 'Name the poisoner to Ottilie Brack',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'name', kind: 'choose', ref: 'named', text: 'Tell _ottilie_ who poisoned her brother' }],
      talk: {
        _ottilie_: [
          { id: 'ask', by: '_ottilie_', say: 'Well? Who was it?', replies: [
            { text: 'Pell Dunmore, the apprentice.', do: [{ choose: ['named', 'pell'] }], to: 'wrong' },
            { text: 'Garrick Moss. It was his cask.', do: [{ choose: ['named', 'moss'] }], to: 'wrong' },
            { text: 'Wenna. She cut the seal and put her own thornapple in it.', do: [{ choose: ['named', 'wenna'] }], to: 'right' },
            { text: 'I need more time.' },
          ] },
          { id: 'right', by: '_ottilie_', say: 'Wenna. I knew it the day she wore blue to the burying. I will go to the guard. Here. It is not enough, but it is what Hamon left me.', replies: [
            { text: 'I am sorry for your brother.', do: [{ gold: 350 }, { stage: 'success' }] },
          ] },
          { id: 'wrong', by: '_ottilie_', say: 'I will tell the guard. If you are wrong, may the Eight forgive you, because I will not.', replies: [
            { text: 'I am sure.', do: [{ stage: 'failure' }] },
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
