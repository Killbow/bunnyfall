// Regional quests of the Wayrest region, 4 of 10: three objections. Broaddale.
// Elsbeth Marlowe's banns were read and three neighbours stood up to object. The priest will not marry her until all
// three withdraw. The quest's work is going door to door and talking each objector round, each with a different
// skill, or getting only a grudging yes; how many were truly won over decides the wedding gift.

export default {
  slug: 'RQWR04',
  title: 'Three Objections',
  switch: 'quests.wayrest',
  note: 'Wayrest region. Mechanic: door-to-door persuasion of three people, each yielding to a different skill.',
  cast: {
    _home_: { place: 'building 232996764:1', name: 'The Marlowe House' },
    _elsbeth_: { person: 'group Resident2 female local', at: '_home_', name: 'Elsbeth Marlowe' },
    _h1_: { place: 'local house2' },
    _aunt_: { person: 'group Resident4 female local', at: '_h1_', name: 'Aunt Mabry' },
    _h2_: { place: 'local house3' },
    _rival_: { person: 'group Resident3 male local', at: '_h2_', name: 'Tobin Hale' },
    _h3_: { place: 'local house4' },
    _lender_: { person: 'group Resident1 male local', at: '_h3_', name: 'Oswin Crane' },
  },
  pickup: { by: 'giver', who: '_elsbeth_' },
  rumours: [
    'Three people stood up when Elsbeth Marlowe\'s banns were read in Broaddale. Three! The priest has never seen the like. Ask at the Marlowe House.',
    'Elsbeth Marlowe wants to marry the cooper\'s son, and half of Broaddale has an opinion about it.',
    'Old Oswin Crane objects to every wedding where somebody owes him money. That is most weddings.',
  ],
  messages: {
    1001: [
      'A wedding dress hangs on the back of the door in _home_, pinned and unfinished. The young woman sewing it has',
      'pricked her finger and does not seem to have noticed.',
    ],
    1002: [
      'The first objector is Elsbeth\'s own aunt, Mabry, who has opinions about coopers. She lives at _h1_.',
    ],
    1003: [
      'The second is Tobin Hale, who wanted to marry Elsbeth himself. He lives at _h2_.',
    ],
    1004: [
      'The third is Oswin Crane, the moneylender. The groom\'s father owes him. He lives at _h3_.',
    ],
    1005: [
      'All three objections are withdrawn, one way or another. Elsbeth Marlowe is waiting at _home_.',
    ],
    1010: [
      'Elsbeth Marlowe was married in Broaddale, and nobody stood up.',
    ],
    1011: [
      'Elsbeth Marlowe\'s banns have been read again. Somebody stood up again.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the bride of Broaddale',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_elsbeth_', text: 'Talk to _elsbeth_' }],
      talk: {
        _elsbeth_: [
          { id: 'hello', by: '_elsbeth_', say: 'Three objections. My aunt, a boy I danced with once, and a moneylender. Father Aldric will not marry us until they take them back, and none of them will listen to me.', replies: [
            { text: 'They might listen to a stranger.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Elope.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'aunt' }],
    },
    {
      id: 'aunt',
      text: 'Talk Aunt Mabry round',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'aunt', kind: 'choose', ref: 'aunt', text: 'Persuade _aunt_ at _h1_ to withdraw' }],
      talk: {
        _aunt_: [
          { id: 'hello', by: '_aunt_', say: 'A cooper! Her mother married a notary. I object on behalf of her mother, who cannot, being dead.', replies: [
            { text: 'Her mother married for love, madam, against her own family, as I recall.', gate: { skill: 'Etiquette', at: 35 }, else: 'cold', to: 'warm' },
            { text: 'Please. She is happy.', to: 'cold' },
          ] },
          { id: 'warm', by: '_aunt_', say: 'Who told you that? Well. Well, it is true. And they were happy. Oh, very well. Tell Father Aldric I withdraw.', replies: [
            { text: 'Thank you, madam.', do: [{ choose: ['aunt', 'won'] }] },
          ] },
          { id: 'cold', by: '_aunt_', say: 'Happy. Happy does not keep a roof on. Fine. I withdraw. But I will not dance.', replies: [
            { text: 'That is enough.', do: [{ choose: ['aunt', 'grudging'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice aunt set', to: 'rival' }],
    },
    {
      id: 'rival',
      text: 'Talk Tobin Hale round',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'rival', kind: 'choose', ref: 'rival', text: 'Persuade _rival_ at _h2_ to withdraw' }],
      talk: {
        _rival_: [
          { id: 'hello', by: '_rival_', say: 'She danced with me at the harvest. Twice. That means something in Broaddale. I object.', replies: [
            { text: 'The miller\'s girl has been asking about you all week. Did you not know?', gate: { skill: 'Streetwise', at: 35 }, else: 'cold', to: 'warm' },
            { text: 'It meant two dances.', to: 'cold' },
          ] },
          { id: 'warm', by: '_rival_', say: 'The miller\'s girl? Asking about me? Truly? Well, then. I suppose I withdraw. Which way is the mill?', replies: [
            { text: 'Down the lane.', do: [{ choose: ['rival', 'won'] }] },
          ] },
          { id: 'cold', by: '_rival_', say: 'Two dances. Fine. I withdraw. I hope the barrels leak.', replies: [
            { text: 'Good day.', do: [{ choose: ['rival', 'grudging'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice rival set', to: 'lender' }],
    },
    {
      id: 'lender',
      text: 'Talk Oswin Crane round',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'lender', kind: 'choose', ref: 'lender', text: 'Persuade _lender_ at _h3_ to withdraw' }],
      talk: {
        _lender_: [
          { id: 'hello', by: '_lender_', say: 'The groom\'s father owes me sixty crowns. A wedding costs money. Money that should come to me. I object.', replies: [
            { text: 'A married cooper with a wife to keep works twice as hard. You will be paid sooner, with interest.', gate: { skill: 'Mercantile', at: 35 }, else: 'cold', to: 'warm' },
            { text: 'Have a heart.', to: 'cold' },
          ] },
          { id: 'warm', by: '_lender_', say: 'Twice as hard. With interest. You talk sense, stranger. I withdraw, and I will put it in writing that the debt is to be paid by the son as well.', replies: [
            { text: 'Very wise.', do: [{ choose: ['lender', 'won'] }] },
          ] },
          { id: 'cold', by: '_lender_', say: 'A heart. I have one. I keep it in the strongbox. Oh, fine, I withdraw; Father Aldric was getting tiresome. The debt stands.', replies: [
            { text: 'Good day.', do: [{ choose: ['lender', 'grudging'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice lender set', to: 'home' }],
    },
    {
      id: 'home',
      text: 'Tell _elsbeth_ the banns are clear',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'home', kind: 'choose', ref: 'gift', text: 'Tell _elsbeth_ the objections are withdrawn' }],
      talk: {
        _elsbeth_: [
          { id: 'back', by: '_elsbeth_', say: 'All three? All three! How did you do it? Is anybody going to sulk at the wedding?', replies: [
            { text: 'Your aunt will dance.', gate: { choice: ['aunt', 'won'] }, to: 'tobin' },
            { text: 'One or two of them will sulk.', to: 'some' },
          ] },
          { id: 'tobin', by: '_elsbeth_', say: 'My aunt, dance? And Tobin? He looked at me in church like a kicked dog.', replies: [
            { text: 'Tobin is courting the miller\'s girl.', gate: { choice: ['rival', 'won'] }, to: 'crane' },
            { text: 'Tobin will sulk.', to: 'some' },
          ] },
          { id: 'crane', by: '_elsbeth_', say: 'Ha! And old Crane? Do not tell me Crane is happy.', replies: [
            { text: 'Crane thinks your husband will make him rich.', gate: { choice: ['lender', 'won'] }, to: 'glad' },
            { text: 'Crane is Crane.', to: 'some' },
          ] },
          { id: 'glad', by: '_elsbeth_', say: 'All three of them glad? You are a sorcerer. You must come to the wedding. And take this; my father insists.', replies: [
            { text: 'Be happy.', do: [{ choose: ['gift', 'glad'] }, { gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'some', by: '_elsbeth_', say: 'Let them sulk. They can sulk at the back. Thank you, truly. Take this.', replies: [
            { text: 'Be happy.', do: [{ choose: ['gift', 'some'] }, { gold: 200 }, { stage: 'success' }] },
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
