// Regional quests of Satakalaam, 6 of 10: the garrison horn. Aguhzar.
// Every year Aguhzar blew its old garrison horn on the day the town held its walls, until bandits took it from the
// watch-fort. Kamal Yassid, the last of the old garrison, wants it found and blown once where it was lost, as the
// custom says. The quest's work is a dungeon item and then using it there (the objective kind `use`); the noise
// wakes the fort's dead, who must be put down, before the horn goes home.

export default {
  slug: 'RQSK06',
  title: 'The Garrison Horn',
  switch: 'quests.satakalaam',
  note: 'Satakalaam region. Mechanic: find a horn in a dungeon and blow it there, then fight what it wakes.',
  cast: {
    _home_: { place: 'building 150261230:65536', name: 'The Old Soldier\'s House' },
    _kamal_: { person: 'group Resident4 male local', at: '_home_', name: 'Kamal Yassid' },
    _dng_: { place: 'remote dungeon' },
    _horn_: { item: 'horn' },
    _dead_: { foe: 'is 3 Skeletal_warrior' },
  },
  pickup: { by: 'giver', who: '_kamal_' },
  rumours: [
    'Aguhzar hasn\'t heard its garrison horn in six years, not since the bandits took it. Old Kamal Yassid still talks about it. The Old Soldier\'s House.',
    'Kamal Yassid served in the garrison when it was still a garrison. He\'s the last one left.',
    'They say the old horn has to be blown where it was lost before it can come home. Kamal believes it, anyway.',
  ],
  messages: {
    1001: [
      'A spear and a dented helmet hang over the fireplace in _home_. An old man in a faded garrison sash is polishing',
      'the helmet, though it\'s already clean.',
    ],
    1002: [
      'The bandits who took the horn ran to _dng_. Kamal marks it on your map.',
    ],
    1003: [
      'The horn is battered brass, with the town\'s mark scratched near the mouthpiece. Kamal said to blow it here,',
      'where it was lost.',
    ],
    1004: [
      'The note echoes down every passage. Something answers with the scrape of old bones.',
    ],
    1005: [
      'The dead lie still. Bring the horn home to Kamal Yassid at _home_.',
    ],
    1010: [
      'Aguhzar\'s garrison horn sounded over the town again this year.',
    ],
    1011: [
      'Aguhzar\'s garrison horn is still lost.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the old soldier of Aguhzar',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_kamal_', text: 'Talk to _kamal_' }],
      talk: {
        _kamal_: [
          { id: 'hello', by: '_kamal_', say: 'Sit down if you like. I don\'t get many visitors. People think I only talk about the old days, and they\'re right.', replies: [
            { text: 'Tell me about the old days.', to: 'horn' },
            { text: 'That sash. You were in the garrison?', gate: { skill: 'Etiquette', at: 30 }, to: 'sash', else: 'horn' },
            { text: 'Another time.' },
          ] },
          { id: 'sash', by: '_kamal_', say: 'Thirty years. There were forty of us once. Now there\'s me and a helmet. Thank you for asking. Nobody asks.', replies: [
            { text: 'What happened?', to: 'horn' },
          ] },
          { id: 'horn', by: '_kamal_', say: 'Every year we blew the garrison horn from the wall, for the day the town held. Bandits took it from the old fort six years ago. The town hasn\'t heard it since.', replies: [
            { text: 'I\'ll get it back.', to: 'custom' },
          ] },
          { id: 'custom', by: '_kamal_', say: 'One thing. When you find it, blow it right there. A thing that\'s lost has to say where it is before it can come home. My old captain used to say that.', replies: [
            { text: 'I\'ll blow it where I find it.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'delve' }],
    },
    {
      id: 'delve',
      text: 'Find the garrison horn',
      tasks: [{ do: ['place item _horn_ at _dng_', 'reveal _dng_', 'say 1002'] }],
      objectives: [{ id: 'horn', kind: 'find', ref: '_horn_', text: 'Find the garrison horn in _dng_' }],
      ends: [{ when: 'done', to: 'blow' }],
    },
    {
      id: 'blow',
      text: 'Blow the horn where it was lost',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'blow', kind: 'use', ref: '_horn_', text: 'Use the garrison horn' }],
      ends: [{ when: 'done', to: 'woken' }],
    },
    {
      id: 'woken',
      text: 'Something answers the horn',
      tasks: [{ do: ['say 1004', 'create foe _dead_ every 0 minutes 1 times with 100% success'] }],
      objectives: [{ id: 'dead', kind: 'defeat', ref: '_dead_', n: 3, text: 'Put down the dead the horn woke' }],
      ends: [{ when: 'done', to: 'home' }],
    },
    {
      id: 'home',
      text: 'Bring the horn home',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'home', kind: 'choose', ref: 'horn', text: 'Give the horn to _kamal_' }],
      talk: {
        _kamal_: [
          { id: 'back', by: '_kamal_', say: 'That\'s it. That\'s the dent from when Faruk dropped it off the wall. Did you blow it?', replies: [
            { text: 'I did. Something old came to see who was calling.', do: [{ take: '_horn_' }, { choose: ['horn', 'told'] }], to: 'told' },
            { text: 'I did. The fort was quiet after.', do: [{ take: '_horn_' }, { choose: ['horn', 'quiet'] }], to: 'quiet' },
          ] },
          { id: 'told', by: '_kamal_', say: 'Some of the lads never left that fort. Maybe they heard it and thought it was their turn on the wall. Here. I saved my pay for something that mattered.', replies: [
            { text: 'Blow it loud this year.', do: [{ gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'quiet', by: '_kamal_', say: 'Good. Let it be quiet there. It\'ll be loud here. Here, I saved my pay for something that mattered.', replies: [
            { text: 'Blow it loud this year.', do: [{ gold: 300 }, { stage: 'success' }] },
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
