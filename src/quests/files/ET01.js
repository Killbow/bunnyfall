// Embertales, Chapter III: The Last Watch. The opening of the realm campaign that follows the Sentinel garrison's vote.
// Started by the courier beside Sentinel's envoy at the edge of the Cromwark reach (src/systems/embertales/lastWatchHost.js),
// not by a giver. The road bell sets off strikes whose shadows move before they land; the player gets a survivor to cover,
// braces the broken cart, or fells the Judge.

export default {
  slug: 'ET01',
  title: 'The Last Watch',
  switch: 'quests.embertales',
  note: 'Embertales Chapter III, the opening. The courier, the road bell and the strike lanes live in lastWatchHost.js.',
  cast: {
    _judge_: { foe: 'is 1 Cromwark_judge' },
  },
  messages: {
    1001: [
      'A courier from Cromwark made it back to Sentinel\'s post. He\'s bleeding and keeps looking at the ground,',
      'not at the sky. He has something to tell whoever will listen.',
    ],
    1002: [
      '"The shell from Wayrest is still up there. It hasn\'t fallen. But its shadow moves, and something follows the',
      'shadow down. Ring the road bell and you\'ll see. Watch the ground, not the sky."',
    ],
    1003: [
      'The strikes have stopped for now. A wheel is gone from the supply cart, someone is lying in the ditch past it, and',
      'a Judge is coming up the road. Get the survivor to the post, brace the cart so it can be pulled clear, or stand',
      'and fight.',
    ],
    1004: [
      'The road is quiet. The courier is waiting by the lit post with the dispatch he carried out of Cromwark.',
    ],
    1010: [
      'The dispatch is a gunner\'s range chart from Wayrest, burned at one corner. Someone has drawn a line from the',
      'cannon to Cromwark and written beside it: "It didn\'t fall. Why didn\'t it fall?"',
      '',
      'The courier keeps his eyes on the road. "Three hunters walked out of Cromwark behind me. They follow the',
      'shadows, and they come to a lit lantern. Be careful what you carry after dark."',
    ],
  },
  stages: [
    {
      id: 'courier',
      text: 'Hear the courier out',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'heard', kind: 'act', ref: 'watch-courier', text: 'Talk to the wounded courier beside Lord Calder Vane, at Sentinel\'s post on the edge of the Cromwark reach' }],
      ends: [{ when: 'done', to: 'bell' }],
    },
    {
      id: 'bell',
      text: 'Ring the road bell',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'rung', kind: 'act', ref: 'watch-bell', text: 'Ring the bell down the road from the post. When a lane shows on the ground, step out of it.' }],
      ends: [{ when: 'done', to: 'road' }],
    },
    {
      id: 'road',
      text: 'Make the road safe',
      tasks: [{ do: ['say 1003', 'create foe _judge_ every 0 minutes 1 times with 100% success'] }],
      objectives: [
        { id: 'cover', kind: 'act', ref: 'watch-cover', text: 'Get the survivor in the ditch back to the post' },
        { id: 'brace', kind: 'act', ref: 'watch-brace', text: 'Or brace the broken cart, with planks from the supply crate or a Cart Brace you made' },
        { id: 'judge', kind: 'defeat', ref: '_judge_', n: 1, text: 'Or stand and fell the Judge' },
      ],
      ends: [{ when: 'done cover', to: 'back' }, { when: 'done brace', to: 'back' }, { when: 'done judge', to: 'back' }],
    },
    {
      id: 'back',
      text: 'Go back to the courier',
      tasks: [{ do: ['say 1004'] }],
      objectives: [{ id: 'back', kind: 'act', ref: 'watch-back', text: 'Take the dispatch from the courier at the post' }],
      ends: [{ when: 'done', to: 'success' }],
    },
  ],
  outcomes: {
    success: { say: 1010 },
  },
};
