// Regional quests of Sentinel, 6 of 10: a sword from a ruin, and two people who want it. Cudehjet.
// Idris ra'Kudeh's great-grandfather was an Ansei, and his shehai blade was buried with him; robbers dug it up and
// carried it into a ruin of the region. A collector in another town pays well for Ansei steel. The quest's work is a
// dungeon delve for one item, then a choice between two people in two towns.

export default {
  slug: 'RQSE06',
  title: 'The Ansei\'s Blade',
  switch: 'quests.sentinel',
  note: 'Sentinel region. Mechanic: dungeon delve for a buried sword; give it back to the grave or sell it to a collector in another town.',
  cast: {
    _home_: { place: 'building 189123089:131073', name: 'The Ra\'Kudeh House' },
    _idris_: { person: 'group Resident1 male local', at: '_home_', name: 'Idris ra\'Kudeh' },
    _dng_: { place: 'remote dungeon' },
    _blade_: { item: 'weapon' },
    _hall_: { place: 'remote tavern' },
    _collector_: { person: 'group Noble male remote', at: '_hall_', name: 'Lord Kasimir Vell' },
  },
  pickup: { by: 'giver', who: '_idris_' },
  rumours: [
    'Somebody dug up old Ra\'Kudeh\'s grave for the sword in it. An Ansei blade, they say. Idris ra\'Kudeh has been asking every traveller for help.',
    'The Ra\'Kudeh family were swordsingers once. Now there is only Idris, and an empty grave.',
    'A Breton lord has been buying Ansei steel up and down the coast. He would pay a fortune for a true shehai blade.',
  ],
  messages: {
    1001: [
      'In the corner of _home_ there is a shrine with nothing on it but a scabbard. A man sits on the floor before it.',
    ],
    1002: [
      'Idris has paid a man to follow the grave robbers. They went to ground in _dng_. You mark it on your map.',
    ],
    1003: [
      'The blade is curved, plain, and humming faintly against your hand. A Breton collector, Lord Kasimir Vell, pays',
      'for Ansei steel at _hall_ in __hall_. Idris ra\'Kudeh is waiting at _home_.',
    ],
    1010: [
      'The ra\'Kudeh grave has its sword again, and Idris sleeps at night.',
    ],
    1011: [
      'A true Ansei blade hangs in a Breton lord\'s hall, and the ra\'Kudeh grave is empty.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out Idris ra\'Kudeh',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_idris_', text: 'Talk to _idris_' }],
      talk: {
        _idris_: [
          { id: 'hello', by: '_idris_', say: 'My great-grandfather sang his blade out of his own spirit. When he died it went into the ground with him, the way it should. Now some thief has it.', replies: [
            { text: 'Where did they take it?', to: 'where' },
            { text: 'A shehai is not steel. Can a thief even hold one?', gate: { skill: 'Mysticism', at: 30 }, to: 'shehai', else: 'where' },
            { text: 'Graves get robbed.' },
          ] },
          { id: 'shehai', by: '_idris_', say: 'The spirit left it when he died. What is left is a sword, and a very good one. That is why they took it. It still hums, they say.', replies: [
            { text: 'Then it can be found.', to: 'where' },
          ] },
          { id: 'where', by: '_idris_', say: 'I know where they went to ground. Bring it back and I will put it back in the ground, and pay you what I have.', replies: [
            { text: 'I will find it.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'delve' }],
    },
    {
      id: 'delve',
      text: 'Recover the Ansei\'s blade',
      tasks: [{ do: ['place item _blade_ at _dng_', 'reveal _dng_', 'say 1002'] }],
      objectives: [{ id: 'blade', kind: 'find', ref: '_blade_', text: 'Find the Ansei blade in _dng_' }],
      ends: [{ when: 'done', to: 'choice' }],
    },
    {
      id: 'choice',
      text: 'Return the blade to the grave, or sell it',
      tasks: [{ do: ['reveal _hall_', 'say 1003'] }],
      objectives: [{ id: 'fate', kind: 'choose', ref: 'blade', text: 'Give the blade to _idris_, or sell it to _collector_' }],
      talk: {
        _idris_: [
          { id: 'back', by: '_idris_', say: 'That sound. I have heard it in my dreams since I was a boy. Is it his?', replies: [
            { text: 'It is his. Put it back in the ground.', do: [{ take: '_blade_' }, { choose: ['blade', 'grave'] }, { gold: 250 }, { stage: 'success' }] },
            { text: 'Not yet.' },
          ] },
        ],
        _collector_: [
          { id: 'hello', by: '_collector_', say: 'Is that what I think it is? Hear it hum. I will give you eight hundred, and not one question.', replies: [
            { text: 'Sold.', do: [{ take: '_blade_' }, { choose: ['blade', 'sold'] }, { gold: 800 }, { stage: 'failure' }] },
            { text: 'Not for sale.' },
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
