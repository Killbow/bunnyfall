// Regional quests of Dwynnen, 10 of 10: a salve for the carters. Crosston.
// Bethan Crowe, the herbwife, has shaking hands and an apprentice who ran off to Daggerfall. A cough is going round
// the carters who stop at the crossroads inn. The quest's work is gathering herbs (the act `herb-gathered`), then
// carrying the salve she makes to the sick man at the tavern.

export default {
  slug: 'RQDW10',
  title: 'The Crossroads Cough',
  switch: 'quests.dwynnen',
  note: 'Dwynnen region. Mechanic: gathering herbs (herb-gathered) for a salve, then carrying it to a sick carter.',
  cast: {
    _home_: { place: 'building 678536231:8', name: 'The Herbwife\'s House' },
    _bethan_: { person: 'group Resident4 female local', at: '_home_', name: 'Bethan Crowe' },
    _tav_: { place: 'local tavern' },
    _hal_: { person: 'group Resident1 male local', at: '_tav_', name: 'Hal Merriman' },
    _salve_: { item: 'potion' },
  },
  pickup: { by: 'giver', who: '_bethan_' },
  rumours: [
    'Half the carters who stop in Crosston are coughing. Old Bethan Crowe could fix it, if her hands would stop shaking long enough to pick the herbs. The Herbwife\'s House.',
    'Bethan Crowe\'s apprentice ran off to Daggerfall with a soldier. Now there\'s nobody to gather for her.',
    'There\'s a carter at the inn who\'s been coughing for a week. They\'ve put him in the back room so he doesn\'t put people off their beer.',
  ],
  messages: {
    1001: [
      'Jars line every shelf of _home_, most of them empty. An old woman sits by the window, trying to thread a',
      'needle and missing.',
    ],
    1002: [
      'Bethan isn\'t fussy about which herbs. Gather eight plants from the fields and woods, anything growing wild,',
      'and she\'ll sort out the useful ones.',
    ],
    1003: [
      'Your pack smells like a summer meadow. Bethan Crowe is waiting for the herbs at _home_.',
    ],
    1004: [
      'The salve is in a little clay pot, sealed with wax. It smells awful. Hal Merriman, the sick carter, is in the',
      'back room of _tav_.',
    ],
    1010: [
      'The carters have stopped coughing in Crosston, and Bethan Crowe has a new apprentice.',
    ],
    1011: [
      'The carters still cough at the Crosston inn.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the herbwife of Crosston',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_bethan_', text: 'Talk to _bethan_' }],
      talk: {
        _bethan_: [
          { id: 'hello', by: '_bethan_', say: 'Look at these hands. Can\'t thread a needle, can\'t pick a leaf without crushing it. And the carters are coughing their lungs up down at the inn.', replies: [
            { text: 'What do you need?', to: 'need' },
            { text: 'Coltsfoot and a bit of mullein would clear a cough like that.', gate: { skill: 'Medical', at: 30 }, to: 'know', else: 'need' },
            { text: 'Ask someone in town.' },
          ] },
          { id: 'know', by: '_bethan_', say: 'Listen to you! Coltsfoot, yes, and honey to hide the taste. You should be my apprentice. The last one ran off with a soldier.', replies: [
            { text: 'I\'ll gather for you, at least.', to: 'need' },
          ] },
          { id: 'need', by: '_bethan_', say: 'Herbs. Eight good handfuls of whatever grows wild. I\'ll do the rest. I can still grind and boil, as long as nobody watches.', replies: [
            { text: 'I\'ll gather them.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not today.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'gather' }],
    },
    {
      id: 'gather',
      text: 'Gather herbs for the salve',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'herbs', kind: 'act', ref: 'herb-gathered', n: 8, text: 'Gather eight wild herbs or plants' }],
      ends: [{ when: 'done', to: 'brew' }],
    },
    {
      id: 'brew',
      text: 'Bring the herbs to _bethan_',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'brew', kind: 'choose', ref: 'brewed', text: 'Give the herbs to _bethan_' }],
      talk: {
        _bethan_: [
          { id: 'back', by: '_bethan_', say: 'Let\'s see. Nettle, no. Yarrow, yes. Oh, that\'s lovely, that is. Give me an hour.', replies: [
            { text: 'I\'ll wait.', do: [{ choose: ['brewed', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice brewed is yes', to: 'carry' }],
    },
    {
      id: 'carry',
      text: 'Take the salve to the sick carter',
      tasks: [{ do: ['get item _salve_', 'say 1004'] }],
      objectives: [{ id: 'carry', kind: 'choose', ref: 'given', text: 'Give the salve to _hal_ at _tav_' }],
      talk: {
        _hal_: [
          { id: 'hello', by: '_hal_', say: 'Don\'t come too close. I\'ve been coughing since Morndas. What\'s that? It stinks.', replies: [
            { text: 'Bethan Crowe\'s salve. Rub it on your chest and breathe it in.', do: [{ take: '_salve_' }, { choose: ['given', 'yes'] }], to: 'better' },
          ] },
          { id: 'better', by: '_hal_', say: 'Gods, that\'s strong. My eyes are running. But I can breathe. I can actually breathe. Here, the lads put this together for whoever fixed me.', replies: [
            { text: 'Get some rest, Hal.', do: [{ gold: 200 }, { stage: 'success' }] },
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
