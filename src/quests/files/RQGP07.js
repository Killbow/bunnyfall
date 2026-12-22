// Regional quests of Glenpoint, 7 of 10: the wreckers' false light. Crosshead.
// Corentin Abgrall, a harbour pilot, lost his cutter and two crewmen on the rocks below Crosshead. Someone had hung a
// lantern on the cliff where no lantern should be. The quest's work is a raid on the wreckers' hideout in a dungeon of
// the region: their leader waits at the end, and his lantern is taken from him and brought back.

export default {
  slug: 'RQGP07',
  title: 'The False Light',
  switch: 'quests.glenpoint',
  note: 'Glenpoint region. Mechanic: a raid on a wreckers\' den in a dungeon, their leader killed and his lantern brought back.',
  cast: {
    _home_: { place: 'building 384962610:65536', name: 'The Pilot\'s House' },
    _corentin_: { person: 'group Resident3 male local', at: '_home_', name: 'Corentin Abgrall' },
    _den_: { place: 'remote dungeon' },
    _leader_: { foe: 'is 1 Rogue' },
    _crew_: { foe: 'is 2 Thief' },
    _lantern_: { item: 'lantern' },
  },
  pickup: { by: 'giver', who: '_corentin_' },
  rumours: [
    'Corentin Abgrall has piloted ships past the Crosshead rocks for twenty years without a scratch. Then someone hung a false light on the cliff.',
    'Two good men drowned on the rocks last month, and the cargo was gone before the bodies washed up. That\'s wreckers, not weather.',
    'The pilot at the Pilot\'s House knows where the wreckers hole up. He just can\'t fight them with one arm in a sling.',
  ],
  messages: {
    1001: [
      'A sea chart covers the table in _home_, weighted down with stones. The man bent over it has his right arm in a',
      'sling, and he\'s marking rocks with his left.',
    ],
    1002: [
      'Corentin followed the cart tracks from the cliff to a ruin inland. That\'s where the wreckers sleep, and where they',
      'keep the lantern. You mark _den_ on your map.',
    ],
    1003: [
      'The wreckers are here, and they know why you\'ve come. Their leader has a shuttered lantern hanging from his belt.',
    ],
    1004: [
      'The false lantern is in your pack, its glass still sooty. Corentin Abgrall is waiting at _home_.',
    ],
    1010: [
      'There have been no false lights on the cliffs at Crosshead since the wreckers\' den was cleared.',
    ],
    1011: [
      'Ships still give the rocks below Crosshead a wide berth.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the harbour pilot of Crosshead',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_corentin_', text: 'Talk to _corentin_' }],
      talk: {
        _corentin_: [
          { id: 'hello', by: '_corentin_', say: 'I know those rocks better than my own kitchen. I steered for a light that was always on the point. Except it wasn\'t on the point. It was a hundred yards west, right over the reef.', replies: [
            { text: 'Wreckers. Who are they?', to: 'who' },
            { text: 'A lantern swung on a pole looks like a ship riding at anchor. Old trick.', gate: { skill: 'Streetwise', at: 35 }, to: 'trick', else: 'who' },
            { text: 'Tell the guard.' },
          ] },
          { id: 'trick', by: '_corentin_', say: 'You know the trade, then. Yes. I thought I was following another boat into harbour. Gaud and Herve followed me onto the reef. I got out. They didn\'t.', replies: [
            { text: 'Where are the wreckers now?', to: 'who' },
          ] },
          { id: 'who', by: '_corentin_', say: 'I followed their cart tracks inland to an old ruin. I\'d go myself, but look at me. Bring me that lantern. I want to hang it in the chapel, so people remember what it did.', replies: [
            { text: 'I\'ll get it.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not my fight.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'track' }],
    },
    {
      id: 'track',
      text: 'Find the wreckers\' hideout',
      tasks: [{ do: ['reveal _den_', 'say 1002'] }],
      objectives: [{ id: 'in', kind: 'go', ref: '_den_', text: 'Go into _den_' }],
      ends: [{ when: 'done', to: 'fight' }],
    },
    {
      id: 'fight',
      text: 'Kill the wreckers\' leader',
      tasks: [{ do: ['say 1003', 'create foe _crew_ every 0 minutes 1 times with 100% success', 'create foe _leader_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'leader', kind: 'defeat', ref: '_leader_', n: 1, text: 'Kill the leader of the wreckers' }],
      ends: [{ when: 'done', to: 'home', do: ['give pc _lantern_'] }],
    },
    {
      id: 'home',
      text: 'Bring the false lantern to the pilot',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'home', kind: 'choose', ref: 'lantern', text: 'Give the lantern to _corentin_' }],
      talk: {
        _corentin_: [
          { id: 'back', by: '_corentin_', say: 'That\'s it. That\'s the light I steered by. Look at it. Such a small thing. What happened to them?', replies: [
            { text: 'They won\'t hang any more lights.', do: [{ take: '_lantern_' }, { choose: ['lantern', 'given'] }], to: 'done' },
          ] },
          { id: 'done', by: '_corentin_', say: 'Good. It goes on a hook in the chapel tomorrow, with Gaud\'s and Herve\'s names under it. Here. The harbour folk put this together for whoever did it.', replies: [
            { text: 'Steer safe, Corentin.', do: [{ gold: 300 }, { stage: 'success' }] },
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
