// Translated from src/systems/questlines/quests/QLIS03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIS03",
  "title": "Strike Your Colors",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIS03.txt",
  "sheet": {
    "tier": 2,
    "objectives": [
      {
        "id": "strike",
        "text": "Make a ship strike her colors in a fight at sea",
        "open": {
          "task": "_word_"
        },
        "done": {
          "task": "_struck_"
        }
      },
      {
        "id": "return",
        "text": "Return to _master_, the harbormaster, at _tavern_ in __tavern_",
        "open": {
          "task": "_struck_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_tavern_"
      }
    ],
    "success": "struck",
    "outcomes": [
      {
        "id": "struck",
        "text": "You made a ship strike her colors, and the harbormaster drank to the coast's new captain.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard",
        "named": {
          "name": "Storm-Captain's Coat",
          "kind": "armor",
          "base": "Cuirass"
        }
      },
      {
        "id": "failed",
        "text": "The harbormaster hired a navy captain instead.",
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
        "place npc _master_ at _tavern_",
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
      "head": "_struck_ task:",
      "do": [
        "ql act ship-struck 1",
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
        "when _qgclicked_ and not _struck_",
        "say 1014",
        "clear _qgclicked_ _clearclick_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _struck_ and _qgclicked_",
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
        "<ce>          The harbormaster has hired a navy captain instead."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         \"You'll do, captain. You'll more than do.\" The",
        "<ce>       harbormaster counts _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A note came from _master_, harbormaster at",
        " _tavern_ here in __tavern_ and a friend of the",
        " one who sent me to sea. Pirates are taking ships",
        " off this coast. I am to meet one at sea and make",
        " her strike her colors, then come to _tavern_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "Captain,",
        "",
        "     The harbormaster who sent you to sea says you",
        " can sail and you can carry. Now the hard part.",
        " There are ships off this coast that take other",
        " ships, and the navy is never where they are.",
        "",
        "     Find one. Fight her. Make her strike her",
        " colors - a ship that has struck is beaten, and her",
        " crew know it. Then come and find me at _tavern_,",
        " and drink on the harbor's purse.",
        "",
        "<ce>                             _master_, harbormaster"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>           A runner from the docks hands you a note sealed",
        "<ce>              with tar. \"From the harbormaster,\" the",
        "<ce>              runner says, and then, quietly, \"Good luck.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " I have made a ship strike her colors. _master_",
        " waits at _tavern_ in __tavern_ to hear of it."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>         \"Not yet? Then they are still out there taking",
        "<ce>          ships. Go and make one of them strike, captain,",
        "<ce>          and then we drink.\""
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>         \"Struck her colors to you! The whole harbor is",
        "<ce>          talking of it.\" The harbormaster stands and",
        "<ce>          raises a cup. \"To the captain. This coast has",
        "<ce>          one more than it had, and the pirates one fewer.\""
      ]
    },
    {
      "id": 1016,
      "lines": [
        "The harbormaster at _tavern_ wants someone to fight the pirates the navy won't.",
        "<--->",
        "_master_? Runs the harbor. Lost three ships to pirates this season.",
        "<--->",
        "There's talk at _tavern_ of a new captain, sent up the coast by another harbormaster."
      ]
    }
  ]
};
