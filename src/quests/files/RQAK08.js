// Regional quests of the Alik'r Desert, 8 of 10: a treaty before the moon. Mesopada.
// Mesopada and a town across the dunes share one oasis, and the water treaty between them lapses at the full moon
// unless both seals are on it. The quest's work is a courier run to another town against a deadline clock (`_moon_`,
// listed in ONLINE_DEADLINES), where the other headman will only sign on better terms unless talked round.

export default {
  slug: 'RQAK08',
  title: 'The Water Treaty',
  switch: 'quests.alikr',
  note: 'Alik\'r region. Mechanic: a timed treaty run to another town (deadline clock), with terms bargained at the far end.',
  cast: {
    _home_: { place: 'building 230101594:256', name: 'The Treaty House' },
    _omari_: { person: 'group Noble male local', at: '_home_', name: 'Omari Mesopa' },
    _hall_: { place: 'remote tavern' },
    _sheikh_: { person: 'group Noble male remote', at: '_hall_', name: 'Headman Kofi Dunerunner' },
    _treaty_: { item: 'letter' },
    _moon_: { clock: '1.00:00 0' },
  },
  pickup: { by: 'giver', who: '_omari_' },
  rumours: [
    'The oasis treaty runs out at the full moon. If it isn\'t sealed by both towns, there will be blood at the water. Omari, at the Treaty House, needs a fast rider.',
    'Mesopada and its neighbour have shared the oasis for a hundred years, and fought over it for ninety.',
    'Old Omari Mesopa has signed the water treaty eleven times. He says this time his legs won\'t make the crossing.',
  ],
  messages: {
    1001: [
      'Copies of old treaties are pinned around the walls of _home_, the oldest written on goatskin. An old man is',
      'pressing a seal into hot wax on a fresh one.',
    ],
    1002: [
      'Headman Kofi Dunerunner waits for the treaty at _hall_ in __hall_. The moon will be full in a day.',
    ],
    1003: [
      'Both seals are on the treaty. Omari Mesopa is waiting at _home_ to hear the terms.',
    ],
    1004: [
      'The moon rose full while you were still on the road. The treaty has lapsed. Omari Mesopa is at _home_.',
    ],
    1010: [
      'The oasis treaty has been sealed for another twelve years. Mesopada sleeps easier.',
    ],
    1011: [
      'There have been knives drawn at the oasis by Mesopada.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the treaty-keeper of Mesopada',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_omari_', text: 'Talk to _omari_' }],
      talk: {
        _omari_: [
          { id: 'hello', by: '_omari_', say: 'Twelve years, the treaty runs, and at the full moon it must be sealed again by both towns. I\'ve carried it eleven times. My legs won\'t carry it a twelfth.', replies: [
            { text: 'I\'ll carry it.', to: 'yes' },
            { text: 'Is there anything in it the other headman won\'t like?', gate: { skill: 'Mercantile', at: 30 }, to: 'terms', else: 'yes' },
            { text: 'Send a camel.' },
          ] },
          { id: 'terms', by: '_omari_', say: 'Clever. Yes. We take the water at dawn, they at dusk. Kofi will want dawn. He always wants dawn. Don\'t give it to him, if you can help it.', replies: [
            { text: 'I\'ll see.', to: 'yes' },
          ] },
          { id: 'yes', by: '_omari_', say: 'The treaty, sealed by me. Get Kofi\'s seal on it before the full moon, and come back.', replies: [
            { text: 'Before the full moon.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'ride' }],
    },
    {
      id: 'ride',
      text: 'Get the treaty sealed before the full moon',
      tasks: [
        { do: ['get item _treaty_', 'reveal _hall_', 'start timer _moon_', 'say 1002'] },
        // The clock's own task, which it sets when it runs out.
        { head: '_moon_ task:', do: [] },
      ],
      objectives: [{ id: 'seal', kind: 'choose', ref: 'terms', text: 'Get _sheikh_\'s seal at _hall_ in __hall_ before the full moon' }],
      talk: {
        _sheikh_: [
          { id: 'hello', by: '_sheikh_', say: 'Omari\'s treaty. Again. Dawn water for Mesopada, dusk for us. I\'ll seal it if the hours change: dawn for us.', replies: [
            { text: 'Mesopada\'s herds are bigger, so they need the cool dawn water. And your town has the second well, which Omari never mentions.', gate: { skill: 'Mercantile', at: 40 }, else: 'give', to: 'kept' },
            { text: 'Agreed. Dawn for you.', to: 'give' },
          ] },
          { id: 'kept', by: '_sheikh_', say: 'The second well. He never mentions it because he hopes I forget. Very well. The terms stand. Here is my seal.', replies: [
            { text: 'Twelve more years.', do: [{ choose: ['terms', 'kept'] }] },
          ] },
          { id: 'give', by: '_sheikh_', say: 'Dawn for us. Good. Here is my seal; Omari will grumble.', replies: [
            { text: 'Twelve more years.', do: [{ choose: ['terms', 'gave'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice terms set', to: 'home' }, { when: 'task _moon_', to: 'late' }],
    },
    {
      id: 'home',
      text: 'Bring the sealed treaty to _omari_',
      tasks: [{ do: ['stop timer _moon_', 'say 1003'] }],
      objectives: [{ id: 'home', kind: 'talk', ref: '_omari_', text: 'Give the sealed treaty to _omari_' }],
      talk: {
        _omari_: [
          { id: 'back', by: '_omari_', say: 'Both seals. Before the moon. And the terms? Did he take dawn?', replies: [
            { text: 'The terms stand. Dawn is still ours.', gate: { choice: ['terms', 'kept'] }, to: 'kept' },
            { text: 'He took dawn.', to: 'gave' },
          ] },
          { id: 'kept', by: '_omari_', say: 'The terms stand! Eleven times I signed it and never once kept dawn without a fight. Here, from the town chest.', replies: [
            { text: 'Twelve more years.', do: [{ take: '_treaty_' }, { gold: 350 }, { stage: 'success' }] },
          ] },
          { id: 'gave', by: '_omari_', say: 'Dawn. He always wants dawn. Still: sealed, and no blood. Here, from the town chest.', replies: [
            { text: 'Twelve more years.', do: [{ take: '_treaty_' }, { gold: 250 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
    {
      id: 'late',
      text: 'The moon rose full',
      tasks: [{ do: ['stop timer _moon_', 'say 1004'] }],
      objectives: [{ id: 'late', kind: 'talk', ref: '_omari_', text: 'Go back to _omari_' }],
      talk: {
        _omari_: [
          { id: 'late', by: '_omari_', say: 'Lapsed. For the first time in a hundred years. There will be knives at the water by morning. Give me the treaty. I\'ll try to ride it myself.', replies: [
            { text: 'I\'m sorry.', do: [{ take: '_treaty_' }, { stage: 'failure' }] },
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
