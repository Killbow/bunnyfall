// Regional quests of the Ilessan Hills, 6 of 10: a deduction. Crosscroft Derry.
// Lambs are going missing from the common at night. Hamelin Gorse, the reeve, tells the player one thing he has told
// nobody else: seven lambs are gone. The player questions a woman whose dog gets the blame, the shepherd boy who keeps
// the night watch and a drover passing through, then names the thief. The drover knows the number, and the number is
// the clue. A wrong name fails the quest.

export default {
  slug: 'RQIH06',
  title: 'Seven Lambs',
  switch: 'quests.ilessan',
  note: 'Ilessan Hills. Mechanic: deduction by a detail only the thief could know; question three people, then name one.',
  cast: {
    _home_: { place: 'building 110168765:1', name: 'The Reeve\'s House' },
    _hamelin_: { person: 'group Resident1 male local', at: '_home_', name: 'Hamelin Gorse' },
    _h1_: { place: 'local house2' },
    _edda_: { person: 'group Resident2 female local', at: '_h1_', name: 'Edda Thatch' },
    _h2_: { place: 'local house3' },
    _pip_: { person: 'group Resident3 male local', at: '_h2_', name: 'Pip Lark' },
    _h3_: { place: 'local house4' },
    _tobin_: { person: 'group Resident1 male local', at: '_h3_', name: 'Tobin Rusk' },
  },
  pickup: { by: 'giver', who: '_hamelin_' },
  rumours: [
    'Lambs keep vanishing off the common in Crosscroft Derry. The reeve, Hamelin Gorse, wants it stopped.',
    'Half of Crosscroft Derry says Edda Thatch\'s dog is taking the lambs. The other half says it\'s the Glenmoril witches.',
    'The reeve at the Reeve\'s House is asking for someone who isn\'t from round here to look into the missing lambs. He doesn\'t trust his own neighbours.',
  ],
  messages: {
    1001: [
      'A tally stick hangs on a nail in _home_, notched for every lamb born on the common this spring. Some of the',
      'notches have been scratched through.',
    ],
    1002: [
      'People blame Edda Thatch\'s dog. Start there. Edda Thatch lives at _h1_.',
    ],
    1003: [
      'The boy who keeps the night watch on the common is Pip Lark. He lives at _h2_.',
    ],
    1004: [
      'There\'s a drover in town, Tobin Rusk, waiting for a buyer for his cattle. He\'s lodging at _h3_.',
    ],
    1005: [
      'You\'ve talked to everyone. Think about what each of them knew. Hamelin Gorse is waiting at _home_.',
    ],
    1010: [
      'The reeve of Crosscroft Derry got four of his seven lambs back from a market two towns over. The drover didn\'t',
      'get his cattle sold.',
    ],
    1011: [
      'Lambs still go missing off the common in Crosscroft Derry.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the reeve of Crosscroft Derry',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_hamelin_', text: 'Talk to _hamelin_' }],
      talk: {
        _hamelin_: [
          { id: 'hello', by: '_hamelin_', say: 'Shut the door. I\'ll tell you something I haven\'t told a soul in this town. Seven. Seven lambs gone off the common since the new moon. Everyone knows some are gone. Nobody knows how many but me.', replies: [
            { text: 'Why keep the number secret?', to: 'why' },
            { text: 'So whoever says "seven" gives themselves away.', gate: { skill: 'Streetwise', at: 30 }, to: 'clever', else: 'why' },
            { text: 'Count your lambs yourself.' },
          ] },
          { id: 'clever', by: '_hamelin_', say: 'You\'ve done this before. That\'s it exactly. Keep it to yourself and listen.', replies: [
            { text: 'Who should I talk to?', to: 'who' },
          ] },
          { id: 'why', by: '_hamelin_', say: 'Because a man who took them knows how many he took. Nobody else does. Listen for it.', replies: [
            { text: 'Who should I talk to?', to: 'who' },
          ] },
          { id: 'who', by: '_hamelin_', say: 'Edda Thatch, whose dog gets the blame. The Lark boy, who\'s meant to be keeping watch. And there\'s a drover in town. Talk to all three.', replies: [
            { text: 'I\'ll go and ask.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not my lambs.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'edda' }],
    },
    {
      id: 'edda',
      text: 'Ask Edda Thatch about her dog',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'edda', kind: 'choose', ref: 'edda', text: 'Talk to _edda_ at _h1_' }],
      talk: {
        _edda_: [
          { id: 'hello', by: '_edda_', say: 'You\'ve come about Bran, haven\'t you? Everyone has. Go on, look at him. He\'s under the table.', replies: [
            { text: 'He looks old.', to: 'old' },
            { text: 'Let me see his mouth.', gate: { skill: 'Medical', at: 25 }, to: 'teeth', else: 'old' },
          ] },
          { id: 'teeth', by: '_edda_', say: 'Go on, he won\'t bite. He can\'t. Two teeth left, and they wobble. He eats bread soaked in milk.', replies: [
            { text: 'He hasn\'t been killing any lambs.', to: 'old' },
          ] },
          { id: 'old', by: '_edda_', say: 'Fourteen years old. He hasn\'t chased anything since my husband died. But it\'s easier to blame a dog than a neighbour. Some lambs go missing and they all look at Bran.', replies: [
            { text: 'Thank you, Mistress Thatch.', do: [{ choose: ['edda', 'asked'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice edda set', to: 'pip' }],
    },
    {
      id: 'pip',
      text: 'Ask the boy who keeps the night watch',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'pip', kind: 'choose', ref: 'pip', text: 'Talk to _pip_ at _h2_' }],
      talk: {
        _pip_: [
          { id: 'hello', by: '_pip_', say: 'I don\'t sleep on watch! Well. Not much. Some lambs went, I know. I don\'t know how many. I\'m no good at counting in the dark.', replies: [
            { text: 'Did you see anything?', to: 'saw' },
            { text: 'You hid, didn\'t you? What did you see from where you were hiding?', gate: { skill: 'Stealth', at: 25 }, to: 'hid', else: 'saw' },
          ] },
          { id: 'hid', by: '_pip_', say: 'How did you know? I heard a cart on the drove road, late, and I got behind the wall. A man and a cart. I didn\'t see his face. Don\'t tell the reeve I hid.', replies: [
            { text: 'I won\'t.', to: 'saw' },
          ] },
          { id: 'saw', by: '_pip_', say: 'Cart wheels in the mud by the gate, in the morning. Nobody round here takes a cart across the common. Only drovers use that road.', replies: [
            { text: 'Thank you, Pip.', do: [{ choose: ['pip', 'asked'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice pip set', to: 'tobin' }],
    },
    {
      id: 'tobin',
      text: 'Ask the drover',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'tobin', kind: 'choose', ref: 'tobin', text: 'Talk to _tobin_ at _h3_' }],
      talk: {
        _tobin_: [
          { id: 'hello', by: '_tobin_', say: 'Lambs? I drive cattle, friend, not sheep. Shame for the town, though. Seven lambs is a lot for a little place like this to lose.', replies: [
            { text: 'Where were you at night this week?', to: 'night' },
            { text: 'You use the drove road across the common, don\'t you?', gate: { skill: 'Etiquette', at: 30 }, to: 'road', else: 'night' },
          ] },
          { id: 'road', by: '_tobin_', say: 'Every drover does. That doesn\'t make me a thief. The road\'s older than this town.', replies: [
            { text: 'Of course.', to: 'night' },
          ] },
          { id: 'night', by: '_tobin_', say: 'Asleep, here, like an honest man. Ask anyone. Now, if you don\'t mind, I\'ve got cattle to see to.', replies: [
            { text: 'Good day, Master Rusk.', do: [{ choose: ['tobin', 'asked'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice tobin set', to: 'accuse' }],
    },
    {
      id: 'accuse',
      text: 'Name the lamb thief to Hamelin Gorse',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'name', kind: 'choose', ref: 'named', text: 'Tell _hamelin_ who took the lambs' }],
      talk: {
        _hamelin_: [
          { id: 'ask', by: '_hamelin_', say: 'Well? Did anyone say it?', replies: [
            { text: 'It\'s Edda Thatch\'s dog after all.', do: [{ choose: ['named', 'edda'] }], to: 'wrong' },
            { text: 'The Lark boy. He sleeps on watch and lets it happen.', do: [{ choose: ['named', 'pip'] }], to: 'wrong' },
            { text: 'Tobin Rusk, the drover.', do: [{ choose: ['named', 'tobin'] }], to: 'right' },
            { text: 'I need more time.' },
          ] },
          { id: 'right', by: '_hamelin_', say: 'Seven. He said seven. I\'ll have the watch on him before he can get his boots on. The reeve\'s purse is yours, as I said. You\'ve got good ears.', replies: [
            { text: 'Count them again in the morning.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'wrong', by: '_hamelin_', say: 'Did they say seven? No? Then you\'ve brought me a guess, and I can get guesses at the tavern. Go on with you.', replies: [
            { text: 'I was sure.', do: [{ stage: 'failure' }] },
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
