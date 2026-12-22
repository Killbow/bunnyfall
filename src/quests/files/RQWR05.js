// Regional quests of the Wayrest region, 5 of 10: holding a bridge. Warway.
// Warway's toll-keeper, Brannoc Hurst, has word that an Orc war-band from the Wrothgarian side means to cross his
// bridge tonight. The garrison is in Wayrest. The quest's work is holding a position for a timed watch while the
// band comes on in waves (survive + a quest clock), then deciding what to tell Wayrest about the toll-keeper.

export default {
  slug: 'RQWR05',
  title: 'The Warway Toll',
  switch: 'quests.wayrest',
  note: 'Wayrest region. Mechanic: hold a crossing for a timed watch against an Orc war-band (survive + clock), then a report.',
  cast: {
    _home_: { place: 'building 123931880:5', name: 'The Toll-Keeper\'s House' },
    _brannoc_: { person: 'group Resident3 male local', at: '_home_', name: 'Brannoc Hurst' },
    _watch_: { clock: '03:00 0' },
    _band_: { foe: 'is 1 Orc' },
  },
  pickup: { by: 'giver', who: '_brannoc_' },
  rumours: [
    'The toll-keeper of Warway says Orcs are coming down the pass tonight. The garrison laughed at him. He\'s asking anybody with a sword to stand with him.',
    'Brannoc Hurst has kept the Warway bridge for thirty years and never let anyone across without paying. He doesn\'t mean to start with Orcs.',
    'There are Orcs on the Wrothgarian side again. Since Orsinium was raised, they come and go as they like.',
  ],
  messages: {
    1001: [
      'Toll boards and tally sticks fill the front room of _home_. An old man in a leather coat is sharpening a',
      'billhook by the window that looks out on the bridge.',
    ],
    1002: [
      'Torches on the far bank. Then a horn. Brannoc says they will come a few at a time, to test you. Hold the bridge',
      'for three hours, until the moon is down.',
    ],
    1003: [
      'The moon goes down. The horn sounds once more, far off, going away. Nobody crossed. Brannoc Hurst is at _home_,',
      'counting tally sticks with shaking hands.',
    ],
    1010: [
      'The Warway bridge held last night, they say, and not one Orc got across.',
    ],
    1011: [
      'Nobody stands the Warway bridge at night any more.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the toll-keeper of Warway',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_brannoc_', text: 'Talk to _brannoc_' }],
      talk: {
        _brannoc_: [
          { id: 'hello', by: '_brannoc_', say: 'A war-band from the pass. Twenty, maybe. They\'ll cross tonight. I told the garrison and they told me to go to bed. I\'m going to the bridge.', replies: [
            { text: 'Then you won\'t go alone.', to: 'yes' },
            { text: 'A war-band wouldn\'t test a bridge. Raiders would.', gate: { skill: 'Streetwise', at: 30 }, to: 'raiders', else: 'yes' },
            { text: 'Go to bed, old man.' },
          ] },
          { id: 'raiders', by: '_brannoc_', say: 'Raiders, then. Young ones, out to prove something. They\'ll come a few at a time and run if they\'re hurt. Doesn\'t make them less sharp.', replies: [
            { text: 'I\'ll stand with you.', to: 'yes' },
          ] },
          { id: 'yes', by: '_brannoc_', say: 'Until the moon is down. Then they go back over the pass, or they\'re over the bridge and in Warway. Get your sword.', replies: [
            { text: 'I\'m ready.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'hold' }],
    },
    {
      id: 'hold',
      text: 'Hold the Warway bridge until the moon is down',
      tasks: [{ do: ['say 1002', 'create foe _band_ every 30 minutes 5 times with 100% success'] }],
      objectives: [{ id: 'hold', kind: 'survive', ref: '_watch_', text: 'Hold the crossing for three hours, until the moon is down' }],
      ends: [{ when: 'done', to: 'report' }],
    },
    {
      id: 'report',
      text: 'Go back to _brannoc_',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'report', kind: 'choose', ref: 'credit', text: 'Decide with _brannoc_ what to tell Wayrest' }],
      talk: {
        _brannoc_: [
          { id: 'back', by: '_brannoc_', say: 'Nobody crossed. Nobody crossed! Now the garrison will want to know who held it. What do I tell them?', replies: [
            { text: 'Tell them the toll-keeper held it. It\'s your bridge.', do: [{ choose: ['credit', 'brannoc'] }], to: 'his' },
            { text: 'Tell them, and send the bounty to me.', do: [{ choose: ['credit', 'me'] }], to: 'mine' },
          ] },
          { id: 'his', by: '_brannoc_', say: 'My bridge. Ha. They\'ll have to give me a sergeant\'s pay now, or look fools. Here, take half of what I\'ll get, now.', replies: [
            { text: 'Spend it on a better coat.', do: [{ gold: 200 }, { stage: 'success' }] },
          ] },
          { id: 'mine', by: '_brannoc_', say: 'Fair enough. You did most of the killing. I\'ll send word, and the garrison pays heads. Here is what they\'ll send, from my own chest.', replies: [
            { text: 'Good night, toll-keeper.', do: [{ gold: 300 }, { stage: 'success' }] },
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
