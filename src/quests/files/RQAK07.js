// Regional quests of the Alik'r Desert, 7 of 10: a poisoned cistern. Javenia.
// Somebody put dead goats in Javenia's cistern. The headwoman Ama Javen has three suspects and no proof. The quest's
// work is a deduction: talk to three people in three houses, each telling a story that contradicts one detail; the
// player names one, and only the right name finds the truth.

export default {
  slug: 'RQAK07',
  title: 'Goats in the Cistern',
  switch: 'quests.alikr',
  note: 'Alik\'r region. Mechanic: a deduction; question three suspects in their houses and name the one who lied.',
  cast: {
    _home_: { place: 'building 125210098:512', name: 'The Headwoman\'s House' },
    _ama_: { person: 'group Noble female local', at: '_home_', name: 'Ama Javen' },
    _h1_: { place: 'local house2' },
    _herder_: { person: 'group Resident3 male local', at: '_h1_', name: 'Sefu the Herder' },
    _h2_: { place: 'local house3' },
    _carter_: { person: 'group Resident1 male local', at: '_h2_', name: 'Idris the Water-Carter' },
    _h3_: { place: 'local house4' },
    _widow_: { person: 'group Resident2 female local', at: '_h3_', name: 'Mother Afua' },
  },
  pickup: { by: 'giver', who: '_ama_' },
  rumours: [
    'Somebody threw dead goats in the Javenia cistern. The headwoman has three names and no proof. Ask at the Headwoman\'s House.',
    'The water-carter of Javenia has done very well since the cistern went bad. People are saying so, quietly.',
    'Sefu the Herder lost three goats last week. Now three goats turn up in the cistern. People are saying that too.',
  ],
  messages: {
    1001: [
      'A town map is painted on the wall of _home_, with the cistern in the middle of it ringed in red. The headwoman',
      'stands in front of it, arms folded.',
    ],
    1002: [
      'Three people, three stories. Sefu the Herder at _h1_, Mother Afua at _h3_, and Idris the Water-Carter at _h2_.',
    ],
    1003: [
      'You have heard all three. Ama Javen is waiting at _home_ for a name.',
    ],
    1010: [
      'Javenia\'s cistern has been drained and scrubbed, and the water-carter has gone to work for the town at a fair wage.',
    ],
    1011: [
      'Nobody in Javenia trusts the cistern water, or each other.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the headwoman of Javenia',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_ama_', text: 'Talk to _ama_' }],
      talk: {
        _ama_: [
          { id: 'hello', by: '_ama_', say: 'Three dead goats in the cistern, three nights ago. Whoever did it wanted the town thirsty. I have three people who could have, and I will not hang the wrong one.', replies: [
            { text: 'Who are they?', to: 'who' },
            { text: 'Who profits from a bad cistern?', gate: { skill: 'Mercantile', at: 30 }, to: 'profit', else: 'who' },
            { text: 'Hang all three.' },
          ] },
          { id: 'profit', by: '_ama_', say: 'Anyone selling water. That is Idris. But it was Sefu\'s goats, and Afua was seen by the cistern that night. You see my trouble.', replies: [
            { text: 'Let me talk to them.', to: 'who' },
          ] },
          { id: 'who', by: '_ama_', say: 'Sefu the Herder, whose goats they were. Idris the Water-Carter, who has sold every barrel since. Mother Afua, who was seen at the cistern. Talk to them. Then give me one name.', replies: [
            { text: 'One name.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'ask' }],
    },
    {
      id: 'ask',
      text: 'Question the three suspects',
      tasks: [{ do: ['say 1002'] }],
      objectives: [
        { id: 'herder', kind: 'talk', ref: '_herder_', text: 'Talk to _herder_ at _h1_' },
        { id: 'carter', kind: 'talk', ref: '_carter_', text: 'Talk to _carter_ at _h2_' },
        { id: 'widow', kind: 'talk', ref: '_widow_', text: 'Talk to _widow_ at _h3_' },
      ],
      talk: {
        _herder_: [
          { id: 'hello', by: '_herder_', say: 'My goats, yes. Somebody opened my pen on the night of the new moon and took three. I spent the whole night looking for them on the hill. Ask anyone; they heard me calling.', replies: [
            { text: 'Thank you.' },
          ] },
        ],
        _carter_: [
          { id: 'hello', by: '_carter_', say: 'I was asleep. I go to bed early; I carry water from the oasis at dawn. I heard nothing. I have done well since, yes, but I did not wish it. I sell water to anyone who needs it.', replies: [
            { text: 'At dawn? Then your barrels were full before the goats were found.', gate: { skill: 'Streetwise', at: 30 }, else: 'plain', to: 'full' },
            { text: 'Thank you.' },
          ] },
          { id: 'full', by: '_carter_', say: 'I always fill them at dawn. Every day. That proves nothing. Nothing.', replies: [
            { text: 'Of course.' },
          ] },
          { id: 'plain', by: '_carter_', say: 'Is there anything else? I have water to carry.', replies: [
            { text: 'No.' },
          ] },
        ],
        _widow_: [
          { id: 'hello', by: '_widow_', say: 'I was at the cistern, yes. I go every night to pray; my husband drowned in it, long ago. That night I saw a cart by the steps, with a lantern. The water-carter\'s cart has a lantern.', replies: [
            { text: 'Thank you, mother.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'name' }],
    },
    {
      id: 'name',
      text: 'Name the one who poisoned the cistern',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'name', kind: 'choose', ref: 'name', text: 'Give _ama_ a name' }],
      talk: {
        _ama_: [
          { id: 'ask', by: '_ama_', say: 'Well? Who?', replies: [
            { text: 'Idris the Water-Carter. He said he was asleep; Afua saw his cart at the steps.', do: [{ choose: ['name', 'carter'] }], to: 'right' },
            { text: 'Sefu the Herder. They were his goats.', do: [{ choose: ['name', 'herder'] }], to: 'wrong' },
            { text: 'Mother Afua. She was there.', do: [{ choose: ['name', 'widow'] }], to: 'wrong' },
          ] },
          { id: 'right', by: '_ama_', say: 'His cart. Of course. He was carrying the goats, not water. He will scrub that cistern with his own hands, and then he will carry water for the town for nothing, for a year. Thank you.', replies: [
            { text: 'Justice in Javenia.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'wrong', by: '_ama_', say: 'That is the easy name. I asked you because I did not want the easy name. I will think on it myself. Go.', replies: [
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
