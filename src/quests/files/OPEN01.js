// The new-player opening: "A Name in the Ledger". A fresh character steps out of Daggerfall's Nowhere Tavern with a
// sealed letter from Nyx for Maren Thorne, who recruits for the Adventurers Guild. Her trial is Privateer's Hold: bring
// back the pirate captain's telescope. She then says what to do next in the Bay, and pays.
// Started at game start by src/world/openingArrival.js for characters src/quests/openingLaw.js picks, never by a
// giver. The 150 gold is a placeholder amount for review.

export default {
  slug: 'OPEN01',
  title: 'A Name in the Ledger',
  switch: 'quests.opening',
  note: 'New-player opening. Letter to the Adventurers Guild recruiter in Daggerfall, a trial in Privateer\'s Hold, then what comes next.',
  cast: {
    _office_: { place: 'building 1291010263:328704', name: 'The Recruiter\'s House' },
    _maren_: { person: 'group Resident2 female local', at: '_office_', name: 'Maren Thorne' },
    _letter_: { item: 'letter' },
    _hold_: { place: 'permanent PrivateersHold' },
    _scope_: { item: 'telescope' },
  },
  pickup: { by: 'letter', who: '_letter_' },
  messages: {
    // One line a sentence or two: the box wraps each line and starts a new row for the next.
    1001: [
      'Nyx\'s portal closes behind you. You are standing in a street of Daggerfall, outside the Nowhere Tavern.',
      'Before she sent you through, Nyx pressed a sealed letter into your hand. "For the Adventurers Guild," she said. "Give it to Maren Thorne. She looks after their new recruits."',
      'Maren Thorne lives at _office_.',
    ],
    1002: [
      'Maren marks Privateer\'s Hold on your map. It\'s a pirate den on the coast. The travel map can take you there.',
      'Somewhere inside, the pirates\' captain keeps a brass telescope. Bring it back from __hold_.',
    ],
    1003: [
      'The telescope is heavy brass, scratched with the names of ships the pirates have robbed.',
      'Maren Thorne is waiting for it at _office_.',
    ],
    1010: [
      'Maren Thorne has written your name in the Adventurers Guild\'s book of recruits.',
      'Guild halls, with their blue banners and crossed swords, stand in the towns of the online realm.',
    ],
  },
  stages: [
    {
      id: 'letter',
      text: 'Take Nyx\'s letter to the Adventurers Guild recruiter',
      tasks: [{ do: ['say 1001'] }],
      objectives: [{ id: 'letter', kind: 'choose', ref: 'trial', text: 'Give Nyx\'s letter to _maren_ at _office_' }],
      talk: {
        _maren_: [
          { id: 'hello', by: '_maren_', say: 'That\'s Nyx\'s seal on your letter. I\'d know it anywhere. Come in, let\'s see what she wants.', replies: [
            { text: 'She said you look after new recruits.', to: 'read' },
          ] },
          { id: 'read', by: '_maren_', say: 'She says you\'re new to the Bay and worth a look. Nyx doesn\'t write that about many people. I recruit for the Adventurers Guild. We answer to no lord, and anyone can join if they can pull their weight.', replies: [
            { text: 'How do I show I can?', to: 'trial' },
            { text: 'Who runs the Guild?', to: 'selantha' },
          ] },
          { id: 'selantha', by: '_maren_', say: 'Selantha Virelith. She\'s an Imperial who got tired of waiting for kings to fix their own trouble. When a sorcerer took a city in the Wrothgarian Mountains, the lords argued and she went. The Guild grew out of the people who went with her.', replies: [
            { text: 'And how do I join?', to: 'trial' },
          ] },
          { id: 'trial', by: '_maren_', say: 'Every recruit does one job first. There\'s a pirate den on the coast called Privateer\'s Hold. Their captain keeps a brass telescope. Bring it to me and I\'ll put your name in the book.', replies: [
            { text: 'I\'ll bring it back. Here\'s Nyx\'s letter.', do: [{ take: '_letter_' }, { choose: ['trial', 'yes'] }] },
            { text: 'Let me get ready first.' },
          ] },
        ],
      },
      ends: [{ when: 'choice trial is yes', to: 'trial' }],
    },
    {
      id: 'trial',
      text: 'Bring back the pirate captain\'s telescope from Privateer\'s Hold',
      tasks: [{ do: ['place item _scope_ at _hold_', 'reveal _hold_', 'say 1002'] }],
      objectives: [{ id: 'scope', kind: 'find', ref: '_scope_', text: 'Find the captain\'s telescope in __hold_' }],
      talk: {
        _maren_: [
          { id: 'wait', by: '_maren_', say: 'The telescope is somewhere in Privateer\'s Hold. The pirates won\'t hand it over, so go ready for a fight. The travel map can take you there.' },
        ],
      },
      ends: [{ when: 'done', to: 'back' }],
    },
    {
      id: 'back',
      text: 'Take the telescope to Maren Thorne',
      tasks: [{ do: ['say 1003'] }],
      objectives: [{ id: 'report', kind: 'choose', ref: 'report', text: 'Bring the telescope to _maren_ at _office_' }],
      talk: {
        _maren_: [
          { id: 'back', by: '_maren_', say: 'You\'re back, and in one piece. Is that the captain\'s telescope?', replies: [
            { text: 'It is. Here you go.', do: [{ take: '_scope_' }, { choose: ['report', 'done'] }], to: 'paid' },
          ] },
          { id: 'paid', by: '_maren_', say: 'That\'s the one. Welcome, recruit. Here\'s your pay, and something from the Guild\'s stores to start you off.', replies: [
            { text: 'Thanks. What should I know?', to: 'tavern' },
          ] },
          { id: 'tavern', by: '_maren_', say: 'First, every town has a Nowhere Tavern. Walk in through its door and you\'re back at Nyx\'s bar, wherever you were.', replies: [
            { text: 'Good to know.', to: 'guild' },
          ] },
          { id: 'guild', by: '_maren_', say: 'If you want to join the Guild properly, find one of our halls. They fly a blue banner with two crossed swords. Talk to the clerk inside and ask to join.', replies: [
            { text: 'And after that?', to: 'work' },
          ] },
          { id: 'work', by: '_maren_', say: 'Work. People all over the Bay need help and will pay for it. Listen to what folk say in the streets, and look for the ones with a mark over their heads.', replies: [
            { text: 'Anything else?', to: 'legend' },
          ] },
          { id: 'legend', by: '_maren_', say: 'One more. Do enough good work and people start to know your name. Once you reach ten Renown, the Guild will send a courier with work only you can do. Answer it.', replies: [
            { text: 'I will. Thanks, Maren.', do: [{ gold: 150 }, { stage: 'success' }] },
          ] },
        ],
      },
    },
  ],
  outcomes: {
    success: { say: 1010 },
  },
};
