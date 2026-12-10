// Regional quests of the Wayrest region, 2 of 10: a reforge. Aldbeth.
// Gerold Brisk was a smith until his hands shook; his son wants to carry the family blade to the Knights of the Rose,
// but the old smith says a blade must be made new before it goes into new hands. The quest's work is reforging a piece
// (the act `piece-reforged`, src/items/reforge.js), then the old smith's verdict on why it was done.

export default {
  slug: 'RQWR02',
  title: 'New Hands',
  switch: 'quests.wayrest',
  note: 'Wayrest region. Mechanic: reforge a piece of gear (piece-reforged), then an old smith\'s blessing for his son.',
  cast: {
    _home_: { place: 'building 355689131:1', name: 'The Old Smithy' },
    _gerold_: { person: 'group Smith male local', at: '_home_', name: 'Gerold Brisk' },
  },
  pickup: { by: 'giver', who: '_gerold_' },
  rumours: [
    'Gerold Brisk\'s boy is going for a squire with the Knights of the Rose. The old smith says the boy\'s blade must be made new first, and his own hands will not do it.',
    'The Old Smithy in Aldbeth has been cold for three winters. Gerold Brisk still sweeps it every morning.',
    'There is an old Breton custom: a blade is remade when it changes hands, so it does not remember the last owner\'s mistakes.',
  ],
  messages: {
    1001: [
      'The forge in _home_ is cold, swept clean, its tools hung in their places. An old man sits by it with his hands',
      'tucked under his arms to keep them still.',
    ],
    1002: [
      'Gerold does not care whose forge or which piece. The custom wants a stranger to make something new out of',
      'something old. Reforge a piece of gear, anywhere.',
    ],
    1003: [
      'You have made an old thing new. Gerold Brisk wants to hear how it went, at _home_.',
    ],
    1010: [
      'Gerold Brisk\'s son has gone to Wayrest to squire for the Knights of the Rose, and the Old Smithy in Aldbeth is lit again for the day he left.',
    ],
    1011: [
      'The Old Smithy in Aldbeth is cold.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the old smith of Aldbeth',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_gerold_', text: 'Talk to _gerold_' }],
      talk: {
        _gerold_: [
          { id: 'hello', by: '_gerold_', say: 'My boy goes to the Knights of the Rose this spring. A blade that changes hands must be made new, or it remembers. I cannot make it new. Look at these hands.', replies: [
            { text: 'I will do it.', to: 'yes' },
            { text: 'Remembers what?', gate: { skill: 'Mysticism', at: 25 }, to: 'memory', else: 'yes' },
            { text: 'Superstition.' },
          ] },
          { id: 'memory', by: '_gerold_', say: 'Every man it ever failed. I carried that blade at the Wrothgarian pass. It remembers that. The boy does not need to.', replies: [
            { text: 'Then it will forget.', to: 'yes' },
          ] },
          { id: 'yes', by: '_gerold_', say: 'The custom is a stranger\'s hand. It does not need to be this blade; the custom says the hand must have made something old new, that is all. Do it, and tell me.', replies: [
            { text: 'Something old, made new.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'forge' }],
    },
    {
      id: 'forge',
      text: 'Make something old new',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'reforge', kind: 'act', ref: 'piece-reforged', n: 1, text: 'Reforge a piece of gear' }],
      ends: [{ when: 'done', to: 'verdict' }],
    },
    {
      id: 'verdict',
      text: 'Tell _gerold_ the deed is done',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'verdict', kind: 'choose', ref: 'why', text: 'Tell _gerold_ why you did it' }],
      talk: {
        _gerold_: [
          { id: 'back', by: '_gerold_', say: 'It is done? Then the custom is kept. One more thing. Why did you do it? The custom asks that too.', replies: [
            { text: 'So your son carries his own mistakes, not yours.', do: [{ choose: ['why', 'son'] }], to: 'son' },
            { text: 'Because you asked, and you could not.', do: [{ choose: ['why', 'you'] }], to: 'you' },
          ] },
          { id: 'son', by: '_gerold_', say: 'His own mistakes. Yes. That is the right answer; I did not know it until you said it. Here. I was keeping it for a new anvil I will never need.', replies: [
            { text: 'Light the forge for him.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'you', by: '_gerold_', say: 'Because I asked. That is a kindness, not a custom. It will do. It will do. Here, take this.', replies: [
            { text: 'Light the forge for him.', do: [{ gold: 250 }, { stage: 'success' }] },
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
