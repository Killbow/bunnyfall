// Regional quests of the Ilessan Hills, 4 of 10: foraging. Longville.
// Maelys Oakden's flock has the scab, brought in by a ram she bought off a drover. She can't afford to lose the clip.
// The quest's work is foraging (the act `herb-gathered`, src/professions/foragingInstall.js) for a sheep wash; then
// the player mixes it, or a Medical hand mixes it better, and they dip the flock together.

export default {
  slug: 'RQIH04',
  title: 'The Sheep Wash',
  switch: 'quests.ilessan',
  note: 'Ilessan Hills. Mechanic: foraging (herb-gathered) for a sheep wash, then dipping the flock; Medical makes it stronger.',
  cast: {
    _home_: { place: 'building 620887230:2', name: 'The Shearers\' House' },
    _maelys_: { person: 'group Resident4 female local', at: '_home_', name: 'Maelys Oakden' },
  },
  pickup: { by: 'giver', who: '_maelys_' },
  rumours: [
    'Maelys Oakden\'s sheep are scratching themselves raw. She bought a ram off a drover and got more than she paid for.',
    'If Maelys Oakden can\'t clear the scab from her flock, there\'ll be no wool from the Shearers\' House this year.',
    'The old wash for scab is just green stuff from the hedges, boiled up. Maelys knows how. She just can\'t leave the flock to pick it.',
  ],
  messages: {
    1001: [
      'Tufts of dirty wool lie all over the floor of _home_. Outside, sheep rub themselves against the fence posts.',
      'A young woman with scratched arms is boiling water in a cauldron.',
    ],
    1002: [
      'Maelys needs six bundles of wild plants for the wash. Anything green and bitter will do; she\'ll sort out what',
      'works. She can\'t leave the flock, so the picking is up to you.',
    ],
    1003: [
      'Your pack is stuffed with leaves and stems that stain your fingers. Maelys Oakden has the water boiling at _home_.',
    ],
    1010: [
      'The flock at the Shearers\' House in Longville is clean, and Maelys Oakden is selling her wool.',
    ],
    1011: [
      'The Shearers\' House in Longville had no wool to sell this year.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the shepherd of Longville',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_maelys_', text: 'Talk to _maelys_' }],
      talk: {
        _maelys_: [
          { id: 'hello', by: '_maelys_', say: 'Don\'t touch anything. It\'s scab, and it spreads. I bought a ram off a drover at the spring fair and he brought it with him. Now the whole flock\'s got it.', replies: [
            { text: 'Can it be cured?', to: 'cure' },
            { text: 'Scab mites. They hate anything bitter, don\'t they?', gate: { skill: 'Medical', at: 25 }, to: 'bitter', else: 'cure' },
            { text: 'I\'ll keep my distance, then.' },
          ] },
          { id: 'bitter', by: '_maelys_', say: 'They do. You know a bit about it. My gran used to boil up hedge plants and dip the flock in it. It stinks, and it works.', replies: [
            { text: 'What do you need?', to: 'cure' },
          ] },
          { id: 'cure', by: '_maelys_', say: 'A wash. Six good bundles of wild plants, boiled down. But I can\'t leave them, not while they\'re like this. If you\'ll do the picking, I\'ll pay you out of the wool money.', replies: [
            { text: 'I\'ll pick them.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not today.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'gather' }],
    },
    {
      id: 'gather',
      text: 'Gather wild plants for the sheep wash',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'herbs', kind: 'act', ref: 'herb-gathered', n: 6, text: 'Gather six wild plants, anywhere' }],
      ends: [{ when: 'done', to: 'dip' }],
    },
    {
      id: 'dip',
      text: 'Help _maelys_ dip the flock',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'dip', kind: 'choose', ref: 'wash', text: 'Bring the plants to _maelys_ and help with the wash' }],
      talk: {
        _maelys_: [
          { id: 'back', by: '_maelys_', say: 'Oh, that\'s a good lot. Tip it in. Now, how strong do we make it?', replies: [
            { text: 'Your gran\'s way. You know it best.', do: [{ choose: ['wash', 'gran'] }], to: 'gran' },
            { text: 'Let me mix it. Less of the dock, more of the bitter stuff.', gate: { skill: 'Medical', at: 35 }, do: [{ choose: ['wash', 'strong'] }], to: 'strong', else: 'gran' },
          ] },
          { id: 'gran', by: '_maelys_', say: 'Right. Hold that one by the horns. In she goes. And out. Next! It\'ll take two dips, but it\'ll clear.', replies: [
            { text: 'That\'s the last of them.', to: 'paid' },
          ] },
          { id: 'strong', by: '_maelys_', say: 'You\'re right, that\'s better than gran\'s. Look, they\'ve stopped scratching already. One dip will do it.', replies: [
            { text: 'That\'s the last of them.', to: 'paid-more' },
          ] },
          { id: 'paid', by: '_maelys_', say: 'You stink worse than they do. Here. It\'s not wool money yet, but it will be.', replies: [
            { text: 'Good luck at shearing.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
          { id: 'paid-more', by: '_maelys_', say: 'One dip! That\'s a week saved. Here, and a bit extra. Don\'t argue.', replies: [
            { text: 'Good luck at shearing.', do: [{ gold: 250 }, { stage: 'success' }] },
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
