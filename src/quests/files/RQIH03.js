// Regional quests of the Ilessan Hills, 3 of 10: woodcutting. Lammarket.
// Bertrand Crewe's lambing fold blew down in a storm, a week before lambing. His neighbour Rosa Penn lost hers in the
// same night and is too proud to ask. The quest's work is woodcutting (the act `wood-chopped`, src/professions/treeHost.js)
// for new hurdles; then the player decides whether Rosa gets a share of them.

export default {
  slug: 'RQIH03',
  title: 'Hurdles Before Lambing',
  switch: 'quests.ilessan',
  note: 'Ilessan Hills. Mechanic: woodcutting (wood-chopped) for hurdles, then share them with a proud neighbour or not.',
  cast: {
    _home_: { place: 'building 498174857:65537', name: 'The Fold-Keeper\'s House' },
    _bertrand_: { person: 'group Resident3 male local', at: '_home_', name: 'Bertrand Crewe' },
    _penn_: { place: 'local house2' },
    _rosa_: { person: 'group Resident2 female local', at: '_penn_', name: 'Rosa Penn' },
  },
  pickup: { by: 'giver', who: '_bertrand_' },
  rumours: [
    'That storm flattened every sheep fold on the Lammarket side of the hill. Bertrand Crewe at the Fold-Keeper\'s House is beside himself.',
    'Lambing\'s a week off and Bertrand Crewe has nowhere to put his ewes. He\'ll pay for timber, I hear.',
    'Rosa Penn lost her fold in the storm too, but you won\'t hear her complain. She\'d sooner freeze.',
  ],
  messages: {
    1001: [
      'Broken hurdles are stacked against the wall of _home_, split and rotten. The man sorting through them is looking',
      'for one good piece and not finding it.',
    ],
    1002: [
      'Bertrand needs fresh wood for hurdles, eight loads of it. Any tree will do, as long as the wood is sound.',
    ],
    1003: [
      'That\'s enough wood for a fold, maybe a bit more. On your way back you pass Rosa Penn\'s yard, where the old fold',
      'lies flat in the mud. Rosa Penn lives at _penn_. Bertrand Crewe is waiting at _home_.',
    ],
    1004: [
      'Rosa Penn has her wood. Bertrand Crewe is waiting at _home_.',
    ],
    1010: [
      'The ewes in Lammarket are lambing under new hurdles this spring.',
    ],
    1011: [
      'Bertrand Crewe lost half his lambs in the cold this spring.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the fold-keeper of Lammarket',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_bertrand_', text: 'Talk to _bertrand_' }],
      talk: {
        _bertrand_: [
          { id: 'hello', by: '_bertrand_', say: 'Look at this. Rotten through. The storm took the fold down in one night, and the ewes start lambing in a week. A week!', replies: [
            { text: 'What do you need?', to: 'need' },
            { text: 'Some of these could be mended with new stakes.', gate: { skill: 'Axe', at: 25 }, to: 'mend', else: 'need' },
            { text: 'Bad luck. I have to go.' },
          ] },
          { id: 'mend', by: '_bertrand_', say: 'You know wood, then. Maybe two of them. The rest is kindling. I still need fresh timber, and plenty.', replies: [
            { text: 'How much?', to: 'need' },
          ] },
          { id: 'need', by: '_bertrand_', say: 'Eight good loads. I\'d cut it myself, but my back went at harvest and hasn\'t come back. Bring me the wood and I\'ll pay you fair.', replies: [
            { text: 'I\'ll cut it for you.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Find someone else.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'chop' }],
    },
    {
      id: 'chop',
      text: 'Cut timber for Bertrand Crewe\'s new fold',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'wood', kind: 'act', ref: 'wood-chopped', n: 8, text: 'Chop eight loads of wood, from any tree' }],
      ends: [{ when: 'done', to: 'share' }],
    },
    {
      id: 'share',
      text: 'Decide who gets the timber',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'share', kind: 'choose', ref: 'wood', text: 'Bring all the wood to _bertrand_, or offer _rosa_ a share' }],
      talk: {
        _bertrand_: [
          { id: 'back', by: '_bertrand_', say: 'That\'s good timber! I can have a fold up by tomorrow night. There\'s even a bit left over.', replies: [
            { text: 'It\'s all yours. Here.', do: [{ choose: ['wood', 'kept'] }, { gold: 250 }, { stage: 'success' }] },
            { text: 'Rosa Penn lost her fold too. Can she have what\'s left?', to: 'rosa' },
          ] },
          { id: 'rosa', by: '_bertrand_', say: 'Rosa? She hasn\'t said a word to me in ten years, not since the business with the ram. Well. Her ewes didn\'t do anything to me. Go and ask her. She won\'t take it from me.', replies: [
            { text: 'I\'ll ask her.' },
          ] },
        ],
        _rosa_: [
          { id: 'hello', by: '_rosa_', say: 'If you\'re selling something, I\'m not buying. If you\'re pitying something, I\'m not having that either.', replies: [
            { text: 'Bertrand Crewe has timber left over for your fold.', to: 'pride' },
            { text: 'Good day.' },
          ] },
          { id: 'pride', by: '_rosa_', say: 'Crewe? Crewe sent you? Ha. Ten years he\'s owed me an apology. I suppose a fold will do instead. Tell him... no. Don\'t tell him anything. Just put the wood by the gate.', replies: [
            { text: 'I\'ll leave it by the gate.', do: [{ choose: ['wood', 'shared'] }, { gold: 100 }], to: 'thanks' },
            { text: 'Never mind.' },
          ] },
          { id: 'thanks', by: '_rosa_', say: 'There, that\'s for your trouble. Now go and tell Crewe his wood\'s been put to use, before I change my mind.', replies: [
            { text: 'I will.' },
          ] },
        ],
      },
      ends: [{ when: 'choice wood is shared', to: 'told' }],
    },
    {
      id: 'told',
      text: 'Tell _bertrand_ that Rosa took the wood',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'told', kind: 'talk', ref: '_bertrand_', text: 'Go back to _bertrand_' }],
      talk: {
        _bertrand_: [
          { id: 'told', by: '_bertrand_', say: 'She took it? Rosa Penn took something from me? Well, I never. Here\'s your pay. Maybe I\'ll go round with a bottle after lambing.', replies: [
            { text: 'Maybe you should.', do: [{ gold: 200 }, { stage: 'success' }] },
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
