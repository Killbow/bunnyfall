// Translated from vendor/fortsofdaggerfall/FODFOB01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODFOB01",
  "title": "The Outlaw's Bounty",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODFOB01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_hideout_": {
      "place": "remote dungeon"
    },
    "_outlaw_": {
      "foe": "is Orc"
    },
    "_deadline_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        {
          "raw": "fort outlaw _outlaw_"
        },
        "start timer _deadline_",
        "reveal _hideout_",
        "log 1010 step 0",
        "place foe _outlaw_ at _hideout_"
      ]
    },
    {
      "head": "_slain_ task:",
      "do": [
        "killed 1 _outlaw_",
        {
          "raw": "fort head of _outlaw_ to pc"
        },
        "log 1011 step 1"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        {
          "raw": "toting head of _outlaw_ and _questgiver_ clicked"
        },
        "stop timer _deadline_",
        {
          "raw": "take head of _outlaw_"
        },
        "give pc _reward_",
        "end quest"
      ]
    },
    {
      "head": "_deadline_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _success_",
        "say 1030",
        "clear _qgclicked_ _notyet_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>A bounty's been posted on an outlaw",
        "<ce>called =outlaw_. He's gone to ground in",
        "<ce>__hideout_, and the guild took the",
        "<ce>contract. Bring back his head and the",
        "<ce>purse is yours. Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Suit yourself. Someone else will take it."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>=outlaw_ is holed up in __hideout_.",
        "<ce>Bring us the head within =deadline_",
        "<ce>days, or the bounty goes to somebody who",
        "<ce>will."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>The bounty on =outlaw_ has lapsed, %pcn.",
        "<ce>The guild expected better of you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>That's =outlaw_, all right. Uglier than",
        "<ce>his poster. The contract's closed.",
        "<ce>Here's the bounty."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>There is a price on the head of",
        "<ce>=outlaw_, they say."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>Someone collected the bounty on",
        "<ce>=outlaw_, they say."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " The Fighters Guild gave me the",
        " bounty on =outlaw_, an outlaw",
        " hiding in __hideout_. I have",
        " =deadline_ days to bring back",
        " the head."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " =outlaw_ is dead and I have the",
        " head. Back to the guild."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>No head, no bounty, %pcn. Bring",
        "<ce>us =outlaw_'s head."
      ]
    }
  ]
};
