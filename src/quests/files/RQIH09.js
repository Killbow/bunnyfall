// Regional quests of the Ilessan Hills, 9 of 10: a petition. Newmarket.
// The town council means to sell Gallows Common, where the poorer families have grazed sheep for generations. Clemence
// Vane needs three more names on her petition. The quest's work is going door to door in any order: each neighbour is
// won by the argument that matters to them, which Clemence hints at, and a wrong one loses their name for good. All
// three names earn the full reward; a short petition still goes in, for less, and ends as a failure.

export default {
  slug: 'RQIH09',
  title: 'Gallows Common',
  switch: 'quests.ilessan',
  note: 'Ilessan Hills. Mechanic: a petition carried door to door in any order, each neighbour won by the right argument.',
  cast: {
    _home_: { place: 'building 442593412:65794', name: 'The Grazier\'s House' },
    _clemence_: { person: 'group Resident2 female local', at: '_home_', name: 'Clemence Vane' },
    _h1_: { place: 'local house2' },
    _aldric_: { person: 'group Shopkeeper male local', at: '_h1_', name: 'Aldric Pole' },
    _h2_: { place: 'local house3' },
    _sabine_: { person: 'group Resident4 female local', at: '_h2_', name: 'Sabine Rook' },
    _h3_: { place: 'local house4' },
    _nils_: { person: 'group Resident3 male local', at: '_h3_', name: 'Nils Brackett' },
    _petition_: { item: 'letter' },
  },
  pickup: { by: 'giver', who: '_clemence_' },
  rumours: [
    'The council wants to sell Gallows Common to a man from Daggerfall. Clemence Vane at the Grazier\'s House is getting up a petition.',
    'If Gallows Common goes, half the sheep in Newmarket have nowhere to graze. Clemence Vane says she won\'t let it happen.',
    'Clemence Vane has knocked on every door in Newmarket twice. She needs someone new to knock on the hard ones.',
  ],
  messages: {
    1001: [
      'A long sheet of paper covers the table in _home_, half full of names and crosses. The woman leaning over it',
      'has ink on her fingers and a stubborn set to her jaw.',
    ],
    1002: [
      'Three names are missing, and the order doesn\'t matter. Aldric Pole, the draper, lives at _h1_. Sabine Rook, the',
      'widow, lives at _h2_. Nils Brackett, the carter, lives at _h3_.',
    ],
    1003: [
      'You\'ve been to all three doors. Clemence Vane is waiting at _home_ for the petition.',
    ],
    1010: [
      'Sheep still graze on Gallows Common in Newmarket. The council has decided it isn\'t worth the fuss.',
    ],
    1011: [
      'There\'s a fence going up round Gallows Common in Newmarket.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out Clemence Vane',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_clemence_', text: 'Talk to _clemence_' }],
      talk: {
        _clemence_: [
          { id: 'hello', by: '_clemence_', say: 'The council wants to sell Gallows Common. My grandmother grazed sheep there, and hers before her. I\'ve got forty names. I need three more, and they\'re the three who won\'t open the door to me.', replies: [
            { text: 'Who are they?', to: 'who' },
            { text: 'People sign for their own reasons, not yours.', gate: { skill: 'Etiquette', at: 30 }, to: 'reasons', else: 'who' },
            { text: 'Petitions never work.' },
          ] },
          { id: 'reasons', by: '_clemence_', say: 'That\'s true, and that\'s my trouble. I keep telling them about my grandmother. They don\'t care about my grandmother.', replies: [
            { text: 'Tell me about them, then.', to: 'who' },
          ] },
          { id: 'who', by: '_clemence_', say: 'Aldric Pole, the draper. He only thinks about his shop. Sabine Rook, the widow. Her husband\'s buried by the common. And Nils Brackett, the carter, who thinks everyone\'s out to cheat him. Pick the wrong words and they\'ll shut the door for good.', replies: [
            { text: 'Give me the petition.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not my fight.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'doors' }],
    },
    {
      id: 'doors',
      text: 'Get three more names on the petition',
      tasks: [{ do: ['get item _petition_', 'choose petition whole', 'say 1002'] }],
      objectives: [
        { id: 'aldric', kind: 'choose', ref: 'aldric', text: 'Ask _aldric_ to sign, at _h1_' },
        { id: 'sabine', kind: 'choose', ref: 'sabine', text: 'Ask _sabine_ to sign, at _h2_' },
        { id: 'nils', kind: 'choose', ref: 'nils', text: 'Ask _nils_ to sign, at _h3_' },
      ],
      talk: {
        _aldric_: [
          { id: 'hello', by: '_aldric_', say: 'Clemence\'s petition? I\'m a draper, not a shepherd. Why should I care who owns a field?', replies: [
            { text: 'Your grandmother might have grazed sheep there.', do: [{ choose: ['aldric', 'no'] }, { choose: ['petition', 'short'] }], to: 'no' },
            { text: 'No common, no sheep. No sheep, no wool. No wool, no cloth in your shop.', do: [{ choose: ['aldric', 'yes'] }], to: 'yes' },
            { text: 'The council will sell your street next.', do: [{ choose: ['aldric', 'no'] }, { choose: ['petition', 'short'] }], to: 'no' },
          ] },
          { id: 'yes', by: '_aldric_', say: 'Hm. I buy my wool from those families. If they sell their flocks, I\'m buying from Daggerfall at twice the price. Give me the pen.', replies: [
            { text: 'Thank you, Master Pole.' },
          ] },
          { id: 'no', by: '_aldric_', say: 'Nonsense. Good day to you.', replies: [
            { text: 'Good day.' },
          ] },
        ],
        _sabine_: [
          { id: 'hello', by: '_sabine_', say: 'I don\'t sign things. My husband signed things, and look where it got him. In the ground.', replies: [
            { text: 'The new owner could do what he likes with the land, right up to the graves.', do: [{ choose: ['sabine', 'yes'] }], to: 'yes' },
            { text: 'It would mean more wool in the shops.', do: [{ choose: ['sabine', 'no'] }, { choose: ['petition', 'short'] }], to: 'no' },
            { text: 'Clemence says it\'s the right thing to do.', do: [{ choose: ['sabine', 'no'] }, { choose: ['petition', 'short'] }], to: 'no' },
          ] },
          { id: 'yes', by: '_sabine_', say: 'Right up to... no. No. Hal is buried by that wall. Nobody\'s putting a fence through Hal. Where do I sign?', replies: [
            { text: 'Just here.' },
          ] },
          { id: 'no', by: '_sabine_', say: 'Then let Clemence sign it twice. Close the door on your way out.', replies: [
            { text: 'Sorry to bother you.' },
          ] },
        ],
        _nils_: [
          { id: 'hello', by: '_nils_', say: 'A petition. Everyone wants my name on something. What\'s in it for me, eh? Nothing, that\'s what.', replies: [
            { text: 'It\'s your civic duty.', do: [{ choose: ['nils', 'no'] }, { choose: ['petition', 'short'] }], to: 'no' },
            { text: 'Think of the widows and the children.', do: [{ choose: ['nils', 'no'] }, { choose: ['petition', 'short'] }], to: 'no' },
            { text: 'Who do you think buys the common? Someone who\'ll charge you a toll to cross it.', do: [{ choose: ['nils', 'yes'] }], to: 'yes' },
          ] },
          { id: 'yes', by: '_nils_', say: 'A toll? On my own road? Over my dead body. Give it here. I\'ll write it big, so they can read it.', replies: [
            { text: 'Nice and big.' },
          ] },
          { id: 'no', by: '_nils_', say: 'Ha. You sound just like her. Go on, off my step.', replies: [
            { text: 'Fine.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'tally' }],
    },
    {
      id: 'tally',
      text: 'Bring the petition back to Clemence Vane',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'tally', kind: 'talk', ref: '_clemence_', text: 'Give the petition to _clemence_' }],
      talk: {
        _clemence_: [
          { id: 'back', by: '_clemence_', say: 'You\'re back. Let me see it. How many did you get?', replies: [
            { text: 'All three. Here.', gate: { choice: ['petition', 'whole'] }, to: 'whole' },
            { text: 'Not all of them. I\'m sorry.', gate: { choice: ['petition', 'short'] }, to: 'short' },
          ] },
          { id: 'whole', by: '_clemence_', say: 'Pole? And Brackett? And Sabine Rook! The council can\'t ignore forty-three names. Here. I was saving it for a lawyer, but I won\'t need one now.', replies: [
            { text: 'Good luck at the council.', do: [{ take: '_petition_' }, { gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'short', by: '_clemence_', say: 'Well. It\'s more than I had. I\'ll take it in anyway and shout louder. Here, for your shoe leather.', replies: [
            { text: 'Shout loud.', do: [{ take: '_petition_' }, { gold: 150 }, { stage: 'failure' }] },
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
