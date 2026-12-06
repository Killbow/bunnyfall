// Translated from vendor/dfu-quests/Quests/B0C00Y10.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0C00Y10",
  "title": "Trouble with Orcs",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0C00Y10.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay =monster_, leader of the orc band in ___dungeon_",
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
          "task": "_success_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The orcs' leader is dead, and the order begins to think you can be trusted.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The orc band still troubles the land around ___dungeon_.",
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
      "person": "face 1 group Resident2 local"
    },
    "_dungeon_": {
      "place": "remote dungeon1"
    },
    "_2dung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Orc_sergeant"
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
        "<ce>                        I am _qgiver_. You are",
        "<ce>                  not a member of this knightly order.",
        "<ce>                 We are not sure if you can be trusted",
        "<ce>                  yet. If you were to slay the leader",
        "<ce>                  of the bandit band of orcs troubling",
        "<ce>                  our area, it might change our minds.",
        "<ce>                 Do you have the stomach for such work?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        Why am I not surprised?",
        "<ce>                      Come back when you are ready",
        "<ce>                          to earn our respect."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     Kill as many orcs as you can,",
        "<ce>                       but be sure to kill their",
        "<ce>                           leader, =monster_.",
        "<ce>                     The foul band is hiding up in",
        "<ce>                         ___dungeon_. If you're",
        "<ce>                      not back in =2dung_ days, I",
        "<ce>                      will know you are the coward",
        "<ce>                         everyone says you are."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Hmmm. Maybe we should consider",
        "<ce>                     you for membership. Not a bad",
        "<ce>                           job at all, %pcn."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "That orc tribe has eluded the knights so far.",
        "<--->",
        "That orc tribe would be lost without its leader."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The orcs will be back. Their leader still lives."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Some %ra came out of nowhere, slew the orc leader, and left."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "What can I do for you, orc slayer?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "You are not worth my time, orc fancier.",
        "<--->",
        "Why would I talk to a lousy orc lover?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " the knightly order in ___qgiver_",
        " gave me the task of wiping",
        " out an orc band that makes",
        " its home in ___dungeon_.",
        " In particular, I must get the",
        " leader, a certain =monster_.",
        " I need to get back to %g2 in",
        " =2dung_ days or %g will",
        " assume I'm dead."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                          =monster_ is dead.",
        "<ce>                      Without a leader, these orcs",
        "<ce>                  will never be more than a nuisance."
      ]
    }
  ]
};
