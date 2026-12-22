// Regional quests of Glenpoint, 4 of 10: an old smuggler's cache. Holwark.
// Tanguy Le Bihan ran brandy past the Holwark customs for thirty years. Now he's old and ill, and he wants the one
// thing he never sold: a pearl hidden under the floor of the house he used to rent. The quest's work is a search
// (the objective kind `find`): the pearl is placed in that house. Then the player learns where it came from and
// decides whether it goes to Tanguy or to the customs reeve.

export default {
  slug: 'RQGP04',
  title: 'Under the Third Board',
  switch: 'quests.glenpoint',
  note: 'Glenpoint region. Mechanic: a search for a hidden cache (find) in another house, then the smuggler or the customs reeve.',
  cast: {
    _home_: { place: 'building 62999754:65538', name: 'The Old Smuggler\'s House' },
    _tanguy_: { person: 'group Resident1 male local', at: '_home_', name: 'Tanguy Le Bihan' },
    _old_: { place: 'local house2' },
    _pearl_: { item: 'pearl' },
    _office_: { place: 'local house3' },
    _soizic_: { person: 'group Noble female local', at: '_office_', name: 'Reeve Soizic Le Roux' },
  },
  pickup: { by: 'giver', who: '_tanguy_' },
  rumours: [
    'Everyone in Holwark knows Tanguy Le Bihan was a smuggler. Nobody ever proved it. He\'s dying now, at the Old Smuggler\'s House, and he wants a favour.',
    'The customs reeve has had her eye on old Tanguy for twenty years. She says he still owes the crown something.',
    'Tanguy Le Bihan used to rent a room across town. He moved out in a hurry one winter and never went back for his things.',
  ],
  messages: {
    1001: [
      'The shutters of _home_ are closed in the middle of the day. An old man lies propped up in bed with a bottle',
      'of brandy on the blanket, and he looks very pleased to have a visitor.',
    ],
    1002: [
      'Tanguy says he pried up the third board from the hearth and put the pearl underneath, wrapped in a stocking. The',
      'family who lives there now doesn\'t know. His old lodging is _old_.',
    ],
    1003: [
      'The pearl is the size of a thumbnail and nearly black. Wrapped in the stocking with it is a scrap of a ship\'s',
      'manifest: "One black pearl, for the temple at Wayrest." It was never Tanguy\'s. The customs reeve, Soizic Le Roux,',
      'works from _office_. Tanguy Le Bihan is waiting at _home_.',
    ],
    1010: [
      'Holwark is talking about a black pearl, and where it ended up.',
    ],
    1011: [
      'Tanguy Le Bihan\'s pearl is still under the floor of his old lodging, as far as anyone knows.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Talk to the old smuggler of Holwark',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_tanguy_', text: 'Talk to _tanguy_' }],
      talk: {
        _tanguy_: [
          { id: 'hello', by: '_tanguy_', say: 'Sit, sit. Have some brandy, it\'s paid for. Mostly. I\'ve got one thing I never sold in thirty years, and I want to hold it again before the end.', replies: [
            { text: 'What is it, and where?', to: 'where' },
            { text: 'Something you\'d rather the reeve didn\'t see, I\'m guessing.', gate: { skill: 'Streetwise', at: 30 }, to: 'reeve', else: 'where' },
            { text: 'Fetch it yourself.' },
          ] },
          { id: 'reeve', by: '_tanguy_', say: 'Ha. You\'ve met her, then. Soizic Le Roux would love to see it. That\'s why I\'m sending you and not my nephew. He can\'t keep his mouth shut.', replies: [
            { text: 'So where is it?', to: 'where' },
          ] },
          { id: 'where', by: '_tanguy_', say: 'A pearl. Under a floorboard in the room I used to rent. Third board from the hearth. I left in a hurry one winter and never went back. Bring it to me?', replies: [
            { text: 'I\'ll bring it.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not my business.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'search' }],
    },
    {
      id: 'search',
      text: 'Search Tanguy\'s old lodging for the pearl',
      tasks: [{ do: ['place item _pearl_ at _old_', 'say 1002'] }],
      objectives: [{ id: 'pearl', kind: 'find', ref: '_pearl_', text: 'Find the pearl under the floor of _old_' }],
      ends: [{ when: 'done', to: 'whose' }],
    },
    {
      id: 'whose',
      text: 'Decide who gets the black pearl',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'whose', kind: 'choose', ref: 'whose', text: 'Give the pearl to _tanguy_, or take it to _soizic_' }],
      talk: {
        _tanguy_: [
          { id: 'back', by: '_tanguy_', say: 'You found it! Let me see. Oh, she\'s still lovely. You read the paper, didn\'t you? I can see it on your face.', replies: [
            { text: 'I did. Keep it anyway. You won\'t have it long.', do: [{ take: '_pearl_' }, { choose: ['whose', 'tanguy'] }], to: 'keep' },
            { text: 'Not yet.' },
          ] },
          { id: 'keep', by: '_tanguy_', say: 'No, I won\'t. When I\'m gone, my nephew can take it to the temple. I\'ll write it down so he can\'t sell it. Take this. He left me a little, and you\'ve earned some of it. Have some brandy on the way out.', replies: [
            { text: 'Rest easy, Tanguy.', do: [{ gold: 250 }, { stage: 'success' }] },
          ] },
        ],
        _soizic_: [
          { id: 'hello', by: '_soizic_', say: 'You\'re the one who\'s been running errands for Tanguy Le Bihan. What have you got there?', replies: [
            { text: 'A black pearl. It was meant for the temple at Wayrest. He took it off a ship.', do: [{ take: '_pearl_' }, { choose: ['whose', 'reeve'] }], to: 'reeve' },
            { text: 'Nothing for you.' },
          ] },
          { id: 'reeve', by: '_soizic_', say: 'Twenty years I\'ve waited for proof of something. A dying man and a pearl. It\'ll go to the temple, and his name goes in my book. That\'s all I can do to him now. There\'s a reward for returned cargo.', replies: [
            { text: 'Fair enough.', do: [{ gold: 300 }, { stage: 'success' }] },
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
