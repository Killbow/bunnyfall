// Regional quests of the Wayrest region, 6 of 10: a bounty. Grimworth.
// A highwayman called Jory Kell robbed and killed the reeve of Grimworth's brother. The reeve's widow wants his head,
// or his signet ring, which proves the same. The quest's work is a hunt in a dungeon of the region: the outlaw waits
// at the end and the ring is taken from him; he offers a bribe first, and the player can take it.

export default {
  slug: 'RQWR06',
  title: 'The Reeve\'s Bounty',
  switch: 'quests.wayrest',
  note: 'Wayrest region. Mechanic: a bounty hunt; track an outlaw to a dungeon, refuse or take his bribe, bring his ring back.',
  cast: {
    _home_: { place: 'building 157491293:65538', name: 'The Reeve\'s House' },
    _maud_: { person: 'group Noble female local', at: '_home_', name: 'Reeve Maud Ellery' },
    _dng_: { place: 'remote dungeon' },
    _jory_: { foe: 'is 1 Nightblade' },
    _ring_: { item: 'ring' },
  },
  pickup: { by: 'giver', who: '_maud_' },
  rumours: [
    'There\'s a bounty on Jory Kell at the Reeve\'s House in Grimworth. Two hundred crowns and the reeve\'s own thanks, for his ring.',
    'Jory Kell killed the reeve\'s brother on the Wayrest road for a purse of copper. She hasn\'t slept since.',
    'Jory Kell has paid his way out of three nooses. They say he always carries enough to buy one more.',
  ],
  messages: {
    1001: [
      'The front room of _home_ is a court: a bench, a table, a book of fines. Over the table is a notice in a hard,',
      'neat hand: two hundred crowns for Jory Kell.',
    ],
    1002: [
      'The reeve\'s people have tracked Jory Kell to _dng_. You mark it on your map.',
    ],
    1003: [
      'Jory Kell is here. He has his hands up and a purse in one of them. "Three hundred," he says. "More than she is',
      'paying. Tell her I was gone."',
    ],
    1004: [
      'Jory Kell\'s signet ring is in your pack. Reeve Maud Ellery is waiting at _home_.',
    ],
    1010: [
      'Jory Kell will not rob the Wayrest road again. The reeve of Grimworth has closed her book on him.',
    ],
    1011: [
      'Jory Kell has been seen on the Wayrest road again, buying drinks.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the reeve of Grimworth',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_maud_', text: 'Talk to _maud_' }],
      talk: {
        _maud_: [
          { id: 'hello', by: '_maud_', say: 'You read the notice. Jory Kell. He killed my brother on the Wayrest road for a purse of copper. I want his ring on this table.', replies: [
            { text: 'Where is he?', to: 'where' },
            { text: 'Men like Kell always have a buyer for their freedom. He\'ll try to pay me.', gate: { skill: 'Streetwise', at: 30 }, to: 'bribe', else: 'where' },
            { text: 'Hire a sheriff.' },
          ] },
          { id: 'bribe', by: '_maud_', say: 'He will. He has paid off three hangmen. I can\'t outbid him. I can only ask you to be someone he can\'t buy.', replies: [
            { text: 'I\'ll see what I am.', to: 'where' },
          ] },
          { id: 'where', by: '_maud_', say: 'My people tracked him to a ruin. Bring me his ring. I don\'t care if he\'s wearing it at the time.', replies: [
            { text: 'His ring, on your table.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'track' }],
    },
    {
      id: 'track',
      text: 'Track Jory Kell to his hideout',
      tasks: [{ do: ['reveal _dng_', 'say 1002'] }],
      objectives: [{ id: 'in', kind: 'go', ref: '_dng_', text: 'Go into _dng_' }],
      ends: [{ when: 'done', to: 'cornered' }],
    },
    {
      id: 'cornered',
      text: 'Corner Jory Kell',
      tasks: [{ do: ['say 1003', 'create foe _jory_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'jory', kind: 'defeat', ref: '_jory_', n: 1, text: 'Defeat Jory Kell, whatever he offers you' }],
      ends: [{ when: 'done', to: 'home', do: ['give pc _ring_'] }],
    },
    {
      id: 'home',
      text: 'Bring Jory Kell\'s ring to the reeve',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'home', kind: 'choose', ref: 'ring', text: 'Give the ring to _maud_' }],
      talk: {
        _maud_: [
          { id: 'back', by: '_maud_', say: 'Is that it? Give it here. Yes. That\'s his. That\'s the ring my brother saw last. Did he offer you money?', replies: [
            { text: 'He did. I didn\'t take it.', do: [{ take: '_ring_' }, { choose: ['ring', 'clean'] }, { gold: 200 }, { stage: 'success' }] },
            { text: 'He did, and I took it, and then I took him. He owed it.', gate: { skill: 'Streetwise', at: 40 }, else: 'plain', to: 'both' },
          ] },
          { id: 'both', by: '_maud_', say: 'You took his money and his ring. I should be shocked. I\'m not. Here is the bounty; let it be the last money anyone makes off my brother.', replies: [
            { text: 'Close the book.', do: [{ take: '_ring_' }, { choose: ['ring', 'both'] }, { gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'plain', by: '_maud_', say: 'I see. Well, his ring is here, and he isn\'t. That\'s what I paid for.', replies: [
            { text: 'Close the book.', do: [{ take: '_ring_' }, { choose: ['ring', 'clean'] }, { gold: 200 }, { stage: 'success' }] },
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
