// Regional quests of the Alik'r Desert, 6 of 10: a death mask from a tomb. Tsetissiara.
// Robbers took the death mask of Tsetissiara's founder from his tomb, and the town's luck went with it, says the tomb-
// keeper Yusra. The quest's work is a dungeon delve for one item; the founder's guardian rises when the mask is lifted
// and must be put down; then the mask goes back to the tomb, or the keeper is told the truth about it.

export default {
  slug: 'RQAK06',
  title: 'The Founder\'s Face',
  switch: 'quests.alikr',
  note: 'Alik\'r region. Mechanic: dungeon delve for a death mask, a guardian that rises when it is taken, then the truth or the legend.',
  cast: {
    _home_: { place: 'building 252128714:65793', name: 'The Tomb-Keeper\'s House' },
    _yusra_: { person: 'group Cleric female local', at: '_home_', name: 'Yusra Tsetis' },
    _dng_: { place: 'remote dungeon' },
    _mask_: { item: 'mummy_wrappings' },
    _guard_: { foe: 'is 1 Mummy' },
  },
  pickup: { by: 'giver', who: '_yusra_' },
  rumours: [
    'Since robbers took the founder\'s mask from his tomb, every well in Tsetissiara has gone bitter. Yusra, at the Tomb-Keeper\'s House, says it is no coincidence.',
    'The founder of Tsetissiara was buried with a mask of beaten gold. They say his guardian sleeps under it.',
    'Grave robbers are fools in the Alik\'r. The old dead here do not stay down.',
  ],
  messages: {
    1001: [
      'Lamps burn in every niche of _home_, around painted portraits of men and women long dead. In the middle of the',
      'room is one empty niche. The tomb-keeper is dusting it.',
    ],
    1002: [
      'The robbers sold the jewels off the founder\'s grave goods and hid the mask, too famous to sell, in _dng_. You',
      'mark it on your map.',
    ],
    1003: [
      'The mask is wrapped in linen, old and brown. Under it the gold is dull, and the face is not a king\'s; it is a',
      'tired, ordinary man\'s. Something in the dark behind you starts to move.',
    ],
    1004: [
      'The founder\'s guardian lies still. The mask is in your pack. Yusra Tsetis is waiting at _home_.',
    ],
    1010: [
      'The founder\'s mask is back in its niche in Tsetissiara, and the wells are sweet again, or the town believes so.',
    ],
    1011: [
      'The founder of Tsetissiara has no face.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the tomb-keeper of Tsetissiara',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_yusra_', text: 'Talk to _yusra_' }],
      talk: {
        _yusra_: [
          { id: 'hello', by: '_yusra_', say: 'The founder\'s face. Gold, and wrapped, and older than the town. Robbers took it from his tomb, and since then the wells have tasted of iron.', replies: [
            { text: 'Where did they take it?', to: 'where' },
            { text: 'A mask cannot sour a well. Robbers digging in the old tomb shafts can.', gate: { skill: 'Medical', at: 30 }, to: 'shafts', else: 'where' },
            { text: 'Wells go bitter.' },
          ] },
          { id: 'shafts', by: '_yusra_', say: 'The tomb shafts run under the wells. Maybe. You may be right. I would still like his face back where it belongs.', replies: [
            { text: 'Then I will bring it back.', to: 'where' },
          ] },
          { id: 'where', by: '_yusra_', say: 'I know where it went. Be careful lifting it. The founder\'s guardian was buried under him, and does not like strangers touching his face.', replies: [
            { text: 'I will bring it back.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'delve' }],
    },
    {
      id: 'delve',
      text: 'Recover the founder\'s death mask',
      tasks: [{ do: ['place item _mask_ at _dng_', 'reveal _dng_', 'say 1002'] }],
      objectives: [{ id: 'mask', kind: 'find', ref: '_mask_', text: 'Find the founder\'s death mask in _dng_' }],
      ends: [{ when: 'done', to: 'guardian' }],
    },
    {
      id: 'guardian',
      text: 'The guardian wakes',
      tasks: [{ do: ['say 1003', 'create foe _guard_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'guard', kind: 'defeat', ref: '_guard_', n: 1, text: 'Put the founder\'s guardian back to sleep' }],
      ends: [{ when: 'done', to: 'home' }],
    },
    {
      id: 'home',
      text: 'Bring the founder\'s face home',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'home', kind: 'choose', ref: 'face', text: 'Give the mask to _yusra_' }],
      talk: {
        _yusra_: [
          { id: 'back', by: '_yusra_', say: 'His face. Let me see. Oh. It is not what the paintings show. He looks tired. Is that what he looked like?', replies: [
            { text: 'It is. An ordinary man who built a town.', do: [{ take: '_mask_' }, { choose: ['face', 'truth'] }], to: 'truth' },
            { text: 'The gold has dulled. He was a king in it once.', do: [{ take: '_mask_' }, { choose: ['face', 'legend'] }], to: 'legend' },
          ] },
          { id: 'truth', by: '_yusra_', say: 'An ordinary man. I like him better. I will paint him that way. Here, from the tomb fund; he would want it paid.', replies: [
            { text: 'Rest well, founder.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'legend', by: '_yusra_', say: 'A king, once. Yes. I will polish it. Here, from the tomb fund.', replies: [
            { text: 'Rest well, founder.', do: [{ gold: 300 }, { stage: 'success' }] },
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
