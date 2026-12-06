// Translated from src/systems/questlines/quests/QLSK02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLSK02",
  "title": "The Starved Engine",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLSK02.txt",
  "sheet": {
    "tier": 4,
    "objectives": [
      {
        "id": "feed",
        "text": "Set an aether cell in the Sky-Ketch's engine or a resonator with your own hands",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "act": "ketch-cell-banked",
          "n": 1
        }
      },
      {
        "id": "meet",
        "text": "Tell Imrah Bel-Tavir at _tavern_ in __tavern_",
        "open": {
          "task": "_fed_"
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
        "text": "You fed the Sky-Ketch with your own hands, and Imrah Bel-Tavir gave you her book on the Rourken's guns.",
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
    "_thunder_": {
      "item": "book key 418"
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
    "_courier_": {
      "clock": "01:00 03:00"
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
      "head": "_fed_ task:",
      "do": [
        "ql act ketch-cell-banked 1",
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
        "when _clicked_ and not _fed_",
        "say 1015",
        "clear _clicked_ _notyet_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _fed_",
        "say 1013",
        "get item _thunder_",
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
        "<ce>          Imrah pays you _gold_ gold and hands you",
        "<ce>       another of her books. \"Read the part about the",
        "<ce>                          beads.\""
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Imrah Bel-Tavir wants me to set an aether cell in",
        " the Sky-Ketch's engine or in one of the bridge's",
        " resonators, then report back at _tavern_ in",
        " __tavern_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     A ship that size cannot stay in the air on",
        " nothing. The boatmen say its engine is starving,",
        " and that it runs on aetherium, the blue crystal",
        " the Dwemer fought wars over.",
        "",
        "     Find the engine and feed it yourself, at",
        " least once. Then come to _tavern_ in __tavern_.",
        "",
        "<ce>                Imrah Bel-Tavir, Antiquarian"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>          The porter in Sentinel's colors is back.",
        "<ce>       \"Carry it with both hands,\" he says. \"She said",
        "<ce>                   you would understand.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>       \"Cells,\" Imrah says. \"Glass and brass with the",
        "<ce>       blue burning inside, and one blow knocks them",
        "<ce>       out of your hands.\" She shakes her head. \"The",
        "<ce>           Rourken never expected anyone to fight",
        "<ce>                          aboard.\"",
        "<ce>",
        "<ce>         \"Their guns fire beads made the same way,",
        "<ce>       aetherium sealed in brass. If the ship carries",
        "<ce>        guns, it carries beads. My other book covers",
        "<ce>                           both.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The antiquarian? She asked me if I had ever lifted anything blue. Odd woman.",
        "<--->",
        "Imrah Bel-Tavir says the brass ship is starving. How does a ship starve?",
        "<--->",
        "They say the woman from Sentinel keeps a Dwemer gun in her room and has never fired it."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        \"The engine,\" Imrah says without looking up.",
        "<ce>          \"Set one cell yourself. Then come back.\""
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " I set an aether cell in the Sky-Ketch. Imrah",
        " Bel-Tavir is waiting at _tavern_ in __tavern_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>        The cell clicks into place and the ship hums",
        "<ce>        louder. Imrah will want to hear about this."
      ]
    }
  ]
};
