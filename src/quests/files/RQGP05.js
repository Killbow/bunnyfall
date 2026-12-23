// Regional quests of Glenpoint, 5 of 10: a ring that must reach a wedding. Wilderville.
// Ysolde Morvan, a goldsmith, finished a wedding ring a day late. The bride is marrying in another town tomorrow, and
// the cousin who was meant to carry it fell off a hay cart. The quest's work is a timed run to another town against a
// deadline clock (`_vows_`, to be listed in ONLINE_DEADLINES); arriving late ends the quest as a failure.

export default {
  slug: 'RQGP05',
  title: 'A Ring Before the Vows',
  switch: 'quests.glenpoint',
  note: 'Glenpoint region. Mechanic: a timed delivery of a wedding ring to another town (deadline clock); late is a failure.',
  cast: {
    _home_: { place: 'building 39927067:65536', name: 'The Goldsmith\'s House' },
    _ysolde_: { person: 'group Shopkeeper female local', at: '_home_', name: 'Ysolde Morvan' },
    _inn_: { place: 'remote tavern' },
    _gwenn_: { person: 'group Resident2 female remote', at: '_inn_', name: 'Gwenn Le Floch' },
    _ring_: { item: 'ring' },
    _vows_: { clock: '1.00:00 0' },
  },
  pickup: { by: 'giver', who: '_ysolde_' },
  rumours: [
    'Ysolde Morvan the goldsmith made a wedding ring and finished it a day late. Now she needs someone with fast legs. The Goldsmith\'s House.',
    'The Le Floch girl is getting married tomorrow, and the groom\'s cousin broke his ankle carrying her ring. Of all the luck.',
    'Ysolde Morvan has never missed a wedding in her life. She\'s pacing her shop like a cat.',
  ],
  messages: {
    1001: [
      'Tiny hammers and files lie in neat rows across the bench in _home_. The goldsmith isn\'t at the bench. She\'s at',
      'the window, holding a small velvet bag and looking up the road.',
    ],
    1002: [
      'The wedding is tomorrow. Gwenn Le Floch is staying at _inn_ in __inn_ until the vows. Get the ring to her',
      'before then.',
    ],
    1003: [
      'Gwenn slips the ring on, takes it off again, and puts it in her mother\'s keeping until the vows. Ysolde Morvan',
      'will want to know it arrived. She\'s at _home_.',
    ],
    1004: [
      'You\'re too late. The wedding went ahead with a borrowed ring. Somebody has to tell Ysolde Morvan, at _home_.',
    ],
    1010: [
      'Gwenn Le Floch was married with a Morvan ring on her finger, and Ysolde Morvan has a new customer for life.',
    ],
    1011: [
      'Ysolde Morvan still has a wedding ring in a velvet bag, and nobody to give it to.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the goldsmith of Wilderville',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_ysolde_', text: 'Talk to _ysolde_' }],
      talk: {
        _ysolde_: [
          { id: 'hello', by: '_ysolde_', say: 'Are you going north? Or anywhere? I don\'t care where. I need someone to carry this ring to a bride before tomorrow, and the man who was meant to fell off a hay cart.', replies: [
            { text: 'Give it here. I\'ll take it.', to: 'yes' },
            { text: 'That\'s fine work. You could charge double for it.', gate: { skill: 'Mercantile', at: 30 }, to: 'work', else: 'yes' },
            { text: 'Find someone else.' },
          ] },
          { id: 'work', by: '_ysolde_', say: 'I could, and I won\'t. It\'s the girl\'s grandmother\'s gold, melted down. That\'s why it took so long. Please, just get it there.', replies: [
            { text: 'I\'ll get it there.', to: 'yes' },
          ] },
          { id: 'yes', by: '_ysolde_', say: 'Thank you. Don\'t stop for anything. Don\'t lose it, either. Go!', replies: [
            { text: 'I\'m off.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'run' }],
    },
    {
      id: 'run',
      text: 'Bring the ring to the bride before the wedding',
      tasks: [
        { do: ['get item _ring_', 'reveal _inn_', 'start timer _vows_', 'say 1002'] },
        // The clock's own task, which it sets when it runs out.
        { head: '_vows_ task:', do: [] },
      ],
      objectives: [{ id: 'give', kind: 'choose', ref: 'ring', text: 'Give the ring to _gwenn_ at _inn_ in __inn_ before the wedding' }],
      talk: {
        _gwenn_: [
          { id: 'hello', by: '_gwenn_', say: 'Are you from Ysolde? Please say you\'re from Ysolde. My mother\'s been crying all morning.', replies: [
            { text: 'I am. Here\'s your ring.', do: [{ take: '_ring_' }, { choose: ['ring', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice ring is yes', to: 'home' }, { when: 'task _vows_', to: 'late' }],
    },
    {
      id: 'home',
      text: 'Tell _ysolde_ the ring arrived',
      tasks: [{ do: ['stop timer _vows_', 'say 1003'] }],
      objectives: [{ id: 'home', kind: 'talk', ref: '_ysolde_', text: 'Go back to _ysolde_' }],
      talk: {
        _ysolde_: [
          { id: 'back', by: '_ysolde_', say: 'It got there? It fit? Oh, thank the Eight. I\'ve been chewing my nails all day. Here, take this. And come back when you need a ring of your own.', replies: [
            { text: 'I\'ll remember.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
    {
      id: 'late',
      text: 'The wedding went ahead without the ring',
      tasks: [{ do: ['stop timer _vows_', 'say 1004'] }],
      objectives: [{ id: 'late', kind: 'talk', ref: '_ysolde_', text: 'Go back to _ysolde_' }],
      talk: {
        _ysolde_: [
          { id: 'late', by: '_ysolde_', say: 'Too late? A borrowed ring. Her grandmother\'s gold, and she got married with a borrowed ring. Give it back. Just give it back.', replies: [
            { text: 'I\'m sorry.', do: [{ take: '_ring_' }, { stage: 'failure' }] },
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
