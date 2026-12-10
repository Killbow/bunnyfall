// Regional quests of the Alik'r Desert, 9 of 10: a lost caravan. Ceranda-Kom.
// Nomads hit Halima's husband's caravan on the dune road and drove the drivers into a ruin. Halima wants his seal
// back, which means he is alive or it means he is not. The quest's work is a rescue: go into a ruin of the region,
// break the nomads holding it, take the seal, and decide how to tell her what it means.

export default {
  slug: 'RQAK09',
  title: 'The Caravan Seal',
  switch: 'quests.alikr',
  note: 'Alik\'r region. Mechanic: a rescue raid on a ruin held by nomads, then breaking the news.',
  cast: {
    _home_: { place: 'building 151432271:131330', name: 'The Caravanner\'s House' },
    _halima_: { person: 'group Resident2 female local', at: '_home_', name: 'Halima Ceran' },
    _dng_: { place: 'remote dungeon' },
    _raiders_: { foe: 'is 3 Barbarian' },
    _seal_: { item: 'trinket' },
  },
  pickup: { by: 'giver', who: '_halima_' },
  rumours: [
    'Nomads hit the Ceran caravan on the dune road. The drivers ran into a ruin, and nobody has come out. Halima Ceran is asking for swords at the Caravanner\'s House.',
    'Halima Ceran\'s husband carries the caravan seal on a cord round his neck. If he is alive, he still has it.',
    'The dune road is dangerous again. The nomads have a new chief, and he is hungry.',
  ],
  messages: {
    1001: [
      'The courtyard of _home_ is full of empty camel stalls. A woman sits in the gateway, facing the dune road.',
    ],
    1002: [
      'The drivers ran into _dng_, and the nomads followed them in. You mark it on your map.',
    ],
    1003: [
      'Nomads, three of them, painted and ready. Behind them, against the wall, men in caravan robes, tied.',
    ],
    1004: [
      'The drivers are free and on the road home. One of them gives you the caravan seal. Halima Ceran is waiting at',
      '_home_.',
    ],
    1010: [
      'The Ceran caravan\'s drivers came home to Ceranda-Kom on foot, and the caravan seal hangs at the gate again.',
    ],
    1011: [
      'There is no seal at the gate of the Caravanner\'s House.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the caravanner\'s wife',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_halima_', text: 'Talk to _halima_' }],
      talk: {
        _halima_: [
          { id: 'hello', by: '_halima_', say: 'Ten drivers and my husband. The nomads came at dawn, and the ones who got away ran into an old ruin. The nomads went in after them. That was four days ago.', replies: [
            { text: 'Then I will go in after the nomads.', to: 'yes' },
            { text: 'Nomads keep prisoners to ransom. Four days is not too late.', gate: { skill: 'Streetwise', at: 30 }, to: 'ransom', else: 'yes' },
            { text: 'Four days. I am sorry.' },
          ] },
          { id: 'ransom', by: '_halima_', say: 'Ransom. Then they are alive. Then they are alive! Please. Bring them home, and bring me his seal; he would never give it up while he lived.', replies: [
            { text: 'I will bring them home.', to: 'yes' },
          ] },
          { id: 'yes', by: '_halima_', say: 'Bring back his seal. If he has it, he is alive. If someone else has it, I will know that too.', replies: [
            { text: 'I am going.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'ride' }],
    },
    {
      id: 'ride',
      text: 'Ride to the ruin',
      tasks: [{ do: ['reveal _dng_', 'say 1002'] }],
      objectives: [{ id: 'in', kind: 'go', ref: '_dng_', text: 'Go into _dng_' }],
      ends: [{ when: 'done', to: 'free' }],
    },
    {
      id: 'free',
      text: 'Break the nomads holding the drivers',
      tasks: [{ do: ['say 1003', 'create foe _raiders_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'raiders', kind: 'defeat', ref: '_raiders_', n: 3, text: 'Break the nomads holding the drivers' }],
      ends: [{ when: 'done', to: 'news', do: ['give pc _seal_'] }],
    },
    {
      id: 'news',
      text: 'Bring the seal to Halima',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'news', kind: 'choose', ref: 'news', text: 'Give the seal to _halima_' }],
      talk: {
        _halima_: [
          { id: 'back', by: '_halima_', say: 'The seal. Who gave it to you? Was it him? Tell me it was him.', replies: [
            { text: 'It was the eldest driver. Your husband gave it to him before he died, so it would come home.', to: 'truth' },
            { text: 'He is behind me on the road, slow and limping, and he made me run ahead with it.', gate: { skill: 'Etiquette', at: 40 }, else: 'truth', to: 'hope' },
          ] },
          { id: 'truth', by: '_halima_', say: 'Before he died. So it would come home. That is him. That is exactly him. Thank you for telling me straight. Take this; he would have paid you.', replies: [
            { text: 'I am sorry, Halima.', do: [{ take: '_seal_' }, { choose: ['news', 'truth'] }, { gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'hope', by: '_halima_', say: 'Limping! He always was slow. I will put the kettle on. Take this, and go, I have to watch the road.', replies: [
            { text: 'Watch the road.', do: [{ take: '_seal_' }, { choose: ['news', 'hope'] }, { gold: 250 }, { stage: 'success' }] },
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
