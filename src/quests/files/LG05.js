// The Legend of the Bay, chapter 5: The Lost Staff. Legend rank 5.
// Started by the Legend host (src/systems/legend/legendHost.js) once a character reaches Renown 50, not by a giver.
// Hulda's empty hollow carried Sifrit's mark. The Mages Guild keeps the records of the people who followed Rodney into
// Cromwark, and one of them, Aldous Vane, was last seen in the mountains. The player cleanses an elite dungeon and fells
// Sifrit as usual (the act `sifrit-felled`, src/systems/eliteDungeons/edFight.js); as she falls, her crack opens wider
// and the player follows it into a grey hall where Aldous holds the Wabbajack (src/systems/legend/aldous*.js). The staff
// picks his form, and each form is answered differently. Each act is credited to the whole party through party credit.
// Finishing the chapter claims Legend 5 (`legend chapter 5`).
//
// The walkthrough says "the Guild's records" without naming the guild. The records sit with the Mages Guild here,
// because a quest place can name a Mages Guild hall in any town and the Adventurers Guild's hall is not a quest place.

export default {
  slug: 'LG05',
  title: 'The Lost Staff',
  switch: 'quests.legend',
  note: 'The Legend of the Bay, chapter 5. Boss: Aldous Vane, the Wabbajack\'s Last Hand, in the grey hall beyond Sifrit\'s court.',
  cast: {
    _mg_: { place: 'local magery' },
    _ilse_: { person: 'faction The_Mages_Guild female local', at: '_mg_', name: 'Ilse Varrow' },
    _ledger_: { item: 'letter' },
  },
  messages: {
    1001: [
      'Another note from Selantha Virelith reaches you by Guild courier. "The hollow in Grimsbane\'s hall had',
      'Sifrit\'s mark in it. So Sifrit has the staff, and someone carries it for her, because she won\'t touch it',
      'herself. The Mages Guild keeps the names of everyone who followed Rodney into Cromwark. Their archivist,',
      'Ilse Varrow, is at _mg_ in __mg_. Find out whose name she hasn\'t crossed off."',
    ],
    1002: [
      'Ilse Varrow\'s ledger lists everyone who followed Rodney into Cromwark, and every name but one is crossed',
      'out: Aldous Vane, of a good family, last seen running from the city into the mountains where Sifrit holds',
      'her court. Cleanse an elite dungeon and cut Sifrit down. When she falls, watch where she goes.',
    ],
    1003: [
      'Sifrit falls, and this time she doesn\'t just fade. The crack she came through tears wider and she slips into',
      'it. Through the gap behind her you see a grey hall, and you hear something laughing.',
    ],
    1004: [
      'The Wabbajack lies on the grey floor where Aldous dropped it, still laughing quietly to itself. You carry it',
      'out at arm\'s length. Nobody should hold it for long, so it will go to the Adventurers Guild. First, though,',
      'Ilse Varrow will want to know what became of the last name in her ledger. She is at _mg_ in __mg_.',
    ],
    1010: [
      'Ilse Varrow writes "fled, alive" beside Aldous Vane\'s name and leaves it uncrossed. The Wabbajack goes down',
      'into the Adventurers Guild\'s deepest vault, and Selantha Virelith seals the door herself. Then she adds the',
      'chapter to her account of Cromwark.',
    ],
    1011: [
      'Somewhere beyond Sifrit\'s court, a staff is still laughing.',
    ],
  },
  stages: [
    {
      id: 'records',
      text: 'Find the Mages Guild archivist who keeps the names of Rodney\'s followers',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'reach', kind: 'go', ref: '_mg_', text: 'Go to _mg_ in __mg_' }],
      ends: [{ when: 'done', to: 'ledger' }],
    },
    {
      id: 'ledger',
      text: 'Ask Ilse Varrow which of Rodney\'s followers is still unaccounted for',
      objectives: [{ id: 'ask', kind: 'talk', ref: '_ilse_', text: 'Ask _ilse_ about the names in her ledger' }],
      talk: {
        _ilse_: [
          { id: 'names', by: '_ilse_', say: 'Rodney\'s followers? Forty-one of them walked into Cromwark with him. I\'ve crossed out forty. The Bay is always quick to tell us who\'s dead.', replies: [
            { text: 'Who is the forty-first?', to: 'aldous' },
          ] },
          { id: 'aldous', by: '_ilse_', say: 'Aldous Vane. A younger son with good manners and no talent, who wanted to matter. He ran when the city fell. Hunters saw him in the mountains afterwards, carrying a staff and talking to it.', replies: [
            { text: 'Where in the mountains?', to: 'court' },
          ] },
          { id: 'court', by: '_ilse_', say: 'Where Sifrit holds her court. Whenever someone cuts her down, she slips away somewhere to heal. Cut her down, follow her, and you\'ll find him. Take the ledger page. If he\'s alive, I\'d like to know.', replies: [
            { text: 'I\'ll find him.', do: [{ give: '_ledger_' }, { choose: ['ledger', 'taken'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice ledger is taken', to: 'cleanse' }],
    },
    {
      id: 'cleanse',
      text: 'Cleanse an elite dungeon and cut Sifrit down',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'sifrit', kind: 'act', ref: 'sifrit-felled', text: 'Cleanse an elite dungeon and fell Sifrit in her court' }],
      ends: [{ when: 'done', to: 'rift' }],
    },
    {
      id: 'rift',
      text: 'Follow Sifrit\'s rift into the grey hall',
      tasks: [{ do: ['say 1003', 'legend arena aldous'] }],
      objectives: [{ id: 'staff', kind: 'act', ref: 'wabbajack-found', text: 'Beat every shape the staff turns Aldous into, until it lets go of him.' }],
      talk: {
        _ilse_: [
          { id: 'closed', by: '_ilse_', say: 'The rift closed on you? It\'s still open somewhere. She can\'t help that. Hold up the ledger page and it\'ll find you again.', replies: [
            { text: 'Show me the way back.', do: [{ stage: 'rift' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'after' }],
    },
    {
      id: 'after',
      text: 'Tell Ilse Varrow what became of Aldous Vane',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'told', kind: 'choose', ref: 'aldous', text: 'Tell _ilse_ what became of the last name in her ledger' }],
      talk: {
        _ilse_: [
          { id: 'back', by: '_ilse_', say: 'You look like something very large has been laughing at you. Is Aldous Vane dead?', replies: [
            { text: 'No. The staff let go of him, and he ran into Sifrit\'s rift. The staff is going to the Adventurers Guild.', do: [{ choose: ['aldous', 'told'] }, { gold: 800 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
  ],
  outcomes: {
    success: { say: 1010, do: ['legend chapter 5'] },
    failure: { say: 1011 },
  },
};
