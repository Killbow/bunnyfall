// Translated from src/systems/questlines/quests/QLIW01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIW01",
  "title": "Raiders at the Gate",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIW01.txt",
  "sheet": {
    "tier": 2,
    "objectives": [
      {
        "id": "raid",
        "text": "Help drive off a raid on a town",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_raid_"
        }
      },
      {
        "id": "report",
        "text": "Report to _captain_ at _inn_ in __inn_",
        "open": {
          "task": "_told_"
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
        "text": "You helped drive the raiders off, and the watch paid for your sword.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_captain_ stopped waiting for your report.",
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
    "_order_": {
      "item": "letter used 1011"
    },
    "_gold_": {
      "item": "gold range 200 to 400"
    },
    "_captain_": {
      "person": "factiontype Province local anyInfo 1014"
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
        "place npc _captain_ at _inn_",
        "start task _courier_"
      ]
    },
    {
      "head": "_courier_ task:",
      "do": [
        "get item _order_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_raid_ task:",
      "do": [
        "ql act raid-repelled 1"
      ]
    },
    {
      "head": "_told_ task:",
      "do": [
        "when _courier_ and _raid_",
        "log 1015 step 1"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _captain_"
      ]
    },
    {
      "head": "_early_ task:",
      "do": [
        "when _clicked_ and not _raid_",
        "say 1016",
        "clear _clicked_ _early_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _raid_",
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
        "<ce>        _captain_ has stopped waiting for your report."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>            \"The watch pays for swords. Here.\"",
        "<ce>         _captain_ pushes a purse of _gold_ gold across."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I took an order from _captain_,",
        " a captain of the watch who keeps a table at _inn_",
        " in __inn_. Raiders strike a town of the Bay every",
        " day, and the watch has more trouble than soldiers.",
        " I am to help drive off a raid - any raid, in any",
        " town - then report to _inn_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     Every day the raiders come - bandits, orcs,",
        " knights who have forgotten what the word means -",
        " and every day some town of the Bay burns a while",
        " before the watch can get there. I have more trouble",
        " than I have soldiers.",
        "",
        "     When you hear a town is under attack, go, and",
        " fight until the raiders are driven off. Then come",
        " and find me at _inn_ in __inn_.",
        "",
        "<ce>                    _captain_, Captain of the Watch"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        _captain_ hears you out, nodding at the",
        "<ce>          worst of it.",
        "<ce>",
        "<ce>       \"Driven off, and the town still standing. That",
        "<ce>        is more than the watch managed.\" The captain",
        "<ce>        looks at you a long moment. \"The raids will",
        "<ce>        come again tomorrow. So will worse things. I",
        "<ce>        may need you again.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_captain_ of the watch? Drinks at _inn_ when the raids allow, which is never.",
        "<--->",
        "The captain at _inn_ is hiring anyone who can hold a sword. Even you.",
        "<--->",
        "Looking for _captain_? Try _inn_. Look for the one with the map and no sleep."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " I have helped drive off a raid. _captain_ is",
        " waiting for my report at _inn_ in __inn_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>        \"Have you fought off a raid? No? Then listen",
        "<ce>         for the next one, and go. I will be here.\""
      ]
    }
  ]
};
