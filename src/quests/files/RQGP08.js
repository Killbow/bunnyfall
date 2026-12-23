// Regional quests of Glenpoint, 8 of 10: a night against the spriggans. Oxley.
// Morvan Le Goff cut peat from the old bog on Oxley moor, the part his grandfather told him to leave alone. Since
// then something comes for his cottage every night. The quest's work is holding out through a timed night (survive +
// clock) while spriggans come in waves, then advising him on the bog.

export default {
  slug: 'RQGP08',
  title: 'The Old Bog',
  switch: 'quests.glenpoint',
  note: 'Glenpoint region. Mechanic: hold a peat-cutter\'s cottage through the night (survive + clock) against spriggans, then the bog.',
  cast: {
    _home_: { place: 'building 264361288:257', name: 'The Peat-Cutter\'s House' },
    _morvan_: { person: 'group Resident1 male local', at: '_home_', name: 'Morvan Le Goff' },
    _night_: { clock: '03:00 0' },
    _spriggan_: { foe: 'is 1 Spriggan' },
  },
  pickup: { by: 'giver', who: '_morvan_' },
  rumours: [
    'Morvan Le Goff cut peat where his grandfather said never to cut. Now his walls are scratched up every morning. The Peat-Cutter\'s House, if you want a look.',
    'Something walks on Oxley moor at night. It sounds like branches rubbing together.',
    'The Le Goff cottage has a new door, and the old one had claw marks all over it.',
  ],
  messages: {
    1001: [
      'Three axes lean by the door of _home_, and the door itself is new wood, nailed over old. The man at the table',
      'hasn\'t slept. Peat smoke hangs low under the roof.',
    ],
    1002: [
      'Out on the moor the heather starts to rustle, though there\'s no wind. Then something scrapes along the wall.',
      'Hold out until first light.',
    ],
    1003: [
      'Grey light comes up over the moor and the scraping stops. The last of them backs away into the heather and is',
      'gone. Morvan Le Goff is waiting inside _home_.',
    ],
    1010: [
      'The Le Goff cottage on Oxley moor has had a quiet night for the first time in a month.',
    ],
    1011: [
      'Something still scratches at the Le Goff cottage on Oxley moor every night.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the peat-cutter of Oxley',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_morvan_', text: 'Talk to _morvan_' }],
      talk: {
        _morvan_: [
          { id: 'hello', by: '_morvan_', say: 'You\'ve heard, then. Grandfather always said leave the old bog be. The peat there is the best on the moor, though, and I had a bad winter. Now they come every night.', replies: [
            { text: 'Who comes?', to: 'who' },
            { text: 'Spriggans. If they talk, I can try talking back.', gate: { skill: 'Spriggan', at: 20 }, to: 'talk', else: 'who' },
            { text: 'Sounds like your problem.' },
          ] },
          { id: 'talk', by: '_morvan_', say: 'You speak their tongue? Then you\'ll hear what they say tonight. All I hear is creaking. Maybe you\'ll understand what they want.', replies: [
            { text: 'Let me stay the night.', to: 'who' },
          ] },
          { id: 'who', by: '_morvan_', say: 'Things like walking trees, all knots and sticks. They scrape at the walls till dawn. Stay with me one night. If they can be beaten back once, maybe they\'ll learn.', replies: [
            { text: 'I\'ll stay the night.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not tonight.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'night' }],
    },
    {
      id: 'night',
      text: 'Hold out until first light',
      tasks: [{ do: ['say 1002', 'create foe _spriggan_ every 30 minutes 5 times with 100% success'] }],
      objectives: [{ id: 'hold', kind: 'survive', ref: '_night_', text: 'Keep the spriggans off until first light' }],
      ends: [{ when: 'done', to: 'dawn' }],
    },
    {
      id: 'dawn',
      text: 'Advise _morvan_ about the old bog',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'bog', kind: 'choose', ref: 'bog', text: 'Tell _morvan_ what to do about the old bog' }],
      talk: {
        _morvan_: [
          { id: 'back', by: '_morvan_', say: 'Gone. They\'re gone. But they\'ll be back, won\'t they? Unless I do something. What do I do?', replies: [
            { text: 'Leave the old bog alone, like your grandfather said. Cut somewhere else.', do: [{ choose: ['bog', 'leave'] }], to: 'leave' },
            { text: 'Fill in the cuts you made and plant heather over them. Give it back.', gate: { skill: 'Spriggan', at: 30 }, do: [{ choose: ['bog', 'mend'] }], to: 'mend', else: 'leave' },
          ] },
          { id: 'leave', by: '_morvan_', say: 'The worse peat, then. Smokier. Well, smoke never scratched my door. You\'re right. Here, take this. And thank you for the night.', replies: [
            { text: 'Sleep well, Morvan.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'mend', by: '_morvan_', say: 'That\'s what they were saying? Put it back? I can do that. A week of digging, but I can do that. Here, take this, and thank you. Truly.', replies: [
            { text: 'Sleep well, Morvan.', do: [{ gold: 250 }, { stage: 'success' }] },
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
