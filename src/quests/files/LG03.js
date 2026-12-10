// The Legend of the Bay, chapter 3: Do Not Look Up. Legend rank 3.
// Started by the Legend host (src/systems/legend/legendHost.js) once a character reaches Renown 30, not by a giver.
// Corvin Ashgale built an orrery to see past the sky, looked up once and was looked back at. The player reads the sky
// through his chart (legendSkyWatch.js), holds an Engine Fall, and its broken heart opens onto Corvin's orrery, his
// arena (src/systems/legend/orrery*.js). The thing above the sky is felt, never named or shown. Each act is credited to
// the whole party through party credit. Finishing the chapter claims Legend 3 (`legend chapter 3`).

export default {
  slug: 'LG03',
  title: 'Do Not Look Up',
  switch: 'quests.legend',
  note: 'The Legend of the Bay, chapter 3. Boss: Corvin Ashgale, the Orrery Wright, in his orrery between the Bay and the sky.',
  cast: {
    _mg_: { place: 'local magery' },
    _maudry_: { person: 'faction The_Mages_Guild female local', at: '_mg_', name: 'Maudry Fenn' },
    _chart_: { item: 'letter' },
  },
  messages: {
    1001: [
      'A courier in the green of the Adventurers Guild finds you again, with a note in Selantha Virelith\'s own hand.',
      '"The song you brought back says the staff rode a red star up. The Mages Guild keeps the papers of Corvin',
      'Ashgale, who built an orrery to see past the sky. Ask at _mg_ in __mg_ what he saw. And be careful what you',
      'look at."',
    ],
    1002: [
      'Where the chart\'s red stars came down, the land is scarred in circles. They are the Engine Falls: a red star',
      'that falls and has to be held until its heart breaks.',
      'Corvin\'s last page, in a shaking hand: "The engine opens when it breaks. I went in. Do not look up."',
    ],
    1003: [
      'The orrery is quiet. Where the old man stood there is only the axle, still warm, and a brass ring rolling slowly',
      'to a stop on the floor of stars.',
      'You remember what he told you: a staff that laughed, thrown up from the road, caught, and dropped again inside',
      'a falling engine, into the mountains. Out in the world, the red stars still fall.',
      'Maudry Fenn is waiting to hear what he saw, at _mg_ in __mg_.',
    ],
    1010: [
      'Maudry Fenn writes Corvin Ashgale\'s name at the end of his papers, under the last entry, and closes the book.',
      'In the halls of the Adventurers Guild, someone adds a page to your account.',
    ],
    1011: [
      'The orrery turns on without anyone in it.',
    ],
  },
  stages: [
    {
      id: 'question',
      text: 'Ask the Mages Guild what the red star in the song means',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'reach', kind: 'go', ref: '_mg_', text: 'Go to _mg_ in __mg_' }],
      ends: [{ when: 'done', to: 'papers' }],
    },
    {
      id: 'papers',
      text: 'Read Corvin Ashgale\'s papers',
      objectives: [{ id: 'ask', kind: 'talk', ref: '_maudry_', text: 'Ask _maudry_, who keeps the Guild\'s papers' }],
      talk: {
        _maudry_: [
          { id: 'name', by: '_maudry_', say: 'Corvin Ashgale? We keep his papers, the copy the Wayrest chapter sent out. An astronomer. He built an orrery to see past the sky, and then he stopped writing.', replies: [
            { text: 'What was his last entry?', to: 'last' },
          ] },
          { id: 'last', by: '_maudry_', say: 'Three words. "Do not look up." Before that, page after page on red stars: where they rise, where they come down. He drew a chart of them.', replies: [
            { text: 'May I take the chart?', to: 'chart' },
          ] },
          { id: 'chart', by: '_maudry_', say: 'Take it out at night and hold it against the sky. Look along the chart, not past it. His notes are very clear on that, and very large.', replies: [
            { text: 'I will look along it.', do: [{ give: '_chart_' }, { choose: ['papers', 'read'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice papers is read', to: 'sky' }],
    },
    {
      id: 'sky',
      text: 'Read the night sky through Corvin\'s chart',
      tasks: [{ do: ['legend watch sky'] }],
      objectives: [{ id: 'read', kind: 'act', ref: 'stars-read', text: 'Outdoors at night, hold the chart up against the sky and read it. Do not look straight up.' }],
      talk: {
        _maudry_: [
          { id: 'again', by: '_maudry_', say: 'Lost the stars? It happens. Night, open sky, and the chart between you and it.', replies: [
            { text: 'I will try again.', do: [{ stage: 'sky' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'hold' }],
    },
    {
      id: 'hold',
      text: 'Hold an Engine Fall to its end',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'held', kind: 'act', ref: 'engine-held', text: 'Find an Engine Fall (the red cog on your map) and hold it, inside its circle, until its heart breaks' }],
      ends: [{ when: 'done', to: 'orrery' }],
    },
    {
      id: 'orrery',
      text: 'Go into Corvin\'s orrery',
      tasks: [{ do: ['legend arena orrery'] }],
      objectives: [{ id: 'stilled', kind: 'act', ref: 'corvin-orrery', text: 'Break the orrery\'s three rings at their joins. Keep your eyes on the floor.' }],
      talk: {
        _maudry_: [
          { id: 'closed', by: '_maudry_', say: 'The engine opened onto it, and then it closed? The chart remembers the way in. Hold it up and walk.', replies: [
            { text: 'The orrery closed before I reached him. Show me the way back in.', do: [{ stage: 'orrery' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'after' }],
    },
    {
      id: 'after',
      text: 'Tell the Mages Guild what became of Corvin',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'told', kind: 'choose', ref: 'corvin', text: 'Tell _maudry_ what Corvin saw' }],
      talk: {
        _maudry_: [
          { id: 'back', by: '_maudry_', say: 'You came back. You came back looking at the floor. What did he see?', replies: [
            { text: 'A laughing staff, dropped inside a falling engine into the mountains. Then he looked up, so it would not look at us.', do: [{ choose: ['corvin', 'told'] }, { gold: 600 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
  ],
  outcomes: {
    success: { say: 1010, do: ['legend chapter 3'] },
    failure: { say: 1011 },
  },
};
