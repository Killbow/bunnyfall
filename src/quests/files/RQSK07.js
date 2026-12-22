// Regional quests of Satakalaam, 7 of 10: a stone for the hilt. Pireg.
// In Pireg a young man may not ask for a bride until his sword carries a stone he set himself. Karim Ouda has been
// told by the jeweller that his hands are too clumsy for it, and he has gone off to sulk. His aunt Samira wants a stranger to
// show him it can be done. The quest's work is socketing a gem (the act `gem-socketed`, src/items/reforge.js), then
// what to tell the nephew.

export default {
  slug: 'RQSK07',
  title: 'A Stone for the Hilt',
  switch: 'quests.satakalaam',
  note: 'Satakalaam region. Mechanic: socket a gem (gem-socketed) to show a shy suitor how, then encourage him.',
  cast: {
    _home_: { place: 'building 96771859:3', name: 'The Ouda House' },
    _samira_: { person: 'group Resident2 female local', at: '_home_', name: 'Samira Ouda' },
    _kh_: { place: 'local house2' },
    _karim_: { person: 'group Resident1 male local', at: '_kh_', name: 'Karim Ouda' },
  },
  pickup: { by: 'giver', who: '_samira_' },
  rumours: [
    'Karim Ouda wants to marry the baker\'s girl, but his sword\'s still bare. In Pireg that means he can\'t ask. His aunt Samira is beside herself. The Ouda House, if you know anything about gems.',
    'The jeweller told Karim Ouda he had hands like hooves. The boy hasn\'t touched a stone since.',
  ],
  messages: {
    1001: [
      'Embroidered cushions are piled along the walls of _home_. A woman sits sewing by the window, and she keeps',
      'stabbing herself with the needle.',
    ],
    1002: [
      'Set a gem into a piece of your own gear, so you can tell Karim how it\'s done.',
    ],
    1003: [
      'The stone is set. Karim Ouda is sulking at his cousin\'s house, _kh_.',
    ],
    1010: [
      'There\'s a wedding coming in Pireg. The groom set the stone in his own hilt.',
    ],
    1011: [
      'Karim Ouda\'s sword is still bare.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to Samira Ouda of Pireg',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_samira_', text: 'Talk to _samira_' }],
      talk: {
        _samira_: [
          { id: 'hello', by: '_samira_', say: 'My nephew Karim has been sulking at his cousin\'s for three days. Here, a suitor sets a stone in his own sword before he asks. The jeweller told him he\'s too clumsy, and he believed it.', replies: [
            { text: 'What do you want me to do?', to: 'ask' },
            { text: 'The jeweller would rather sell him a finished hilt, I expect.', gate: { skill: 'Mercantile', at: 30 }, to: 'sell', else: 'ask' },
            { text: 'Not my family\'s business.' },
          ] },
          { id: 'sell', by: '_samira_', say: 'For forty gold, yes. That old crook. But it has to be set by his own hand, or it doesn\'t count.', replies: [
            { text: 'Then he\'ll learn.', to: 'ask' },
          ] },
          { id: 'ask', by: '_samira_', say: 'Set a stone in something of your own. Then go and find him at his cousin\'s and tell him how you did it. He won\'t listen to me. He might listen to a stranger with a sword.', replies: [
            { text: 'I\'ll set one and come back.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'set' }],
    },
    {
      id: 'set',
      text: 'Set a gem in your own gear',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'gem', kind: 'act', ref: 'gem-socketed', n: 1, text: 'Socket a gem into a piece of your gear' }],
      ends: [{ when: 'done', to: 'teach' }],
    },
    {
      id: 'teach',
      text: 'Show Karim it can be done',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'teach', kind: 'choose', ref: 'nerve', text: 'Talk to _karim_ at _kh_' }],
      talk: {
        _karim_: [
          { id: 'hello', by: '_karim_', say: 'Auntie sent you? She says you set a stone yourself. Did it go right the first time? Tell me honestly.', replies: [
            { text: 'No. I nearly dropped it twice. It still went in.', do: [{ choose: ['nerve', 'honest'] }], to: 'honest' },
            { text: 'First time. There\'s nothing to it.', do: [{ choose: ['nerve', 'easy'] }], to: 'easy' },
          ] },
          { id: 'honest', by: '_karim_', say: 'Twice? And it still went in? Then maybe the jeweller\'s wrong about me. Will you watch while I try?', replies: [
            { text: 'Steady hands. Go slowly.', to: 'done' },
          ] },
          { id: 'easy', by: '_karim_', say: 'Nothing to it for you, maybe. All right. All right. I\'ll try. Don\'t watch me, it makes it worse.', replies: [
            { text: 'Go slowly.', to: 'done' },
          ] },
          { id: 'done', by: '_karim_', say: 'It\'s in. It\'s crooked, but it\'s in! I\'m going to the bakery. Here, Auntie gave me this for you. She said to give you all of it if it worked.', replies: [
            { text: 'Good luck.', do: [{ gold: 220 }, { stage: 'success' }] },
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
