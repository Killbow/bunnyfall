// Translated from src/systems/questlines/quests/QLBD02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLBD02",
  "title": "The Faithful",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLBD02.txt",
  "sheet": {
    "tier": 3,
    "objectives": [
      {
        "id": "find",
        "text": "Find the coven of Dagon's Faithful in __coven_",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "any": [
            {
              "task": "_atcoven_"
            },
            {
              "task": "_slain_"
            }
          ]
        },
        "mark": "_coven_"
      },
      {
        "id": "slay",
        "text": "Slay the coven's Summoner, =summoner_",
        "open": {
          "task": "_courier_"
        },
        "done": {
          "task": "_slain_"
        }
      },
      {
        "id": "book",
        "text": "Take the rite-book from the Summoner's body",
        "open": {
          "task": "_slain_"
        },
        "done": {
          "task": "_hasbook_"
        }
      },
      {
        "id": "bring",
        "text": "Bring the rite-book to Ysolde Marnhel at _hall_ in __hall_",
        "open": {
          "task": "_hasbook_"
        },
        "done": {
          "task": "_handed_"
        },
        "mark": "_hall_"
      }
    ],
    "branches": [
      {
        "id": "clasp",
        "text": "The rite-book's clasp would give at a touch. Read it, or keep it shut for Ysolde?",
        "choices": [
          {
            "id": "read",
            "text": "Open it and read what the faithful read",
            "sets": "_readit_"
          },
          {
            "id": "sealed",
            "text": "Keep it shut, for it is Ysolde's to open",
            "sets": "_keptshut_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "read",
        "text": "You read the rite-book before Ysolde did. She paid well for what you remembered, and the Guild heard the seal was broken.",
        "on": {
          "task": "_paidread_"
        },
        "pay": "greater",
        "standing": {
          "The_Mages_Guild": -3
        }
      },
      {
        "id": "sealed",
        "text": "You brought Ysolde the rite-book with its clasp unbroken, and the Mages Guild knows who did.",
        "on": {
          "task": "_paidshut_"
        },
        "pay": "standard",
        "standing": {
          "The_Mages_Guild": 5
        }
      },
      {
        "id": "failed",
        "text": "Ysolde Marnhel gave the coven up for lost, and the rite-book with it.",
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
    "_ritebook_": {
      "item": "item class 10 subclass 12"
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
    "_coven_": {
      "place": "remote dungeon"
    },
    "_courier_": {
      "clock": "01:00 03:00"
    },
    "_wait_": {
      "clock": "60.00:00 0 flag 1 range 0 1"
    },
    "_summoner_": {
      "foe": "is Sorcerer"
    },
    "_faithful_": {
      "foe": "is Mage"
    },
    "_faithful2_": {
      "foe": "is Mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "ql name _ysolde_ Ysolde_Marnhel",
        "place npc _ysolde_ at _hall_",
        "start timer _courier_"
      ]
    },
    {
      "head": "_courier_ task:",
      "do": [
        "give pc _letter_ notify 1012",
        "log 1010 step 0",
        "reveal _coven_",
        "give item _ritebook_ to _summoner_",
        "place foe _summoner_ at _coven_",
        "place foe _faithful_ at _coven_",
        "place foe _faithful2_ at _coven_",
        "pc at _coven_ set _atcoven_ saying 1015",
        "have _ritebook_ set _hasbook_",
        "start timer _wait_"
      ]
    },
    {
      "head": "variable _atcoven_",
      "do": []
    },
    {
      "head": "_slain_ task:",
      "do": [
        "killed 1 _summoner_ saying 1013"
      ]
    },
    {
      "head": "_hasbook_ task:",
      "do": [
        "ask 1020 choices 1021 _readit_ 1022 _keptshut_"
      ]
    },
    {
      "head": "variable _readit_",
      "do": []
    },
    {
      "head": "variable _keptshut_",
      "do": []
    },
    {
      "head": "_reading_ task:",
      "do": [
        "when _readit_",
        "say 1023",
        "log 1024 step 1"
      ]
    },
    {
      "head": "_shut_ task:",
      "do": [
        "when _keptshut_",
        "log 1025 step 1"
      ]
    },
    {
      "head": "_handed_ task:",
      "do": [
        "toting _ritebook_ and _ysolde_ clicked"
      ]
    },
    {
      "head": "_paidread_ task:",
      "do": [
        "when _handed_ and _readit_",
        "say 1026",
        "outcome _read_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_paidshut_ task:",
      "do": [
        "when _handed_ and _keptshut_",
        "say 1027",
        "outcome _sealed_",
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
        "<ce>        Ysolde Marnhel has given the coven up for lost,",
        "<ce>                   and the rite-book with it."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        \"The Guild pays for what it learns, %pcf, and",
        "<ce>          so do I.\" Ysolde counts _gold_ gold into",
        "<ce>                         your hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A letter from Ysolde Marnhel. A coven of Dagon's",
        " Faithful meets in __coven_, and its Summoner,",
        " =summoner_, carries the rite-book they open the",
        " breaches by. She wants the Summoner dead and the",
        " book brought to her at _hall_ in __hall_,",
        " with its clasp unbroken."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     The coven I spoke of meets in __coven_.",
        " There are not many of them, but one is a Summoner,",
        " and the Summoner carries their book. Every rite",
        " they have ever spoken is written in it.",
        "",
        "     Kill the Summoner. Bring me the book, and bring",
        " it shut - a rite-book is not written for the one",
        " who carries it, and it knows the difference. I",
        " will be at _hall_ in __hall_.",
        "",
        "<ce>                              Ysolde Marnhel"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>         The Mages Guild's courier finds you again, and",
        "<ce>           again says only one thing: \"From the Master",
        "<ce>               Conjurer.\" Then the courier is gone."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>          =summoner_ falls, and the chant breaks off",
        "<ce>        mid-word. Somewhere below, a brazier gutters out,",
        "<ce>          as if something on the far side of it had",
        "<ce>                     stopped breathing."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Ysolde Marnhel? She has been asking the Guild for maps of old places.",
        "<--->",
        "The Master Conjurer is waiting on someone. She keeps watching the door.",
        "<--->",
        "They say Marnhel has found where the fire-worshippers meet."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>         Sulphur on the air, and old smoke. Somewhere",
        "<ce>         below, voices are chanting a name you would",
        "<ce>                     rather not learn."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>       Among the Summoner's things is the rite-book:",
        "<ce>       black hide, shut with a clasp of red iron that",
        "<ce>       is still warm. Ysolde wants it unopened. The",
        "<ce>                clasp would give at a touch."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "Open it. Read what the faithful read."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "Leave it shut. It is Ysolde's to open."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>       The pages are thin as skin, and the ink is not",
        "<ce>       ink. Most of it is one name, written over and",
        "<ce>       over in a hand that grows larger as it goes.",
        "<ce>",
        "<ce>       Then the rite: a ring of braziers, the sigil",
        "<ce>       burned into the earth, blood, and a count. The",
        "<ce>       door comes at the end of the count, it says,",
        "<ce>       whatever the faithful do - they only make the",
        "<ce>       wound wider. Break the ring before the count is",
        "<ce>       done, and the door opens weak.",
        "<ce>",
        "<ce>       You close the book. Your hands smell of smoke."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "%qdt:",
        " =summoner_ is dead, and I have read the",
        " Summoner's rite-book, though Ysolde Marnhel asked",
        " me not to. I must still bring it to her at",
        " _hall_ in __hall_."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "%qdt:",
        " =summoner_ is dead, and the rite-book is mine,",
        " its clasp still shut. I must bring it to Ysolde",
        " Marnhel at _hall_ in __hall_."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "<ce>       Ysolde takes the book and looks at the clasp,",
        "<ce>              then at you, for a long moment.",
        "<ce>",
        "<ce>       \"You opened it. I told you not to. Well - what",
        "<ce>        is read is read. Sit, and tell me all of it,",
        "<ce>        every word you can still see when you close",
        "<ce>        your eyes. It spares me reading it myself.\"",
        "<ce>",
        "<ce>       \"The Guild will hear the seal was broken. I",
        "<ce>        will not lie for you. But I will pay for what",
        "<ce>        you carried out of that book.\""
      ]
    },
    {
      "id": 1027,
      "lines": [
        "<ce>       Ysolde turns the book over in her hands and",
        "<ce>         runs a thumb along the unbroken clasp.",
        "<ce>",
        "<ce>       \"Still shut. Good. Most would have looked - I",
        "<ce>        would have, at your age, and been sorry.\" She",
        "<ce>        wraps it in the Guild's gray cloth.",
        "<ce>",
        "<ce>       \"The Guild will know who brought this to it",
        "<ce>        whole. That counts for something in Wayrest,",
        "<ce>        and for more than something with me.\""
      ]
    }
  ]
};
