// Regional quests of the Ilessan Hills, 10 of 10: a night watch. Aldingdale.
// Rustlers have taken sheep from Piers Ancell's lambing shed two nights running. Tonight he wants someone awake in it.
// The quest's work is surviving a timed watch (the objective kind `survive`, a quest clock) while the rustlers come
// back in ones and twos. The last one drops a knife Piers would know, and the player decides whether to tell him.

export default {
  slug: 'RQIH10',
  title: 'Watch in the Lambing Shed',
  switch: 'quests.ilessan',
  note: 'Ilessan Hills. Mechanic: keep a night watch against rustlers (survive + clock), then tell a farmer whose knife was dropped, or not.',
  cast: {
    _home_: { place: 'building 381769936:3', name: 'The Ancell Farmhouse' },
    _piers_: { person: 'group Resident3 male local', at: '_home_', name: 'Piers Ancell' },
    _watch_: { clock: '02:00 0' },
    _rustler_: { foe: 'is 1 Thief' },
  },
  pickup: { by: 'giver', who: '_piers_' },
  rumours: [
    'Somebody\'s been stealing sheep from Piers Ancell, two nights in a row. He\'s looking for someone to sit up with them. The Ancell Farmhouse.',
    'Piers Ancell says he\'ll take a pitchfork to the next rustler he sees. He\'s too old for that, and his wife knows it.',
    'Sheep thieves in Aldingdale! Twenty years ago you could leave your door open all night.',
  ],
  messages: {
    1001: [
      'The lambing shed is part of the house at _home_, and the whole place smells of straw and wet wool. A grey-haired',
      'farmer is sitting on an upturned bucket with a pitchfork across his knees.',
    ],
    1002: [
      'Piers goes to bed, grumbling. The ewes settle. The lamp burns low. Then you hear a latch lift. Keep watch until',
      'first light.',
    ],
    1003: [
      'First light comes grey through the shutters. The last rustler got away, but he dropped something: a horn-handled',
      'knife with "A.A." cut into it. Piers Ancell will be up soon at _home_.',
    ],
    1010: [
      'No more sheep have gone missing in Aldingdale.',
    ],
    1011: [
      'Piers Ancell sleeps in his lambing shed now, with the pitchfork.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the farmer of Aldingdale',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_piers_', text: 'Talk to _piers_' }],
      talk: {
        _piers_: [
          { id: 'hello', by: '_piers_', say: 'Two nights running. Three ewes the first night, two the second. My wife says if I sit up again with this fork she\'ll bury me with it.', replies: [
            { text: 'Do you want me to sit up instead?', to: 'watch' },
            { text: 'They\'ll come in by the back latch. Leave it open, and wait inside.', gate: { skill: 'Stealth', at: 30 }, to: 'trap', else: 'watch' },
            { text: 'Buy a dog.' },
          ] },
          { id: 'trap', by: '_piers_', say: 'Open? You want me to let them in? Hm. And then they\'re in here with you, and not out there with my ewes. All right. I like that.', replies: [
            { text: 'I\'ll sit up tonight.', to: 'watch' },
          ] },
          { id: 'watch', by: '_piers_', say: 'Would you? Sit up till first light. They come in ones and twos, from what I\'ve seen. Don\'t let them take any more.', replies: [
            { text: 'Go to bed, Piers. I\'ll watch.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not tonight.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'watch' }],
    },
    {
      id: 'watch',
      text: 'Keep watch in the lambing shed until first light',
      tasks: [{ do: ['say 1002', 'create foe _rustler_ every 25 minutes 4 times with 100% success'] }],
      objectives: [{ id: 'hold', kind: 'survive', ref: '_watch_', text: 'Keep watch until first light' }],
      ends: [{ when: 'done', to: 'knife' }],
    },
    {
      id: 'knife',
      text: 'Show _piers_ the knife, or keep it quiet',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'knife', kind: 'choose', ref: 'knife', text: 'Talk to _piers_ about the night' }],
      talk: {
        _piers_: [
          { id: 'morning', by: '_piers_', say: 'Morning! I counted them on the way in. Not one missing. Did you get a look at any of them?', replies: [
            { text: 'One dropped this knife. It has "A.A." cut into it.', do: [{ choose: ['knife', 'shown'] }], to: 'shown' },
            { text: 'Strangers. I don\'t think they\'ll come back.', do: [{ choose: ['knife', 'kept'] }], to: 'kept' },
          ] },
          { id: 'shown', by: '_piers_', say: 'A.A. That\'s... I gave Aldo that knife. My sister\'s boy. He\'s been owing money in Daggerfall, she said. Gods. I\'ll go and see him. Not with the fork. Here, for your night.', replies: [
            { text: 'Go easy on him.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
          { id: 'kept', by: '_piers_', say: 'Strangers. Well, they\'ll know this shed is watched now. Here, for your night. I\'ll sleep in my own bed tonight.', replies: [
            { text: 'Sleep well.', do: [{ gold: 250 }, { stage: 'success' }] },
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
