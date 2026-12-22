// Regional quests of Dwynnen, 8 of 10: water for a burial. Charenmarket.
// Elinor Pask's father wanted to be buried washed in Arkay's water, and the burial is set. Charenmarket's priest is
// away, so the water has to come from a temple in another town. The quest's work is a round trip against a deadline
// clock (`_burial_`, needs ONLINE_DEADLINES): fetch the water from a remote priest and bring it back in time.

export default {
  slug: 'RQDW08',
  title: 'Arkay\'s Water',
  switch: 'quests.dwynnen',
  note: 'Dwynnen region. Mechanic: a timed round trip to a temple in another town and back (deadline clock); late is a failure.',
  cast: {
    _home_: { place: 'building 120616748:12', name: 'The Pask House' },
    _elinor_: { person: 'group Resident4 female local', at: '_home_', name: 'Elinor Pask' },
    _temple_: { place: 'remote temple' },
    _priest_: { person: 'group Cleric male remote', at: '_temple_', name: 'Brother Hewin' },
    _water_: { item: 'Pure_water' },
    _burial_: { clock: '2.00:00 0' },
  },
  pickup: { by: 'giver', who: '_elinor_' },
  rumours: [
    'Old Martin Pask died on Tirdas, and his daughter can\'t bury him the way he wanted. Something about holy water. Ask at the Pask House.',
    'Our priest went off to Wayrest for a council and took the key to the font with him. Elinor Pask is beside herself.',
    'Martin Pask was a stubborn man alive, and he\'s a stubborn man dead. Washed in Arkay\'s water or not at all, he said.',
  ],
  messages: {
    1001: [
      'The shutters of _home_ are closed and a candle burns on the table. The woman who opens the door is still in her',
      'apron, flour on her hands.',
    ],
    1002: [
      'Brother Hewin of Arkay keeps a font of blessed water at _temple_ in __temple_. The burial is in two days. Go',
      'there and come back before then.',
    ],
    1003: [
      'The little flask is cold, and the water in it doesn\'t slosh the way water should. Elinor Pask is waiting',
      'at _home_. The burial is soon.',
    ],
    1004: [
      'The burial has come and gone. They buried Martin Pask without Arkay\'s water. Elinor Pask is at _home_.',
    ],
    1010: [
      'Martin Pask was buried in Charenmarket washed in Arkay\'s water, the way he wanted.',
    ],
    1011: [
      'Elinor Pask keeps a flask of holy water on her father\'s grave.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out Elinor Pask',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_elinor_', text: 'Talk to _elinor_' }],
      talk: {
        _elinor_: [
          { id: 'hello', by: '_elinor_', say: 'My father died on Tirdas. All his life he said the same thing: wash me in Arkay\'s water when I go. And our priest is in Wayrest with the font key.', replies: [
            { text: 'Is there water anywhere else?', to: 'where' },
            { text: 'Any temple of Arkay can bless water. It doesn\'t have to be yours.', gate: { skill: 'Etiquette', at: 25 }, to: 'any', else: 'where' },
            { text: 'Use well water. He won\'t know.' },
          ] },
          { id: 'any', by: '_elinor_', say: 'That\'s what the sexton said. There\'s a priest of Arkay in another town who\'d give it. But I can\'t leave Father alone, and the burial\'s in two days.', replies: [
            { text: 'I\'ll go.', to: 'where' },
          ] },
          { id: 'where', by: '_elinor_', say: 'Brother Hewin will give it if you say it\'s for a burial. Two days. Please. I can\'t put Father in the ground any other way.', replies: [
            { text: 'Two days. I\'ll be back.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'I can\'t get there and back that fast.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'fetch' }],
    },
    {
      id: 'fetch',
      text: 'Fetch blessed water from Brother Hewin',
      tasks: [
        { do: ['reveal _temple_', 'start timer _burial_', 'say 1002'] },
        // The clock's own task, which it sets when it runs out.
        { head: '_burial_ task:', do: [] },
      ],
      objectives: [{ id: 'ask', kind: 'choose', ref: 'water', text: 'Ask _priest_ at _temple_ in __temple_ for Arkay\'s water' }],
      talk: {
        _priest_: [
          { id: 'hello', by: '_priest_', say: 'Arkay keep you. You\'ve the look of someone in a hurry. What do you need?', replies: [
            { text: 'Blessed water, for a burial in Charenmarket. Martin Pask.', to: 'give' },
          ] },
          { id: 'give', by: '_priest_', say: 'Martin Pask. He sold me a bad horse once. Well, Arkay forgives, so I suppose I must. Here. Keep it out of the sun, and go quickly.', replies: [
            { text: 'Thank you, Brother.', do: [{ give: '_water_' }, { choose: ['water', 'got'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice water is got', to: 'back' }, { when: 'task _burial_', to: 'late' }],
    },
    {
      id: 'back',
      text: 'Bring the water back before the burial',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'home', kind: 'choose', ref: 'washed', text: 'Give the water to _elinor_ at _home_ before the burial' }],
      talk: {
        _elinor_: [
          { id: 'back', by: '_elinor_', say: 'You came back. Is that it? Give it here. The sexton is digging already.', replies: [
            { text: 'Here. Brother Hewin blessed it himself.', do: [{ take: '_water_' }, { choose: ['washed', 'yes'] }], to: 'thanks' },
          ] },
          { id: 'thanks', by: '_elinor_', say: 'Thank you. He was a hard man, my father, but he\'ll go the way he wanted. This was for the burial feast. Take it. I couldn\'t eat a bite anyway.', replies: [
            { text: 'I\'m sorry about your father.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
        ],
      },
      ends: [{ when: 'task _burial_', to: 'late' }],
    },
    {
      id: 'late',
      text: 'The burial is over',
      tasks: [{ do: ['stop timer _burial_', 'say 1004'] }],
      objectives: [{ id: 'late', kind: 'talk', ref: '_elinor_', text: 'Go back to _elinor_' }],
      talk: {
        _elinor_: [
          { id: 'late', by: '_elinor_', say: 'We couldn\'t wait any longer. He\'s in the ground. You tried, and that\'s more than most would have done.', replies: [
            { text: 'I\'m sorry I was late.', do: [{ stage: 'failure' }] },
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
