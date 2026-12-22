// Regional quests of the Ilessan Hills, 5 of 10: a deadline. Miding.
// Gwen Ashby promised her wool clip to a factor from Wayrest, Hugues Rennard, who leaves the region in three days. He
// won't pay without her signed tally in his hand. The quest's work is a courier run to another town against a clock
// (`_factor_`, to be listed in ONLINE_DEADLINES); arriving late ends the quest as a failure. Mercantile at the far end
// gets her a better price.

export default {
  slug: 'RQIH05',
  title: 'The Wool Tally',
  switch: 'quests.ilessan',
  note: 'Ilessan Hills. Mechanic: a timed run with a wool tally to a factor in another town (deadline clock); Mercantile raises the price.',
  cast: {
    _home_: { place: 'building 280049080:5', name: 'The Wool-Wife\'s House' },
    _gwen_: { person: 'group Resident2 female local', at: '_home_', name: 'Gwen Ashby' },
    _inn_: { place: 'remote tavern' },
    _hugues_: { person: 'group Shopkeeper male remote', at: '_inn_', name: 'Hugues Rennard' },
    _tally_: { item: 'letter' },
    _factor_: { clock: '3.00:00 0' },
  },
  pickup: { by: 'giver', who: '_gwen_' },
  rumours: [
    'Gwen Ashby sold every fleece in Miding to a Wayrest factor, and now she can\'t get the paperwork to him. Ask at the Wool-Wife\'s House.',
    'There\'s a wool buyer from Wayrest going round the hill towns. He pays well, but only on paper, and only on time.',
    'If Gwen Ashby\'s money doesn\'t come in, half of Miding goes without this winter. She owes everybody.',
  ],
  messages: {
    1001: [
      'Fleeces are rolled and stacked to the ceiling of _home_. A woman sits on one of them, writing numbers on a',
      'sheet of paper and crossing them out.',
    ],
    1002: [
      'Hugues Rennard is staying at _inn_ in __inn_. He leaves the Ilessan Hills in three days, with or without Gwen\'s',
      'tally. Get it to him before then.',
    ],
    1003: [
      'Rennard has the tally, signed and counted. Gwen Ashby is waiting at _home_.',
    ],
    1004: [
      'Three days have passed. Hugues Rennard has left the region, and the tally is still in your pack. Gwen Ashby is',
      'waiting at _home_.',
    ],
    1010: [
      'Gwen Ashby paid back everyone in Miding, down to the last copper.',
    ],
    1011: [
      'Gwen Ashby\'s fleeces are still stacked in the Wool-Wife\'s House, going yellow.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the wool-wife of Miding',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_gwen_', text: 'Talk to _gwen_' }],
      talk: {
        _gwen_: [
          { id: 'hello', by: '_gwen_', say: 'Every fleece in Miding, and I\'ve bought the lot on promises. The factor pays when he gets my tally, and not before. He leaves in three days, and I can\'t leave these.', replies: [
            { text: 'I\'ll take the tally to him.', to: 'yes' },
            { text: 'Why not send it with a carter?', gate: { skill: 'Streetwise', at: 25 }, to: 'carter', else: 'yes' },
            { text: 'Not my business.' },
          ] },
          { id: 'carter', by: '_gwen_', say: 'Because the last carter lost a whole cheese order in a ditch, and he was sober. I need someone who\'ll get there.', replies: [
            { text: 'All right. Give it here.', to: 'yes' },
          ] },
          { id: 'yes', by: '_gwen_', say: 'Here. It\'s all there, every fleece and every name. Three days. Please don\'t stop at every tavern on the way.', replies: [
            { text: 'Three days. I\'ll go now.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'run' }],
    },
    {
      id: 'run',
      text: 'Take the wool tally to Hugues Rennard within three days',
      tasks: [
        { do: ['get item _tally_', 'reveal _inn_', 'start timer _factor_', 'say 1002'] },
        // The clock's own task, which it sets when it runs out.
        { head: '_factor_ task:', do: [] },
      ],
      objectives: [{ id: 'give', kind: 'choose', ref: 'paid', text: 'Give the tally to _hugues_ at _inn_ in __inn_ within three days' }],
      talk: {
        _hugues_: [
          { id: 'hello', by: '_hugues_', say: 'From Miding? Mistress Ashby\'s tally, at last. Let me count. Good. Eight gold a fleece, as we said.', replies: [
            { text: 'Fair enough. Here it is.', do: [{ take: '_tally_' }, { choose: ['paid', 'fair'] }] },
            { text: 'Eight? Wayrest weavers pay twelve for hill wool this year.', gate: { skill: 'Mercantile', at: 35 }, to: 'haggle', else: 'firm' },
          ] },
          { id: 'haggle', by: '_hugues_', say: 'Twelve! Who told you that? Ten, then, and not a copper more. And don\'t tell the other wool-wives.', replies: [
            { text: 'Ten it is.', do: [{ take: '_tally_' }, { choose: ['paid', 'more'] }] },
          ] },
          { id: 'firm', by: '_hugues_', say: 'Eight. I\'ve got carts to fill all over the hills, and they\'ll all take eight. Do you want it or not?', replies: [
            { text: 'Eight, then.', do: [{ take: '_tally_' }, { choose: ['paid', 'fair'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice paid set', to: 'home' }, { when: 'task _factor_', to: 'late' }],
    },
    {
      id: 'home',
      text: 'Tell _gwen_ the tally is in',
      tasks: [{ do: ['stop timer _factor_', 'say 1003'] }],
      objectives: [{ id: 'home', kind: 'talk', ref: '_gwen_', text: 'Go back to _gwen_' }],
      talk: {
        _gwen_: [
          { id: 'back', by: '_gwen_', say: 'He took it? Then I can pay the Holloways, and the Brents, and old Simm. Oh, I could kiss you. Take this instead.', replies: [
            { text: 'He paid ten a fleece, by the way.', gate: { choice: ['paid', 'more'] }, to: 'more' },
            { text: 'Glad it worked out.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'more', by: '_gwen_', say: 'Ten? Ten! That\'s two gold a fleece I never thought to ask for. Here, you\'ve earned a share of that.', replies: [
            { text: 'Spend the rest well.', do: [{ gold: 350 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
    {
      id: 'late',
      text: 'Hugues Rennard has gone',
      tasks: [{ do: ['stop timer _factor_', 'say 1004'] }],
      objectives: [{ id: 'late', kind: 'talk', ref: '_gwen_', text: 'Go back to _gwen_' }],
      talk: {
        _gwen_: [
          { id: 'late', by: '_gwen_', say: 'Gone? Then I\'ve a house full of wool and a town full of people I owe. Give me the tally. I\'ll try and find another buyer before it rots.', replies: [
            { text: 'I\'m sorry, Gwen.', do: [{ take: '_tally_' }, { stage: 'failure' }] },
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
