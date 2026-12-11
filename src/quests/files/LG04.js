// The Legend of the Bay, chapter 4: What the Miners Woke. Legend rank 4.
// Started by the Legend host (src/systems/legend/legendHost.js) once a character reaches Renown 40, not by a giver.
// Corvin saw the laughing staff dropped inside a falling engine into the mountains. A surveyor of the Cartographers'
// Society knows the mine where it went: Hulda Grimsbane's crew dug past the survey's last line and never came up. The
// player follows the survey down by digging (the act `ore-mined`, src/professions/mineHost.js) until the rock answers,
// and the hall at the bottom is Hulda's arena (src/systems/legend/hulda*.js), where the fight is shoring the mine, not
// trading blows. Each act is credited to the whole party through party credit. Finishing the chapter claims Legend 4
// (`legend chapter 4`).
//
// The walkthrough puts the surveyor at the Society's desk. The Society's halls are houses chosen when a town is built
// and no quest place can name one, so the surveyor waits in the local tavern instead.

export default {
  slug: 'LG04',
  title: 'What the Miners Woke',
  switch: 'quests.legend',
  note: 'The Legend of the Bay, chapter 4. Boss: Hulda Grimsbane, the Seam-Eater, in the deep hall of her mine.',
  cast: {
    _tav_: { place: 'local tavern' },
    _tamsin_: { person: 'group Resident2 female local', at: '_tav_', name: 'Tamsin Rook' },
    _survey_: { item: 'letter' },
  },
  messages: {
    1001: [
      'A courier in the green of the Adventurers Guild finds you again, with a note in Selantha Virelith\'s own hand.',
      '"Corvin\'s chart puts the falling engine down in the mountains, over a mine the Cartographers\' Society',
      'surveyed and then struck off its maps. Their surveyor Tamsin Rook drinks at _tav_ in __tav_. She will not',
      'talk about that mine. Make her."',
    ],
    1002: [
      'Tamsin\'s survey is a column of depths in a careful hand, and at the bottom a line ruled across the page:',
      '"Do not dig past here." Under it, in someone else\'s writing: "Grimsbane\'s crew, 14 souls, went past it."',
      'The seam they followed runs under every mine in the Bay. Dig, and listen for the rock to answer.',
    ],
    1003: [
      'The last load of ore comes away and the rock behind it is hollow. Cold air comes up out of the hole, and',
      'the smell of lamp oil, and somewhere far down a sound like a pick striking, slow, the way a crew works.',
    ],
    1004: [
      'Hulda Grimsbane is still, and the hall is only a hall. On the far wall the names of her crew are cut into',
      'the rock, fourteen of them and hers at the bottom. Under the names is a hollow the shape of a staff, empty,',
      'and pressed into it a sigil you know from the elite dungeons: Sifrit\'s.',
      'Tamsin Rook is waiting at _tav_ in __tav_ to hear what you found.',
    ],
    1010: [
      'Tamsin Rook rules a new line under the old one on her survey and writes fourteen names beneath it.',
      'In the halls of the Adventurers Guild, someone adds a page to your account.',
    ],
    1011: [
      'Somewhere under the mountains a crew is still digging.',
    ],
  },
  stages: [
    {
      id: 'survey',
      text: 'Find the Society surveyor who mapped the mine',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'reach', kind: 'go', ref: '_tav_', text: 'Go to _tav_ in __tav_' }],
      ends: [{ when: 'done', to: 'surveyor' }],
    },
    {
      id: 'surveyor',
      text: 'Ask Tamsin Rook about the mine she struck off the maps',
      objectives: [{ id: 'ask', kind: 'talk', ref: '_tamsin_', text: 'Ask _tamsin_ about the mine the Society struck off its maps' }],
      talk: {
        _tamsin_: [
          { id: 'mine', by: '_tamsin_', say: 'Grimsbane\'s mine? We struck it off because there is nothing left to map. The crew dug past my last line and the mountain closed behind them.', replies: [
            { text: 'Why did they dig past it?', to: 'why' },
          ] },
          { id: 'why', by: '_tamsin_', say: 'Hulda said she heard laughing under the rock. A red star had come down on the slope that spring. She said the seam was calling her and she was going to find out what for.', replies: [
            { text: 'I need to see where they went.', to: 'survey' },
          ] },
          { id: 'survey', by: '_tamsin_', say: 'Then take the survey. The seam she followed runs under every mine in the Bay. Dig in any of them and it will find you. When the rock sounds hollow, stop digging and go down.', replies: [
            { text: 'I will follow it down.', do: [{ give: '_survey_' }, { choose: ['survey', 'taken'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice survey is taken', to: 'dig' }],
    },
    {
      id: 'dig',
      text: 'Follow the survey down: dig until the rock answers',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'ore', kind: 'act', ref: 'ore-mined', n: 5, text: 'Mine five loads of ore, in any mine of the Bay' }],
      ends: [{ when: 'done', to: 'hall' }],
    },
    {
      id: 'hall',
      text: 'Go down into Grimsbane\'s deep hall',
      tasks: [{ do: ['say 1003', 'legend arena hulda'] }],
      objectives: [{ id: 'still', kind: 'act', ref: 'hulda-seam', text: 'Shore the bays and keep the lamps lit. Break her stall four times before three bays cave in.' }],
      talk: {
        _tamsin_: [
          { id: 'closed', by: '_tamsin_', say: 'The hall came down on you and you walked out of it? Then the seam is not done with you. Hold the survey and the way down opens again.', replies: [
            { text: 'Show me the way back down.', do: [{ stage: 'hall' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'after' }],
    },
    {
      id: 'after',
      text: 'Tell Tamsin Rook what became of Grimsbane\'s crew',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'told', kind: 'choose', ref: 'crew', text: 'Tell _tamsin_ what you found at the bottom of the mine' }],
      talk: {
        _tamsin_: [
          { id: 'back', by: '_tamsin_', say: 'You smell of lamp oil and old rock. You went past the line. What is down there?', replies: [
            { text: 'Fourteen names on the wall, and Hulda\'s. And the shape of a staff someone took, with Sifrit\'s mark on it.', do: [{ choose: ['crew', 'told'] }, { gold: 700 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
  ],
  outcomes: {
    success: { say: 1010, do: ['legend chapter 4'] },
    failure: { say: 1011 },
  },
};
