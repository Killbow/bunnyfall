// Regional quests of the Ilessan Hills, 1 of 10: fish for a shepherd's wife. Longwych Commons.
// Wynn Callow has kept sheep on the commons all her life. The healer says her heart wants fish, not mutton, and her
// sons think fish is for herons. The quest's work is fishing (the act `fish-caught`, src/professions/fishHost.js), which
// a new character can do anywhere there is water, then whether to show one of her sons how.

export default {
  slug: 'RQIH01',
  title: 'Healer\'s Orders',
  switch: 'quests.ilessan',
  note: 'Ilessan Hills. Mechanic: fishing (fish-caught) for an old woman put off mutton, then teach her son to fish or not.',
  cast: {
    _home_: { place: 'building 16833553:65538', name: 'The Callow Farmhouse' },
    _wynn_: { person: 'group Resident2 female local', at: '_home_', name: 'Wynn Callow' },
  },
  pickup: { by: 'giver', who: '_wynn_' },
  rumours: [
    'The healer told old Wynn Callow no more mutton. In a house of shepherds. Her sons laughed so hard one of them fell off the bench. The Callow Farmhouse.',
    'Wynn Callow will pay anyone who brings her fish. Her boys won\'t go near the stream. They say it\'s beneath a shepherd.',
    'Nobody on the commons eats fish. Nobody on the commons lives past seventy, either. Draw your own conclusions.',
  ],
  messages: {
    1001: [
      'A pot of mutton stew bubbles over the fire in _home_, and a small, sharp-eyed old woman is glaring at it',
      'from across the room.',
    ],
    1002: [
      'Wynn wants four fish. Any stream, pond or shore will do. Catch them and bring them back to her.',
    ],
    1003: [
      'You have four good fish wrapped in wet grass. Wynn Callow is waiting at _home_, with her sons.',
    ],
    1010: [
      'Wynn Callow of Longwych Commons eats fish on market days now, and says she feels twenty years younger.',
    ],
    1011: [
      'Wynn Callow is still eating mutton stew, and still glaring at it.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the shepherd\'s wife of Longwych Commons',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_wynn_', text: 'Talk to _wynn_' }],
      talk: {
        _wynn_: [
          { id: 'hello', by: '_wynn_', say: 'Sixty years of mutton and now the healer says it\'s bad for my heart. Fish, she says. Fish! My boys think I\'ve gone soft in the head.', replies: [
            { text: 'Why don\'t they catch you some?', to: 'boys' },
            { text: 'She\'s right. Fish is lighter on the heart than fat mutton.', gate: { skill: 'Medical', at: 25 }, to: 'right', else: 'boys' },
            { text: 'Mutton sounds fine to me.' },
          ] },
          { id: 'right', by: '_wynn_', say: 'There, you see? Two of you saying it now. I\'ll tell the boys a stranger agreed with the healer. They\'ll hate that.', replies: [
            { text: 'So who catches the fish?', to: 'boys' },
          ] },
          { id: 'boys', by: '_wynn_', say: 'They won\'t. Shepherds don\'t fish, they say, like it\'s written somewhere. Bring me four fish and I\'ll pay you. And I\'ll eat them in front of the boys, slowly.', replies: [
            { text: 'Four fish. I\'ll be back.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not today.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'fish' }],
    },
    {
      id: 'fish',
      text: 'Catch four fish for Wynn',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'fish', kind: 'act', ref: 'fish-caught', n: 4, text: 'Catch four fish, anywhere there is water' }],
      ends: [{ when: 'done', to: 'supper' }],
    },
    {
      id: 'supper',
      text: 'Bring the fish to _wynn_',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'supper', kind: 'choose', ref: 'lesson', text: 'Give _wynn_ her fish' }],
      talk: {
        _wynn_: [
          { id: 'back', by: '_wynn_', say: 'Four! Look at them, boys. Proper fish. Now, here\'s the trouble. I can\'t pay a stranger every week. Somebody in this house is going to have to learn.', replies: [
            { text: 'Take the youngest down to the stream and show him how.', do: [{ choose: ['lesson', 'taught'] }], to: 'taught' },
            { text: 'Leave the fish, take the pay, and let her sort the boys out.', do: [{ choose: ['lesson', 'left'] }], to: 'left' },
          ] },
          { id: 'taught', by: '_wynn_', say: 'He came back soaked to the knees with one tiny fish, grinning like he\'d caught a whale. He\'ll go again tomorrow, mark me. Here, and thank you.', replies: [
            { text: 'Tell him to keep his line wet.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
          { id: 'left', by: '_wynn_', say: 'Fair enough. You\'re not their mother. I am, and I\'ll have one of them at that stream by Loredas or know why. Here\'s your pay.', replies: [
            { text: 'Good luck with them.', do: [{ gold: 175 }, { stage: 'success' }] },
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
