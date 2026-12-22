// Regional quests of Sentinel, 4 of 10: a cargo contract. Pibuda.
// Faraj the spice merchant's captain ran off with his ship, and the Merchants' League strikes off a house that misses
// a contract. The quest's work is completing a delivery contract from any harbour office (the act `cargo-delivered`,
// src/systems/naval/harbourOffice.js), then settling the fee, where Mercantile can win a share instead of a wage.

export default {
  slug: 'RQSE04',
  title: 'Faraj\'s Pepper',
  switch: 'quests.sentinel',
  note: 'Sentinel region. Mechanic: a harbour delivery contract (cargo-delivered), then settling the fee by Mercantile.',
  cast: {
    _home_: { place: 'building 144031241:65537', name: 'The Spice House' },
    _faraj_: { person: 'group Shopkeeper male local', at: '_home_', name: 'Faraj al-Pibuda' },
  },
  pickup: { by: 'giver', who: '_faraj_' },
  rumours: [
    'Faraj\'s captain sailed off with the ship and a hold full of pepper. If Faraj misses one more contract, the League strikes his name. The Spice House, by the market.',
    'You can smell the Spice House in Pibuda from the road. You can\'t smell any money in it this month.',
    'Faraj al-Pibuda is looking for anyone with a hull and a harbour office seal. He isn\'t fussy any more.',
  ],
  messages: {
    1001: [
      'Sacks of pepper, cumin and saffron are stacked to the beams of _home_, all of them waiting for a ship. A merchant',
      'sits among them, counting on his fingers.',
    ],
    1002: [
      'Faraj needs one contract kept in his name: any delivery contract from any harbour office in the Bay, carried and',
      'signed off.',
    ],
    1003: [
      'The harbour office has signed off your delivery, and the League\'s ledger shows a kept contract. Faraj al-Pibuda',
      'is waiting at _home_.',
    ],
    1010: [
      'The Spice House in Pibuda has a ship again. Faraj says he will never trust a captain with a beard.',
    ],
    1011: [
      'The Merchants\' League has struck the Spice House from its rolls.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the spice merchant',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_faraj_', text: 'Talk to _faraj_' }],
      talk: {
        _faraj_: [
          { id: 'hello', by: '_faraj_', say: 'Do you have a ship? Don\'t lie to me, I\'ve been lied to by a man with a ship. The League gives me until the new moon to keep a contract, or my name comes off the roll.', replies: [
            { text: 'What contract?', to: 'what' },
            { text: 'Any contract? The League only counts the seal, not the cargo.', gate: { skill: 'Mercantile', at: 30 }, to: 'seal', else: 'what' },
            { text: 'Not my problem.' },
          ] },
          { id: 'seal', by: '_faraj_', say: 'You know the League. Yes. Any delivery from any harbour office, signed off in my name. They don\'t care if it\'s pepper or pig iron.', replies: [
            { text: 'Then I\'ll carry something.', to: 'what' },
          ] },
          { id: 'what', by: '_faraj_', say: 'Take a delivery contract at any harbour office, carry it, have it signed. I\'ll write to the League that you sailed for the Spice House. Then we talk about money.', replies: [
            { text: 'One contract.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'carry' }],
    },
    {
      id: 'carry',
      text: 'Keep a delivery contract for the Spice House',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'cargo', kind: 'act', ref: 'cargo-delivered', n: 1, text: 'Complete one delivery contract from any harbour office' }],
      ends: [{ when: 'done', to: 'fee' }],
    },
    {
      id: 'fee',
      text: 'Settle your fee with Faraj',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'fee', kind: 'choose', ref: 'fee', text: 'Agree a fee with _faraj_' }],
      talk: {
        _faraj_: [
          { id: 'back', by: '_faraj_', say: 'The League wrote back. My name stays! Now. A fair wage for one voyage. Two hundred.', replies: [
            { text: 'Two hundred is fair.', do: [{ choose: ['fee', 'wage'] }, { gold: 200 }, { stage: 'success' }] },
            { text: 'You kept your name on the roll. That\'s worth a share of next season, not a wage.', gate: { skill: 'Mercantile', at: 45 }, else: 'nope', to: 'share' },
          ] },
          { id: 'share', by: '_faraj_', say: 'A share. You\'re worse than the League. Fine. Fine! Here is what next season will owe you, paid now, so I never have to see you again.', replies: [
            { text: 'A pleasure.', do: [{ choose: ['fee', 'share'] }, { gold: 350 }, { stage: 'success' }] },
          ] },
          { id: 'nope', by: '_faraj_', say: 'A share? Of pepper I don\'t have a ship for? Two hundred. Take it or leave it in the sack.', replies: [
            { text: 'Two hundred, then.', do: [{ choose: ['fee', 'wage'] }, { gold: 200 }, { stage: 'success' }] },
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
