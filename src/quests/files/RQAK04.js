// Regional quests of the Alik'r Desert, 4 of 10: a raid turned back. Wadijehnu.
// The dervish elder Hamza swore at his son's grave that he would see a raiding party broken before he died. He is too
// old to ride. The quest's work is turning back a raiding party anywhere in the Bay (the act `raid-repelled`,
// src/worldEvents/raidingParties.js), then the elder's oath, which the player can lift from him or leave on him.

export default {
  slug: 'RQAK04',
  title: 'The Elder\'s Oath',
  switch: 'quests.alikr',
  note: 'Alik\'r region. Mechanic: turn back a raiding party (raid-repelled), then lift an old man\'s oath or let him keep it.',
  cast: {
    _home_: { place: 'building 119966282:5', name: 'The Dervish Elder\'s House' },
    _hamza_: { person: 'group Resident3 male local', at: '_home_', name: 'Hamza Wadi' },
  },
  pickup: { by: 'giver', who: '_hamza_' },
  rumours: [
    'Old Hamza Wadi swore at his son\'s grave that he would see raiders broken before he died. He cannot ride any more. The Dervish Elder\'s House.',
    'Raiders took Hamza\'s son at the spring market, ten years ago. Hamza has kept his sword oiled every day since.',
    'In the Alik\'r an oath sworn at a grave is not broken. It is finished, or it finishes you.',
  ],
  messages: {
    1001: [
      'A curved sword hangs over the door of _home_, its edge bright, its hilt worn smooth. An old dervish sits beneath',
      'it with a whetstone in his lap and nothing to sharpen.',
    ],
    1002: [
      'Hamza does not care where. Raiders are raiders. Turn back a raiding party, anywhere in the Bay, and his oath is',
      'kept.',
    ],
    1003: [
      'The raiders broke and ran. Hamza Wadi is waiting at _home_, standing, with his sword down from the wall.',
    ],
    1010: [
      'Hamza Wadi of Wadijehnu has hung his sword up for good, they say, and sleeps through the night.',
    ],
    1011: [
      'Hamza Wadi still sharpens a sword he cannot use.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the dervish elder',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_hamza_', text: 'Talk to _hamza_' }],
      talk: {
        _hamza_: [
          { id: 'hello', by: '_hamza_', say: 'I swore it at my son\'s grave. I would see raiders broken before I died. That was ten years ago, and now I cannot sit a horse. An oath does not care about my knees.', replies: [
            { text: 'Then I will break them for you.', to: 'yes' },
            { text: 'An oath can be carried by another, if the swearer names them.', gate: { skill: 'Etiquette', at: 35 }, to: 'carry', else: 'yes' },
            { text: 'Let it go, old man.' },
          ] },
          { id: 'carry', by: '_hamza_', say: 'You know the old law. Then I name you. Carry my oath. It is heavy; it has been on me ten years.', replies: [
            { text: 'I will carry it.', to: 'yes' },
          ] },
          { id: 'yes', by: '_hamza_', say: 'Any raiders, anywhere. They are all the same raiders. Break one party, and come and tell me.', replies: [
            { text: 'One party, broken.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'raid' }],
    },
    {
      id: 'raid',
      text: 'Turn back a raiding party',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'raid', kind: 'act', ref: 'raid-repelled', n: 1, text: 'Turn back a raiding party, anywhere in the Bay' }],
      ends: [{ when: 'done', to: 'oath' }],
    },
    {
      id: 'oath',
      text: 'Tell Hamza his oath is kept',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'oath', kind: 'choose', ref: 'oath', text: 'Tell _hamza_ the raiders broke' }],
      talk: {
        _hamza_: [
          { id: 'back', by: '_hamza_', say: 'They broke? They ran? Then it is done. Then I can put this down. Can I? Tell me I can put it down.', replies: [
            { text: 'Put it down, Hamza. Your son would want you to.', do: [{ choose: ['oath', 'lifted'] }], to: 'down' },
            { text: 'It is done. But keep the sword sharp. There are always more.', do: [{ choose: ['oath', 'kept'] }], to: 'sharp' },
          ] },
          { id: 'down', by: '_hamza_', say: 'Down. Yes. Ten years. Here, this was the price on the raiders\' heads; it was always meant for whoever finished it.', replies: [
            { text: 'Rest, elder.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'sharp', by: '_hamza_', say: 'More. Yes. There are always more. Very well; I will keep it oiled for the next one who needs it. Take this.', replies: [
            { text: 'Rest, elder.', do: [{ gold: 250 }, { stage: 'success' }] },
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
