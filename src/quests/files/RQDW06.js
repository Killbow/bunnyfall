// Regional quests of Dwynnen, 6 of 10: a night against the wood. Chesterhead.
// Cade Ruddock felled the old oak at the edge of the forest to pay off a debt, and every night since the spriggans have
// come for his house. His wife has taken the children to her mother's. The quest's work is surviving a timed watch
// (the objective kind `survive`, a quest clock) while spriggans come, then deciding what Cade owes the wood.

export default {
  slug: 'RQDW06',
  title: 'The Felled Oak',
  switch: 'quests.dwynnen',
  note: 'Dwynnen region. Mechanic: hold a woodcutter\'s house for a night (survive + clock) against spriggans; then what the wood is owed.',
  cast: {
    _home_: { place: 'building 612465935:65537', name: 'The Woodcutter\'s House' },
    _cade_: { person: 'group Resident1 male local', at: '_home_', name: 'Cade Ruddock' },
    _night_: { clock: '02:30 0' },
    _sprig_: { foe: 'is 1 Spriggan' },
  },
  pickup: { by: 'giver', who: '_cade_' },
  rumours: [
    'Cade Ruddock cut down the big oak by the forest road. Since then something comes out of the trees every night and claws at his walls. The Woodcutter\'s House, if you\'re brave.',
    'My nan always said you never fell the oldest tree in a wood. Cade Ruddock should have listened to my nan.',
    'Cade Ruddock\'s wife has gone to her mother\'s with the little ones. She says she\'ll come back when the scratching stops.',
  ],
  messages: {
    1001: [
      'Every shutter in _home_ is nailed shut. Deep scratches run down the inside of the door, as if something got',
      'halfway in. A big man sits at the table with an axe and no sleep.',
    ],
    1002: [
      'The light goes out of the sky. Out past the woodpile, branches start to creak with no wind to move them. Hold',
      'out until morning.',
    ],
    1003: [
      'The forest goes quiet at last. In the grey light there are green twigs everywhere, and a smell of sap.',
      'Cade Ruddock is waiting at _home_.',
    ],
    1010: [
      'Nothing scratches at the Woodcutter\'s House at Chesterhead any more.',
    ],
    1011: [
      'The shutters of the Woodcutter\'s House are still nailed shut.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the woodcutter of Chesterhead',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_cade_', text: 'Talk to _cade_' }],
      talk: {
        _cade_: [
          { id: 'hello', by: '_cade_', say: 'I owed money and the oak was worth a lot of it. So I cut it down. That night, something came out of the trees. It\'s come every night since. I can\'t hold it off alone much longer.', replies: [
            { text: 'What comes?', to: 'what' },
            { text: 'Spriggans. They guard the old trees. You hurt their wood.', gate: { skill: 'Mysticism', at: 30 }, to: 'sprig', else: 'what' },
            { text: 'You made this mess. Clean it up.' },
          ] },
          { id: 'sprig', by: '_cade_', say: 'Spriggans? I thought those were stories for children. Well, the stories have claws. Will you stand with me tonight?', replies: [
            { text: 'I\'ll stand with you.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not tonight.' },
          ] },
          { id: 'what', by: '_cade_', say: 'Things like people made of branches. They come at dark and they don\'t stop till first light. Stand with me one night, so I can get some sleep and think.', replies: [
            { text: 'I\'ll stand with you.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not tonight.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'night' }],
    },
    {
      id: 'night',
      text: 'Hold the house until morning',
      tasks: [{ do: ['say 1002', 'create foe _sprig_ every 30 minutes 4 times with 100% success'] }],
      objectives: [{ id: 'hold', kind: 'survive', ref: '_night_', text: 'Keep the spriggans off until morning' }],
      ends: [{ when: 'done', to: 'owed' }],
    },
    {
      id: 'owed',
      text: 'Talk to _cade_ about the wood',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'owed', kind: 'choose', ref: 'oak', text: 'Tell _cade_ what to do about the oak' }],
      talk: {
        _cade_: [
          { id: 'ask', by: '_cade_', say: 'We\'re alive. They\'ll be back tonight, though, won\'t they? What do I do?', replies: [
            { text: 'Plant a new oak where the old one stood, and look after it.', do: [{ choose: ['oak', 'plant'] }], to: 'plant' },
            { text: 'Pack up and move to town. The wood wants you gone.', do: [{ choose: ['oak', 'leave'] }], to: 'leave' },
          ] },
          { id: 'plant', by: '_cade_', say: 'A new oak. I\'ve a pocketful of acorns from that very tree. I\'ll do it today, and I\'ll build a fence round it. Here. It\'s what was left after the debt.', replies: [
            { text: 'Water it well.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'leave', by: '_cade_', say: 'Leave my house? My father built it. But you\'re right, I suppose. I can\'t fight a forest. Take this, for last night.', replies: [
            { text: 'Good luck in town.', do: [{ gold: 200 }, { stage: 'success' }] },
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
