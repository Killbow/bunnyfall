// Translated from src/systems/questlines/quests/QLIP02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIP02",
  "title": "Ore and Timber",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIP02.txt",
  "sheet": {
    "tier": 1,
    "objectives": [
      {
        "id": "ore",
        "text": "Mine ore or stone three times",
        "done": {
          "task": "_ore_"
        }
      },
      {
        "id": "timber",
        "text": "Chop wood three times",
        "done": {
          "task": "_timber_"
        }
      },
      {
        "id": "report",
        "text": "Tell _crafter_ at _store_ in __store_ the work is done",
        "open": {
          "task": "_ready_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_store_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "You fed the forge and the bench, and _crafter_ paid for the heavy work.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_crafter_ gave the heavy work to someone else.",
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
    "_crafter_": {
      "person": "group Smith local anyInfo 1014"
    },
    "_store_": {
      "place": "local generalstore"
    },
    "_wait_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place npc _crafter_ at _store_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_ore_ task:",
      "do": [
        "ql act ore-mined 3"
      ]
    },
    {
      "head": "_timber_ task:",
      "do": [
        "ql act wood-chopped 3"
      ]
    },
    {
      "head": "_ready_ task:",
      "do": [
        "when _ore_ and _timber_",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _crafter_"
      ]
    },
    {
      "head": "_early_ task:",
      "do": [
        "when _clicked_ and not _ready_",
        "say 1012",
        "clear _clicked_ _early_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _ready_",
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
        "<ce>        _crafter_ has given the heavy work to someone else."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         \"Metal for the forge, timber for the bench.\"",
        "<ce>          _crafter_ counts _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Word from the court crafter: heavier work, and a",
        " colleague to judge it - _crafter_, who keeps the",
        " court's stock at _store_ in __store_. I am to",
        " mine ore or stone three times and chop wood three",
        " times, and then go to _store_ to say so."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I have mined three times and chopped wood three",
        " times. _crafter_ is waiting to hear of it at",
        " _store_ in __store_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>         \"Three times at the rock, three at the tree.",
        "<ce>          Come back when your arms ache, not before.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        _crafter_ looks at your hands - the blisters,",
        "<ce>          the splinters - and seems well pleased.",
        "<ce>",
        "<ce>       \"The court's crafter said you would come back",
        "<ce>        with blisters. Fish and herbs feed the kitchen",
        "<ce>        and the still. Ore and timber are the bones of",
        "<ce>        everything else. You have fed both now. Next,",
        "<ce>        you make something of it yourself.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_crafter_ at _store_ keeps the court's stock. Sends apprentices up the hills for ore, I hear.",
        "<--->",
        "_crafter_ is judging the court crafter's new apprentice, they say. Is that you?",
        "<--->",
        "Looking for _crafter_? Try _store_. Mind the timber stacked by the door."
      ]
    }
  ]
};
