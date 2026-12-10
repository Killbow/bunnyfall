// Regional quests of the Wayrest region, 3 of 10: a cellar to clear. Grimmore.
// The miller's widow Hesther Pole keeps the town's grain in a cellar under another house, and the rats have found it.
// The quest's work is a hunt: go into the cellar and kill a set number of rats as they come (defeat n with a spawn),
// then decide what to tell her about the hole they came through.

export default {
  slug: 'RQWR03',
  title: 'The Grain Cellar',
  switch: 'quests.wayrest',
  note: 'Wayrest region. Mechanic: a pest hunt in another house (defeat a count of rats), then who pays to wall the hole.',
  cast: {
    _home_: { place: 'building 573811028:65537', name: 'The Miller\'s House' },
    _hesther_: { person: 'group Resident2 female local', at: '_home_', name: 'Hesther Pole' },
    _cellar_: { place: 'local house3' },
    _rats_: { foe: 'is 6 Giant_rat' },
  },
  pickup: { by: 'giver', who: '_hesther_' },
  rumours: [
    'The rats have got into the town grain at Grimmore. Hesther Pole, at the Miller\'s House, is paying for anyone with a blade and a strong stomach.',
    'Hesther Pole keeps the town\'s winter grain. If the rats eat it, Grimmore eats bark till spring.',
    'They say there are rats under Grimmore as big as dogs. They say that about every town.',
  ],
  messages: {
    1001: [
      'Flour dusts every surface of _home_. A broad woman with a broom in one hand and a cleaver in the other stands',
      'by the hearth.',
    ],
    1002: [
      'The grain is kept in the cellar of _cellar_, and the rats are in it now.',
    ],
    1003: [
      'The last rat stops twitching. Behind a barrel there is a hole knocked through to the next cellar, fresh,',
      'with tool marks on the stones. Hesther Pole is waiting at _home_.',
    ],
    1010: [
      'Grimmore\'s winter grain is safe, and the cellar wall has been mortared up.',
    ],
    1011: [
      'Grimmore lost its winter grain to the rats.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the miller\'s widow',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_hesther_', text: 'Talk to _hesther_' }],
      talk: {
        _hesther_: [
          { id: 'hello', by: '_hesther_', say: 'Rats. In the town grain. I went down with a lamp and they looked at me like I was dinner. Big as dogs, some of them. I am not going back down.', replies: [
            { text: 'I will clear them out.', to: 'yes' },
            { text: 'Rats that big do not come by themselves. Something let them in.', gate: { skill: 'Streetwise', at: 30 }, to: 'in', else: 'yes' },
            { text: 'Get a cat.' },
          ] },
          { id: 'in', by: '_hesther_', say: 'Let them in? Who would let rats into the town grain? Unless somebody wants the price of bread to go up. Look, if you see anything down there, tell me.', replies: [
            { text: 'I will look.', to: 'yes' },
          ] },
          { id: 'yes', by: '_hesther_', say: 'The grain cellar is under the house across the lane. Kill every one you see. I will pay by the tail if I have to.', replies: [
            { text: 'Every one.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'go' }],
    },
    {
      id: 'go',
      text: 'Go down into the grain cellar',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'in', kind: 'go', ref: '_cellar_', text: 'Go into _cellar_' }],
      ends: [{ when: 'done', to: 'hunt' }],
    },
    {
      id: 'hunt',
      text: 'Kill the rats in the grain',
      tasks: [{ do: ['create foe _rats_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'rats', kind: 'defeat', ref: '_rats_', n: 6, text: 'Kill the six rats in the grain cellar' }],
      ends: [{ when: 'done', to: 'tell' }],
    },
    {
      id: 'tell',
      text: 'Tell _hesther_ about the hole',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'tell', kind: 'choose', ref: 'hole', text: 'Tell _hesther_ what you found' }],
      talk: {
        _hesther_: [
          { id: 'back', by: '_hesther_', say: 'You are covered in it. Is it done? Are they gone?', replies: [
            { text: 'Gone. And someone knocked a hole through from the next cellar, with tools.', do: [{ choose: ['hole', 'told'] }], to: 'told' },
            { text: 'Gone. Wall up the old drain and they will not come back.', do: [{ choose: ['hole', 'drain'] }], to: 'drain' },
          ] },
          { id: 'told', by: '_hesther_', say: 'With tools. The corn factor owns the next house. I will have the bailiff in by dinner. Here, by the tail, as promised, and a bit over.', replies: [
            { text: 'Good hunting with the bailiff.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'drain', by: '_hesther_', say: 'The old drain. I knew it. I will have a mason at it tomorrow. Here, by the tail, as promised.', replies: [
            { text: 'Mind the grain.', do: [{ gold: 200 }, { stage: 'success' }] },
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
