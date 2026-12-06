// Translated from src/systems/questlines/quests/QLIA02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIA02",
  "title": "A Name in the Sand",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIA02.txt",
  "sheet": {
    "tier": 2,
    "objectives": [
      {
        "id": "win",
        "text": "Win three bouts in the Arena in Daggerfall",
        "open": {
          "started": true
        },
        "done": {
          "task": "_won_"
        }
      }
    ],
    "success": "named",
    "outcomes": [
      {
        "id": "named",
        "text": "You won three bouts, and the Herald called your name to the crowd.",
        "on": {
          "task": "_won_"
        },
        "pay": "standard",
        "named": {
          "name": "The Crowd's Favor",
          "kind": "jewel",
          "base": "Bracelet"
        }
      },
      {
        "id": "failed",
        "text": "The crowd found a new name to shout.",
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
      "item": "gold range 200 to 400"
    },
    "_wait_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_won_ task:",
      "do": [
        "ql act arena-won 3",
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
        "<ce>        The crowd has found a new name to shout. It is not",
        "<ce>                          yours."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         The Herald counts _gold_ gold into your hand while",
        "<ce>                   the crowd shouts your name."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Herald of the Arena told me a purse makes no",
        " name. Three bouts won on the sand of the Arena in",
        " Daggerfall do. When I have won three, the Herald",
        " will call my name to the crowd."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         The Herald of the Arena steps out onto the sand",
        "<ce>          and raises both arms, and the crowd falls quiet.",
        "<ce>",
        "<ce>              \"Three bouts, three wins! Iliac Bay, mark",
        "<ce>               this name: %pcn!\"",
        "<ce>",
        "<ce>          The crowd takes it up until the stands shake.",
        "<ce>         \"There,\" the Herald says. \"Now you have a name.",
        "<ce>          Keep it.\""
      ]
    }
  ]
};
