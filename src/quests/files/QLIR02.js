// Translated from src/systems/questlines/quests/QLIR02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIR02",
  "title": "The Long Haul",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIR02.txt",
  "sheet": {
    "tier": 1,
    "objectives": [
      {
        "id": "collect",
        "text": "Collect the load from _seller_ at _yard_ in __yard_",
        "done": {
          "task": "_collected_"
        },
        "mark": "_yard_"
      },
      {
        "id": "haul",
        "text": "Haul it back to _master_ at _inn_ in __inn_",
        "open": {
          "task": "_collected_"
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
        "text": "You hauled a load there and back, and _master_ called you a carter.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard",
        "named": {
          "name": "The Carter's Gauntlets",
          "kind": "armor",
          "base": "Gauntlets"
        }
      },
      {
        "id": "failed",
        "text": "_master_ gave up waiting for the load.",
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
    "_load_": {
      "item": "large_sack"
    },
    "_gold_": {
      "item": "gold range 100 to 200"
    },
    "_master_": {
      "person": "group Shopkeeper local anyInfo 1014"
    },
    "_seller_": {
      "person": "group Shopkeeper anyInfo 1015"
    },
    "_inn_": {
      "place": "local tavern"
    },
    "_yard_": {
      "place": "remote generalstore"
    },
    "_wait_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place npc _master_ at _inn_",
        "place npc _seller_ at _yard_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_collected_ task:",
      "do": [
        "clicked npc _seller_",
        "say 1012",
        "get item _load_",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "toting _load_ and _master_ clicked",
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
        "<ce>         _master_ has given up waiting for the load."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        \"A carter's wage, for a carter's road.\"",
        "<ce>         _master_ counts _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Word of my haul has reached _master_, a stable",
        " master at _inn_ in __inn_, who has a longer",
        " road for me. A load of the stable's own is waiting",
        " with _seller_ at _yard_ in __yard_. I am to",
        " collect it and haul it all the way back to _inn_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I have the load from _yard_. _master_ is",
        " waiting for it at _inn_ in __inn_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        _seller_ points you to a sack by the door.",
        "<ce>",
        "<ce>       \"That is _master_'s. Paid for, and heavy.",
        "<ce>        Mind it on the road - the road minds nothing.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        _master_ unties the sack, looks inside, and",
        "<ce>          ties it up again, satisfied.",
        "<ce>",
        "<ce>       \"There and back again, and nothing lost on the",
        "<ce>        way. You have the makings of a carter. Buy a",
        "<ce>        wagon of your own one day, and the yards will",
        "<ce>        keep you busy for the rest of your life.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The stable master at _inn_? Sent someone off to __yard_ for a load, I hear.",
        "<--->",
        "_master_ trusts a new hauler now. First one in years.",
        "<--->",
        "Looking for _master_? Try _inn_. Follow the smell of hay."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "The merchant at _yard_? Holding a load for a stable master in __inn_.",
        "<--->",
        "Looking for _seller_? Try _yard_."
      ]
    }
  ]
};
