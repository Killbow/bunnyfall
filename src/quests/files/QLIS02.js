// Translated from src/systems/questlines/quests/QLIS02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIS02",
  "title": "A Hold Full",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIS02.txt",
  "sheet": {
    "tier": 2,
    "objectives": [
      {
        "id": "deliver",
        "text": "Take a cargo off a harbormaster's board (at the helm, lying to a quay) and deliver it",
        "open": {
          "task": "_word_"
        },
        "done": {
          "task": "_delivered_"
        }
      }
    ],
    "success": "delivered",
    "outcomes": [
      {
        "id": "delivered",
        "text": "You delivered a cargo, and a bonus from the harbormaster waited at the quay.",
        "on": {
          "task": "_delivered_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The harbormaster's cargoes went to other ships.",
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
    "_gold_": {
      "item": "gold range 200 to 400"
    },
    "_word_": {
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
        "start timer _word_"
      ]
    },
    {
      "head": "_word_ task:",
      "do": [
        "give pc _note_ notify 1012",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_delivered_ task:",
      "do": [
        "ql act cargo-delivered 1",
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
        "<ce>        The harbormaster's cargoes have gone to other ships."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          The runner counts _gold_ gold into your hand, on",
        "<ce>               top of what the contract paid."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The harbormaster who sent me to sea has written",
        " again: a captain who can sail can carry. I am to",
        " take the helm, lie to any quay, take a cargo off",
        " the harbormaster's board, and deliver it. A bonus",
        " waits where the cargo comes in."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "Captain,",
        "",
        "     Any fool can sail. A captain carries. Lie to a",
        " quay, take the helm, and look at the harbormaster's",
        " board: every port posts cargoes for other ports.",
        " Take one, and bring it in whole.",
        "",
        "     The harbormaster where it comes in will have a",
        " bonus for you, on top of the contract. I have",
        " friends up and down the coast.",
        "",
        "<ce>                                  the harbormaster"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>           A runner from the docks catches you up with",
        "<ce>              another folded note. \"Same harbormaster,\"",
        "<ce>                    the runner grins. \"More work.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         As the cargo comes ashore, a runner from the",
        "<ce>         harbor office finds you. \"You're the one the",
        "<ce>         harbormaster wrote about? Then this is yours,",
        "<ce>               with the harbormaster's thanks.\""
      ]
    }
  ]
};
