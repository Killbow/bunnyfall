// Regional quests of the Daggerfall region, 3 of 10: gathering against a deadline. Gothgate.
// Hilde Marrow of the Apothecaries keeps a still-room in Gothgate, and her own son has the marsh fever. Her stores are
// spent. The quest's work is foraging (the act `herb-gathered`, src/professions/foragingInstall.js) before a clock
// runs out; a late return still ends the quest, as a failure. A Medical hand can mix the draught in her still-room.

export default {
  slug: 'RQDF03',
  title: 'Marsh Fever',
  switch: 'quests.daggerfall',
  note: 'Daggerfall region. Mechanic: foraging (herb-gathered) against a deadline clock; Medical lets the player brew the cure.',
  cast: {
    _home_: { place: 'building 146955780:3', name: 'The Still-Room' },
    _hilde_: { person: 'group Chemist female local', at: '_home_', name: 'Hilde Marrow' },
    _fever_: { clock: '1.00:00 0' },
    _draught_: { item: 'potion' },
  },
  pickup: { by: 'giver', who: '_hilde_' },
  rumours: [
    'Hilde Marrow\'s boy has the marsh fever. If anyone in Gothgate could cure it, it would be her, and she cannot.',
    'The Still-Room in Gothgate has not sold a thing in three days. Hilde Marrow is using every leaf she has on her own son.',
    'Marsh fever is going round the low farms again. The Apothecaries say it is the wet summer.',
  ],
  messages: {
    1001: [
      'The Still-Room smells of vinegar and boiled roots. A boy is asleep on a cot by the fire, too still, and a woman',
      'in an apothecary\'s apron is grinding something in a bowl at _home_.',
    ],
    1002: [
      'Marsh fever runs its course in a day and a night. After that, Hilde says, there is nothing to cure. She needs',
      'five fresh plants of any kind the wilds of Daggerfall grow, and she needs them in her hands at _home_ before',
      'tomorrow\'s light.',
    ],
    1003: [
      'Your pack is full of green things, still wet. Hilde Marrow is waiting at _home_.',
    ],
    1004: [
      'The day and the night have gone. Whatever has happened at the Still-Room has happened. Hilde Marrow is at _home_.',
    ],
    1010: [
      'Tam Marrow is up and about in Gothgate, thinner, complaining about the taste of everything.',
    ],
    1011: [
      'The Still-Room in Gothgate is open again. Hilde Marrow does not smile at her customers any more.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the apothecary of Gothgate',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_hilde_', text: 'Talk to _hilde_' }],
      talk: {
        _hilde_: [
          { id: 'hello', by: '_hilde_', say: 'If you are here to buy, I have nothing. Everything I had went into him. Marsh fever. I have cured it in forty children and I cannot cure it in mine.', replies: [
            { text: 'What do you need?', to: 'need' },
            { text: 'What is in the bowl?', gate: { skill: 'Medical', at: 30 }, to: 'bowl', else: 'need' },
            { text: 'I am sorry. I cannot stay.' },
          ] },
          { id: 'bowl', by: '_hilde_', say: 'The last of my willow bark. It cools him for an hour. You know the trade? Then you know a draught wants fresh green, and plenty of it.', replies: [
            { text: 'Tell me what to bring.', to: 'need' },
          ] },
          { id: 'need', by: '_hilde_', say: 'Five fresh plants. Any kind that grows wild; I can make a draught of almost anything green if there is enough of it. But he has a day and a night. No more.', replies: [
            { text: 'I will be back before the light.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'I cannot promise that.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'gather' }],
    },
    {
      id: 'gather',
      text: 'Gather five wild plants before the fever turns',
      tasks: [
        { do: ['say 1002', 'start timer _fever_'] },
        // The clock's own task, which it sets when it runs out.
        { head: '_fever_ task:', do: [] },
      ],
      objectives: [{ id: 'herbs', kind: 'act', ref: 'herb-gathered', n: 5, text: 'Gather five wild plants, anywhere' }],
      ends: [{ when: 'done', to: 'cure' }, { when: 'task _fever_', to: 'late' }],
    },
    {
      id: 'cure',
      text: 'Bring the plants to the Still-Room before the fever turns',
      tasks: [{ do: ['stop timer _fever_', 'say 1003'] }],
      objectives: [{ id: 'cure', kind: 'choose', ref: 'brew', text: 'Bring the plants to _hilde_' }],
      talk: {
        _hilde_: [
          { id: 'back', by: '_hilde_', say: 'Green. Gods, that is green. Give them here.', replies: [
            { text: 'Mix it yourself; I will hold him.', to: 'mix' },
            { text: 'Your hands are shaking. Let me mix it.', gate: { skill: 'Medical', at: 40 }, else: 'mix', to: 'mine' },
          ] },
          { id: 'mix', by: '_hilde_', say: 'Hold his head up. Slowly. There. Now we wait. Now we only wait.', replies: [
            { text: 'He is breathing easier.', to: 'saved' },
          ] },
          { id: 'mine', by: '_hilde_', say: 'You have the hands for it. Grind it finer. Finer. Yes. Pour.', replies: [
            { text: 'He is breathing easier.', to: 'saved' },
          ] },
          { id: 'saved', by: '_hilde_', say: 'He is. He is! Take this. No, take it. I can sell again tomorrow, now that there is a tomorrow.', replies: [
            { text: 'Look after him.', do: [{ choose: ['brew', 'done'] }, { gold: 300 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
    {
      id: 'late',
      text: 'Go back to the Still-Room',
      tasks: [{ do: ['stop timer _fever_', 'say 1004'] }],
      objectives: [{ id: 'late', kind: 'talk', ref: '_hilde_', text: 'Go back to _hilde_' }],
      talk: {
        _hilde_: [
          { id: 'late', by: '_hilde_', say: 'The light came. You did not. He woke at dawn and did not know me, and then he slept again. Do not come here again.', replies: [
            { text: 'I am sorry.', do: [{ stage: 'failure' }] },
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
