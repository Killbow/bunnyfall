// Translated from src/systems/questlines/quests/QLIP01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIP01",
  "title": "Of Rod and Root",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIP01.txt",
  "sheet": {
    "tier": 1,
    "objectives": [
      {
        "id": "fish",
        "text": "Catch three fish",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_fish_"
        }
      },
      {
        "id": "herbs",
        "text": "Gather three plants",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_herbs_"
        }
      },
      {
        "id": "report",
        "text": "Tell _crafter_ at _store_ in __store_ what you found",
        "open": {
          "task": "_told_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_store_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_crafter_ heard you can find your own materials, and paid for the proof.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_crafter_ found another apprentice.",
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
      "item": "gold range 100 to 200"
    },
    "_crafter_": {
      "person": "group Smith local anyInfo 1014"
    },
    "_store_": {
      "place": "local generalstore"
    },
    "_wait_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place npc _crafter_ at _store_",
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
      "head": "_fish_ task:",
      "do": [
        "ql act fish-caught 3"
      ]
    },
    {
      "head": "_herbs_ task:",
      "do": [
        "ql act herb-gathered 3"
      ]
    },
    {
      "head": "_ready_ task:",
      "do": [
        "when _fish_ and _herbs_"
      ]
    },
    {
      "head": "_told_ task:",
      "do": [
        "when _courier_ and _ready_",
        "log 1015 step 1"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _crafter_"
      ]
    },
    {
      "head": "_early_ task:",
      "do": [
        "when _clicked_ and not _ready_",
        "say 1016",
        "clear _clicked_ _early_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _ready_",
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
        "<ce>          _crafter_ has found another apprentice."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>         \"Fair pay for honest work. Buy a better rod.\"",
        "<ce>          _crafter_ counts _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _crafter_, who makes for the court, sent me a",
        " note. The crafter wants an apprentice who finds",
        " their own materials, and will pay to see that I",
        " can: three fish caught and three plants gathered,",
        " then back to _store_ in __store_ to say so."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     The court keeps my hands full, and I need",
        " another pair. Not a pair that waits for the",
        " carter - a pair that goes out and finds the stock.",
        "",
        "     Catch three fish. Gather three plants, any",
        " that grow wild and are worth the picking. Then",
        " come to _store_ in __store_ and we will",
        " talk about wages.",
        "",
        "<ce>                       _crafter_, crafter to the court"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        _crafter_ asks where you fished and what you",
        "<ce>          picked, and listens to every word of it.",
        "<ce>",
        "<ce>       \"Everything a crafter makes was gathered once,",
        "<ce>        by somebody. Now you know where it comes from.",
        "<ce>        Next, the heavy work: ore and timber. I will",
        "<ce>        send word where to take it.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The court's crafter? Works out of _store_ these days. Always short of hands.",
        "<--->",
        "_crafter_ makes for the court. Good work, and slow, they say.",
        "<--->",
        "Looking for _crafter_? Try _store_. Follow the smell of glue."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " I have caught my three fish and gathered my",
        " three plants. _crafter_ is waiting to hear of",
        " it at _store_ in __store_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>          \"Three fish and three plants, apprentice.",
        "<ce>            Come back when you have found them.\""
      ]
    }
  ]
};
