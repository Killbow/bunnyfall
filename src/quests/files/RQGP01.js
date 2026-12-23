// Regional quests of Glenpoint, 1 of 10: timber for boats. Arkmoth End.
// A spring storm smashed half the fishing boats of Arkmoth End against the harbour wall. Erwan Lagadec, the
// boatwright, has the skill to build new ones and no wood to build them with. The quest's work is woodcutting (the
// act `wood-chopped`, src/professions/treeHost.js), then choosing whose boat goes on the slip first.

export default {
  slug: 'RQGP01',
  title: 'Ribs for a New Hull',
  switch: 'quests.glenpoint',
  note: 'Glenpoint region. Mechanic: woodcutting (wood-chopped) for a boatwright, then whose boat he builds first.',
  cast: {
    _home_: { place: 'building 273799493:66060', name: 'The Boatwright\'s House' },
    _erwan_: { person: 'group Resident1 male local', at: '_home_', name: 'Erwan Lagadec' },
  },
  pickup: { by: 'giver', who: '_erwan_' },
  rumours: [
    'Half the boats in Arkmoth End went to splinters in the spring storm. Erwan Lagadec could build new ones, if anyone brought him wood. He\'s at the Boatwright\'s House.',
    'The boatwright says he\'s got two families begging him for a boat and timber for neither.',
    'You can tell which houses lost a boat in the storm. Nobody\'s mending nets there.',
  ],
  messages: {
    1001: [
      'Shavings cover the floor of _home_. A half-drawn hull is chalked across one wall, and the man looking at it',
      'has a pencil behind each ear.',
    ],
    1002: [
      'Erwan wants straight, sound timber, and plenty of it. Any good stand of trees will do. Cut six loads and he can',
      'start on the ribs.',
    ],
    1003: [
      'That\'s six loads cut. It\'s enough for one hull to start with. Erwan Lagadec is waiting at _home_.',
    ],
    1010: [
      'There\'s a new boat on the slip at Arkmoth End, and the smell of pitch all along the harbour.',
    ],
    1011: [
      'The boatwright of Arkmoth End is still waiting for timber.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the boatwright of Arkmoth End',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_erwan_', text: 'Talk to _erwan_' }],
      talk: {
        _erwan_: [
          { id: 'hello', by: '_erwan_', say: 'Eleven boats lost in one night. I can build them back, but not out of sea foam. The timber merchants want coin up front, and nobody here has any left.', replies: [
            { text: 'What do you need?', to: 'need' },
            { text: 'You\'ll want oak for the keel and something lighter for the planking.', gate: { skill: 'Mercantile', at: 30 }, to: 'trade', else: 'need' },
            { text: 'Try the timber merchants again.' },
          ] },
          { id: 'trade', by: '_erwan_', say: 'You know wood. Good. Yes, oak if you can find it. Honestly, anything straight will do for now. A boat built of pine still floats.', replies: [
            { text: 'Then I\'ll cut some.', to: 'need' },
          ] },
          { id: 'need', by: '_erwan_', say: 'Six good loads and I can start on the ribs. Bring them and you\'ll have done more for this harbour than the lord\'s steward has.', replies: [
            { text: 'I\'ll cut them.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not today.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'cut' }],
    },
    {
      id: 'cut',
      text: 'Cut timber for the boatwright',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'chop', kind: 'act', ref: 'wood-chopped', n: 6, text: 'Cut six loads of timber from any trees' }],
      ends: [{ when: 'done', to: 'first' }],
    },
    {
      id: 'first',
      text: 'Help _erwan_ decide whose boat to build first',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'first', kind: 'choose', ref: 'first', text: 'Bring the timber to _erwan_ and tell him whose boat to build' }],
      talk: {
        _erwan_: [
          { id: 'back', by: '_erwan_', say: 'That\'s good wood. Now I have a problem. Lenaig Corre lost her husband and her boat in the storm. She has three children. The Kerjean brothers lost their boat too, and they\'ll pay me double to have theirs first.', replies: [
            { text: 'Build Lenaig\'s first.', do: [{ choose: ['first', 'lenaig'] }], to: 'lenaig' },
            { text: 'Build the brothers\' first, and use their money to buy wood for Lenaig\'s.', do: [{ choose: ['first', 'brothers'] }], to: 'brothers' },
          ] },
          { id: 'lenaig', by: '_erwan_', say: 'I hoped you\'d say that. The brothers will grumble. Let them. Here, this is what I can spare.', replies: [
            { text: 'Good luck with the hull.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
          { id: 'brothers', by: '_erwan_', say: 'Hard, but you\'re right. Their money buys her boat by midsummer. I\'ll tell her myself. Take a share of it. You earned it.', replies: [
            { text: 'Tell her it won\'t be long.', do: [{ gold: 300 }, { stage: 'success' }] },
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
