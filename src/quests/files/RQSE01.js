// Regional quests of Sentinel, 1 of 10: a sea voyage. Tsetotuus.
// Captain Yusuf at-Hassim asked for his ashes to be poured into the sea at two harbours he loved, and his widow has no
// ship. The quest's work is sailing between ports (the act `port-reached`, src/systems/naval/harbourOffice.js).

export default {
  slug: 'RQSE01',
  title: 'Two Harbours for the Captain',
  switch: 'quests.sentinel',
  note: 'Sentinel region. Mechanic: a sea voyage (port-reached), then what to tell a widow about the harbours.',
  cast: {
    _home_: { place: 'building 452337589:65537', name: 'The Pilot\'s House' },
    _nadia_: { person: 'group Resident2 female local', at: '_home_', name: 'Nadia at-Hassim' },
    _ashes_: { item: 'decanter' },
  },
  pickup: { by: 'giver', who: '_nadia_' },
  rumours: [
    'Captain Yusuf at-Hassim died in his bed, which he always said he would not. His widow keeps his ashes at the Pilot\'s House and waits for a ship.',
    'Old Yusuf wanted to go back into the sea at two harbours, not one. Nadia at-Hassim cannot sail, and nobody in Tsetotuus will take a dead man aboard.',
    'Sailors say it is bad luck to carry ashes. Nadia at-Hassim says it is worse luck to refuse a captain.',
  ],
  messages: {
    1001: [
      'Sea charts are pinned over every wall of _home_, all of them marked in the same hand. On the table, by itself, is',
      'a stoppered clay jar.',
    ],
    1002: [
      'The jar is lighter than you expected. Nadia says Yusuf did not care which harbours, as long as they were two,',
      'and as long as the ship that carried him really sailed between them.',
    ],
    1003: [
      'The second harbour takes the last of the ashes. The jar is empty. Nadia at-Hassim is waiting at _home_ to hear',
      'how it went.',
    ],
    1010: [
      'Nadia at-Hassim has taken down the sea charts in the Pilot\'s House. She says she does not need them any more.',
    ],
    1011: [
      'There is still a clay jar on the table at the Pilot\'s House in Tsetotuus.',
    ],
  },
  stages: [
    {
      id: 'hear',
      text: 'Hear out the captain\'s widow',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'listen', kind: 'talk', ref: '_nadia_', text: 'Talk to _nadia_' }],
      talk: {
        _nadia_: [
          { id: 'hello', by: '_nadia_', say: 'Forty years at sea and he died in that bed, complaining. He made me promise. Two harbours, he said. One is a grave. Two is a voyage.', replies: [
            { text: 'I have a ship. I will carry him.', to: 'yes' },
            { text: 'Why two?', gate: { skill: 'Etiquette', at: 25 }, to: 'why', else: 'yes' },
            { text: 'Find a sailor.' },
          ] },
          { id: 'why', by: '_nadia_', say: 'His father was buried in one harbour, the old way, and Yusuf said he never left it. A sailor goes in the sea at a beginning and an end, so the sea knows he went somewhere.', replies: [
            { text: 'Then he will go somewhere.', to: 'yes' },
          ] },
          { id: 'yes', by: '_nadia_', say: 'Any two harbours of the Bay. A little at the first, the rest at the second. And you must really sail between them; he would know if you walked.', replies: [
            { text: 'Two harbours, by sea.', do: [{ choose: ['help', 'yes'] }] },
            { text: 'Not on my ship.' },
          ] },
        ],
      },
      ends: [{ when: 'choice help is yes', to: 'sail' }],
    },
    {
      id: 'sail',
      text: 'Carry Captain Yusuf to two harbours',
      tasks: [{ do: ['get item _ashes_', 'say 1002'] }],
      objectives: [{ id: 'ports', kind: 'act', ref: 'port-reached', n: 2, text: 'Sail into two harbours, from one port to another' }],
      ends: [{ when: 'done', to: 'home' }],
    },
    {
      id: 'home',
      text: 'Tell _nadia_ about the harbours',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'tell', kind: 'choose', ref: 'told', text: 'Tell _nadia_ how it went' }],
      talk: {
        _nadia_: [
          { id: 'back', by: '_nadia_', say: 'You smell of tar. Good. Tell me. Was there wind? He hated to go out on a flat sea.', replies: [
            { text: 'A fair wind both times. The crew stood bareheaded at the rail.', gate: { skill: 'Etiquette', at: 35 }, else: 'plain', to: 'story' },
            { text: 'It was done properly. Both harbours.', to: 'plain' },
          ] },
          { id: 'story', by: '_nadia_', say: 'Bareheaded. They never did that for him while he lived. Here. His last pay from the harbour office; he would want it spent on a sailor.', replies: [
            { text: 'Fair winds to him.', do: [{ take: '_ashes_' }, { choose: ['told', 'story'] }, { gold: 300 }, { stage: 'success' }] },
          ] },
          { id: 'plain', by: '_nadia_', say: 'Properly. That is all he ever asked of anyone. Thank you. Take this, it was his.', replies: [
            { text: 'Fair winds to him.', do: [{ take: '_ashes_' }, { choose: ['told', 'plain'] }, { gold: 250 }, { stage: 'success' }] },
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
