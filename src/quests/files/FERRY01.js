// The ferrywoman of Wayrest. Three boats went out past the reeds and two came back.
// Offered by the ferrywoman herself, the first time a player walks into her house by the north-west wall of Wayrest.
// Her house goes by its name on its door and the town map, and Wayrest's townsfolk tell of her (src/quests/fileSites.js).

export default {
  slug: 'FERRY01',
  title: 'Past the Reeds',
  switch: 'quests.ferry01',
  note: 'The stand-in quest for quest files: talk with skill gates, a search, a fight, a party choice, a shared moment and two endings.',
  cast: {
    _edda_: { person: 'group Resident2 female local', at: '_home_', name: 'Edda Fenwick' },
    _home_: { place: 'building 630439035:67074', name: 'The Ferrywoman\'s House' },
    _hask_: { person: 'group Resident1 male local', at: '_shed_', name: 'Hask Morrow' },
    _shed_: { place: 'local house2' },
    _lantern_: { item: 'lantern' },
    _men_: { foe: 'is 2 Thief' },
  },
  pickup: { by: 'giver', who: '_edda_' },
  rumours: [
    'Three boats went out past the reeds at dusk, and only two came back. The lost one was the Wren, Edda Fenwick\'s boat. She lives by the north-west wall.',
    'Edda Fenwick hasn\'t rowed since the Wren went down with her son. The Ferrywoman\'s House is by the north-west wall, if you want the story from her.',
    'Hask Morrow takes every ferry fare in Wayrest now. A lucky thing for Hask, some say. Edda Fenwick doesn\'t say so.',
  ],
  messages: {
    1010: [
      'The ferry runs again at dawn.',
      '_edda_ rows past the reeds with the Wren\'s lantern hung at the bow.',
    ],
    1011: [
      '_edda_ has pulled her boat up the bank and turned it over.',
      'No one rows past the reeds from Wayrest now.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear the ferrywoman out',
      objectives: [{ id: 'listen', kind: 'talk', ref: '_edda_', text: 'Talk to _edda_, the ferrywoman' }],
      talk: {
        _edda_: [
          { id: 'hello', by: '_edda_', say: 'Three boats went out past the reeds at dusk. Two came back. The Wren didn\'t. My son was rowing her.', replies: [
            { text: 'Tell me about that night.', to: 'night' },
            { text: 'Someone on the water knows more than they say.', gate: { skill: 'Streetwise', at: 35 }, to: 'rival', else: 'night' },
            { text: 'I\'m sorry. I can\'t help.' },
          ] },
          { id: 'night', by: '_edda_', say: 'Flat water. No wind. Boats don\'t sink in flat water, not boats Tam rowed.', replies: [
            { text: 'Who else rows out of Wayrest?', to: 'rival' },
            { text: 'I\'ll think on it.' },
          ] },
          { id: 'rival', by: '_edda_', say: '_hask_ runs the other ferry. Since the Wren went down, every fare in Wayrest is his. He keeps a shed down by the water.', replies: [
            { text: 'Did your son quarrel with him?', gate: { skill: 'Etiquette', at: 40 }, to: 'quarrel', else: 'ask' },
            { text: 'I\'ll look in that shed.', do: [{ choose: ['help', 'yes'] }] },
          ] },
          { id: 'quarrel', by: '_edda_', say: 'Tam told him to his face he would row him out of business. _hask_ laughed. No one is laughing now.', replies: [
            { text: 'I\'ll look in that shed.', do: [{ choose: ['help', 'yes'] }] },
          ] },
          { id: 'ask', by: '_edda_', say: 'Ask him yourself, if you have the stomach. I don\'t.', replies: [
            { text: 'I\'ll look in that shed.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'search' }],
    },
    {
      id: 'search',
      text: 'Search _hask_\'s shed by the water',
      objectives: [
        { id: 'reach', kind: 'go', ref: '_shed_', text: 'Go to _hask_\'s shed' },
        { id: 'lamp', kind: 'find', ref: '_lantern_', text: 'Find what happened to the Wren' },
      ],
      tasks: [{ do: ['place item _lantern_ at _shed_'] }],
      ends: [{ when: 'done', to: 'fight' }],
    },
    {
      id: 'fight',
      text: '_hask_\'s men want the lantern back',
      objectives: [{ id: 'men', kind: 'defeat', ref: '_men_', n: 2, text: 'Defeat _hask_\'s two hired men' }],
      tasks: [{ do: ['create foe _men_ every 0 minutes 1 times with 100% success'] }],
      ends: [{ when: 'done', to: 'judge' }],
    },
    {
      id: 'judge',
      text: 'Decide what becomes of _hask_',
      objectives: [{ id: 'fate', kind: 'choose', ref: 'fate', text: 'Find _hask_ at _shed_: spare him, or hand him to the guard' }],
      talk: {
        _hask_: [
          { id: 'caught', by: '_hask_', say: 'All right! I cut her rope. I only meant to set her drifting. The tide took her past the reeds. Nobody was meant to drown.', replies: [
            { text: 'Tell that to the guard.', party: true, do: [{ choose: ['fate', 'hand'] }] },
            // The first party in the world to let him go closes Edda's ferry for everyone: a shared moment.
            { text: 'Go. Leave Wayrest, and never row here again.', party: true, do: [{ choose: ['fate', 'spare'] }, { moment: ['wayrest.ferry-closed'], already: 'closed' }] },
            { text: 'Give us a moment.', to: 'caught' },
          ] },
        ],
      },
      ends: [{ when: 'choice fate set', to: 'tell' }],
    },
    {
      id: 'tell',
      text: 'Tell _edda_ what happened to the Wren',
      objectives: [{ id: 'told', kind: 'talk', ref: '_edda_', text: 'Go back to _edda_' }],
      talk: {
        _edda_: [
          { id: 'back', by: '_edda_', say: 'You found something. I can see it on you.', replies: [
            { text: '_hask_ cut the Wren\'s rope. The guard has him now.', gate: { choice: ['fate', 'hand'] }, to: 'kept' },
            { text: 'It was _hask_. We let him go. He has left Wayrest.', gate: { choice: ['fate', 'spare'] }, to: 'lost' },
          ] },
          { id: 'kept', by: '_edda_', say: 'Then the water is honest again. Take this. Tam would have wanted the fare paid.', replies: [
            { text: 'Row safe.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'lost', by: '_edda_', say: 'Gone, and free. Then I won\'t row past those reeds again. Not ever.', replies: [
            { text: 'I\'m sorry.', do: [{ stage: 'failure' }] },
          ] },
        ],
      },
    },
    {
      // Someone else let _hask_ go before: the ferry was closed then, and stays closed.
      id: 'closed',
      text: 'Tell _edda_ what happened to the Wren',
      objectives: [{ id: 'told', kind: 'talk', ref: '_edda_', text: 'Go back to _edda_' }],
      talk: {
        _edda_: [
          { id: 'again', by: '_edda_', say: 'You let him go too? The first time someone let that man walk, I turned my boat over. It stays over.', replies: [
            { text: 'I\'m sorry.', do: [{ stage: 'failure' }] },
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
