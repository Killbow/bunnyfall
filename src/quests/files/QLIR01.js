// Translated from src/systems/questlines/quests/QLIR01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIR01",
  "title": "A Wagon’s Load",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIR01.txt",
  "sheet": {
    "tier": 1,
    "objectives": [
      {
        "id": "collect",
        "text": "Collect the load from _master_ at _inn_ in __inn_",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_loaded_"
        },
        "mark": "_inn_"
      },
      {
        "id": "haul",
        "text": "Haul the load to _buyer_ at _yard_ in __yard_",
        "open": {
          "task": "_loaded_"
        },
        "done": {
          "task": "_hauled_"
        },
        "mark": "_yard_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "You hauled the load to _yard_, and the merchant paid the haulage.",
        "on": {
          "task": "_hauled_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_master_ sent the load with someone else.",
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
    "_note_": {
      "item": "letter used 1011"
    },
    "_load_": {
      "item": "large_sack"
    },
    "_gold_": {
      "item": "gold range 100 to 200"
    },
    "_master_": {
      "person": "group Shopkeeper local anyInfo 1014"
    },
    "_buyer_": {
      "person": "group Shopkeeper anyInfo 1017"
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
        "place npc _buyer_ at _yard_",
        "start task _courier_"
      ]
    },
    {
      "head": "_courier_ task:",
      "do": [
        "get item _note_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_loaded_ task:",
      "do": [
        "clicked npc _master_",
        "say 1013",
        "get item _load_"
      ]
    },
    {
      "head": "_told_ task:",
      "do": [
        "when _courier_ and _loaded_",
        "log 1015 step 1"
      ]
    },
    {
      "head": "_hauled_ task:",
      "do": [
        "toting _load_ and _buyer_ clicked",
        "say 1016",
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
        "<ce>       _master_ has sent the load with someone else."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          \"The haulage, as agreed with _master_.\"",
        "<ce>          _buyer_ counts _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _master_, a stable master who does business at",
        " _inn_ in __inn_, sent me a note. A merchant",
        " pays well for a load hauled, and the stable master",
        " has one to send and no wagoner free to drive it. I",
        " am to collect it at _inn_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     A merchant at _yard_ in __yard_ has paid",
        " for a load of oats and harness, and every wagoner",
        " I know is out on the road. You look like someone",
        " who can sit a horse and mind a load.",
        "",
        "     Come to _inn_ in __inn_ and I will hand it",
        " over. Haul it how you like - on a wagon if you",
        " have one, on your own back if you must. The",
        " merchant pays the haulage, and pays it well.",
        "",
        "<ce>                           _master_, stable master"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        \"Here it is - oats and harness, sewn up tight.\"",
        "<ce>        _master_ heaves a heavy sack into your arms.",
        "<ce>",
        "<ce>       \"_buyer_, at _yard_ in __yard_. And do not",
        "<ce>        stop on the way to feed it to your own horse.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The stable master at _inn_? Knows every horse and every wagon in __inn_.",
        "<--->",
        "_master_ is always short of wagoners. The roads eat them.",
        "<--->",
        "Looking for _master_? Try _inn_. Follow the smell of hay."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " _master_ gave me the load. I am to haul it to",
        " _buyer_ at _yard_ in __yard_, who pays the",
        " haulage when it arrives."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>        _buyer_ cuts the sack open, counts the",
        "<ce>          harness and runs a hand through the oats.",
        "<ce>",
        "<ce>       \"All there, and dry. _master_ chose well. If",
        "<ce>        you ever haul for the yards again, come here.\""
      ]
    },
    {
      "id": 1017,
      "lines": [
        "The merchant at _yard_? Buys oats and harness by the wagon, they say.",
        "<--->",
        "_buyer_ is waiting on a load from __inn_. Has been for days.",
        "<--->",
        "Looking for _buyer_? Try _yard_."
      ]
    }
  ]
};
