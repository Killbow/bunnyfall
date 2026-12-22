// Regional quests of Satakalaam, 5 of 10: the riddle bench. Moradza.
// Tariq Hassoun led caravans for forty years and now sits on a bench outside his door asking riddles. Anyone may try;
// whoever loses drops a coin in his pot, and whoever answers all three takes the pot. The quest's work is a riddle
// contest in conversation: three riddles in a row, and one wrong answer ends it as a failure.

export default {
  slug: 'RQSK05',
  title: 'The Riddle Bench',
  switch: 'quests.satakalaam',
  note: 'Satakalaam region. Mechanic: a riddle contest; three riddles in a row, one wrong answer and the pot is lost.',
  cast: {
    _home_: { place: 'building 87333585:5', name: 'The Riddle Bench' },
    _tariq_: { person: 'group Resident3 male local', at: '_home_', name: 'Tariq Hassoun' },
  },
  pickup: { by: 'giver', who: '_tariq_' },
  rumours: [
    'Old Tariq\'s riddle pot hasn\'t been won in two years. Half of Moradza has a coin in it. Try your luck at the Riddle Bench.',
    'Tariq Hassoun says every riddle he asks was told to him on the caravan roads. Think like a caravan driver and you might win.',
    'I lost three coppers to Tariq last month. The answer was so simple I could have kicked myself.',
  ],
  messages: {
    1001: [
      'A clay pot sits on a shelf inside _home_, heavy with coins. An old man pours two cups of mint tea and pushes one',
      'across to you without asking.',
    ],
    1010: [
      'Somebody finally won the riddle pot in Moradza. Tariq Hassoun is already writing new riddles.',
    ],
    1011: [
      'The riddle pot in Moradza is one coin heavier.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Sit down with the old caravan-master of Moradza',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_tariq_', text: 'Talk to _tariq_' }],
      talk: {
        _tariq_: [
          { id: 'hello', by: '_tariq_', say: 'Sit, sit. Drink. You\'ve come for the pot? Three riddles from the caravan roads. Get all three and the pot\'s yours. Miss one and you owe me a coin.', replies: [
            { text: 'I\'ll play.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'What sort of riddles?', gate: { skill: 'Streetwise', at: 30 }, to: 'tip', else: 'plain' },
            { text: 'Not today.' },
          ] },
          { id: 'tip', by: '_tariq_', say: 'Ha, you want a hint before we start. All right. Every answer is something a caravan carries, or something that follows it. Now, will you play?', replies: [
            { text: 'I\'ll play.', do: [{ choose: ['help', 'yes'] }] },
          ] },
          { id: 'plain', by: '_tariq_', say: 'The kind you answer, friend. Will you play or not?', replies: [
            { text: 'I\'ll play.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not today.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'riddles' }],
    },
    {
      id: 'riddles',
      text: 'Answer Tariq Hassoun\'s three riddles',
      objectives: [{ id: 'answer', kind: 'choose', ref: 'pot', text: 'Answer the three riddles of _tariq_' }],
      talk: {
        _tariq_: [
          { id: 'one', by: '_tariq_', say: 'First. At noon I hide under your feet. At dusk I\'m taller than a tower. I cross the whole desert with you and never drink. What am I?', replies: [
            { text: 'Your shadow.', to: 'two' },
            { text: 'A camel.', to: 'lost' },
            { text: 'The wind.', to: 'lost' },
          ] },
          { id: 'two', by: '_tariq_', say: 'Good. Second. Nobody owns me, but every caravan fights over me. I\'m worth the most where there\'s the least of me. What am I?', replies: [
            { text: 'Gold.', to: 'lost' },
            { text: 'Water.', to: 'three' },
            { text: 'Shade.', to: 'lost' },
          ] },
          { id: 'three', by: '_tariq_', say: 'Hm. Last one. Every driver carries me and I weigh nothing. Tell me to one friend and I\'m gone. What am I?', replies: [
            { text: 'A song.', to: 'lost' },
            { text: 'A promise.', to: 'lost' },
            { text: 'A secret.', to: 'won' },
          ] },
          { id: 'won', by: '_tariq_', say: 'A secret! Two years that pot\'s been filling. Take it, take it. And don\'t tell anyone the answers, or I\'ll have to think of new ones.', replies: [
            { text: 'Your secret\'s safe.', do: [{ choose: ['pot', 'won'] }, { gold: 220 }, { stage: 'success' }] },
          ] },
          { id: 'lost', by: '_tariq_', say: 'No, no. Close, but no. One coin in the pot, friend, and come back when you\'ve walked a few more roads.', replies: [
            { text: 'Fair enough.', do: [{ choose: ['pot', 'lost'] }, { stage: 'failure' }] },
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
