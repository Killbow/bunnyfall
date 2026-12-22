// Regional quests of the Alik'r Desert, 1 of 10: a sandstorm night. Hillia.
// A sandstorm is coming, and in Hillia the storms bring scorpions up out of the dunes. Old Farid's well-house is where
// the town's children sleep on storm nights, and its guard broke his leg. The quest's work is holding the well-house
// for a timed watch while scorpions come in from the storm (survive + a quest clock), then a choice at dawn.

export default {
  slug: 'RQAK01',
  title: 'Storm Night at Hillia',
  switch: 'quests.alikr',
  note: 'Alik\'r region. Mechanic: hold a house through a sandstorm night against scorpions (survive + clock), then a dawn choice.',
  cast: {
    _home_: { place: 'building 255276232:2', name: 'The Well-House' },
    _farid_: { person: 'group Resident3 male local', at: '_home_', name: 'Farid al-Hilli' },
    _storm_: { clock: '02:30 0' },
    _sting_: { foe: 'is 1 Giant_scorpion' },
  },
  pickup: { by: 'giver', who: '_farid_' },
  rumours: [
    'A storm is coming off the dunes, and the scorpions come with the storms. Farid at the Well-House needs a guard tonight; his own guard broke a leg.',
    'Hillia\'s children sleep in the Well-House on storm nights. It has the thickest walls in town.',
    'In a sandstorm the scorpions climb up out of the deep sand, blind and angry. Stay indoors.',
  ],
  messages: {
    1001: [
      'Sleeping mats cover the floor of _home_, and children sit on all of them, wide awake. An old man with a spear',
      'stands by the shutters, listening to the wind.',
    ],
    1002: [
      'The storm hits. Sand hisses through every crack in the shutters, and under it, a dry clicking. Hold the',
      'Well-House until the wind drops, in about two and a half hours.',
    ],
    1003: [
      'The wind drops at dawn. Dead scorpions lie in drifts of sand at the door. The children are asleep at last.',
      'Farid al-Hilli is waiting inside _home_.',
    ],
    1010: [
      'Hillia came through the storm without losing a child, and the Well-House door has a stranger\'s name carved on it.',
    ],
    1011: [
      'The Well-House in Hillia has no guard on storm nights.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the keeper of the Well-House',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_farid_', text: 'Talk to _farid_' }],
      talk: {
        _farid_: [
          { id: 'hello', by: '_farid_', say: 'A storm tonight. Big one. The scorpions come up with the sand, and they go for warm things. Thirty children in here, and my guard is lying on a door with his leg in splints.', replies: [
            { text: 'I\'ll stand the door.', to: 'yes' },
            { text: 'Scorpions hate smoke. Burn wet palm at the shutters.', gate: { skill: 'Medical', at: 25 }, to: 'smoke', else: 'yes' },
            { text: 'Not my children.' },
          ] },
          { id: 'smoke', by: '_farid_', say: 'Wet palm. My grandmother said that. It\'ll slow them. It won\'t stop them. You still need a sword at the door.', replies: [
            { text: 'Then I\'ll be the sword.', to: 'yes' },
          ] },
          { id: 'yes', by: '_farid_', say: 'Until the wind drops. They come in ones and twos. Kill them at the door, and don\'t let any get to the mats.', replies: [
            { text: 'Not one gets past me.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'storm' }],
    },
    {
      id: 'storm',
      text: 'Hold the Well-House until the wind drops',
      tasks: [{ do: ['say 1002', 'create foe _sting_ every 25 minutes 5 times with 100% success'] }],
      objectives: [{ id: 'hold', kind: 'survive', ref: '_storm_', text: 'Keep the scorpions off the children until the storm passes, about two and a half hours' }],
      ends: [{ when: 'done', to: 'dawn' }],
    },
    {
      id: 'dawn',
      text: 'Go back to _farid_ at dawn',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'dawn', kind: 'choose', ref: 'pay', text: 'Talk to _farid_' }],
      talk: {
        _farid_: [
          { id: 'back', by: '_farid_', say: 'All thirty. All thirty asleep and none stung. The mothers have taken up a collection. It isn\'t much. Or they\'ll carve your name on the door, if you would rather.', replies: [
            { text: 'Take the collection back. Carve the name.', do: [{ choose: ['pay', 'name'] }, { gold: 100 }, { stage: 'success' }] },
            { text: 'I\'ll take the collection, with thanks.', do: [{ choose: ['pay', 'gold'] }, { gold: 300 }, { stage: 'success' }] },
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
