// Regional quests of Sentinel, 10 of 10: herbs for a funeral. Sedaha-Kom.
// Old Imani is dying and wants to be buried the old way, with a fire of wild herbs so the smoke carries her to the Far
// Shores. Her grandson knows none of the words. The quest's work is gathering herbs (the act `herb-gathered`), then
// the rite, where someone who knows the Redguard words can say them for the family.

export default {
  slug: 'RQSE10',
  title: 'Smoke for the Far Shores',
  switch: 'quests.sentinel',
  note: 'Sentinel region. Mechanic: gathering herbs (herb-gathered) for a funeral fire, then speaking the rite.',
  cast: {
    _home_: { place: 'building 281405682:5', name: 'The Grandmother\'s House' },
    _imani_: { person: 'group Resident4 female local', at: '_home_', name: 'Imani Sedah' },
  },
  pickup: { by: 'giver', who: '_imani_' },
  rumours: [
    'Old Imani Sedah wants the old burning, with the herb smoke and the words. Her family are town people; they do not know the words. The Grandmother\'s House.',
    'Imani Sedah has been dying for a year and says she will keep at it until somebody does her funeral properly.',
    'The old Redguard burnings used wild herbs from the hills. Nobody gathers them any more.',
  ],
  messages: {
    1001: [
      'Incense bowls stand cold in every corner of _home_. An old woman lies propped on cushions by the window,',
      'watching the road to the hills.',
    ],
    1002: [
      'Imani wants six handfuls of wild herbs, fresh, any kind that grows out of doors. "Not bought," she says. "Picked."',
    ],
    1003: [
      'Your pack smells of the hills. Imani Sedah is waiting at _home_.',
    ],
    1010: [
      'Imani Sedah of Sedaha-Kom has made her peace, and her family say the herb fire is ready for her when she wants it.',
    ],
    1011: [
      'Imani Sedah is still waiting for someone to do her funeral properly.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the grandmother of Sedaha-Kom',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_imani_', text: 'Talk to _imani_' }],
      talk: {
        _imani_: [
          { id: 'hello', by: '_imani_', say: 'My grandson wants to put me in a box. A box! Like a Breton. I want the fire, with the hill herbs, so the smoke takes me to the Far Shores. And somebody to say the words.', replies: [
            { text: 'I will gather the herbs.', to: 'yes' },
            { text: 'The words of Tava? I know some of them.', gate: { skill: 'Etiquette', at: 30 }, to: 'tava', else: 'yes' },
            { text: 'You are not dead yet.' },
          ] },
          { id: 'tava', by: '_imani_', say: 'Tava, who carries us home. Yes. You know them. Good. Then you can say them over me when the herbs are ready, and I can stop worrying.', replies: [
            { text: 'First the herbs.', to: 'yes' },
          ] },
          { id: 'yes', by: '_imani_', say: 'Six handfuls. Wild, picked, not bought. Any kind that smokes. Go, go, I am not getting younger.', replies: [
            { text: 'Six handfuls.', do: [{ choose: ['help', 'yes'] }] },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'gather' }],
    },
    {
      id: 'gather',
      text: 'Gather wild herbs for Imani\'s fire',
      tasks: [{ do: ['say 1002'] }],
      objectives: [{ id: 'herbs', kind: 'act', ref: 'herb-gathered', n: 6, text: 'Gather six wild plants, anywhere' }],
      ends: [{ when: 'done', to: 'rite' }],
    },
    {
      id: 'rite',
      text: 'Bring the herbs to Imani',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'rite', kind: 'choose', ref: 'rite', text: 'Bring the herbs to _imani_' }],
      talk: {
        _imani_: [
          { id: 'back', by: '_imani_', say: 'Hill sage. Thornroot. Oh, that smell. That is my mother\'s funeral, that smell. Now the words. Can you say them?', replies: [
            { text: 'Tava, carry her home across the water, and let the smoke show you the way.', gate: { skill: 'Etiquette', at: 40 }, else: 'teach', to: 'words' },
            { text: 'Teach them to me, and I will teach your grandson.', to: 'teach' },
          ] },
          { id: 'words', by: '_imani_', say: 'Yes. Yes, like that. Now I can go whenever I like. I think I will wait until the figs are ripe. Take this, from my box of things I was saving.', replies: [
            { text: 'Wait for the figs, grandmother.', do: [{ choose: ['rite', 'said'] }, { gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'teach', by: '_imani_', say: 'Tava, carry her home. Say it. Again. Good. Now go and say it to that boy until he can say it back. Here, for your trouble.', replies: [
            { text: 'He will know it.', do: [{ choose: ['rite', 'taught'] }, { gold: 200 }, { stage: 'success' }] },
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
