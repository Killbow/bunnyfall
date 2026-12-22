// Regional quests of the Daggerfall region, 4 of 10: a vigil. Tunwich.
// Bram Tolley marched with King Lysandus to Cryngaine Field. Every year since, on the night of the battle, the dead of
// his company come to his door to call him to muster, and every year he has held the door. This year he cannot stand.
// The quest's work is surviving a timed watch (the objective kind `survive`, a quest clock) while waves of the dead
// come in.

export default {
  slug: 'RQDF04',
  title: 'The Muster at Tunwich',
  switch: 'quests.daggerfall',
  note: 'Daggerfall region. Mechanic: survive a timed vigil (survive + clock) against waves of the dead; then what to tell an old soldier.',
  cast: {
    _home_: { place: 'building 1012074126:131073', name: 'The Old Soldier\'s House' },
    _bram_: { person: 'group Resident1 male local', at: '_home_', name: 'Bram Tolley' },
    _watch_: { clock: '02:00 0' },
    _dead_: { foe: 'is 1 Skeletal_warrior' },
  },
  pickup: { by: 'giver', who: '_bram_' },
  rumours: [
    'Old Bram Tolley bars his door one night every year and won\'t say why. Something knocks on it till morning. The Old Soldier\'s House, if you dare.',
    'Bram Tolley was at Cryngaine Field with the old king. He\'s the last of his company. The very last, he says, and laughs.',
    'Nobody in Tunwich walks past the Old Soldier\'s House on the night of the battle. You can hear a drum.',
  ],
  messages: {
    1001: [
      'The door of _home_ has been barred and unbarred so many times the wood is worn pale. An old man sits facing it,',
      'a spear across his knees.',
    ],
    1002: [
      'Somewhere outside a drum starts, slow, the way they beat it when Lysandus\'s army marched out of Daggerfall. Then',
      'the knocking starts. Hold the door until the drum stops, about two hours.',
    ],
    1003: [
      'The drum stops. The last one at the door did not knock; it stood there a long while, and then it said a name.',
      '"Tolley." Then it was gone. Bram Tolley is waiting inside _home_.',
    ],
    1010: [
      'In Tunwich they say the drum came for Bram Tolley this year, and that someone else held his door.',
    ],
    1011: [
      'Bram Tolley still bars his door one night every year.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the old soldier of Tunwich',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_bram_', text: 'Talk to _bram_' }],
      talk: {
        _bram_: [
          { id: 'hello', by: '_bram_', say: 'Bar it behind you. Tonight is the night of Cryngaine Field. My company is coming for me, the way they do every year. I can\'t hold the door this time. My legs are gone.', replies: [
            { text: 'Your company?', to: 'company' },
            { text: 'You were at Cryngaine Field? With King Lysandus?', gate: { skill: 'Etiquette', at: 30 }, to: 'king', else: 'company' },
            { text: 'Ghost stories. Good night.' },
          ] },
          { id: 'king', by: '_bram_', say: 'Twelve paces from him when he fell. I ran. All of us who lived ran. The ones who didn\'t run come to ask me why.', replies: [
            { text: 'I\'ll hold the door for you.', do: [{ choose: ['help', 'yes'] }] },
          ] },
          { id: 'company', by: '_bram_', say: 'The Ninth of Daggerfall. Eighty of us marched to Cryngaine Field and I marched back. They want me at muster. Hold the door till the drum stops, and they go.', replies: [
            { text: 'I\'ll hold the door.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not tonight.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'vigil' }],
    },
    {
      id: 'vigil',
      text: 'Hold the door until the drum stops',
      tasks: [{ do: ['say 1002', 'create foe _dead_ every 25 minutes 4 times with 100% success'] }],
      objectives: [{ id: 'hold', kind: 'survive', ref: '_watch_', text: 'Hold the door for two hours, until the drum stops' }],
      ends: [{ when: 'done', to: 'after' }],
    },
    {
      id: 'after',
      text: 'Tell _bram_ what was said at the door',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'tell', kind: 'choose', ref: 'word', text: 'Tell _bram_ what the last one at the door said' }],
      talk: {
        _bram_: [
          { id: 'ask', by: '_bram_', say: 'The drum has stopped. Earlier than other years. Did the last one say anything? It always says something.', replies: [
            { text: 'It said your name. It was calling you to muster.', do: [{ choose: ['word', 'truth'] }], to: 'truth' },
            { text: 'It said "Stand down, Tolley." The muster is over.', gate: { skill: 'Etiquette', at: 40 }, do: [{ choose: ['word', 'stand-down'] }], else: 'truth', to: 'rest' },
          ] },
          { id: 'truth', by: '_bram_', say: 'My name. Then they\'ll be back next year, and I won\'t be here to bar the door. That\'s all right. Maybe next year I\'ll open it.', replies: [
            { text: 'Rest, Bram.', do: [{ choose: ['word', 'truth'] }, { gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'rest', by: '_bram_', say: 'Stand down. Stand down. Thirty years I\'ve waited for an officer to say it. Take this, soldier. It was my pay for Cryngaine Field. I never spent it.', replies: [
            { text: 'Rest, Bram.', do: [{ gold: 250 }, { stage: 'success' }] },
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
