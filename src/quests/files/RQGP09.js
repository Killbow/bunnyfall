// Regional quests of Glenpoint, 9 of 10: a petition door to door. Reyfort.
// The lord's steward wants to fence off the river meadow that Reyfort has grazed in common for as long as anyone can
// remember. Annaig Le Meur is getting up a petition, and three neighbours still haven't put their mark on it. The
// quest's work is visiting each in turn; each one gives way to something different, and one of them can be bought
// with a promise that Annaig won't like.

export default {
  slug: 'RQGP09',
  title: 'Marks on the Petition',
  switch: 'quests.glenpoint',
  note: 'Glenpoint region. Mechanic: a petition carried door to door; three neighbours, each won over differently.',
  cast: {
    _home_: { place: 'building 72439938:4', name: 'The Grazier\'s Widow\'s House' },
    _annaig_: { person: 'group Resident2 female local', at: '_home_', name: 'Annaig Le Meur' },
    _h1_: { place: 'local house2' },
    _alan_: { person: 'group Resident1 male local', at: '_h1_', name: 'Alan Rivoal' },
    _h2_: { place: 'local house3' },
    _mathurin_: { person: 'group Shopkeeper male local', at: '_h2_', name: 'Mathurin Kerhoas' },
    _h3_: { place: 'local house4' },
    _jakez_: { person: 'group Resident3 male local', at: '_h3_', name: 'Jakez Pennec' },
  },
  pickup: { by: 'giver', who: '_annaig_' },
  rumours: [
    'The steward wants a fence round the river meadow. Annaig Le Meur says over her dead body, and she\'s got a petition to prove it. The Grazier\'s Widow\'s House.',
    'Every cow in Reyfort has grazed the river meadow since before the town had walls. Now somebody wants rent for it.',
    'Annaig Le Meur has nearly every mark in town on her petition. Nearly.',
  ],
  messages: {
    1001: [
      'A long sheet of paper covers the table in _home_, crowded with names and marks. A grey-haired woman is counting',
      'them with one finger, for what looks like the tenth time.',
    ],
    1002: [
      'Annaig hands you the petition. First on her list is Alan Rivoal, a shepherd who thinks petitions are a waste of',
      'ink. He lives at _h1_.',
    ],
    1003: [
      'Next is Mathurin Kerhoas, who sells wool and has been seen drinking with the steward. He lives at _h2_.',
    ],
    1004: [
      'Last is old Jakez Pennec, who soldiered for the lord\'s father and won\'t say a word against the family. He lives',
      'at _h3_.',
    ],
    1005: [
      'All three marks are on the petition. Annaig Le Meur is waiting for it at _home_.',
    ],
    1010: [
      'The petition from Reyfort has gone to the lord with every mark in town on it. The fence posts on the river',
      'meadow haven\'t gone in yet.',
    ],
    1011: [
      'The steward\'s fence posts are going in along the river meadow at Reyfort.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to Annaig Le Meur',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_annaig_', text: 'Talk to _annaig_' }],
      talk: {
        _annaig_: [
          { id: 'hello', by: '_annaig_', say: 'My husband grazed his cows on that meadow, and his father before him. Now the steward wants a fence and a rent. I\'ve got every mark in Reyfort but three.', replies: [
            { text: 'Whose marks are missing?', to: 'who' },
            { text: 'A petition only matters if the lord reads it. Has he been told?', gate: { skill: 'Etiquette', at: 30 }, to: 'lord', else: 'who' },
            { text: 'Fences go up. That\'s life.' },
          ] },
          { id: 'lord', by: '_annaig_', say: 'The lord hasn\'t been told anything. That\'s the point. The steward does it in his name and hopes he never asks. A full petition goes over the steward\'s head.', replies: [
            { text: 'Who\'s missing?', to: 'who' },
          ] },
          { id: 'who', by: '_annaig_', say: 'A stubborn shepherd, a wool merchant, and an old soldier. They\'re tired of me knocking. Maybe they\'ll open the door to a stranger.', replies: [
            { text: 'I\'ll get their marks.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not today.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'alan' }],
    },
    {
      id: 'alan',
      text: 'Get the shepherd\'s mark',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'alan', kind: 'choose', ref: 'alan', text: 'Ask _alan_ at _h1_ for his mark' }],
      talk: {
        _alan_: [
          { id: 'hello', by: '_alan_', say: 'Annaig sent you with her paper? I\'ve told her. Paper never stopped a fence. The steward will put it up and that\'s that.', replies: [
            { text: 'Your sheep graze that meadow too. What happens to them?', to: 'sheep' },
            { text: 'The steward\'s cousin has already bought the fence posts. Someone\'s getting rich off this.', gate: { skill: 'Streetwise', at: 30 }, to: 'posts', else: 'sheep' },
          ] },
          { id: 'posts', by: '_alan_', say: 'His cousin? That weasel? Give it here. I\'ll put my mark on it twice if it\'ll stop him.', replies: [
            { text: 'Once is enough.', do: [{ choose: ['alan', 'signed'] }] },
          ] },
          { id: 'sheep', by: '_alan_', say: 'They go up on the moor and get thin. Fine. Fine! It won\'t work, mind. But give it here.', replies: [
            { text: 'Thank you.', do: [{ choose: ['alan', 'signed'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice alan set', to: 'mathurin' }],
    },
    {
      id: 'mathurin',
      text: 'Get the wool merchant\'s mark',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'mathurin', kind: 'choose', ref: 'deal', text: 'Ask _mathurin_ at _h2_ for his mark' }],
      talk: {
        _mathurin_: [
          { id: 'hello', by: '_mathurin_', say: 'I buy wool from whoever has sheep. Fence or no fence, makes no odds to me. Why should I make an enemy of the steward?', replies: [
            { text: 'Fewer sheep on the meadow means less wool for you to buy. The fence costs you money.', gate: { skill: 'Mercantile', at: 35 }, to: 'sums', else: 'price' },
            { text: 'What would it take?', to: 'price' },
          ] },
          { id: 'sums', by: '_mathurin_', say: 'Hm. I hadn\'t looked at it like that. You\'re right, curse you. Give me the pen.', replies: [
            { text: 'Thank you.', do: [{ choose: ['deal', 'sums'] }] },
          ] },
          { id: 'price', by: '_mathurin_', say: 'First pick of the spring shearing. Every year. Tell Annaig that\'s my price, and I\'ll sign.', replies: [
            { text: 'Agreed. Sign.', do: [{ choose: ['deal', 'promised'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice deal set', to: 'jakez' }],
    },
    {
      id: 'jakez',
      text: 'Get the old soldier\'s mark',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'jakez', kind: 'choose', ref: 'jakez', text: 'Ask _jakez_ at _h3_ for his mark' }],
      talk: {
        _jakez_: [
          { id: 'hello', by: '_jakez_', say: 'I carried a spear for the old lord for twenty years. I won\'t put my name to anything against his house. Annaig knows that.', replies: [
            { text: 'It isn\'t against his house. It\'s against the steward. The lord doesn\'t even know.', to: 'steward' },
          ] },
          { id: 'steward', by: '_jakez_', say: 'Doesn\'t know? Then he should. The old lord would never have fenced that meadow. He used to water his horse there. All right. Give it here. Big letters, so he can read it.', replies: [
            { text: 'Thank you, Jakez.', do: [{ choose: ['jakez', 'signed'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice jakez set', to: 'back' }],
    },
    {
      id: 'back',
      text: 'Bring the petition back to Annaig Le Meur',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'back', kind: 'choose', ref: 'back', text: 'Give the petition to _annaig_' }],
      talk: {
        _annaig_: [
          { id: 'back', by: '_annaig_', say: 'All three? Even Mathurin? Let me see. How did you get him to sign?', replies: [
            { text: 'I showed him the fence would cost him money.', gate: { choice: ['deal', 'sums'] }, do: [{ choose: ['back', 'clean'] }], to: 'clean' },
            { text: 'I promised him first pick of the spring shearing.', gate: { choice: ['deal', 'promised'] }, do: [{ choose: ['back', 'promised'] }], to: 'promised' },
          ] },
          { id: 'clean', by: '_annaig_', say: 'Ha! Hit him in the purse. That\'s the only place he feels anything. This goes to the lord tomorrow. Here, the whole town chipped in.', replies: [
            { text: 'Good luck with it.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'promised', by: '_annaig_', say: 'First pick. Every year. The shepherds will hate that. Well, it\'s done, and a fence would be worse. Here, the town chipped in. A bit less, because I\'ll have to make it up to the shepherds.', replies: [
            { text: 'Fair.', do: [{ gold: 200 }, { stage: 'success' }] },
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
