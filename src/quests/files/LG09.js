// The Legend of the Bay, chapter 9: Those Who Stayed. Legend rank 9.
// Started by the Legend host (src/systems/legend/legendHost.js) once a character has earned rank 9's XP past Renown 50,
// not by a giver. Ysmay, now a door, sends word that someone inside the veil marks doors with the reeve's sign, the one
// at the foot of the plea James carried in chapter 1. Hollis Grane of the Fighters Guild, who keeps James's line in
// the ledger, has the plea's copy. The trail runs to the Heart of the Cromwark reach (the act `cromwark-heart`, noted
// by src/world/wild/cromwarkHost.js when a player walks into the Heart), where Ysmay's door opens on the square at the
// heart of the dead city (src/systems/legend/ilsabet*.js). There Ilsabet Corrow, the reeve, hides the last of her
// people, and nobody may strike her: the players light lanterns until she can be seen, and read her own plea to her.
// What the character did with James's badge (`badge`, kept by LG01 through legendMemory.js) changes what she says.
// Each act is credited to the whole party through party credit. Finishing the chapter claims Legend 9
// (`legend chapter 9`).

export default {
  slug: 'LG09',
  title: 'Those Who Stayed',
  switch: 'quests.legend',
  note: 'The Legend of the Bay, chapter 9. Not a boss to fight: Ilsabet Corrow, the reeve of the city, the watching presence at the heart of the veil.',
  cast: {
    _fg_: { place: 'local fighters' },
    _hollis_: { person: 'faction The_Fighters_Guild male local', at: '_fg_', name: 'Hollis Grane' },
  },
  messages: {
    1001: [
      'A Guild courier brings a note from Selantha Virelith. "Ysmay Arden has sent word back through her door.',
      'Inside the veil, someone is painting a mark on the doors of the dead city, the same mark that is at the',
      'bottom of the plea James carried: the reeve\'s. Hollis Grane copied James\'s letters, the plea among them. He',
      'is at _fg_ in __fg_."',
    ],
    1002: [
      'The reeve\'s marks lead to the Heart of the Cromwark reach, high in the Wrothgarian Mountains, where the haze',
      'is thickest. Walk into the Heart, and Ysmay will open her door for you there.',
    ],
    1003: [
      'In the Heart, the haze parts like a curtain, and a door of woven light stands where Ysmay said it would be.',
    ],
    1004: [
      'The square is quiet behind you. The plea James carried has finally reached the person who wrote it. Hollis',
      'Grane will want to hear, at _fg_ in __fg_.',
    ],
    1010: [
      'Hollis Grane writes one more word next to James\'s name in the ledger: delivered. Selantha\'s couriers go into',
      'the veil with bread and blankets, and come back with the names of everyone in the square. Selantha adds',
      'every one of them to her account of Cromwark.',
    ],
    1011: [
      'Somewhere in the haze, someone is still watching the dark for the people she hides.',
    ],
  },
  stages: [
    {
      id: 'word',
      text: 'Find out who marks the doors inside the veil',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'reach', kind: 'go', ref: '_fg_', text: 'Go to _fg_ in __fg_' }],
      ends: [{ when: 'done', to: 'hollis' }],
    },
    {
      id: 'hollis',
      text: 'Ask Hollis Grane about the plea James carried',
      objectives: [{ id: 'ask', kind: 'talk', ref: '_hollis_', text: 'Ask _hollis_ about the plea' }],
      talk: {
        _hollis_: [
          { id: 'plea', by: '_hollis_', say: 'I copied every letter James carried into the ledger before they went to the Guild. Here\'s the plea. Read the bottom of it.', replies: [
            { text: '"We are still here. Ilsabet Corrow, reeve."', to: 'reeve' },
          ] },
          { id: 'reeve', by: '_hollis_', say: 'The reeve of the city. If her mark is on doors in there, then someone\'s been answering for her all these years. Go and see who. And take the plea. It was always meant to be read to someone.', replies: [
            { text: 'I\'ll take it to her.', do: [{ choose: ['plea', 'taken'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice plea is taken', to: 'heart' }],
    },
    {
      id: 'heart',
      text: 'Walk into the Heart of the Cromwark reach',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'heart', kind: 'act', ref: 'cromwark-heart', text: 'Walk into the Heart of the Cromwark reach, in the Wrothgarian Mountains.' }],
      ends: [{ when: 'done', to: 'square' }],
    },
    {
      id: 'square',
      text: 'Go through Ysmay\'s door to the square at the heart of the city',
      tasks: [{ do: ['say 1003', 'legend arena ilsabet'] }],
      objectives: [{ id: 'answered', kind: 'act', ref: 'ilsabet-answered', text: 'Light the lanterns around the square, then read the plea to the one who watches over it.' }],
      talk: {
        _hollis_: [
          { id: 'back', by: '_hollis_', say: 'You came back with the plea still in your hand. Will you try again?', replies: [
            { text: 'Take me back through Ysmay\'s door.', do: [{ stage: 'square' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'after' }],
    },
    {
      id: 'after',
      text: 'Tell Hollis Grane the plea was delivered',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'told', kind: 'choose', ref: 'square', text: 'Tell _hollis_ who was waiting for the plea' }],
      talk: {
        _hollis_: [
          { id: 'end', by: '_hollis_', say: 'Well? Was anyone there?', replies: [
            { text: 'Ilsabet Corrow and her people. She heard her own plea read out, and they came out of the haze.', do: [{ choose: ['square', 'told'] }, { gold: 1200 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
  ],
  outcomes: {
    success: { say: 1010, do: ['legend chapter 9'] },
    failure: { say: 1011 },
  },
};
