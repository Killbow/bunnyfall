// The Legend of the Bay, chapter 7: The Mageslayers. Legend rank 7.
// Started by the Legend host (src/systems/legend/legendHost.js) once a character has earned rank 7's XP past Renown 50,
// not by a giver. Word that the Guild holds the Wabbajack has reached the Mageslayers, an order that holds every staff
// and sorcerer to blame for Cromwark. They burned a Mages Guild hall and took its mages; their Magebreaker Sentinels
// (src/bestiary/enemies/magebreaker-sentinel.js, a quest foe through src/systems/legend/legendFoes.js) guard the
// ruin. Their demand reaches Selantha: give up the staff to be destroyed. She refuses. On the causeway from Hale's
// Post to the barrier their First, Brannoc Veyl, duels the players in a null circle (src/systems/legend/veyl*.js), and
// the duel ends when the players keep his men alive through a dark nobody explains. Each act is credited to the whole
// party through party credit. Finishing the chapter claims Legend 7 (`legend chapter 7`).

export default {
  slug: 'LG07',
  title: 'The Mageslayers',
  switch: 'quests.legend',
  note: 'The Legend of the Bay, chapter 7. Boss: Marshal Brannoc Veyl, First of the Mageslayers, on the causeway to the barrier.',
  cast: {
    _mg_: { place: 'local magery' },
    _ilse_: { person: 'faction The_Mages_Guild female local', at: '_mg_', name: 'Ilse Varrow' },
    _ruin_: { place: 'remote magery' },
    _sentinel_: { foe: 'is 2 Magebreaker_sentinel' },
    _demand_: { item: 'letter' },
  },
  messages: {
    1001: [
      'A Guild courier finds you with a short note from Selantha Virelith. "Word has got out that the Guild holds',
      'the Wabbajack, and the wrong people heard. The Mageslayers have burned a Mages Guild hall and taken its',
      'mages. Ilse Varrow at _mg_ in __mg_ knows which hall."',
    ],
    1002: [
      'The Mages Guild hall at _ruin_ in __ruin_ burned three nights ago. Ilse Varrow says its mages were taken',
      'alive, and that the order who took them leaves Sentinels behind to guard the ashes. Go to _ruin_.',
    ],
    1003: [
      'The hall is a shell of black beams and wet ash. Two shield-bearers in grey iron stand in what used to be the',
      'library, and they turn to face you together. Magebreaker Sentinels: spells slide right off their shields.',
    ],
    1004: [
      'A demand is nailed to the hall\'s door, in a soldier\'s square hand, addressed to Selantha Virelith: hand over',
      'the staff to be broken, and the Mageslayers will help break the barrier. A courier takes it to the Guild.',
      'Selantha\'s answer is back within the hour: a staff of Sheogorath can\'t simply be broken, she won\'t trade it',
      'for the mages, and she wants them back. The Mageslayers hold the causeway from Hale\'s Post to the barrier.',
      'Go up it.',
    ],
    1005: [
      'Brannoc Veyl lets the Guild pass. The causeway is open all the way to the barrier, and the captured mages',
      'are walking home along it. Ilse Varrow is waiting to hear what happened, at _mg_ in __mg_.',
    ],
    1010: [
      'Ilse Varrow counts the mages back in, and every one of them is there. Veyl\'s last words go to Selantha',
      'Virelith: the barrier\'s anchor is a person. The Mageslayers stay on the causeway and watch the Guild go by.',
      'Selantha adds it all to her account of Cromwark.',
    ],
    1011: [
      'Somewhere on the causeway, a soldier waits in a circle of iron stakes.',
    ],
  },
  stages: [
    {
      id: 'word',
      text: 'Find out which Mages Guild hall the Mageslayers burned',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'reach', kind: 'go', ref: '_mg_', text: 'Go to _mg_ in __mg_' }],
      ends: [{ when: 'done', to: 'ilse' }],
    },
    {
      id: 'ilse',
      text: 'Ask Ilse Varrow about the burned hall',
      objectives: [{ id: 'ask', kind: 'talk', ref: '_ilse_', text: 'Ask _ilse_ about the Mageslayers' }],
      talk: {
        _ilse_: [
          { id: 'hall', by: '_ilse_', say: 'The hall at _ruin_. Three nights ago. They took the mages alive, which is worse, and they left their Sentinels standing in the ashes.', replies: [
            { text: 'Who are the Mageslayers?', to: 'who' },
          ] },
          { id: 'who', by: '_ilse_', say: 'An order that blames every staff and every sorcerer for Cromwark. They\'re not wrong that magic did it. They\'re wrong about everything they do because of it.', replies: [
            { text: 'I\'ll go to the hall.', do: [{ choose: ['ruin', 'sent'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice ruin is sent', to: 'ruin' }],
    },
    {
      id: 'ruin',
      text: 'Go to the burned Mages Guild hall',
      tasks: [{ do: ['reveal _ruin_', 'say 1002'] }],
      objectives: [{ id: 'reach', kind: 'go', ref: '_ruin_', text: 'Go to _ruin_ in __ruin_' }],
      ends: [{ when: 'done', to: 'sentinels' }],
    },
    {
      id: 'sentinels',
      text: 'Break the Sentinels that guard the ruin',
      tasks: [{ do: ['say 1003', 'create foe _sentinel_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'break', kind: 'defeat', ref: '_sentinel_', n: 2, text: 'Break the Magebreaker Sentinels' }],
      ends: [{ when: 'done', to: 'causeway' }],
    },
    {
      id: 'causeway',
      text: 'Go up the causeway and face the First of the Mageslayers',
      tasks: [{ do: ['say 1004', 'legend arena veyl'] }],
      objectives: [{ id: 'stopped', kind: 'act', ref: 'veyl-stopped', text: 'Duel Brannoc Veyl inside his circle of stakes, where no spell works. Then keep his men alive when the dark comes.' }],
      talk: {
        _ilse_: [
          { id: 'back', by: '_ilse_', say: 'You\'re back from the causeway. Is Veyl still in his circle?', replies: [
            { text: 'Show me the causeway again.', do: [{ stage: 'causeway' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'after' }],
    },
    {
      id: 'after',
      text: 'Tell Ilse Varrow the causeway is open',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'told', kind: 'choose', ref: 'causeway', text: 'Tell _ilse_ the Mageslayers let the Guild pass' }],
      talk: {
        _ilse_: [
          { id: 'end', by: '_ilse_', say: 'They\'re walking in now, every one of them, with ash still on their robes. What did you do?', replies: [
            { text: 'I fought their leader to a standstill and kept his men alive. He let us pass.', do: [{ choose: ['causeway', 'told'] }, { gold: 1000 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
  ],
  outcomes: {
    success: { say: 1010, do: ['legend chapter 7'] },
    failure: { say: 1011 },
  },
};
