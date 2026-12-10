// Regional quests of the Daggerfall region, 7 of 10: rebuilding. Blackcart Hollow.
// Tobin Ashgrove's barn burned the night after he refused to sell his land to a steward of the court. The quest's work
// is chopping timber for the new frame (the act `wood-chopped`, src/professions/treeHost.js). The men who burned the
// barn come back to see it rising, and the last of them talks: who paid him, and what to do with that name.

export default {
  slug: 'RQDF07',
  title: 'Raise the Roof',
  switch: 'quests.daggerfall',
  note: 'Daggerfall region. Mechanic: woodcutting (wood-chopped), then the burners return (a fight), then whom to tell.',
  cast: {
    _home_: { place: 'building 1314080025:4', name: 'Ashgrove Farmhouse' },
    _tobin_: { person: 'group Resident1 male local', at: '_home_', name: 'Tobin Ashgrove' },
    _burners_: { foe: 'is 3 Rogue' },
    _tav_: { place: 'local tavern' },
    _cade_: { person: 'group Resident3 male local', at: '_tav_', name: 'Cade Rusk' },
  },
  pickup: { by: 'giver', who: '_tobin_' },
  rumours: [
    'Tobin Ashgrove\'s barn burned down the same week he told the court\'s man he would not sell. Ashgrove Farmhouse, past the well.',
    'Tobin Ashgrove is looking for strong arms. He wants his barn up before the hay rots in the field.',
    'A steward of the court has been buying up farms around Blackcart Hollow. Most people sell. Tobin Ashgrove did not.',
  ],
  messages: {
    1001: [
      'The barn behind _home_ is a black frame and a smell of wet ash. Its owner is in the kitchen, with his boots',
      'still black from it.',
    ],
    1002: [
      'Tobin needs timber for a new frame: green wood, split and ready. Any forest in the kingdom will do, he says, and',
      'he will cart it himself.',
    ],
    1003: [
      'By the time the last log is split, three men have followed you out from Blackcart Hollow. They know whose timber',
      'it is. One of them has a torch, and the other two have cudgels.',
    ],
    1004: [
      'One of the burners, Cade Rusk, got away and is drinking his nerve back at _tav_.',
    ],
    1005: [
      'You know who paid for the fire. Tobin Ashgrove will want to know, at _home_.',
    ],
    1010: [
      'Ashgrove Farmhouse in Blackcart Hollow has a new barn, with a lock on its door.',
    ],
    1011: [
      'Ashgrove Farmhouse has a new barn. Nobody has asked who burned the old one.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the farmer of Blackcart Hollow',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_tobin_', text: 'Talk to _tobin_' }],
      talk: {
        _tobin_: [
          { id: 'hello', by: '_tobin_', say: 'A man came from the court with a purse and a paper. I said no. Three nights later my barn went up with my winter\'s hay in it. I cannot prove a thing, so I am building it again.', replies: [
            { text: 'What do you need?', to: 'need' },
            { text: 'The court does not burn barns. Somebody\'s steward does.', gate: { skill: 'Streetwise', at: 35 }, to: 'steward', else: 'need' },
            { text: 'Good luck with it.' },
          ] },
          { id: 'steward', by: '_tobin_', say: 'Lord Harrow\'s steward. Everyone knows it and nobody says it. Help me get a roof up first. Then we will see who says what.', replies: [
            { text: 'I will cut your timber.', do: [{ choose: ['help', 'yes'] }] },
          ] },
          { id: 'need', by: '_tobin_', say: 'Timber. Green, split, plenty of it. My back is not what it was and my sons went to Daggerfall to be guardsmen.', replies: [
            { text: 'I will cut your timber.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'I am no woodcutter.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'timber' }],
    },
    {
      id: 'timber',
      text: 'Cut timber for the new barn',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'logs', kind: 'act', ref: 'wood-chopped', n: 8, text: 'Chop eight loads of wood, in any forest' }],
      ends: [{ when: 'done', to: 'burners' }],
    },
    {
      id: 'burners',
      text: 'Stop the burners coming back',
      tasks: [{ do: ['say 1003', 'create foe _burners_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'burners', kind: 'defeat', ref: '_burners_', n: 3, text: 'Drive off the men with the torch' }],
      ends: [{ when: 'done', to: 'cade' }],
    },
    {
      id: 'cade',
      text: 'Find the burner who ran',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'cade', kind: 'choose', ref: 'cade', text: 'Find _cade_ at _tav_' }],
      talk: {
        _cade_: [
          { id: 'hello', by: '_cade_', say: 'You. I am not going back out there. It was only a barn! Nobody was meant to get hurt.', replies: [
            { text: 'Who paid you?', to: 'paid' },
            { text: 'Tell me who paid you, or I tell the guard who lit the torch.', gate: { skill: 'Streetwise', at: 30 }, to: 'paid', else: 'paid' },
          ] },
          { id: 'paid', by: '_cade_', say: 'The steward. Orrin Vesk. He serves Lord Harrow. Ten drakes a man, and ten more if the farmer sold by midsummer. I still have the coin. Look.', replies: [
            { text: 'Keep it. You will need it to leave Blackcart Hollow tonight.', do: [{ choose: ['cade', 'named'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice cade set', to: 'tell' }],
    },
    {
      id: 'tell',
      text: 'Tell _tobin_ who burned his barn',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'tell', kind: 'choose', ref: 'word', text: 'Tell _tobin_ what you learned' }],
      talk: {
        _tobin_: [
          { id: 'back', by: '_tobin_', say: 'The frame is up. Rafters next week. You found something out, did you not? I can see it.', replies: [
            { text: 'Orrin Vesk paid them, for Lord Harrow. Take it to the court in Daggerfall. Their own man burned a subject\'s barn.', gate: { skill: 'Etiquette', at: 40 }, do: [{ choose: ['word', 'court'] }], else: 'quiet', to: 'court' },
            { text: 'It was the steward. Let it lie. You have a barn, and they have learned you will not sell.', do: [{ choose: ['word', 'quiet'] }], to: 'quiet' },
          ] },
          { id: 'court', by: '_tobin_', say: 'The court. My boys are guardsmen in Daggerfall now. They will know whose ear to put it in. Here, for the timber. And for the rest.', replies: [
            { text: 'Good luck with the rafters.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'quiet', by: '_tobin_', say: 'Let it lie. Aye. That is what farmers do. Here, for the timber.', replies: [
            { text: 'Good luck with the rafters.', do: [{ choose: ['word', 'quiet'] }, { gold: 200 }, { stage: 'success' }] },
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
