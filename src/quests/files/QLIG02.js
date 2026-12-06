// Translated from src/systems/questlines/quests/QLIG02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIG02",
  "title": "Tempered Again",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIG02.txt",
  "sheet": {
    "tier": 1,
    "objectives": [
      {
        "id": "reforge",
        "text": "Reforge a piece at a Mages Guild's Reforge",
        "done": {
          "task": "_forged_"
        }
      },
      {
        "id": "report",
        "text": "Tell _smith_ at _shop_ in __shop_ how the Reforge went",
        "open": {
          "task": "_forged_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_shop_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "You had a piece tempered again, and _smith_ told you the last of the trade.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard",
        "named": {
          "name": "The Armorer's Temper",
          "kind": "armor",
          "base": "Cuirass"
        }
      },
      {
        "id": "failed",
        "text": "_smith_ stopped waiting to hear of the Reforge.",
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
    "_smith_": {
      "person": "group Armorer local anyInfo 1014"
    },
    "_shop_": {
      "place": "local armory"
    },
    "_wait_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place npc _smith_ at _shop_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_forged_ task:",
      "do": [
        "ql act piece-reforged 1",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _smith_"
      ]
    },
    {
      "head": "_early_ task:",
      "do": [
        "when _clicked_ and not _forged_",
        "say 1012",
        "clear _clicked_ _early_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _forged_",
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
        "<ce>        _smith_ has stopped waiting to hear of the Reforge."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         \"Do not tell my customers what you know.\"",
        "<ce>          _smith_ counts _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Word from the armorer who taught me to set a",
        " stone: the mages can do what no smith can, and",
        " roll a piece's virtue again at the Reforge. I am",
        " to have a piece reforged at a Mages Guild, then",
        " tell _smith_, an armorer at _shop_ in __shop_",
        " who knows the Reforge, how it went."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I have had a piece reforged at the Reforge.",
        " _smith_ is waiting to hear of it at _shop_ in",
        " __shop_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>          \"The Reforge first. Welkynd shards and gold,",
        "<ce>           at the Mages Guild, and a Magic or Rare piece",
        "<ce>             to put on the press. Then come back.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        \"Tempered again, and better for it. Or worse -",
        "<ce>         and then you try again. That is the trade.\"",
        "<ce>",
        "<ce>       _smith_ laughs. \"The shards come from breaking",
        "<ce>        what you do not need. Salvage the dross, reforge",
        "<ce>        the best, set a stone in what is left. Now you",
        "<ce>        know everything I know about gear.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The armorer at _shop_? Sends customers to the mages now, would you believe it.",
        "<--->",
        "_smith_? Says a smith's best tool is a mage's press. Odd thing for a smith to say.",
        "<--->",
        "Looking for _smith_? Try _shop_. Follow the hammering."
      ]
    }
  ]
};
