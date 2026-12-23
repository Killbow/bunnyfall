// Regional quests of Glenpoint, 10 of 10: herbs for the midsummer ale. Crombury Moor.
// Katell Le Du brews the bitter moor ale that Crombury drinks at the midsummer fire. This year her hands are too stiff
// to pick the herbs that flavour it. The quest's work is gathering herbs (the act `herb-gathered`,
// src/professions/herbHost.js), then naming the year's brew, which by custom the picker does.

export default {
  slug: 'RQGP10',
  title: 'The Midsummer Brew',
  switch: 'quests.glenpoint',
  note: 'Glenpoint region. Mechanic: gathering herbs (herb-gathered) for a brewer, then naming the year\'s ale.',
  cast: {
    _home_: { place: 'building 184657590:1', name: 'The Brewer\'s House' },
    _katell_: { person: 'group Resident4 female local', at: '_home_', name: 'Katell Le Du' },
  },
  pickup: { by: 'giver', who: '_katell_' },
  rumours: [
    'There\'s no midsummer in Crombury Moor without Katell Le Du\'s ale. This year she can\'t pick the herbs for it. The Brewer\'s House.',
    'Whoever picks the herbs for the midsummer ale gets to name it. Last year\'s was called Old Hob\'s Knee. Nobody remembers why.',
    'Katell Le Du\'s hands have gone stiff as roots. She can still brew. She can\'t pick.',
  ],
  messages: {
    1001: [
      'The smell of malt fills _home_. Copper pots line the wall, and an old woman with swollen knuckles is stirring',
      'one with both hands wrapped around the paddle.',
    ],
    1002: [
      'Katell needs a good bundle of wild herbs for the bitter. Anything that grows wild will do, she says. She\'ll sort',
      'the good ones out. Pick five.',
    ],
    1003: [
      'Your pack smells like a hillside. That\'s five lots of herbs, and plenty for one brew. Katell Le Du is waiting at',
      '_home_.',
    ],
    1010: [
      'Crombury Moor drank the midsummer ale round the fire, and argued about its name all night.',
    ],
    1011: [
      'There was no midsummer ale in Crombury Moor this year.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the brewer of Crombury Moor',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_katell_', text: 'Talk to _katell_' }],
      talk: {
        _katell_: [
          { id: 'hello', by: '_katell_', say: 'Forty years I\'ve brewed the midsummer ale. This year I can\'t even close my hand round a stalk. The malt\'s ready. I just need someone to go out and pick.', replies: [
            { text: 'What do you need picked?', to: 'pick' },
            { text: 'Willow bark tea, every morning. It\'ll help those hands.', gate: { skill: 'Medical', at: 30 }, to: 'hands', else: 'pick' },
            { text: 'I\'m no herbalist.' },
          ] },
          { id: 'hands', by: '_katell_', say: 'Willow bark? My mother swore by it. I\'d forgotten. I\'ll try it. It won\'t help in time for midsummer, though.', replies: [
            { text: 'Then I\'ll pick for you.', to: 'pick' },
          ] },
          { id: 'pick', by: '_katell_', say: 'Anything wild and green. Bring me five bundles and I\'ll sort out what\'s good. And the picker names the brew. That\'s the custom.', replies: [
            { text: 'Five bundles. I\'ll be back.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not today.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'gather' }],
    },
    {
      id: 'gather',
      text: 'Gather herbs for the midsummer ale',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'herbs', kind: 'act', ref: 'herb-gathered', n: 5, text: 'Gather five bundles of wild herbs' }],
      ends: [{ when: 'done', to: 'name' }],
    },
    {
      id: 'name',
      text: 'Name this year\'s ale for _katell_',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'name', kind: 'choose', ref: 'name', text: 'Bring the herbs to _katell_ and name the brew' }],
      talk: {
        _katell_: [
          { id: 'back', by: '_katell_', say: 'Let\'s see. Good, good, that\'s no use, good. Plenty here. Now, the custom. What do we call it?', replies: [
            { text: 'Katell\'s Hands. After the brewer.', do: [{ choose: ['name', 'katell'] }], to: 'katell' },
            { text: 'Stiff Knuckle Bitter.', do: [{ choose: ['name', 'knuckle'] }], to: 'knuckle' },
            { text: 'Crombury Midsummer. Plain and simple.', do: [{ choose: ['name', 'plain'] }], to: 'plain' },
          ] },
          { id: 'katell', by: '_katell_', say: 'Oh, stop. You\'ll make an old woman cry into her own beer. Fine. Katell\'s Hands it is. Here, and come to the fire if you\'re nearby.', replies: [
            { text: 'I\'ll be there.', do: [{ gold: 175 }, { stage: 'success' }] },
          ] },
          { id: 'knuckle', by: '_katell_', say: 'Ha! Cheek. They\'ll laugh themselves sick at the fire. Stiff Knuckle Bitter. I like it. Take the purse. You\'ve earned the first jug too.', replies: [
            { text: 'Save me a cup.', do: [{ gold: 175 }, { stage: 'success' }] },
          ] },
          { id: 'plain', by: '_katell_', say: 'Plain and simple. You\'d be the first in forty years to pick a sensible name. Take the purse. You\'ve earned the first jug too.', replies: [
            { text: 'Save me a cup.', do: [{ gold: 175 }, { stage: 'success' }] },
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
