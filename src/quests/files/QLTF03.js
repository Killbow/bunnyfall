// Translated from src/systems/questlines/quests/QLTF03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLTF03",
  "title": "Three Stars",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLTF03.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "hold",
        "text": "Hold 3 more fallen stars",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_held_"
        }
      },
      {
        "id": "heart",
        "text": "Hold the Heart-Star",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_heart_"
        },
        "optional": true
      }
    ],
    "success": "held",
    "outcomes": [
      {
        "id": "heart",
        "text": "You held three more fallen stars and the Heart-Star besides, and the covens' web lost its brightest strand.",
        "on": {
          "all": [
            {
              "task": "_held_"
            },
            {
              "task": "_heart_"
            }
          ]
        },
        "pay": "greater",
        "named": {
          "name": "Heart-Star Ring",
          "kind": "jewel",
          "base": "Ring"
        }
      },
      {
        "id": "held",
        "text": "You held three more fallen stars, and the covens' web lost a strand with each.",
        "on": {
          "task": "_held_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Morwen's raven stopped coming, and the covens sang again.",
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
    "_letter_": {
      "item": "letter used 1011"
    },
    "_gold_": {
      "item": "gold range 300 to 600"
    },
    "_courier_": {
      "clock": "01:00 03:00"
    },
    "_wait_": {
      "clock": "60.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _courier_"
      ]
    },
    {
      "head": "_courier_ task:",
      "do": [
        "give pc _letter_ notify 1012",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_heart_ task:",
      "do": [
        "ql act heart-star-held 1",
        "say 1014"
      ]
    },
    {
      "head": "_held_ task:",
      "do": [
        "ql act star-held 3",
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
        "<ce>          Morwen's raven has stopped coming, and the",
        "<ce>               covens are singing again."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         In a pouch tied under the note: _gold_ gold, and",
        "<ce>                  one black feather."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Morwen of Glenmoril has read the spindle. Every",
        " star the covens sing down is spun onto one like",
        " it, and every star held until its thread burns is",
        " a strand their web has lost. I am to hold three",
        " more fallen stars on the Witches' Festival."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     The spindle has told me what it is for. Every",
        " star they sing down is spun onto one like it, and",
        " the web they are weaving is Mephala's. A star held",
        " until its thread burns is a strand that web loses.",
        "",
        "     Hold three more. My raven will find you when",
        " it is done.",
        "",
        "<ce>                   Morwen of Glenmoril"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>         The raven, with a letter. It does not wait to be",
        "<ce>                          thanked."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         The raven lands on your arm as the third thread",
        "<ce>          finishes burning. Tied to its leg is a note in",
        "<ce>                     Morwen's hand.",
        "<ce>",
        "<ce>         \"Three strands gone. The web is torn, and the",
        "<ce>          covens know it. Come to me when you can.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>         The Heart-Star's thread burns through. Morwen",
        "<ce>                  will hear of this one."
      ]
    }
  ]
};
