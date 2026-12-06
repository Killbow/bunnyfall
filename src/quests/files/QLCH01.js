// Translated from src/systems/questlines/quests/QLCH01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLCH01",
  "title": "Gold-Lit",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLCH01.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "goldlit",
        "text": "Slay three of the covens' gold-lit champions in the Elite Dungeons",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "act": "elite-foe-slain",
          "n": 3
        }
      },
      {
        "id": "meet",
        "text": "Tell Ysolde Marnhel at _hall_ in __hall_ what you saw",
        "open": {
          "task": "_slain_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_hall_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "Three of the covens' gold-lit champions fell, and Ysolde Marnhel learned what they guard: the Battlespire's keys.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Ysolde Marnhel stopped waiting for word of the gold-lit champions.",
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
      "head": "_slain_ task:",
      "do": [
        "ql act elite-foe-slain 3",
        "say 1020",
        "log 1016 step 1",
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
        "when _clicked_ and not _slain_",
        "say 1015",
        "clear _clicked_ _notyet_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _slain_",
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
        "<ce>         Ysolde Marnhel has stopped waiting for word of",
        "<ce>                 the gold-lit champions."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>       \"For three of the covens' best,\" Ysolde says, and",
        "<ce>             counts _gold_ gold into your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A letter from Ysolde Marnhel: the covens keep their",
        " best in the Elite Dungeons, and those champions",
        " glow gold. I am to slay three of them and tell her",
        " what I saw, at _hall_ in __hall_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     The faithful at the breaches are the least of",
        " them. The covens keep their best in the deep",
        " places - the Elite Dungeons, the worst the Guild",
        " knows of - and those champions burn gold, as if",
        " Dagon had gilded them himself.",
        "",
        "     They are guarding something down there. Kill",
        " three of the gold-lit and tell me what you see. I",
        " am at _hall_ in __hall_.",
        "",
        "<ce>                              Ysolde Marnhel"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>       \"Three, and each one gold to the bone, yes?\"",
        "<ce>               Ysolde spreads a map on the table.",
        "<ce>",
        "<ce>       \"The Guild's scouts say the covens fight hardest",
        "<ce>        where the deep places are deepest. They are not",
        "<ce>        guarding gold, %pcf. They are guarding keys -",
        "<ce>        the Battlespire's keys, the ones the Imperial",
        "<ce>        Secretary surrendered in 3E 398. Dagon's covens",
        "<ce>        have been hoarding them ever since.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Ysolde Marnhel? She has been asking the Guild which dungeons no one comes back from.",
        "<--->",
        "The Master Conjurer is looking for someone who has seen gold in the dark.",
        "<--->",
        "They say Marnhel has a map with half the Bay's dungeons marked on it."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>       \"Gold-lit, %pcf. Three of them. The Elite Dungeons",
        "<ce>                   will not come to you.\""
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " I have slain three of the covens' gold-lit",
        " champions. Ysolde Marnhel is waiting at _hall_ in",
        " __hall_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>       The third of the gold-lit champions falls, and the",
        "<ce>         gold goes out of it like a snuffed wick."
      ]
    }
  ]
};
