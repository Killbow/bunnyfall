// Translated from src/systems/questlines/quests/QLIS01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIS01",
  "title": "Under Sail",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIS01.txt",
  "sheet": {
    "tier": 2,
    "objectives": [
      {
        "id": "sail",
        "text": "Take a ship out of one port and bring her into another under sail",
        "open": {
          "task": "_word_"
        },
        "done": {
          "task": "_sailed_"
        }
      },
      {
        "id": "return",
        "text": "Return to _master_, the harbormaster, at _tavern_ in __tavern_",
        "open": {
          "task": "_sailed_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_tavern_"
      }
    ],
    "success": "sailed",
    "outcomes": [
      {
        "id": "sailed",
        "text": "You made port under your own sail, and the harbormaster paid for it.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The harbormaster found another captain.",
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
    "_master_": {
      "person": "group Resident1 anyInfo 1016"
    },
    "_tavern_": {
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
        "place npc _master_ at _tavern_",
        "start task _word_"
      ]
    },
    {
      "head": "_word_ task:",
      "do": [
        "get item _note_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_sailed_ task:",
      "do": [
        "ql act port-reached 1",
        "log 1013 step 1"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _master_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _sailed_",
        "say 1014",
        "clear _qgclicked_ _clearclick_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _sailed_ and _qgclicked_",
        "say 1015",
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
        "<ce>          The harbormaster has found another captain."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         \"Well sailed, captain.\" The harbormaster counts",
        "<ce>                  _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A note came from _master_, a harbormaster who",
        " drinks at _tavern_ here in __tavern_ and needs a",
        " captain. I am to take a ship out of any port and",
        " bring her into the harbor of another, a quarter",
        " league off or more, then come back to _tavern_ for",
        " my purse."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "To whoever reads this with a ship in mind,",
        "",
        "     I have more cargo than captains, and more",
        " captains in the taverns than at sea. Prove you are",
        " not one of them. Take a ship - your own, or one",
        " bought at a shipyard - out of any port, and bring",
        " her into the harbor of another a quarter league",
        " off or more. Not by the road. Sail.",
        "",
        "     Then come and find me at _tavern_, and",
        " there is a purse in it.",
        "",
        "<ce>                             _master_, harbormaster"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " I have brought a ship into port under sail.",
        " _master_ waits at _tavern_ in __tavern_ to hear",
        " of it."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>         \"Sailed yet? No? The sea is not in this tavern,",
        "<ce>          friend. Out of one port and into the harbor of",
        "<ce>          another, a quarter league off at the least, and",
        "<ce>          then we talk.\""
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>         \"Into port under your own sail! The coast needs",
        "<ce>          captains, and now it has one more. Come back",
        "<ce>          when you are ready for real work.\""
      ]
    },
    {
      "id": 1016,
      "lines": [
        "The harbormaster drinks at _tavern_. Says nobody goes to sea any more.",
        "<--->",
        "_master_? Runs the harbor. Looking for a captain, if you can call yourself one.",
        "<--->",
        "There's a harbormaster at _tavern_ handing out work to anyone with a ship."
      ]
    }
  ]
};
