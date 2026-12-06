// Translated from src/systems/questlines/quests/QLIT02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIT02",
  "title": "The King’s Gambit",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIT02.txt",
  "sheet": {
    "tier": 1,
    "objectives": [
      {
        "id": "gambit",
        "text": "Win a game of the King's Gambit",
        "done": {
          "task": "_won_"
        }
      },
      {
        "id": "report",
        "text": "Tell _regular_ at _inn_ in __inn_ how the other king fell",
        "open": {
          "task": "_won_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_inn_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "Their king fell and yours stood, and _regular_ raised a cup to a general.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard",
        "named": {
          "name": "The Regular's Lucky Charm",
          "kind": "jewel",
          "base": "Mark"
        }
      },
      {
        "id": "failed",
        "text": "_regular_ stopped saving you a seat at the board.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Questlines"
  },
  "cast": {
    "_gold_": {
      "item": "gold range 100 to 200"
    },
    "_regular_": {
      "person": "group Resident1 local anyInfo 1014"
    },
    "_inn_": {
      "place": "local tavern"
    },
    "_wait_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place npc _regular_ at _inn_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_won_ task:",
      "do": [
        "ql act gambit-won 1",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _regular_"
      ]
    },
    {
      "head": "_early_ task:",
      "do": [
        "when _clicked_ and not _won_",
        "say 1012",
        "clear _clicked_ _early_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _won_",
        "say 1013",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_wait_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>       _regular_ has stopped saving you a seat at the board."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>       \"The first of every table's money in the Bay.\"",
        "<ce>         _regular_ pushes _gold_ gold across to you."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The regular who staked me sent me on to a friend:",
        " _regular_, who sits at the board at _inn_ in",
        " __inn_ and says cards are only luck. The King's",
        " Gambit is war across a card table: armies, kings",
        " and potions. I am to win a game of it - fell the",
        " other king and keep my own - then go to _inn_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I have won a game of the King's Gambit. _regular_",
        " is waiting to hear of it at _inn_ in __inn_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        \"Choose a regular, put down your stake, build",
        "<ce>         your army. Fell the other king and guard your",
        "<ce>         own. Then come back and tell me about it.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        \"Their king fell, and yours still stood?\"",
        "<ce>        _regular_ raises a cup to you.",
        "<ce>",
        "<ce>       \"Then you have a general's head on you. Every",
        "<ce>        tavern in the Bay has someone like me sitting",
        "<ce>        at the board. Go and take their money. Here is",
        "<ce>        the first of it.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_regular_? Sits at the corner table at _inn_. Plays the Gambit with anyone.",
        "<--->",
        "That one at _inn_ says the King's Gambit is a game for generals. Plays like a drunk.",
        "<--->",
        "Looking for _regular_? Try _inn_. Bring money and a strong stomach."
      ]
    }
  ]
};
