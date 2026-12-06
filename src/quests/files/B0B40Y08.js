// Translated from vendor/dfu-quests/Quests/B0B40Y08.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B40Y08",
  "title": "Still More Trouble with Orcs",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B40Y08.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay =monster_, warlord of the orc band raiding caravans from ___dungeon_",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_dungeon_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "any": [
            {
              "task": "_success_"
            },
            {
              "task": "_qlaltpath_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "spoils",
        "text": "By the old custom of arms, the orcs' plunder from the caravans belongs to the knight who broke them.",
        "choices": [
          {
            "id": "keep",
            "text": "Claim the spoils by right of the sword",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Return them to the caravan masters",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "claimed",
        "text": "The warlord is dead, and the caravans' plunder is yours by right of arms.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "returned",
        "text": "The warlord is dead, and the caravan masters have their goods back.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "The_Merchants": 5
        }
      },
      {
        "id": "failed",
        "text": "The orcs of ___dungeon_ still raid the caravans of %reg.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "KnightlyOrders"
  },
  "cast": {
    "_qgiver_": {
      "person": "group Questor"
    },
    "_local_": {
      "person": "face 207 group Resident2 female local"
    },
    "_dungeon_": {
      "place": "remote dungeon1"
    },
    "_2dung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Orc_warlord"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 ",
        "place foe _monster_ at _dungeon_ "
      ]
    },
    {
      "head": "_2dung_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "killed 1 _monster_ saying 1011 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _S.02_ and _S.01_ ",
        "give pc nothing ",
        "change repute with _local_ by +4 ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.02_ and not _S.01_ ",
        "clear _S.02_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                        They call me _qgiver_.",
        "<ce>                       I have a quest for you, if",
        "<ce>                      you are feeling up to it. A",
        "<ce>                       powerful orc band has been",
        "<ce>                       raiding caravans in %reg.",
        "<ce>                     Someone needs to slay the orc",
        "<ce>                        warlord that leads them."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                                 Wimp."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    The orcs are using ___dungeon_",
        "<ce>                        as a base of operations.",
        "<ce>                      Kill as many of them as you",
        "<ce>                        want, but be sure to cut",
        "<ce>                          =monster_'s throat.",
        "<ce>                     He's their warlord. If I hear",
        "<ce>                     from you within =2dung_ days,",
        "<ce>                    your honor will be untarnished."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        The orc menace has been",
        "<ce>                           stricken from %reg.",
        "<ce>                             All hail %pcn!"
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The orcs of ___dungeon_ are making life for the merchants of ___qgiver_ difficult."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The orcs of ___dungeon_ went to plunder someone else. But for how long?"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "___dungeon_ has been cleared of orcs, thanks to a brave %ra."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " ==qgiver_ in ___qgiver_",
        " gave me the chance to slay",
        " =monster_, the _monster_",
        " of a powerful orc band in",
        " ___dungeon_. I have =2dung_ days",
        " to save %reg from being overrun."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                          =monster_ is dead.",
        "<ce>                       The orcs will no longer be",
        "<ce>                            a theat to %reg."
      ]
    }
  ]
};
