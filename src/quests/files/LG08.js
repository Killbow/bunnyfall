// The Legend of the Bay, chapter 8: The Veil of Nyxaratah. Legend rank 8.
// Started by the Legend host (src/systems/legend/legendHost.js) once a character has earned rank 8's XP past Renown 50,
// not by a giver. Veyl said the barrier's anchor is a person. Selantha's scholars find her in Cromwark's records:
// Ysmay Arden, the city's court mage, bound by Rodney to the barrier's edge. Nyx tells the player through her runner
// what the Dusk Tokens are: slivers of the barrier, shed where Rodney's monsters die. Ten of them, handed over
// (`legend weave 10 tokens`, legendActions.js, from the player's own Dusk Tokens through legendPurse.js), let her weave
// a door into the veil, and the veil is Ysmay's arena (src/systems/legend/ysmay*.js): the barrier fights for her while
// the players cut the threads that bind her. Each act is credited to the whole party through party credit. Finishing
// the chapter claims Legend 8 (`legend chapter 8`).
//
// Nyx herself lives in the shared hall of the blue taverns, where a quest person cannot stand, so her runner speaks
// for her in an ordinary tavern.

export default {
  slug: 'LG08',
  title: 'The Veil of Nyxaratah',
  switch: 'quests.legend',
  note: 'The Legend of the Bay, chapter 8. Boss: Ysmay Arden, the Veilwarden, bound at the heart of the barrier.',
  cast: {
    _tav_: { place: 'local tavern' },
    _runner_: { person: 'faction The_Merchants female local', at: '_tav_', name: 'Wenna Coil' },
  },
  messages: {
    1001: [
      'A Guild courier brings Selantha Virelith\'s note, along with a page copied from Cromwark\'s own records. "Veyl',
      'was right. Rodney bound the city\'s court mage, Ysmay Arden, to the edge of the barrier, so that her life',
      'holds up what the staff raised. And Nyx says she knows how to open a door in it. Her runner, Wenna Coil, is',
      'waiting for you at _tav_ in __tav_."',
    ],
    1002: [
      'Wenna Coil counts ten of your Dusk Tokens into a velvet bag, and they hum against each other. "Nyx will have',
      'the door woven by the time you reach the barrier," she says. "It\'ll open for you and nobody else."',
    ],
    1003: [
      'You don\'t have ten Dusk Tokens. They drop where Rodney\'s monsters die, in Cromwark and inside the blight.',
      'Wenna Coil will wait at _tav_ in __tav_ until you bring them.',
    ],
    1004: [
      'At the foot of the barrier, a door of woven light stands where Nyx said it would be, and it opens at your',
      'touch.',
    ],
    1005: [
      'Ysmay Arden still holds the veil, but now it has a door. Nyx will want to hear about it. Her runner, Wenna',
      'Coil, is at _tav_ in __tav_.',
    ],
    1010: [
      'Wenna Coil writes down every word Ysmay said, for Nyx. "A door," she says. "Then anyone who\'s stood where',
      'you stood can go through. Selantha will start sending people in." Selantha adds Ysmay Arden\'s name to her',
      'account of Cromwark.',
    ],
    1011: [
      'Somewhere in the barrier, a woman in a ring of light is still holding it up.',
    ],
  },
  stages: [
    {
      id: 'records',
      text: 'Find Nyx\'s runner',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'reach', kind: 'go', ref: '_tav_', text: 'Go to _tav_ in __tav_' }],
      ends: [{ when: 'done', to: 'runner' }],
    },
    {
      id: 'runner',
      text: 'Hear what Nyx knows about the Dusk Tokens',
      objectives: [{ id: 'ask', kind: 'talk', ref: '_runner_', text: 'Talk to _runner_ about the barrier' }],
      talk: {
        _runner_: [
          { id: 'tokens', by: '_runner_', say: 'Nyx has been buying Dusk Tokens for as long as anyone can remember, and she never said why. Now she does: each one is a sliver of the barrier, shed wherever one of Rodney\'s monsters dies.', replies: [
            { text: 'Why has she been gathering them?', to: 'why' },
          ] },
          { id: 'why', by: '_runner_', say: 'To learn how the barrier is woven. Now she knows enough. Bring her ten, and she\'ll weave them into a key: one door, for your party.', replies: [
            { text: 'Here are ten Dusk Tokens.', do: [{ choose: ['tokens', 'offered'] }] },
            { text: 'I\'ll come back with them.' },
          ] },
        ],
      },
      ends: [{ when: 'choice tokens is offered', to: 'weave' }],
    },
    {
      id: 'weave',
      text: 'Give Nyx\'s runner ten Dusk Tokens',
      tasks: [{ do: ['legend weave 10 tokens'] }],
      ends: [{ when: 'choice tokens is given', to: 'veil' }, { when: 'choice tokens is short', to: 'short' }],
    },
    {
      id: 'short',
      text: 'Bring Nyx\'s runner ten Dusk Tokens',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'bring', kind: 'talk', ref: '_runner_', text: 'Bring _runner_ ten Dusk Tokens' }],
      talk: {
        _runner_: [
          { id: 'again', by: '_runner_', say: 'Ten, Nyx said. Not nine.', replies: [
            { text: 'Here are ten Dusk Tokens.', do: [{ choose: ['tokens', 'offered'] }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'choice tokens is offered', to: 'weave' }],
    },
    {
      id: 'veil',
      text: 'Go through Nyx\'s door and find the barrier\'s anchor',
      tasks: [{ do: ['say 1002', 'say 1004', 'legend arena ysmay'] }],
      objectives: [{ id: 'door', kind: 'act', ref: 'ysmay-door', text: 'Cut the six threads that bind Ysmay Arden, inside the veil.' }],
      talk: {
        _runner_: [
          { id: 'back', by: '_runner_', say: 'The door\'s still there. Nyx made it to last.', replies: [
            { text: 'Take me back to the door.', do: [{ stage: 'veil' }] },
            { text: 'Not yet.' },
          ] },
        ],
      },
      ends: [{ when: 'done', to: 'after' }],
    },
    {
      id: 'after',
      text: 'Tell Nyx\'s runner what happened inside the veil',
      tasks: [{ do: ['say 1005'] }],
      objectives: [{ id: 'told', kind: 'choose', ref: 'veil', text: 'Tell _runner_ what Ysmay chose' }],
      talk: {
        _runner_: [
          { id: 'end', by: '_runner_', say: 'You came back through it. What\'s in there?', replies: [
            { text: 'Ysmay Arden. She remembered her name, and she chose to stay, as a door instead of a wall.', do: [{ choose: ['veil', 'told'] }, { gold: 1100 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
  ],
  outcomes: {
    success: { say: 1010, do: ['legend chapter 8'] },
    failure: { say: 1011 },
  },
};
