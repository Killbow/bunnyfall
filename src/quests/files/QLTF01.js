// Translated from src/systems/questlines/quests/QLTF01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLTF01",
  "title": "Music in the Woods",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLTF01.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "word",
        "text": "Ask a Wyrd Sister at a tavern's door for word from Morwen",
        "done": {
          "any": [
            {
              "task": "_sister_"
            },
            {
              "task": "_raven_"
            }
          ]
        },
        "optional": true
      },
      {
        "id": "hold",
        "text": "Hold a fallen star",
        "done": {
          "task": "_held_"
        }
      },
      {
        "id": "meet",
        "text": "Find Morwen of Glenmoril at __glenmoril_ in ____glenmoril_",
        "open": {
          "task": "_held_"
        },
        "done": {
          "task": "_met_"
        },
        "mark": "_glenmoril_"
      }
    ],
    "success": "met",
    "outcomes": [
      {
        "id": "met",
        "text": "You held a fallen star on the Witches' Festival, and Morwen of Glenmoril told you whose thread had bound it.",
        "on": {
          "task": "_met_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Morwen of Glenmoril stopped waiting for word of a star.",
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
    "_note_": {
      "item": "letter used 1017"
    },
    "_gold_": {
      "item": "gold range 300 to 600"
    },
    "_glenmoril_": {
      "place": "permanent GlenmorilCoven"
    },
    "_wait_": {
      "clock": "60.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "pc at _glenmoril_ set _atcoven_ saying 1018"
      ]
    },
    {
      "head": "variable _atcoven_",
      "do": []
    },
    {
      "head": "_wyrd_ task:",
      "do": [
        "ql act wyrd-met 1"
      ]
    },
    {
      "head": "_held_ task:",
      "do": [
        "ql act star-held 1",
        "log 1015 step 1"
      ]
    },
    {
      "head": "_sister_ task:",
      "do": [
        "when _wyrd_ and not _raven_",
        "get item _letter_ saying 1016",
        "reveal _glenmoril_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_raven_ task:",
      "do": [
        "when _held_ and not _sister_",
        "get item _note_ saying 1012",
        "reveal _glenmoril_",
        "start timer _wait_"
      ]
    },
    {
      "head": "_met_ task:",
      "do": [
        "when _held_ and _atcoven_",
        "say 1013",
        "say 1014",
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
        "<ce>         Morwen of Glenmoril has stopped waiting for",
        "<ce>                     word of a star."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         Morwen presses _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Morwen of Glenmoril has written to me. When a star",
        " falls on the Witches' Festival, I am to hold it",
        " until the black thread on it burns away. Then I am",
        " to find her at __glenmoril_ in ____glenmoril_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     Did you hear music in the woods last night?",
        " So did I. It was not ours.",
        "",
        "     It is the Witches' Festival, and the covens of",
        " the Bay are singing to the sky. They sing until a",
        " star comes down. You will see it fall, and you",
        " will see what comes out of the dark for it.",
        "",
        "     Go to the star and hold it until the black",
        " thread on it burns away. Then come to me at",
        " __glenmoril_ in ____glenmoril_.",
        "",
        "<ce>                   Morwen of Glenmoril"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>         A raven lands beside you with a note tied to",
        "<ce>         its leg. It waits until you take the note,",
        "<ce>                       then it goes."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         A woman in a cloak of wolfskin steps out from",
        "<ce>         the trees by the coven's fire. \"Morwen,\" she",
        "<ce>         says. \"So you held one. I watched its thread",
        "<ce>                    burn from here.\"",
        "<ce>",
        "<ce>         \"The covens take turns at the same rite, a",
        "<ce>          night each. They sing on Mephala's day, and",
        "<ce>          Mephala answers. The black thread you saw burn",
        "<ce>          is hers. It ties a star to the ground, and the",
        "<ce>          things the coven calls up drink its light.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>         \"We of Glenmoril keep Hircine, and only Hircine.",
        "<ce>          The Hunt has no use for a star on a string, and",
        "<ce>          neither do I. Someone taught the covens to",
        "<ce>          spin that thread. I mean to find out who.\"",
        "<ce>",
        "<ce>         \"Go and rest. My sisters keep the taverns' doors",
        "<ce>          this Festival, and my raven knows your face.\""
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " I held a fallen star until the black thread on it",
        " burned away. Morwen of Glenmoril waits for me at",
        " __glenmoril_ in ____glenmoril_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>         The Wyrd Sister takes a letter from her sleeve.",
        "<ce>          \"From our sister at Glenmoril,\" she says. \"She",
        "<ce>                  said you would come.\""
      ]
    },
    {
      "id": 1017,
      "lines": [
        "%pcn,",
        "",
        "     A star came down tonight, and you held it until",
        " its thread burned away. Come to me at",
        " __glenmoril_ in ____glenmoril_.",
        "",
        "<ce>                   Morwen of Glenmoril"
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>         Woodsmoke, and somewhere ahead the low bark of a",
        "<ce>               hound. This is Hircine's ground."
      ]
    }
  ]
};
