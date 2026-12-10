// Regional quests of the Wayrest region, 8 of 10: a feast against the clock. Cromwick Hamlet.
// The hamlet's harvest feast is tomorrow, and the fish cart overturned in the river. Goodwife Petra Lark has promised
// the whole hamlet a fish supper. The quest's work is fishing (the act `fish-caught`) against a deadline clock
// (`_feast_`, listed in ONLINE_DEADLINES); a late catch still ends the quest, as a failure.

export default {
  slug: 'RQWR08',
  title: 'A Fish Supper for Cromwick',
  switch: 'quests.wayrest',
  note: 'Wayrest region. Mechanic: fishing (fish-caught) against a deadline clock; late is a failure.',
  cast: {
    _home_: { place: 'building 432241176:3', name: 'The Lark Kitchen' },
    _petra_: { person: 'group Resident2 female local', at: '_home_', name: 'Petra Lark' },
    _feast_: { clock: '1.00:00 0' },
  },
  pickup: { by: 'giver', who: '_petra_' },
  rumours: [
    'The fish cart went into the river on the way to Cromwick, and the harvest supper is tomorrow. Petra Lark is beside herself at the Lark Kitchen.',
    'Petra Lark has cooked the harvest supper in Cromwick for twenty years and never once served it late.',
    'There will be no fish at the Cromwick supper this year unless somebody catches it.',
  ],
  messages: {
    1001: [
      'Every pot in _home_ is out and scrubbed and empty. A woman with flour to her elbows is staring at the empty',
      'fish kettle.',
    ],
    1002: [
      'The supper is tomorrow at sundown. Petra wants five fish, any kind, from any water, and she wants them before',
      'the bell.',
    ],
    1003: [
      'Five fish, still wet. Petra Lark is waiting at _home_ with the kettle on.',
    ],
    1004: [
      'The supper bell rang in Cromwick while you were still at the water. Petra Lark is at _home_.',
    ],
    1010: [
      'The Cromwick harvest supper had fish this year, and Petra Lark served it on time, as she always does.',
    ],
    1011: [
      'The Cromwick harvest supper was bread and turnips this year.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the cook of Cromwick',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_petra_', text: 'Talk to _petra_' }],
      talk: {
        _petra_: [
          { id: 'hello', by: '_petra_', say: 'Twenty years I have cooked the harvest supper. Twenty years, fish on every table. And the cart goes in the river the day before. Do you fish? Say you fish.', replies: [
            { text: 'I fish.', to: 'yes' },
            { text: 'Salt the river carp overnight and it will pass for sea fish.', gate: { skill: 'Mercantile', at: 25 }, to: 'carp', else: 'yes' },
            { text: 'Serve the turnips.' },
          ] },
          { id: 'carp', by: '_petra_', say: 'River carp! You are a wicked person. Any fish, then. Any water. Five of them.', replies: [
            { text: 'Five fish.', to: 'yes' },
          ] },
          { id: 'yes', by: '_petra_', say: 'Five fish before tomorrow\'s bell. Not one minute after; I will not serve late. Go.', replies: [
            { text: 'Before the bell.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'fish' }],
    },
    {
      id: 'fish',
      text: 'Catch five fish before the supper bell',
      tasks: [
        { do: ['say 1002', 'start timer _feast_'] },
        // The clock's own task, which it sets when it runs out.
        { head: '_feast_ task:', do: [] },
      ],
      objectives: [{ id: 'fish', kind: 'act', ref: 'fish-caught', n: 5, text: 'Catch five fish, anywhere' }],
      ends: [{ when: 'done', to: 'cook' }, { when: 'task _feast_', to: 'late' }],
    },
    {
      id: 'cook',
      text: 'Bring the fish to the Lark Kitchen',
      tasks: [{ do: ['stop timer _feast_', 'say 1003'] }],
      objectives: [{ id: 'cook', kind: 'talk', ref: '_petra_', text: 'Bring the fish to _petra_' }],
      talk: {
        _petra_: [
          { id: 'back', by: '_petra_', say: 'Fish! Real fish! Into the kettle, all of you. Here, take this, and come to the supper. You will sit at the top table.', replies: [
            { text: 'I will come hungry.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
    {
      id: 'late',
      text: 'The supper bell rang',
      tasks: [{ do: ['stop timer _feast_', 'say 1004'] }],
      objectives: [{ id: 'late', kind: 'talk', ref: '_petra_', text: 'Go back to _petra_' }],
      talk: {
        _petra_: [
          { id: 'late', by: '_petra_', say: 'Turnips. Twenty years, and this year it is turnips. Do not look at me. I know you tried.', replies: [
            { text: 'I am sorry.', do: [{ stage: 'failure' }] },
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
