// Translated from src/systems/questlines/quests/QLSK01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLSK01",
  "title": "The Ketch That Never Lands",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLSK01.txt",
  "sheet": {
    "tier": 4,
    "objectives": [
      {
        "id": "board",
        "text": "Ride the Sky-Ketch's anchor-lift up from the fields east of Daggerfall",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "act": "ketch-boarded",
          "n": 1
        }
      },
      {
        "id": "meet",
        "text": "Tell Imrah Bel-Tavir what is on her deck, at _tavern_ in __tavern_",
        "open": {
          "task": "_boarded_"
        },
        "done": {
          "task": "_paid_"
        },
        "mark": "_tavern_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "You stood on the deck of the Rourken sky-ketch, and told an antiquarian of Sentinel what her book had only guessed.",
        "on": {
          "task": "_paid_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Imrah Bel-Tavir went home to Sentinel, and left no word.",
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
    "_guide_": {
      "item": "book key 419"
    },
    "_gold_": {
      "item": "gold range 500 to 900"
    },
    "_imrah_": {
      "person": "faction The_Mages_Guild female anyInfo 1014"
    },
    "_tavern_": {
      "place": "remote tavern"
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
        "ql name _imrah_ Imrah_Bel-Tavir",
        "place npc _imrah_ at _tavern_",
        "start task _courier_"
      ]
    },
    {
      "head": "_courier_ task:",
      "do": [
        "get item _letter_",
        "have _letter_ set _book_",
        "log 1010 step 0",
        "start timer _wait_"
      ]
    },
    {
      "head": "_book_ task:",
      "do": [
        "get item _guide_"
      ]
    },
    {
      "head": "_boarded_ task:",
      "do": [
        "ql act ketch-boarded 1",
        "say 1020",
        "log 1016 step 1",
        "stop timer _wait_",
        "start timer _meet_"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _imrah_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _clicked_ and not _boarded_",
        "say 1015",
        "clear _clicked_ _notyet_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _boarded_",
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
        "<ce>         Imrah Bel-Tavir has gone back to Sentinel."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Imrah counts out _gold_ gold. \"For being my",
        "<ce>                      eyes up there.\""
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Imrah Bel-Tavir, an antiquarian from Sentinel,",
        " sent me a letter and a book about the airship",
        " over Daggerfall. She wants me to ride its",
        " anchor-lift up from the fields east of the city,",
        " then meet her at _tavern_ in __tavern_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     I hear you have seen the airship over",
        " Daggerfall. I have studied it for a year, but I am",
        " too old to climb a chain.",
        "",
        "     When it stops over the city it lowers an",
        " anchor-lift into the fields to the east. Ride it",
        " up with people you trust, then come and tell me",
        " what you saw on deck. My book is mostly boatmen's",
        " stories. I want to know what is true. I am at",
        " _tavern_, in __tavern_.",
        "",
        "<ce>                Imrah Bel-Tavir, Antiquarian"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>          Imrah's table is covered in sky charts.",
        "<ce>",
        "<ce>           \"Spheres on the deck that unfold into",
        "<ce>       soldiers?\" She writes it down. \"Rourken work,",
        "<ce>         then. The clan that refused to follow the",
        "<ce>        others, and built where their lord's hammer",
        "<ce>                           fell.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The antiquarian? She draws the sky all day and never looks at the street.",
        "<--->",
        "Imrah Bel-Tavir came from Sentinel to watch the brass ship. She pays well for stories about it.",
        "<--->",
        "They say a woman from Sentinel wrote a book about the ship in the sky, and has never been aboard."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>            Imrah looks up from her charts. \"The",
        "<ce>       anchor-lift comes down east of the city while",
        "<ce>       the ship is here. Ride it up, then come back.\""
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " I rode the anchor-lift up to the Sky-Ketch. Imrah",
        " Bel-Tavir is waiting at _tavern_ in __tavern_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>       You are on the deck of a ship in the sky, with",
        "<ce>       Daggerfall far below. Imrah will want to hear",
        "<ce>                        about this."
      ]
    }
  ]
};
