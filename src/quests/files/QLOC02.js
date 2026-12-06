// Translated from src/systems/questlines/quests/QLOC02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLOC02",
  "title": "The Packet Lanes",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLOC02.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "sail",
        "text": "Sail the packet lanes: make port twice under sail",
        "open": {
          "started": true
        },
        "done": {
          "task": "_lanes_"
        }
      }
    ],
    "success": "sailed",
    "outcomes": [
      {
        "id": "sailed",
        "text": "You sailed the packet lanes, and Hamid al-Rasheen hailed you in port: the Old Coil is rising.",
        "on": {
          "task": "_lanes_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The sailing season turned, and Hamid al-Rasheen went home to Sentinel without your word.",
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
      "item": "gold range 300 to 600"
    },
    "_wait_": {
      "clock": "60.00:00 0 flag 1 range 0 1"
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
      "head": "_lanes_ task:",
      "do": [
        "ql act port-reached 2",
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
        "<ce>         The sailing season has turned, and Hamid al-Rasheen",
        "<ce>             has gone home to Sentinel without your word."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         Hamid tosses a purse across the gap between the two",
        "<ce>          ships. \"_gold_ gold, captain, and cheap at that!\""
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Hamid al-Rasheen has asked me to sail the packet",
        " lanes and watch the water. I am to make port twice",
        " under sail, each port a quarter league or more from",
        " the last. If the Old Coil swims, the lanes will",
        " show its signs, and Hamid's packet will be looking",
        " out for my sails."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         As you make port, a packet under Sentinel's colors",
        "<ce>          comes alongside, and Hamid al-Rasheen hails you",
        "<ce>                         from her rail.",
        "<ce>",
        "<ce>         \"Did you see it? The water lying flat where the",
        "<ce>          wind should crease it, a wake with no ship in it?",
        "<ce>          I did. And every harbor I put into, the bells",
        "<ce>          were ringing the same. It is rising, captain.",
        "<ce>          When the bells ring for it, I will send word.\""
      ]
    }
  ]
};
