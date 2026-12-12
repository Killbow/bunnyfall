// Regional quests of the Daggerfall region, 10 of 10: mining and a bargain. Galloworth Heath.
// Bess Corrigan's father has the miner's cough and cannot work his claim. A steward of the Merchants' League says the
// seam is dry and offers a pittance for it. The quest's work is mining (the act `ore-mined`) to prove the seam still
// pays, then facing the steward across a table: Mercantile wins a fair price, and the player may tell Bess to keep it.

export default {
  slug: 'RQDF10',
  title: 'The Seam Under the Heath',
  switch: 'quests.daggerfall',
  note: 'Daggerfall region. Mechanic: mining (ore-mined) as proof, then a bargain where Mercantile sets the price; sell or keep the claim.',
  cast: {
    _home_: { place: 'building 1078137376:257', name: 'The Miner\'s Cottage' },
    _bess_: { person: 'group Resident2 female local', at: '_home_', name: 'Bess Corrigan' },
    _office_: { place: 'local house3' },
    _steward_: { person: 'group Banker male local', at: '_office_', name: 'Aldric Penn' },
    _ore_: { item: 'mineral' },
  },
  pickup: { by: 'giver', who: '_bess_' },
  rumours: [
    'Old Corrigan coughs black and cannot swing a pick. His daughter Bess is trying to keep his claim. The Miner\'s Cottage, on the heath road.',
    'A steward of the Merchants\' League has been buying up the old claims round Galloworth Heath. He says they are worked out. Bess Corrigan says he lies.',
    'There was silver under Galloworth Heath once. Some say there still is.',
  ],
  messages: {
    1001: [
      'Somewhere in the back of _home_ a man is coughing, and coughing. His daughter shuts the door on it and sits',
      'down across from you.',
    ],
    1002: [
      'Bess wants proof the seam still pays: ore, fresh from the rock, in a sack she can put on the steward\'s table.',
      'Any working mine will show the same grade as her father\'s, she says; the old hands all know the seam runs under',
      'the whole heath.',
    ],
    1003: [
      'The sack is heavy with good ore. The Merchants\' League steward, Aldric Penn, keeps an office at _office_.',
    ],
    1004: [
      'The steward has named his price. Bess Corrigan is waiting to hear it at _home_.',
    ],
    1010: [
      'In Galloworth Heath they say Bess Corrigan got the better of the Merchants\' League.',
    ],
    1011: [
      'The Corrigan claim on Galloworth Heath belongs to the Merchants\' League now.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the miner\'s daughter',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_bess_', text: 'Talk to _bess_' }],
      talk: {
        _bess_: [
          { id: 'hello', by: '_bess_', say: 'That is my father. Thirty years in the seam and now he coughs it all back up. A man from the Merchants\' League says the claim is dry. He offers forty drakes for it. Forty.', replies: [
            { text: 'Is it dry?', to: 'dry' },
            { text: 'Forty drakes for a working claim? He knows something.', gate: { skill: 'Mercantile', at: 30 }, to: 'knows', else: 'dry' },
            { text: 'Take the forty.' },
          ] },
          { id: 'knows', by: '_bess_', say: 'He knows my father cannot work it and I do not know how. That is all he knows. He has bought four claims on the heath this year.', replies: [
            { text: 'Then let us show him what it is worth.', to: 'dry' },
          ] },
          { id: 'dry', by: '_bess_', say: 'Dry? Father brought out good ore the week before he took ill. Bring me a sack of it, fresh, and I will put it on the man\'s table.', replies: [
            { text: 'I will bring you ore.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Mining is not for me.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'mine' }],
    },
    {
      id: 'mine',
      text: 'Mine ore to prove the seam still pays',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'ore', kind: 'act', ref: 'ore-mined', n: 5, text: 'Mine five loads of ore, in any working mine' }],
      ends: [{ when: 'done', to: 'steward' }],
    },
    {
      id: 'steward',
      text: 'Put the ore on the steward\'s table',
      tasks: [{ do: ['get item _ore_', 'say 1003'] }],
      objectives: [{ id: 'deal', kind: 'choose', ref: 'price', text: 'Talk terms with _steward_ at _office_' }],
      talk: {
        _steward_: [
          { id: 'hello', by: '_steward_', say: 'The Corrigan girl\'s errand-runner. What is in the sack? Ore. Anyone can buy ore. The claim is worth forty drakes and my patience.', replies: [
            { text: 'This came out of the heath seam this week. Six hundred, or we go to the League\'s factor in Daggerfall and tell her what you pay.', gate: { skill: 'Mercantile', at: 45 }, to: 'fair', else: 'low' },
            { text: 'It is worth more than forty, and you know it.', to: 'low' },
          ] },
          { id: 'fair', by: '_steward_', say: 'The factor in Daggerfall? Six hundred. Fine. Six hundred, and you never met me. The paper will be ready for her mark.', replies: [
            { text: 'I will tell her.', do: [{ choose: ['price', 'fair'] }] },
          ] },
          { id: 'low', by: '_steward_', say: 'More than forty. Very well, a hundred. That is my last word, and it is generous.', replies: [
            { text: 'I will tell her.', do: [{ choose: ['price', 'low'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice price set', to: 'bess' }],
    },
    {
      id: 'bess',
      text: 'Tell _bess_ the steward\'s price',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'tell', kind: 'choose', ref: 'claim', text: 'Tell _bess_ to sell the claim, or to keep it' }],
      talk: {
        _bess_: [
          { id: 'back', by: '_bess_', say: 'Well? What did he say when he saw the sack?', replies: [
            { text: 'Six hundred drakes. Sell, and pay for your father\'s cure.', gate: { choice: ['price', 'fair'] }, do: [{ take: '_ore_' }, { choose: ['claim', 'sold'] }], to: 'sold' },
            { text: 'A hundred. It is an insult. Keep the claim and hire miners. The seam pays.', do: [{ take: '_ore_' }, { choose: ['claim', 'kept'] }], to: 'kept' },
            { text: 'A hundred. Sell, before he offers less.', gate: { choice: ['price', 'low'] }, do: [{ take: '_ore_' }, { choose: ['claim', 'sold-low'] }], to: 'cheap' },
          ] },
          { id: 'sold', by: '_bess_', say: 'Six hundred. That is a healer from Daggerfall, and a winter by the fire, and something over. Here is your share. Do not argue.', replies: [
            { text: 'Look after him.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'kept', by: '_bess_', say: 'Keep it. Hire miners. With what, I wonder. But you are right that it pays, and you have the proof in my hand. I will find a way. Take this for your back.', replies: [
            { text: 'Good luck, Bess.', do: [{ gold: 150 }, { stage: 'success' }] },
          ] },
          { id: 'cheap', by: '_bess_', say: 'A hundred. Better than forty, I suppose. Thank you for trying.', replies: [
            { text: 'I am sorry it was not more.', do: [{ gold: 50 }, { stage: 'failure' }] },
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
