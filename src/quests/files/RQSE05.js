// Regional quests of Sentinel, 5 of 10: a sea fight. Zenoguus.
// Sea-reavers burned Ayesha's husband's boat with him on it. She does not want the reavers dead; she wants their
// colours struck, so the Bay sees them beaten. The quest's work is beating a ship at sea until it strikes (the act
// `ship-struck`, src/systems/naval/navalHost.js), then answering for what happened to the crew.

export default {
  slug: 'RQSE05',
  title: 'Strike Their Colours',
  switch: 'quests.sentinel',
  note: 'Sentinel region. Mechanic: a naval battle until an enemy ship strikes (ship-struck), then mercy or none.',
  cast: {
    _home_: { place: 'building 178636347:256', name: 'The Boatwright\'s House' },
    _ayesha_: { person: 'group Resident2 female local', at: '_home_', name: 'Ayesha Tal-Zeno' },
  },
  pickup: { by: 'giver', who: '_ayesha_' },
  rumours: [
    'Ayesha Tal-Zeno\'s husband went out after mackerel and the reavers came back with his boat on fire. She is still building boats at the Boatwright\'s House.',
    'The widow at the Boatwright\'s House does not want revenge. She wants the reavers shamed. That is worse, in Zenoguus.',
    'A reaver crew that strikes its colours is finished on this coast. Nobody will sail with them again.',
  ],
  messages: {
    1001: [
      'Half a hull stands in the yard of _home_, ribs bare. A woman with a mallet is driving pegs into it, hard, one',
      'after another.',
    ],
    1002: [
      'Ayesha does not care which crew. Every reaver on this coast drank with the ones who burned her husband. Beat a',
      'ship at sea until it strikes its colours.',
    ],
    1003: [
      'The enemy\'s colours come down. Across the water you can hear them shouting at each other, and somebody',
      'weeping. Ayesha Tal-Zeno is waiting at _home_.',
    ],
    1010: [
      'A reaver crew struck its colours off the coast, and Zenoguus heard about it before the ship was home.',
    ],
    1011: [
      'The reavers still sail past Zenoguus.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the boatwright of Zenoguus',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_ayesha_', text: 'Talk to _ayesha_' }],
      talk: {
        _ayesha_: [
          { id: 'hello', by: '_ayesha_', say: 'Kill them? Then they are martyrs in every reaver\'s den on the coast. No. I want them to haul down their colours where everybody can see. A beaten crew never sails again.', replies: [
            { text: 'I will make a crew strike.', to: 'yes' },
            { text: 'You know these reavers by name.', gate: { skill: 'Streetwise', at: 30 }, to: 'names', else: 'yes' },
            { text: 'I am no sailor.' },
          ] },
          { id: 'names', by: '_ayesha_', say: 'All of them. They bought their tar from my husband. Any crew on this coast will do; they all drank to his boat burning.', replies: [
            { text: 'Then any crew will do.', to: 'yes' },
          ] },
          { id: 'yes', by: '_ayesha_', say: 'Take a ship out and beat one until its colours come down. Then come and tell me. And tell me what you did with them after.', replies: [
            { text: 'Their colours will come down.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'battle' }],
    },
    {
      id: 'battle',
      text: 'Make an enemy ship strike its colours',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'strike', kind: 'act', ref: 'ship-struck', n: 1, text: 'Beat a ship at sea until it strikes its colours' }],
      ends: [{ when: 'done', to: 'tell' }],
    },
    {
      id: 'tell',
      text: 'Tell _ayesha_ the colours came down',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'tell', kind: 'choose', ref: 'crew', text: 'Tell _ayesha_ what happened to the crew' }],
      talk: {
        _ayesha_: [
          { id: 'back', by: '_ayesha_', say: 'I heard. The whole harbour heard. What did you do with them, after?', replies: [
            { text: 'Let them row home, beaten, to tell it.', do: [{ choose: ['crew', 'spared'] }], to: 'spared' },
            { text: 'Nothing they will ever row away from.', do: [{ choose: ['crew', 'none'] }], to: 'none' },
          ] },
          { id: 'spared', by: '_ayesha_', say: 'Good. Let them tell it in every den on the coast. That is better than a grave. Here; it is what the boat would have sold for.', replies: [
            { text: 'Build a good one, Ayesha.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'none', by: '_ayesha_', say: 'Then they are martyrs after all. I asked for one thing. Take your money and go; I hope it was worth it to you.', replies: [
            { text: 'It was a fight, not a sermon.', do: [{ gold: 150 }, { stage: 'success' }] },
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
