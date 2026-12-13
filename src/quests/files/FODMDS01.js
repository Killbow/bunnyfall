// Translated from vendor/fortsofdaggerfall/FODMDS01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMDS01",
  "title": "The Deserter",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMDS01.txt",
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_savings_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_deserter_": {
      "person": "face 1 group Resident1 male remote"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_dfoe_": {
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
          "raw": "fort deserter _dfoe_ as _deserter_"
        },
        "place npc _deserter_ at _tavern_",
        "start timer _deadline_",
        "reveal _tavern_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_found_ task:",
      "do": [
        "clicked npc _deserter_",
        "prompt 1050 yes _fight_ no _spare_"
      ]
    },
    {
      "head": "_fight_ task:",
      "do": [
        "say 1051",
        "hide npc _deserter_",
        "create foe _dfoe_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_slain_ task:",
      "do": [
        "killed 1 _dfoe_",
        {
          "raw": "fort head of _dfoe_ to pc"
        },
        "log 1011 step 1"
      ]
    },
    {
      "head": "_spare_ task:",
      "do": [
        "stop timer _deadline_",
        "hide npc _deserter_",
        {
          "raw": "fort pay pc _savings_ notify 1060"
        },
        "change repute with _questgiver_ by -1",
        "end quest"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        {
          "raw": "toting head of _dfoe_ and _questgiver_ clicked"
        },
        "stop timer _deadline_",
        {
          "raw": "take head of _dfoe_"
        },
        "give pc _reward_",
        "change repute with _questgiver_ by +5",
        "end quest"
      ]
    },
    {
      "head": "_deadline_ task:",
      "do": [
        "say 1003",
        "change repute with _questgiver_ by -2",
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
        "<ce>One of my soldiers, _deserter_, has run",
        "<ce>from his post. Last anyone saw, he was",
        "<ce>drinking himself stupid at _tavern_ in",
        "<ce>__tavern_. You know the law, %pcn: a",
        "<ce>deserter hangs. Find him and bring me",
        "<ce>his head. Will you do it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then he gets to live another day. Go."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>_tavern_, in __tavern_. The fool still",
        "<ce>wears our colours, so he will not be",
        "<ce>hard to spot. His head within =deadline_",
        "<ce>days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>_deserter_ is long gone by now, %pcn,",
        "<ce>and so is my patience."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>So that is the end of _deserter_. A",
        "<ce>sorry business; I trained that boy",
        "<ce>myself. But the law is the law. Here is",
        "<ce>your pay."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " The Marshal wants the head of",
        " _deserter_, a deserter last seen",
        " at _tavern_ in __tavern_.",
        " =deadline_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " _deserter_ is dead. I have his",
        " head for the Marshal."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>Where is the head of _deserter_,",
        "<ce>%pcn?"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>_deserter_ goes white when he",
        "<ce>sees you. \"The Marshal sent you, didn't he?",
        "<ce>I had to run - I'd have died at that post. I",
        "<ce>have savings. Take them and tell him you",
        "<ce>never found me.\"",
        "<ce>",
        "<ce>Do you take him for the Marshal?"
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>\"Then I'll not go quietly!\" He draws his",
        "<ce>blade."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>\"Bless you.\" He presses a purse into your",
        "<ce>hand and is gone before you can count it.",
        "<ce>The Marshal will not pay you for this, and",
        "<ce>he will not be pleased."
      ]
    }
  ]
};
