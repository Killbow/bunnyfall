// Regional quests of the Wayrest region, 7 of 10: a relic carried to another temple. Warlech Minster.
// The minster's relic, the knucklebone of a saint of Stendarr, is to be lent to a temple in another town where a
// sickness is spreading. Sister Agnes cannot travel. The quest's work is carrying a relic to a remote temple and using
// it there (go, then the objective kind `use`), and then what the other temple wants to do with it.

export default {
  slug: 'RQWR07',
  title: 'The Saint\'s Knucklebone',
  switch: 'quests.wayrest',
  note: 'Wayrest region. Mechanic: carry a relic to a temple in another town and use it there; then lend it or bring it home.',
  cast: {
    _home_: { place: 'building 174270529:2', name: 'The Sacristan\'s House' },
    _agnes_: { person: 'group Cleric female local', at: '_home_', name: 'Sister Agnes Rook' },
    _relic_: { item: 'Holy_relic' },
    _temple_: { place: 'remote temple' },
    _priest_: { person: 'group Cleric male remote', at: '_temple_', name: 'Father Ingram Lusk' },
  },
  pickup: { by: 'giver', who: '_agnes_' },
  rumours: [
    'Warlech Minster is lending its relic to a town with the coughing sickness. Sister Agnes at the Sacristan\'s House needs someone to carry it.',
    'The Minster\'s saint has been in that box for two hundred years. Sister Agnes says it is time he went for a walk.',
    'There is a sickness in one of the river towns. The priests there have asked the Minster for help.',
  ],
  messages: {
    1001: [
      'Vestments, candle stubs and a locked reliquary fill the narrow room of _home_. A small nun sits by the',
      'reliquary with both hands on its lid.',
    ],
    1002: [
      'The reliquary is light. The saint inside is not, Sister Agnes says. Carry it to _temple_ in __temple_, where the',
      'sickness is.',
    ],
    1003: [
      'The temple is full of cots and coughing. Lift the saint\'s knucklebone over them, the way Sister Agnes showed you.',
    ],
    1004: [
      'Father Ingram Lusk wants to keep the relic until the sickness is gone. He waits at _temple_ in __temple_. Sister',
      'Agnes expects it home at _home_.',
    ],
    1010: [
      'The coughing sickness has passed in the river towns, and Warlech Minster has its saint back, or lent, as he wished.',
    ],
    1011: [
      'Warlech Minster\'s reliquary is empty.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the sacristan of Warlech Minster',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_agnes_', text: 'Talk to _agnes_' }],
      talk: {
        _agnes_: [
          { id: 'hello', by: '_agnes_', say: 'The coughing sickness is in the river towns. Their priest asked for our saint. I would carry him myself, but my knees are older than he is.', replies: [
            { text: 'I will carry him.', to: 'yes' },
            { text: 'Can a bone cure a cough?', gate: { skill: 'Medical', at: 30 }, to: 'cure', else: 'yes' },
            { text: 'Send a cart.' },
          ] },
          { id: 'cure', by: '_agnes_', say: 'A bone? No. But sick people who see the saint drink their broth and sleep, and the ones who sleep get up. You know the trade. You know that is half of it.', replies: [
            { text: 'Then he will go.', to: 'yes' },
          ] },
          { id: 'yes', by: '_agnes_', say: 'Take him to their temple and lift him over the sick, slow, like this. Then come back and tell me. And bring him back, if they will let you.', replies: [
            { text: 'I will carry the saint.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'carry' }],
    },
    {
      id: 'carry',
      text: 'Carry the saint to the sick',
      tasks: [{ do: ['get item _relic_', 'reveal _temple_', 'say 1002'] }],
      objectives: [{ id: 'in', kind: 'go', ref: '_temple_', text: 'Go into _temple_ in __temple_' }],
      ends: [{ when: 'done', to: 'bless' }],
    },
    {
      id: 'bless',
      text: 'Lift the saint over the sick',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'use', kind: 'use', ref: '_relic_', text: 'Use the saint\'s knucklebone' }],
      ends: [{ when: 'done', to: 'lend' }],
    },
    {
      id: 'lend',
      text: 'Lend the saint, or bring him home',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'lend', kind: 'choose', ref: 'saint', text: 'Leave the relic with _priest_, or bring it to _agnes_' }],
      talk: {
        _priest_: [
          { id: 'hello', by: '_priest_', say: 'They are sleeping. First time in a week. Leave him with us, until it passes. I will send him home myself, on my honour.', replies: [
            { text: 'Keep him until it passes.', do: [{ take: '_relic_' }, { choose: ['saint', 'lent'] }, { gold: 200 }, { stage: 'success' }] },
            { text: 'Sister Agnes wants him home.' },
          ] },
        ],
        _agnes_: [
          { id: 'back', by: '_agnes_', say: 'He is back. Did they sleep? Tell me they slept.', replies: [
            { text: 'They slept. Here he is.', do: [{ take: '_relic_' }, { choose: ['saint', 'home'] }, { gold: 250 }, { stage: 'success' }] },
            { text: 'Not yet.' },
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
