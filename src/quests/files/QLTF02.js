// Translated from src/systems/questlines/quests/QLTF02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLTF02",
  "title": "The Coven on the Bluff",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLTF02.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "find",
        "text": "Find the Sisters of the Bluff at __bluff_ in ____bluff_",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "any": [
            {
              "task": "_atbluff_"
            },
            {
              "task": "_spinnerslain_"
            }
          ]
        },
        "mark": "_bluff_"
      },
      {
        "id": "spinner",
        "text": "Slay the Sisters' Spinner",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_spinnerslain_"
        }
      },
      {
        "id": "sisters",
        "text": "Slay the three sisters who stand with her",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_sistersslain_"
        },
        "optional": true
      },
      {
        "id": "bring",
        "text": "Bring the spindle to Morwen of Glenmoril at __glenmoril_",
        "open": {
          "task": "_hasspindle_"
        },
        "done": {
          "task": "_home_"
        },
        "mark": "_glenmoril_"
      }
    ],
    "branches": [
      {
        "id": "spindle",
        "text": "Any alchemist would pay a fortune for a length of starlit thread. Morwen would rather have it whole.",
        "choices": [
          {
            "id": "unwound",
            "text": "Unwind a length to sell, and give her the rest",
            "sets": "_unwind_"
          },
          {
            "id": "wound",
            "text": "Give it to her whole",
            "sets": "_keepwhole_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "unwound",
        "text": "You sold Morwen of Glenmoril a length of the Spinner's thread at an alchemist's price, and she took the rest without a word.",
        "on": {
          "task": "_soldway_"
        },
        "pay": "greater"
      },
      {
        "id": "wound",
        "text": "You brought Morwen of Glenmoril the Spinner's thread whole, and the Glenmoril Witches will remember it.",
        "on": {
          "task": "_wholeway_"
        },
        "pay": "lesser",
        "standing": {
          "The_Glenmoril_Witches": 3
        }
      },
      {
        "id": "failed",
        "text": "The Sisters of the Bluff moved their spindle, and Morwen of Glenmoril went after it alone.",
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
    "_spindle_": {
      "item": "trinket used 1017"
    },
    "_gold_": {
      "item": "gold range 300 to 600"
    },
    "_glenmoril_": {
      "place": "permanent GlenmorilCoven"
    },
    "_bluff_": {
      "place": "permanent BluffCoven"
    },
    "_courier_": {
      "clock": "01:00 03:00"
    },
    "_wait_": {
      "clock": "60.00:00 0 flag 1 range 0 1"
    },
    "_bluffsister_": {
      "person": "face 1 faction The_Sisters_of_the_Bluff remote"
    },
    "_spinner_": {
      "foe": "is Sorcerer"
    },
    "_sisters_": {
      "foe": "is 3 Nightblade"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "ql name _spinner_ The_Spinner female",
        "ql name _sisters_ Sister_of_the_Bluff female",
        "pc at _bluff_ set _atbluff_ saying 1015",
        "pc at _glenmoril_ set _atcoven_",
        "have _spindle_ set _hasspindle_",
        "start timer _courier_"
      ]
    },
    {
      "head": "variable _atbluff_",
      "do": []
    },
    {
      "head": "variable _atcoven_",
      "do": []
    },
    {
      "head": "_courier_ task:",
      "do": [
        "give pc _letter_ notify 1012",
        "reveal _bluff_",
        "reveal _glenmoril_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_arrived_ task:",
      "do": [
        "when _courier_ and _atbluff_",
        "start task _ambush_"
      ]
    },
    {
      "head": "_lost_ task:",
      "do": [
        "ql gone _spinner_ _sisters_",
        "clear _arrived_ _ambush_ _lost_"
      ]
    },
    {
      "head": "_ambush_ task:",
      "do": [
        "create foe _spinner_ every 0 minutes 1 times with 100% success msg 1019",
        "create foe _sisters_ every 0 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_spinnerslain_ task:",
      "do": [
        "killed 1 _spinner_ saying 1013",
        "get item _spindle_",
        "change repute with _bluffsister_ by -10"
      ]
    },
    {
      "head": "_sistersslain_ task:",
      "do": [
        "killed 3 _sisters_"
      ]
    },
    {
      "head": "_hasspindle_ task:",
      "do": [
        "stop timer _wait_",
        "say 1014",
        "log 1016 step 1"
      ]
    },
    {
      "head": "_back_ task:",
      "do": [
        "when _hasspindle_ and _atcoven_",
        "start task _home_"
      ]
    },
    {
      "head": "_home_ task:",
      "do": [
        "say 1020",
        "ask 1030 choices 1031 _unwind_ 1032 _keepwhole_"
      ]
    },
    {
      "head": "variable _unwind_",
      "do": []
    },
    {
      "head": "variable _keepwhole_",
      "do": []
    },
    {
      "head": "_soldway_ task:",
      "do": [
        "when _unwind_",
        "say 1033",
        "outcome _unwound_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_wholeway_ task:",
      "do": [
        "when _keepwhole_",
        "say 1034",
        "outcome _wound_",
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
        "<ce>         The Sisters of the Bluff have moved their",
        "<ce>         spindle, and Morwen has gone after it alone."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                Morwen counts _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Morwen of Glenmoril has found where the black",
        " thread is spun. The Sisters of the Bluff keep a",
        " spindle of it at __bluff_, and the one they call",
        " the Spinner works it. I am to kill the Spinner and",
        " her sisters, take the spindle, and bring it to",
        " Morwen at __glenmoril_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     I followed the thread back to its spindle. The",
        " Sisters of the Bluff spin it at their coven,",
        " __bluff_ in ____bluff_, close enough to the",
        " capital to hear its bells.",
        "",
        "     Their Spinner works the spindle, and three of",
        " her sisters stand with her. Kill them and take the",
        " spindle. Bring it to me at __glenmoril_. Do not",
        " let the thread touch your skin.",
        "",
        "<ce>                   Morwen of Glenmoril"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>         The raven again, with a letter tied to its leg.",
        "<ce>            It eyes your pack before it goes."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         The Spinner falls across her spindle, and the",
        "<ce>           black thread on it stops turning at last."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>         The spindle is heavier than wood should be. The",
        "<ce>          thread wound on it is warm, and it glows where",
        "<ce>                     it crosses itself."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>         Somewhere close, a wheel is turning. The Sisters",
        "<ce>                     are at their spinning."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " The Spinner of the Bluff is dead, and her spindle",
        " of black thread is mine. Morwen of Glenmoril waits",
        " for it at __glenmoril_ in ____glenmoril_."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>         A spindle of black thread, warm to the touch.",
        "<ce>         Where the thread crosses itself, it glows."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>         The wheel stops. \"Someone has come to the Bluff,\"",
        "<ce>         a woman's voice says, \"on the Festival, of all",
        "<ce>                  nights.\" The Sisters come."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>         Morwen is waiting by the coven's fire. She turns",
        "<ce>         the spindle over in her hands and never once",
        "<ce>                   touches the thread.",
        "<ce>",
        "<ce>         \"Starlight, spun fine. Every turn of this is a",
        "<ce>          star they pulled down. Any alchemist in the Bay",
        "<ce>          would pay a fortune for a length of it.\"",
        "<ce>",
        "<ce>         \"I would rather have it whole. Whole, it can",
        "<ce>          show me how the rite was made.\""
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>              \"Well? Is it mine, or is it yours?\""
      ]
    },
    {
      "id": 1031,
      "lines": [
        "Unwind a length to sell, and give her the rest"
      ]
    },
    {
      "id": 1032,
      "lines": [
        "Give it to her whole"
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce>         Morwen watches you unwind a length with a face",
        "<ce>         like stone. \"An alchemist would pay this for",
        "<ce>         it,\" she says, and pays it herself. \"Better my",
        "<ce>               coin than a stranger's questions.\""
      ]
    },
    {
      "id": 1034,
      "lines": [
        "<ce>         \"Whole.\" Morwen closes her hand over the spindle.",
        "<ce>         \"Glenmoril will remember who brought it so.\""
      ]
    }
  ]
};
