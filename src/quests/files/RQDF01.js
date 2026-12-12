// Regional quests of the Daggerfall region, 1 of 10: fishing. Fontbury.
// Maud Carrow waits in the Net-Mender's House. Her husband Jory drowned off the Fontbury shore and the ring he wore
// went into the water with him. The quest's work is fishing (the act `fish-caught`, src/professions/fishHost.js):
// the ring comes up in the belly of the fourth catch, and it is not the ring Maud thinks it is.

export default {
  slug: 'RQDF01',
  title: 'What the Water Gave Back',
  switch: 'quests.daggerfall',
  note: 'Daggerfall region. Mechanic: fishing (fish-caught). A ring found in a catch, and whether to tell the widow whose name is on it.',
  cast: {
    _home_: { place: 'building 894628448:65553', name: 'The Net-Mender\'s House' },
    _maud_: { person: 'group Resident2 female local', at: '_home_', name: 'Maud Carrow' },
    _ring_: { item: 'ring' },
  },
  pickup: { by: 'giver', who: '_maud_' },
  rumours: [
    'Maud Carrow mends nets for half of Fontbury, and has since her Jory drowned. The Net-Mender\'s House, by the water.',
    'They say the bay off Fontbury keeps what it takes. Maud Carrow says it owes her a ring.',
    'Jory Carrow went out alone in a flat calm and never came back. His widow still sets a cup for him at the Net-Mender\'s House.',
  ],
  messages: {
    1001: [
      'Nets hang from every beam of _home_, half of them mended, half not. The woman among them does not stop working',
      'when you come in.',
    ],
    1002: [
      'Maud says Jory\'s ring was gold, plain, too big for his finger. "Fish eat anything that shines," she says. "Something',
      'in the bay is wearing my husband\'s ring. Catch it." Any water will do, she swears: the bay feeds every river in the',
      'kingdom of Daggerfall.',
    ],
    1003: [
      'The fourth fish is heavy for its size. When you open it there is a plain gold ring inside, too big for any finger',
      'but a fisherman\'s. Inside the band, worn but readable, someone has cut: "To Ness, from J." Maud\'s name is not Ness.',
      'Maud is waiting at _home_.',
    ],
    1010: [
      'In Fontbury they say Maud Carrow has stopped setting a cup for Jory at her table.',
    ],
    1011: [
      'Maud Carrow still mends nets for half of Fontbury, and still sets a cup for Jory.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the net-mender of Fontbury',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_maud_', text: 'Talk to _maud_' }],
      talk: {
        _maud_: [
          { id: 'hello', by: '_maud_', say: 'You have a fisher\'s hands, or you could learn them. My Jory went into the bay a year ago with his ring on. I want it back. Not him. The bay can keep him. The ring.', replies: [
            { text: 'Rings sink. What makes you think it can be found?', to: 'fish' },
            { text: 'You loved him.', gate: { skill: 'Etiquette', at: 30 }, to: 'love', else: 'fish' },
            { text: 'I have no time for fishing.' },
          ] },
          { id: 'love', by: '_maud_', say: 'Twenty years. He was a quiet man. Quiet men keep things to themselves, and the sea took the rest. The ring is all there is.', replies: [
            { text: 'Then I will find it.', do: [{ choose: ['help', 'yes'] }] },
          ] },
          { id: 'fish', by: '_maud_', say: 'Fish eat anything that shines. Old Hobb pulled a silver spoon out of a perch last spring. Catch enough of them and one will have it.', replies: [
            { text: 'I will catch them.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not today.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'fish' }],
    },
    {
      id: 'fish',
      text: 'Catch the fish that swallowed Jory Carrow\'s ring',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'catch', kind: 'act', ref: 'fish-caught', n: 4, text: 'Catch four fish, anywhere there is water' }],
      ends: [{ when: 'done', to: 'ring' }],
    },
    {
      id: 'ring',
      text: 'Decide what to tell _maud_ about the ring',
      tasks: [{ do: ['get item _ring_', 'say 1003'] }],
      objectives: [{ id: 'tell', kind: 'choose', ref: 'told', text: 'Bring the ring back to _maud_, or tell her it is gone' }],
      talk: {
        _maud_: [
          { id: 'back', by: '_maud_', say: 'You smell of fish. Did the bay give it up?', replies: [
            { text: 'It did. Read what is cut inside the band.', do: [{ take: '_ring_' }, { choose: ['told', 'truth'] }], to: 'truth' },
            { text: 'It did. Here. It is his. That is all that matters.', do: [{ take: '_ring_' }, { choose: ['told', 'kind'] }], to: 'kind' },
            { text: 'No. The bay is keeping it.', do: [{ choose: ['told', 'lie'] }], to: 'lie' },
          ] },
          { id: 'truth', by: '_maud_', say: 'Ness. Ness Arden, at the mill. She came to the funeral and cried louder than I did. I wondered.', replies: [
            { text: 'I am sorry.', to: 'truth-end' },
          ] },
          { id: 'truth-end', by: '_maud_', say: 'Do not be. A year I have been mending nets for a quiet man. Take the money. I am going to the mill to give a woman her ring.', replies: [
            { text: 'Be kind to her.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'kind', by: '_maud_', say: 'It is his. Too big for his finger, always. He kept it on with twine.', replies: [
            { text: 'Rest easy, Maud.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'lie', by: '_maud_', say: 'Then the bay is welcome to it. I will keep setting his cup.', replies: [
            { text: 'I am sorry, Maud.', do: [{ stage: 'failure' }] },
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
