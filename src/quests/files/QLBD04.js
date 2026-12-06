// Translated from src/systems/questlines/quests/QLBD04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLBD04",
  "title": "Through the Burning Door",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLBD04.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "close",
        "text": "Close a Dagon's Breach: fell the Warden who holds its door",
        "done": {
          "act": "breach-closed",
          "n": 1
        }
      },
      {
        "id": "meet",
        "text": "Tell Ysolde Marnhel at _hall_ in __hall_",
        "open": {
          "task": "_closed_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_hall_"
      }
    ],
    "success": "closed",
    "outcomes": [
      {
        "id": "closed",
        "text": "You closed one of Dagon's burning doors, and Ysolde Marnhel means to put your name in her next book.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Ysolde Marnhel stopped waiting for word of a closed door.",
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
    "_ysolde_": {
      "person": "faction The_Mages_Guild female anyInfo 1014"
    },
    "_hall_": {
      "place": "remote magery"
    },
    "_wait_": {
      "clock": "60.00:00 0 flag 1 range 0 1"
    },
    "_meet_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "ql name _ysolde_ Ysolde_Marnhel",
        "place npc _ysolde_ at _hall_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_closed_ task:",
      "do": [
        "ql act breach-closed 1",
        "say 1020",
        "log 1011 step 1",
        "stop timer _wait_",
        "start timer _meet_"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _ysolde_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _clicked_ and not _closed_",
        "say 1015",
        "clear _clicked_ _notyet_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _closed_",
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
    },
    {
      "head": "_meet_ task:",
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
        "<ce>        Ysolde Marnhel has stopped waiting for word of",
        "<ce>                       a closed door."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>       \"For a door shut,\" Ysolde says, and counts _gold_",
        "<ce>                   gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Ysolde Marnhel wants a breach closed - not",
        " weakened, closed. The Warden's will holds the",
        " door: fell Valkynaz Ruhn at the breach, and it",
        " fails at once.",
        " She will wait for me at _hall_ in __hall_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I have closed a Dagon's Breach. Ysolde Marnhel is",
        " waiting to hear of it at _hall_ in __hall_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>       Ysolde looks at the ember-burns on your hands and",
        "<ce>                does not ask if they hurt.",
        "<ce>",
        "<ce>       \"Closed. Not stopped, not weakened - closed. Do",
        "<ce>        you know how few can say that? The Guild will",
        "<ce>        put your name in my next book, like it or not.\"",
        "<ce>",
        "<ce>       \"Keep the embers you carried out. All of them.",
        "<ce>        Soon I will ask you where they ought to go,",
        "<ce>        and I want you to have thought about it.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Ysolde Marnhel? The conjurer who wrote the book on the breaches.",
        "<--->",
        "The Master Conjurer from Wayrest has not slept, they say. She is waiting on news.",
        "<--->",
        "Marnhel says the burning doors can be shut. Most folk would rather she were right."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>         \"The door is still open somewhere, %pcf. Come",
        "<ce>                   back when it is shut.\""
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>        The door shudders and folds in on itself, and",
        "<ce>         the Deadlands' heat goes out of the air. The",
        "<ce>                Covenant has its door back."
      ]
    }
  ]
};
