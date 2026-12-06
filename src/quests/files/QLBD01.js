// Translated from src/systems/questlines/quests/QLBD01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLBD01",
  "title": "A Letter from Wayrest",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLBD01.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "meet",
        "text": "Meet Ysolde Marnhel at _hall_ in __hall_",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_met_"
        },
        "mark": "_hall_"
      }
    ],
    "success": "met",
    "outcomes": [
      {
        "id": "met",
        "text": "Ysolde Marnhel told you how Dagon's Breaches are opened.",
        "on": {
          "task": "_met_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Ysolde Marnhel left _hall_ without you.",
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
    "_ysolde_": {
      "person": "faction The_Mages_Guild female anyInfo 1014"
    },
    "_hall_": {
      "place": "remote magery"
    },
    "_wait_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "ql name _ysolde_ Ysolde_Marnhel",
        "place npc _ysolde_ at _hall_",
        "start task _courier_"
      ]
    },
    {
      "head": "_courier_ task:",
      "do": [
        "get item _letter_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_met_ task:",
      "do": [
        "clicked npc _ysolde_",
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
        "<ce>          Ysolde Marnhel has left _hall_ without you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          \"For the road, and for the doors we will close.\"",
        "<ce>          Ysolde presses a purse of _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I took a letter from Ysolde Marnhel, Master",
        " Conjurer of the Mages Guild of Wayrest, who",
        " wrote the book on Dagon's Breaches. She is waiting",
        " for me at _hall_ in __hall_, and will say",
        " no more in a letter."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     You will have seen the breaches. Everyone has",
        " seen the breaches. What no one has seen is the hand",
        " that opens them, and I am tired of writing books",
        " about doors while someone keeps the keys.",
        "",
        "     The Guild has given me rooms at _hall_",
        " in __hall_. Come when you can. Come armed.",
        "",
        "<ce>                 Ysolde Marnhel, Master Conjurer of Wayrest"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        \"You came. Good. Sit, and do not touch the ember.\"",
        "<ce>",
        "<ce>       \"Dagon's Breaches do not open themselves. Someone",
        "<ce>        stands at each one before it opens - a ring of",
        "<ce>        his faithful, chanting. Break the ring before",
        "<ce>        the door opens and the door is weaker for it.",
        "<ce>        Let it finish and Valkynaz Ruhn walks through.\"",
        "<ce>",
        "<ce>       \"I know where one of their covens meets. When you",
        "<ce>        are ready, I will send you.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Ysolde Marnhel? The conjurer who wrote the book on the breaches.",
        "<--->",
        "Marnhel has taken rooms at _hall_. She hardly sleeps, they say.",
        "<--->",
        "The Master Conjurer from Wayrest? She is looking for someone brave or foolish."
      ]
    }
  ]
};
