// Translated from src/systems/questlines/quests/QLIT01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLIT01",
  "title": "A Hand of Cards",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLIT01.txt",
  "sheet": {
    "tier": 1,
    "objectives": [
      {
        "id": "cards",
        "text": "Win a hand of cards at a tavern's table",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_won_"
        }
      },
      {
        "id": "report",
        "text": "Tell _regular_ at _inn_ in __inn_ how you won",
        "open": {
          "task": "_told_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_inn_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "You won a hand, and _regular_ staked you for the next table.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_regular_ found a new stranger to play.",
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
    "_card_": {
      "item": "letter used 1011"
    },
    "_gold_": {
      "item": "gold range 100 to 200"
    },
    "_regular_": {
      "person": "group Resident1 local anyInfo 1014"
    },
    "_inn_": {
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
        "place npc _regular_ at _inn_",
        "start task _courier_"
      ]
    },
    {
      "head": "_courier_ task:",
      "do": [
        "get item _card_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_won_ task:",
      "do": [
        "ql act cards-won 1"
      ]
    },
    {
      "head": "_told_ task:",
      "do": [
        "when _courier_ and _won_",
        "log 1015 step 1"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _regular_"
      ]
    },
    {
      "head": "_early_ task:",
      "do": [
        "when _clicked_ and not _won_",
        "say 1016",
        "clear _clicked_ _early_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _won_",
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
        "<ce>        _regular_ has found a new stranger to play."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          \"A stake for the next table. Lose it slowly.\"",
        "<ce>          _regular_ pushes _gold_ gold across to you."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _regular_, a regular at _inn_ in __inn_, sent",
        " me a playing card with a challenge on the back. I",
        " am to win a hand of cards at a tavern's table, any",
        " game the locals deal, then go back to _inn_ and",
        " say so."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn -",
        "",
        "     The locals at _inn_ have taken every coin I",
        " own, and I have taken every coin they own, back and",
        " forth, for eleven years. We need a stranger.",
        "",
        "     Sit down at any card table and win one hand. I",
        " am not particular about the game. Then come and",
        " tell me how you did it. Drinks on me.",
        "",
        "<ce>                       _regular_, at the corner table"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        \"You won a hand? A real one, money on it?\"",
        "<ce>        _regular_ grins and pushes a cup across.",
        "<ce>",
        "<ce>       \"Then you are a card player, and a card player",
        "<ce>        needs a stake. Cards are luck, mind. If you",
        "<ce>        want to see what you are really made of, there",
        "<ce>        is another game. A friend of mine plays it. I",
        "<ce>        will send you to them.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_regular_? Sits at the corner table at _inn_. Has done for years.",
        "<--->",
        "That one at _inn_ plays cards with anyone. Loses to most of them.",
        "<--->",
        "Looking for _regular_? Try _inn_. Bring money."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " I have won a hand of cards. _regular_ is waiting",
        " to hear of it at _inn_ in __inn_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>        \"Won a hand yet? No? Then sit down at a table",
        "<ce>         and win one. I will be here. I am always here.\""
      ]
    }
  ]
};
