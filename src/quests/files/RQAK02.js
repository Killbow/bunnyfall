// Regional quests of the Alik'r Desert, 2 of 10: ore for a well. Mogandaton.
// Mogandaton's deep well has a bucket chain that snapped, and the smith wants good ore to forge a new one. The well-
// keeper, Ruqayya, says that by custom whoever brings the iron chooses who drinks first from the mended well. The
// quest's work is mining ore (the act `ore-mined`), then choosing who drinks first.

export default {
  slug: 'RQAK02',
  title: 'The Bucket Chain',
  switch: 'quests.alikr',
  note: 'Alik\'r region. Mechanic: mining ore (ore-mined) for a well chain, then who drinks first by custom.',
  cast: {
    _home_: { place: 'building 54940340:65801', name: 'The Well-Keeper\'s House' },
    _ruqayya_: { person: 'group Resident2 female local', at: '_home_', name: 'Ruqayya Mogan' },
  },
  pickup: { by: 'giver', who: '_ruqayya_' },
  rumours: [
    'The bucket chain of Mogandaton\'s deep well has snapped, and the town is hauling water from the old cistern. Ruqayya, at the Well-Keeper\'s House, needs iron.',
    'In Mogandaton, whoever mends the well chooses who drinks first. It is a great honour. Families have fought over it.',
    'The cistern water in Mogandaton tastes of goat. Everybody is praying for the well.',
  ],
  messages: {
    1001: [
      'Coils of broken chain lie on the floor of _home_, rusted through link by link. A woman with a ledger is counting',
      'the good links and frowning.',
    ],
    1002: [
      'Ruqayya wants six loads of ore, mined by your own hand. The smith will do the rest.',
    ],
    1003: [
      'The smith has the ore, and the new chain is going down the well. Ruqayya Mogan is waiting at _home_ to ask the',
      'custom\'s question.',
    ],
    1010: [
      'The deep well of Mogandaton is drawing again, and the town drank in the order a stranger chose.',
    ],
    1011: [
      'Mogandaton is still drinking cistern water.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the well-keeper of Mogandaton',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_ruqayya_', text: 'Talk to _ruqayya_' }],
      talk: {
        _ruqayya_: [
          { id: 'hello', by: '_ruqayya_', say: 'Eighty years that chain lasted. Now look at it. The smith says he needs good ore, mined fresh, not scrap. There is no miner in Mogandaton.', replies: [
            { text: 'I can dig.', to: 'yes' },
            { text: 'Zeht\'s custom: whoever mends the well chooses who drinks first.', gate: { skill: 'Etiquette', at: 30 }, to: 'custom', else: 'yes' },
            { text: 'Drink from the cistern.' },
          ] },
          { id: 'custom', by: '_ruqayya_', say: 'You know it. Then you know why nobody in town will mine it. Whoever chooses makes enemies. A stranger can choose and leave.', replies: [
            { text: 'Then a stranger will mine it.', to: 'yes' },
          ] },
          { id: 'yes', by: '_ruqayya_', say: 'Six loads of ore, from any mine, by your own hand. Then come back and choose.', replies: [
            { text: 'Six loads.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'mine' }],
    },
    {
      id: 'mine',
      text: 'Mine ore for the well chain',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'ore', kind: 'act', ref: 'ore-mined', n: 6, text: 'Mine six loads of ore, anywhere' }],
      ends: [{ when: 'done', to: 'first' }],
    },
    {
      id: 'first',
      text: 'Choose who drinks first',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'first', kind: 'choose', ref: 'first', text: 'Tell _ruqayya_ who drinks first from the mended well' }],
      talk: {
        _ruqayya_: [
          { id: 'ask', by: '_ruqayya_', say: 'The chain is down. The bucket is coming up full. Who drinks first? The headman has asked. The widow Nadra has asked. The children have asked loudest.', replies: [
            { text: 'The headman. It keeps the peace.', do: [{ choose: ['first', 'headman'] }], to: 'peace' },
            { text: 'The children. All of them, together.', do: [{ choose: ['first', 'children'] }], to: 'children' },
            { text: 'You, Ruqayya. You kept the well.', do: [{ choose: ['first', 'keeper'] }], to: 'keeper' },
          ] },
          { id: 'peace', by: '_ruqayya_', say: 'The headman. Safe. Nobody will thank you, and nobody will curse you. Here is the smith\'s change, and the town\'s thanks.', replies: [
            { text: 'Drink well.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'children', by: '_ruqayya_', say: 'All of them together! Nobody can be angry with that. The headman is already pretending it was his idea. Here, take this.', replies: [
            { text: 'Drink well.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'keeper', by: '_ruqayya_', say: 'Me? Forty years I have pulled that chain and never drunk first. Oh. Oh, it is cold. Here, take this, take it.', replies: [
            { text: 'Drink well.', do: [{ gold: 250 }, { stage: 'success' }] },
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
