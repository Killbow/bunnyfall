// Translated from src/systems/questlines/quests/QLIW02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIW02",
  "title": "The Kneeling Dead",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIW02.txt",
  "sheet": {
    "tier": 2,
    "objectives": [
      {
        "id": "kneel",
        "text": "See one of your revenants brought to its knees",
        "done": {
          "task": "_knelt_"
        }
      },
      {
        "id": "word",
        "text": "Be in a town by day: word from the watch will find you there",
        "open": {
          "task": "_knelt_"
        },
        "done": {
          "task": "_paid_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "A revenant knelt to you, and the watch sent its thanks and its purse.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard",
        "named": {
          "name": "The Watch's Thanks",
          "kind": "weapon",
          "base": "Mace"
        }
      },
      {
        "id": "failed",
        "text": "The watch stopped waiting to hear of a revenant brought to its knees.",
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
    "_thanks_": {
      "item": "letter used 1011"
    },
    "_gold_": {
      "item": "gold range 200 to 400"
    },
    "_captain_": {
      "person": "factiontype Province local anyInfo 1014"
    },
    "_heard_": {
      "clock": "00:30 01:30"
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
      "head": "_knelt_ task:",
      "do": [
        "ql act revenant-knelt 1",
        "stop timer _wait_",
        "start timer _heard_"
      ]
    },
    {
      "head": "_heard_ task:",
      "do": [
        "give pc _thanks_ notify 1012",
        "have _thanks_ set _paid_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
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
        "<ce>        The watch has stopped waiting to hear of it."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          The watch's purse holds _gold_ gold."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Word from the watch, under the seal of _captain_,",
        " another of its captains: the dead will not lie",
        " down. Some foes I have fought do not stay beaten:",
        " they come back, named, stronger and better armed.",
        " Revenants. I am to see one of mine brought to its",
        " knees. Word of it will find me in a town, by day."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     The watch has heard. One of the ones who would",
        " not stay down knelt to you, and the Bay is quieter",
        " for it - whatever you did with it after.",
        "",
        "     Some of them come back for the one who beat",
        " them. The rest go looking for easier prey, which is",
        " to say, for my watchmen. Every one that kneels is",
        " one less I have to bury men for. Take the purse.",
        "",
        "<ce>                    _captain_, Captain of the Watch"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>         A watchman, out of breath, finds you and",
        "<ce>          presses a letter and a heavy purse into",
        "<ce>          your hands. \"From the captain,\" he says.",
        "<ce>                 \"With the watch's thanks.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_captain_ of the watch? Says the dead are walking. Not the usual dead, either.",
        "<--->",
        "The captain has been asking after anyone who came back from a fight they lost.",
        "<--->",
        "_captain_? Never sleeps. Too many raids, and now this business with the revenants."
      ]
    }
  ]
};
