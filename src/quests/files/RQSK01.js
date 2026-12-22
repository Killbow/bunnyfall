// Regional quests of Satakalaam, 1 of 10: the serpent in the Bay. Satakalaam.
// The fishing boats of Satakalaam stay on the sand while the Old Coil hunts the Iliac Bay. Zaynab Ahrim keeps the old
// faith of Satakal and feeds half her street from the boats. The quest's work is the sea serpent world event (the act
// `serpent-slain`, src/net/serpentClaims.js, said once a kill is recorded for the player), then what to tell her.

export default {
  slug: 'RQSK01',
  title: 'The Old Coil',
  switch: 'quests.satakalaam',
  note: 'Satakalaam region. Mechanic: join the fleet against the sea serpent (serpent-slain), then beast or god\'s skin.',
  cast: {
    _home_: { place: 'building 94674679:262403', name: 'The House of the Old Faith' },
    _zaynab_: { person: 'group Cleric female local', at: '_home_', name: 'Zaynab Ahrim' },
  },
  pickup: { by: 'giver', who: '_zaynab_' },
  rumours: [
    'Haven\'t you seen the boats pulled up on the beach? Nobody fishes while the Old Coil is in the Bay. Zaynab Ahrim, at the House of the Old Faith, wants it dead.',
    'My cousin saw the serpent from the sea wall. Longer than three ships end to end, he says. He drinks, though.',
    'The old folk say the serpent is a scrap of Satakal\'s skin that never died. Ask Zaynab Ahrim. She keeps the old faith.',
  ],
  messages: {
    1001: [
      'A snake skin as long as a man hangs over the door of _home_. Inside, a woman is counting dried fish into baskets,',
      'and there aren\'t many left to count.',
    ],
    1002: [
      'The Old Coil surfaces somewhere in the Iliac Bay every few days. Watch for the signs at sea, get aboard a ship,',
      'and fight it with whoever else turns up. One crew won\'t be enough.',
    ],
    1003: [
      'The Old Coil is dead. Zaynab Ahrim will want to hear it from you, at _home_.',
    ],
    1010: [
      'The fishing boats of Satakalaam are back on the water.',
    ],
    1011: [
      'The boats of Satakalaam are still pulled up on the sand.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the keeper of the old faith in Satakalaam',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_zaynab_', text: 'Talk to _zaynab_' }],
      talk: {
        _zaynab_: [
          { id: 'hello', by: '_zaynab_', say: 'Did you see the boats on the beach? Nobody\'s going out. There\'s a serpent in the Bay. The sailors call it the Old Coil.', replies: [
            { text: 'What do you need from me?', to: 'ask' },
            { text: 'Satakal sheds his skin and a new world starts. Is that what people think this is?', gate: { skill: 'Mysticism', at: 30 }, to: 'skin', else: 'ask' },
            { text: 'Sea monsters aren\'t my business.' },
          ] },
          { id: 'skin', by: '_zaynab_', say: 'The old folk do. A bit of the last skin, still hungry. I don\'t much care what it is. I care that this whole street lives on fish.', replies: [
            { text: 'Then let\'s get rid of it.', to: 'ask' },
          ] },
          { id: 'ask', by: '_zaynab_', say: 'It comes up every few days, and one ship can\'t kill it. When it rises, get on a ship and help. Then come back and tell me it\'s dead.', replies: [
            { text: 'I\'ll be there when it rises.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Maybe another time.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'hunt' }],
    },
    {
      id: 'hunt',
      text: 'Help kill the Old Coil',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'coil', kind: 'act', ref: 'serpent-slain', n: 1, text: 'Help kill the Old Coil when it rises in the Bay (it takes more than one ship)' }],
      ends: [{ when: 'done', to: 'back' }],
    },
    {
      id: 'back',
      text: 'Tell Zaynab Ahrim the serpent is dead',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'word', kind: 'choose', ref: 'word', text: 'Tell _zaynab_ the Old Coil is dead' }],
      talk: {
        _zaynab_: [
          { id: 'back', by: '_zaynab_', say: 'The boys on the quay say the water went red for a mile. Is it true? Is it really dead?', replies: [
            { text: 'It\'s dead. It was a big snake, and it bled like one.', do: [{ choose: ['word', 'beast'] }], to: 'beast' },
            { text: 'It shed its skin as it died. Make of that what you like.', do: [{ choose: ['word', 'skin'] }], to: 'skin' },
          ] },
          { id: 'beast', by: '_zaynab_', say: 'Good. A snake I can explain to the children. The street put this together for whoever did it. Take it.', replies: [
            { text: 'Get those boats out.', do: [{ gold: 400 }, { stage: 'success' }] },
          ] },
          { id: 'skin', by: '_zaynab_', say: 'Then the old folk will have a new story by the fire. Fine by me, as long as the boats go out. The street put this together for you.', replies: [
            { text: 'Get those boats out.', do: [{ gold: 400 }, { stage: 'success' }] },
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
