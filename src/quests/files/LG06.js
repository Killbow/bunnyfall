// The Legend of the Bay, chapter 6: Two Winters. Legend rank 6.
// Started by the Legend host (src/systems/legend/legendHost.js) once a character has earned rank 6's XP past Renown 50,
// not by a giver. With the Wabbajack in the Guild's vault, Selantha turns to the barrier. The only road anyone held
// into Cromwark ran past the outpost where Captain Edrin Hale kept the gate for two winters after the city fell. The
// Fighters Guild drew his rations and keeps his garrison's roll. The player turns back a raiding party anywhere in the
// Bay (the act `raid-repelled`, src/worldEvents/raidingParties.js: a town that holds pushes Rodney's blight back from
// it), and the road to the post opens. The post is Edrin's arena (src/systems/legend/edrin*.js): first his garrison
// tests the players at the gate, then they hold it beside him until dawn. Each act is credited to the whole party
// through party credit. Finishing the chapter claims Legend 6 (`legend chapter 6`).
//
// James's badge (LG01): `legend recall badge` reads what the character did with it, through legendMemory.js, and
// Edrin's words at the gate follow it. A character who finished chapter 1 before the choice was kept reads `unknown`.

export default {
  slug: 'LG06',
  title: 'Two Winters',
  switch: 'quests.legend',
  note: 'The Legend of the Bay, chapter 6. Boss: Captain Edrin Hale, the Half-Ration Knight, at his post on the road out of Cromwark.',
  cast: {
    _fg_: { place: 'local fighters' },
    _reeve_: { person: 'faction The_Fighters_Guild male local', at: '_fg_', name: 'Dunstan Reeve' },
    _roll_: { item: 'letter' },
  },
  messages: {
    1001: [
      'A courier in the green of the Adventurers Guild finds you again, with a note in Selantha Virelith\'s own hand.',
      '"The staff is in the vault. Now the barrier. There was one road into Cromwark anyone ever held, past the',
      'outpost where Captain Edrin Hale kept the gate two winters after the city fell. None of my scouts come back',
      'from it. The Fighters Guild fed his garrison. Their quartermaster Dunstan Reeve is at _fg_ in __fg_."',
    ],
    1002: [
      'The roll of Hale\'s Post: forty names in a quartermaster\'s hand, rations struck to half in the first winter,',
      'and at the bottom Edrin Hale\'s own seal. The road to the post runs through Rodney\'s blight. Turn back a',
      'raiding party anywhere in the Bay, and the blight falls back far enough to walk it.',
    ],
    1003: [
      'The town holds, and the blight draws back from the roads around it. Far up one of them, in snow that never',
      'melts, you see a wall with a gate in it, and on the wall a man in a frosted helm, still on watch.',
    ],
    1004: [
      'The night comes down the road out of the blight. The braziers are lit and Edrin Hale stands at his gate.',
    ],
    1005: [
      'The garrison of Hale\'s Post lies under the snow by its gate, finished. The Guild will hold the road from here.',
      'Dunstan Reeve keeps the roll at _fg_ in __fg_, and should hear how the watch ended.',
    ],
    1010: [
      'Dunstan Reeve writes "relieved" across the roll of Hale\'s Post, and seals it under Edrin\'s own seal.',
      'The Adventurers Guild takes the outpost as its foothold at the barrier, and Edrin\'s last report goes to',
      'Selantha Virelith: the barrier has an anchor. In the halls of the Guild, someone adds a page to your account.',
    ],
    1011: [
      'Somewhere on the road out of Cromwark, a garrison is still on watch.',
    ],
  },
  stages: [
    {
      id: 'roll',
      text: 'Find the Fighters Guild quartermaster who kept Hale\'s Post fed',
      tasks: [{ do: ['say 1001', 'legend recall badge'] }],
      objectives: [{ id: 'reach', kind: 'go', ref: '_fg_', text: 'Go to _fg_ in __fg_' }],
      ends: [{ when: 'done', to: 'reeve' }],
    },
    {
      id: 'reeve',
      text: 'Ask Dunstan Reeve about Edrin Hale\'s garrison',
      objectives: [{ id: 'ask', kind: 'talk', ref: '_reeve_', text: 'Ask _reeve_ about the garrison of Hale\'s Post' }],
      talk: {
        _reeve_: [
          { id: 'post', by: '_reeve_', say: 'Hale\'s Post? We fed it for two winters. Half rations, then less. Every cart came back with refugees in it, and Edrin never once asked to come off the wall.', replies: [
            { text: 'Selantha\'s scouts do not come back from it.', to: 'scouts' },
          ] },
          { id: 'scouts', by: '_reeve_', say: 'No. The last cart came back empty. The driver said the garrison was still at the gate, and they were all dead, and they challenged him anyway.', replies: [
            { text: 'Did a messenger called James come from there?', to: 'james', gate: { choice: ['badge', 'returned'] } },
            { text: 'I carry a Fighters Guild badge. James\'s. He came from there.', to: 'james', gate: { choice: ['badge', 'kept'] } },
            { text: 'A messenger called James came from there, once.', to: 'james', gate: { choice: ['badge', 'unknown'] } },
          ] },
          { id: 'james', by: '_reeve_', say: 'James. Edrin sent him with the garrison\'s plea, the night the city closed. If Edrin hears that name from you, he may stop long enough to listen. Take the roll, and get up that road.', replies: [
            { text: 'I will relieve the garrison.', do: [{ give: '_roll_' }, { choose: ['roll', 'taken'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice roll is taken', to: 'line' }],
    },
    {
      id: 'line',
      text: 'Push the blight back: turn back a raiding party',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'raid', kind: 'act', ref: 'raid-repelled', text: 'Turn back a raiding party, anywhere in the Bay' }],
      ends: [{ when: 'done', to: 'gate' }],
    },
    {
      id: 'gate',
      text: 'Go up the road to Hale\'s Post and earn Edrin Hale\'s trust',
      tasks: [{ do: ['say 1003', 'legend arena edrin'] }],
      objectives: [{ id: 'trust', kind: 'act', ref: 'edrin-trust', text: 'Make the four crossbowmen kneel without killing them.' }],
      talk: {
        _reeve_: [
          { id: 'back', by: '_reeve_', say: 'You came back down the road? Edrin is still on his wall, then. Hold the roll up where he can see it and go again.', replies: [
            { text: 'Show me the road again.', do: [{ stage: 'gate' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'dawn' }],
    },
    {
      id: 'dawn',
      text: 'Hold the gate beside Edrin Hale until dawn',
      tasks: [{ do: ['say 1004', 'legend arena edrin dawn'] }],
      objectives: [{ id: 'watch', kind: 'act', ref: 'edrin-dawn', text: 'Keep the braziers lit and hold the gate until dawn, then answer Edrin.' }],
      talk: {
        _reeve_: [
          { id: 'back', by: '_reeve_', say: 'The night drove you off the gate? It comes every night. Go back up before the next one.', replies: [
            { text: 'Show me the road again.', do: [{ stage: 'dawn' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'after' }],
    },
    {
      id: 'after',
      text: 'Tell Dunstan Reeve how Edrin Hale\'s watch ended',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'told', kind: 'choose', ref: 'watch', text: 'Tell _reeve_ how the watch at Hale\'s Post ended' }],
      talk: {
        _reeve_: [
          { id: 'end', by: '_reeve_', say: 'You have snow on you that has no business being on anyone in this season. Is it done?', replies: [
            { text: 'It is done. They held until dawn, and then they lay down. The road is the Guild\'s now.', do: [{ choose: ['watch', 'told'] }, { gold: 900 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
  ],
  outcomes: {
    success: { say: 1010, do: ['legend chapter 6'] },
    failure: { say: 1011 },
  },
};
