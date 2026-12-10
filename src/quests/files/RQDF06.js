// Regional quests of the Daggerfall region, 6 of 10: a relic from a dungeon, and a choice the whole world keeps.
// Charening's chapel bell was carried off by grave robbers to a dungeon of the region. Brother Aldous of Stendarr wants
// it back to ring for the drowned; a factor of the Merchants' League will pay well for old bronze. The quest's work is
// a dungeon delve for one item. The first party in the world to sell the bell leaves Charening's chapel silent for
// everyone (a shared moment); a later seller is told the chapel already lost one.

export default {
  slug: 'RQDF06',
  title: 'The Drowned Bell',
  switch: 'quests.daggerfall',
  note: 'Daggerfall region. Mechanic: dungeon delve for a relic; return it or sell it, and the first sale is a shared moment.',
  cast: {
    _home_: { place: 'building 1085477463:65795', name: 'The Brother\'s House' },
    _aldous_: { person: 'group Cleric male local', at: '_home_', name: 'Aldous Pryor' },
    _dng_: { place: 'remote dungeon' },
    _bell_: { item: 'bell' },
    _tav_: { place: 'local tavern' },
    _factor_: { person: 'group Shopkeeper female local', at: '_tav_', name: 'Ysolde Varn' },
  },
  pickup: { by: 'giver', who: '_aldous_' },
  rumours: [
    'The chapel bell of Charening used to ring for every boat that did not come home. Grave robbers took it in the spring. Brother Aldous has not stopped looking for it.',
    'Brother Aldous of Stendarr keeps the Brother\'s House by the chapel. He says the drowned cannot rest without their bell.',
    'There is a factor from the Merchants\' League in Charening buying old bronze. She asked about the chapel bell before it was stolen.',
  ],
  messages: {
    1001: [
      'There is a bell rope in _home_, tied off to a nail, with nothing on the other end of it. A priest of Stendarr is',
      'sitting beneath it.',
    ],
    1002: [
      'The robbers sold the chapel\'s silver in the next town over and kept the bell, too heavy to fence. Aldous has',
      'heard where they went to ground: _dng_. You mark it on your map.',
    ],
    1003: [
      'The bell is smaller than you thought, and heavier, green with old salt. There are names scratched inside it,',
      'dozens, every boat it has ever rung for. Brother Aldous waits at _home_; a factor of the Merchants\' League,',
      'Ysolde Varn, drinks at _tav_ and pays for bronze.',
    ],
    1004: [
      'Ysolde Varn turns the bell over and shakes her head. "Another one? Somebody sold me Charening\'s bell already.',
      'I will take it for the metal, if you like." Brother Aldous waits at _home_.',
    ],
    1010: [
      'When a boat does not come home to Charening, the chapel bell rings again.',
    ],
    1011: [
      'Charening\'s chapel bell was melted down in Daggerfall. The bell rope still hangs in the Brother\'s House.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the priest of Charening',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_aldous_', text: 'Talk to _aldous_' }],
      talk: {
        _aldous_: [
          { id: 'hello', by: '_aldous_', say: 'Stendarr keep you. When a boat goes down off Charening, we ring the chapel bell, once for each soul, so they know their way home. We have not rung it since spring. Grave robbers took it.', replies: [
            { text: 'Where did they take it?', to: 'where' },
            { text: 'Do you believe the drowned can hear a bell?', gate: { skill: 'Etiquette', at: 30 }, to: 'faith', else: 'where' },
            { text: 'Buy another bell.' },
          ] },
          { id: 'faith', by: '_aldous_', say: 'I believe the widows can. Every name we ever rang is scratched inside it. It is the only stone most of them will ever have.', replies: [
            { text: 'Then I will fetch it.', to: 'where' },
          ] },
          { id: 'where', by: '_aldous_', say: 'They went to ground in an old ruin. I know which one, but I am a priest, not a soldier. Bring it back, and Stendarr will not forget it.', replies: [
            { text: 'I will bring it back.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not my bell.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'delve' }],
    },
    {
      id: 'delve',
      text: 'Recover the chapel bell from the robbers\' lair',
      tasks: [{ do: ['place item _bell_ at _dng_', 'reveal _dng_', 'say 1002'] }],
      objectives: [{ id: 'bell', kind: 'find', ref: '_bell_', text: 'Find Charening\'s bell in _dng_' }],
      ends: [{ when: 'done', to: 'choice' }],
    },
    {
      id: 'choice',
      text: 'Decide where the bell goes',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'fate', kind: 'choose', ref: 'bell', text: 'Return the bell to _aldous_, or sell it to _factor_' }],
      talk: {
        _aldous_: [
          { id: 'back', by: '_aldous_', say: 'Is that it? Bring it here. Let me see the names.', replies: [
            { text: 'Here it is, Brother. Ring it.', do: [{ take: '_bell_' }, { choose: ['bell', 'returned'] }, { gold: 300 }, { stage: 'success' }] },
            { text: 'Not yet.' },
          ] },
        ],
        _factor_: [
          { id: 'buy', by: '_factor_', say: 'Old bronze, chapel weight. The foundry in Daggerfall pays by the pound, and I pay better. Five hundred, and nobody asks where it came from.', replies: [
            // The first party in the world to sell it silences Charening's chapel for everyone: a shared moment.
            { text: 'Sold.', party: true, do: [{ choose: ['bell', 'sold'] }, { moment: ['charening.bell-sold'], already: 'resold' }] },
            { text: 'I will think about it.' },
          ] },
        ],
      },
      ends: [{ when: 'choice bell is sold', to: 'sold' }],
    },
    {
      id: 'sold',
      text: 'Collect the factor\'s money',
      objectives: [{ id: 'paid', kind: 'talk', ref: '_factor_', text: 'Collect your money from _factor_' }],
      talk: {
        _factor_: [
          { id: 'pay', by: '_factor_', say: 'A pleasure. Five hundred, as agreed. The foundry will have it melted by the end of the week.', replies: [
            { text: 'Pleasure.', do: [{ take: '_bell_' }, { gold: 500 }, { stage: 'failure' }] },
          ] },
        ],
      },
    },
    {
      // Someone sold Charening's bell before: the chapel lost it then. This one goes for its metal.
      id: 'resold',
      text: 'Decide where the bell goes',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'fate', kind: 'choose', ref: 'bell', text: 'Return the bell to _aldous_' }],
      talk: {
        _aldous_: [
          { id: 'back', by: '_aldous_', say: 'A bell? Any bell will do, my child. Any bell at all. Give it here.', replies: [
            { text: 'Ring it, Brother.', do: [{ take: '_bell_' }, { choose: ['bell', 'returned'] }, { gold: 300 }, { stage: 'success' }] },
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
