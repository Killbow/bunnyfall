// Translated from src/systems/questlines/quests/QLIP03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIP03",
  "title": "Made by Hand",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIP03.txt",
  "sheet": {
    "tier": 1,
    "objectives": [
      {
        "id": "craft",
        "text": "Make a piece of your own at a crafting station",
        "done": {
          "task": "_made_"
        }
      },
      {
        "id": "report",
        "text": "Tell _crafter_ at _store_ in __store_ what you made",
        "open": {
          "task": "_made_"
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
        "text": "You made a piece with your own hands, and _crafter_ sent you on as a crafter.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard",
        "named": {
          "name": "The Crafter's Thanks",
          "kind": "jewel",
          "base": "Ring"
        }
      },
      {
        "id": "failed",
        "text": "_crafter_ stopped waiting for your piece.",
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
      "head": "_made_ task:",
      "do": [
        "ql act piece-crafted 1",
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
        "when _clicked_ and not _made_",
        "say 1012",
        "clear _clicked_ _early_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _made_",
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
        "<ce>         _crafter_ has stopped waiting for your piece."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        \"An apprentice's last wage. Spend it on tools.\"",
        "<ce>          _crafter_ counts _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Word again from the court crafter: a gatherer is",
        " only half a crafter. The other half is making. I",
        " am to make a piece of my own at a crafting",
        " station - a forge, a loom, a bench - and show it",
        " to _crafter_, who judges work for the court at",
        " _store_ in __store_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I have made a piece of my own at a station.",
        " _crafter_ is waiting to hear of it at _store_",
        " in __store_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>         \"Gathering is half of it. Make something.",
        "<ce>         The forge at an armorer's, the loom at a",
        "<ce>         clothier's, the mason's bench here - any",
        "<ce>         station will do. A pot on the fire is supper,",
        "<ce>              not a piece. Then come back to me.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        \"You made it yourself? Start to finish?\"",
        "<ce>        _crafter_ asks after every step of the work,",
        "<ce>          and nods at every answer.",
        "<ce>",
        "<ce>       \"Then you need no master, and the court crafter",
        "<ce>        has lost an apprentice. The court will hear your",
        "<ce>        name one day. I will tell it you began with us.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_crafter_ at _store_ judges work for the court. Waiting on an apprentice's piece, I hear.",
        "<--->",
        "_crafter_ makes for the court. Says the new apprentice will make a crafter yet.",
        "<--->",
        "Looking for _crafter_? Try _store_, at the mason's bench."
      ]
    }
  ]
};
