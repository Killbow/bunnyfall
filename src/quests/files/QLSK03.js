// Translated from src/systems/questlines/quests/QLSK03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLSK03",
  "title": "The Tonal Warden",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLSK03.txt",
  "sheet": {
    "tier": 4,
    "objectives": [
      {
        "id": "still",
        "text": "Cross the Sailwalk to the Sky-Ketch's bridge and still the Tonal Warden",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "act": "warden-felled",
          "n": 1
        }
      },
      {
        "id": "meet",
        "text": "Tell Imrah Bel-Tavir at _tavern_ in __tavern_",
        "open": {
          "task": "_stilled_"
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
        "text": "The Sky-Ketch's steersman fell at her helm, and her master's cabin opened.",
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
      "head": "_stilled_ task:",
      "do": [
        "ql act warden-felled 1",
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
        "when _clicked_ and not _stilled_",
        "say 1015",
        "clear _clicked_ _notyet_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "when _clicked_ and _stilled_",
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
        "<ce>        Imrah pays you _gold_ gold. \"That steersman",
        "<ce>         held its course longer than Daggerfall has",
        "<ce>                          stood.\""
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Imrah Bel-Tavir says the thing at the Sky-Ketch's",
        " helm is its steersman, a Rourken construct. She",
        " wants me to cross the Sailwalk, defeat it, and",
        " report back at _tavern_ in __tavern_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     The ship's crew vanished with the rest of the",
        " Dwemer. The steersman did not, because it was",
        " never alive. It is a construct bound to the helm,",
        " and it has held the same course ever since.",
        "",
        "     Something changed that course and brought the",
        " ship over Daggerfall. Cross to the bridge and stop",
        " the steersman, and the master's cabin should open.",
        " Then come to _tavern_ in __tavern_ and tell me",
        " what is inside.",
        "",
        "<ce>                Imrah Bel-Tavir, Antiquarian"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>       The porter arrives out of breath. \"She hasn't",
        "<ce>                      slept,\" he says."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>       Imrah listens to all of it: the falling ring,",
        "<ce>          the resonators, the song and the forks.",
        "<ce>",
        "<ce>       \"And you broke it.\" She is quiet for a moment.",
        "<ce>         \"When the steersman fell, did you see the",
        "<ce>       stone behind the helm? Blue and brass, turning",
        "<ce>         on its own? That is the lodestone. That is",
        "<ce>                  what the ship follows.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The antiquarian? She says someone stopped the thing that steers the brass ship. She hasn't stopped writing since.",
        "<--->",
        "Imrah Bel-Tavir asks everyone who comes down from the brass ship about a stone at the helm.",
        "<--->",
        "They say the brass ship's steersman sings. They say it sang a whole crew off the deck."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        \"The steersman,\" Imrah says. \"On the bridge,",
        "<ce>        past the Sailwalk. Stop it, then come back.\""
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " I defeated the Tonal Warden, the Sky-Ketch's",
        " steersman, and the master's cabin is open. Imrah",
        " Bel-Tavir is waiting at _tavern_ in __tavern_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>       The Warden's last note fades. Behind the helm",
        "<ce>        the Ketchmaster's cabin opens, and the stone",
        "<ce>               on the console keeps turning."
      ]
    }
  ]
};
