// Regional quests of the Wayrest region, 1 of 10: a revenant. Vangate.
// Brother Corvin Ashe keeps the lich-gate of Vangate's graveyard and believes that anything that gets up again must be
// put down kneeling, or it will get up again. The quest's work is beating one of the player's own revenants until it
// kneels (the act `revenant-knelt`, src/revenants/revenantFate.js), then telling him what was done with it.

export default {
  slug: 'RQWR01',
  title: 'What Gets Up Again',
  switch: 'quests.wayrest',
  note: 'Wayrest region. Mechanic: bring one of your own revenants to its knees (revenant-knelt), then confess kill or spare.',
  cast: {
    _home_: { place: 'building 485722574:5', name: 'The Gatekeeper\'s House' },
    _corvin_: { person: 'group Cleric male local', at: '_home_', name: 'Brother Corvin Ashe' },
  },
  pickup: { by: 'giver', who: '_corvin_' },
  rumours: [
    'Brother Corvin at the Gatekeeper\'s House says every adventurer carries a ghost behind them: somebody they beat who will not stay beaten.',
    'The old gatekeeper of Vangate\'s graveyard has buried nine hundred people and says only one ever got up. He keeps asking travellers about theirs.',
    'Ask Brother Corvin about revenants and you will be there till dark.',
  ],
  messages: {
    1001: [
      'Spades, lanterns and a ledger of burials crowd the hall of _home_. The old brother reading the ledger marks his',
      'place with a finger when you come in.',
    ],
    1002: [
      'One of yours, Corvin says: someone who beat you, or whom you beat, and who keeps coming back. Bring one of them',
      'to its knees.',
    ],
    1003: [
      'It knelt. Whatever you did after, Brother Corvin Ashe will want to hear it at _home_.',
    ],
    1010: [
      'Brother Corvin of Vangate has written a new line in his ledger, under the column he keeps for the ones that got up.',
    ],
    1011: [
      'Brother Corvin still asks travellers about the ones that will not stay down.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the gatekeeper of Vangate',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_corvin_', text: 'Talk to _corvin_' }],
      talk: {
        _corvin_: [
          { id: 'hello', by: '_corvin_', say: 'You have one. I can see it on you. Some fighter you met who will not stay down. Everybody who carries a sword has one by the end.', replies: [
            { text: 'I have one. What of it?', to: 'kneel' },
            { text: 'Arkay\'s law says the dead stay dead. These are not dead.', gate: { skill: 'Mysticism', at: 30 }, to: 'arkay', else: 'kneel' },
            { text: 'I have no idea what you mean.' },
          ] },
          { id: 'arkay', by: '_corvin_', say: 'Not dead. Not finished, either. Arkay keeps a door, and they stand in it, half in. You do not kill them out of the door. You bring them to their knees, and then they choose.', replies: [
            { text: 'Then I will bring one to its knees.', to: 'kneel' },
          ] },
          { id: 'kneel', by: '_corvin_', say: 'Bring yours to its knees. Then you decide what it is: a grave or a mercy. Come and tell me which. I keep a ledger.', replies: [
            { text: 'I will make it kneel.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'kneel' }],
    },
    {
      id: 'kneel',
      text: 'Bring one of your revenants to its knees',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'kneel', kind: 'act', ref: 'revenant-knelt', n: 1, text: 'Beat one of your revenants until it kneels' }],
      ends: [{ when: 'done', to: 'ledger' }],
    },
    {
      id: 'ledger',
      text: 'Tell Brother Corvin what you chose',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'ledger', kind: 'choose', ref: 'ledger', text: 'Tell _corvin_ what you did with it' }],
      talk: {
        _corvin_: [
          { id: 'back', by: '_corvin_', say: 'It knelt. Good. Which column, then? Grave, or mercy?', replies: [
            { text: 'Grave. It will not get up again.', do: [{ choose: ['ledger', 'grave'] }], to: 'grave' },
            { text: 'Mercy. It is walking at my back now, or gone home.', do: [{ choose: ['ledger', 'mercy'] }], to: 'mercy' },
          ] },
          { id: 'grave', by: '_corvin_', say: 'Grave. A clean line in the book. That is the usual answer. Take this; the Order pays for every line.', replies: [
            { text: 'Write it down.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'mercy', by: '_corvin_', say: 'Mercy. In forty years I have written that column twice. Three times now. Take this, and keep an eye behind you anyway.', replies: [
            { text: 'Write it down.', do: [{ gold: 250 }, { stage: 'success' }] },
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
