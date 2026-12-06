// Translated from vendor/dfu-quests/Quests/B0B70Y14.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B70Y14",
  "title": "Invasion from Oblivion",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B70Y14.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay every Daedra loose in ___dungeon_. The Mages Guild will tell you when the last falls.",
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
        "id": "gold",
        "text": "The order does not pay its own, but a rogue mage's lie has earned you gold this once.",
        "choices": [
          {
            "id": "keep",
            "text": "Take the gold",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Refuse it, and send it to the Fighters Guild she cheated",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "paid",
        "text": "The Daedra are dead, and this once the order paid in gold.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "refused",
        "text": "The Daedra are dead. You fought for glory, as you swore, and the Fighters Guild has its fee.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "The_Fighters_Guild": 4
        }
      },
      {
        "id": "failed",
        "text": "The Daedra of ___dungeon_ were left for others to slay.",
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
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_dungeon_": {
      "place": "remote dungeon7"
    },
    "_2dung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_fire_": {
      "foe": "is Fire_daedra"
    },
    "_frost_": {
      "foe": "is Frost_daedra"
    },
    "_lesser_": {
      "foe": "is Daedroth"
    },
    "_lord_": {
      "foe": "is Daedra_lord"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 ",
        "pick one of _daedra1_ _daedra2_ _daedra3_ _daedra4_ "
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
        "killed 1 _frost_ ",
        "killed 1 _fire_ ",
        "killed 1 _lord_ ",
        "killed 1 _lesser_ ",
        "say 1011 "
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
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.02_ and not _S.01_ ",
        "clear _S.02_ _clearclick_ "
      ]
    },
    {
      "head": "_daedra1_ task:",
      "do": [
        "place foe _lord_ at _dungeon_ "
      ]
    },
    {
      "head": "_daedra2_ task:",
      "do": [
        "place foe _lesser_ at _dungeon_ "
      ]
    },
    {
      "head": "_daedra3_ task:",
      "do": [
        "place foe _frost_ at _dungeon_ "
      ]
    },
    {
      "head": "_daedra4_ task:",
      "do": [
        "place foe _fire_ at _dungeon_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                           %pcf, we have an",
        "<ce>               emergency. The Mages Guild has discovered",
        "<ce>                a rift in the wall between Oblivion and",
        "<ce>               our dimension, Mundus. I don't pretend to",
        "<ce>                understand exactly what that means, but",
        "<ce>               it's bad. All sorts of Daedric beings are",
        "<ce>                entering into our world. The Mages Guild",
        "<ce>               says it can seal the breach, but it falls",
        "<ce>                  to us to slay the Daedra that have",
        "<ce>                  already crossed over. Will you take",
        "<ce>                      up this quest, not for gold,",
        "<ce>                             but for glory?",
        "                                     <--->",
        "<ce>                         The end, %pct, may be",
        "<ce>                 here at last. For centuries, prophets",
        "<ce>                    have spoken of the day when the",
        "<ce>                   aetherial walls that separate our",
        "<ce>                 dimension, Mundus, from Oblivion, the",
        "<ce>                land of the Daedra, will crack asunder.",
        "<ce>                 The Mages Guild will attempt to repair",
        "<ce>                the breach, but they need us to slay the",
        "<ce>                  infernal creatures who have already",
        "<ce>                   broken through. Can we rely on you",
        "<ce>                            for this, %pct?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        Our world hangs in the",
        "<ce>                       balance and you can think",
        "<ce>                         only of yourself. I am",
        "<ce>                       ashamed to know you are a",
        "<ce>                               ==qgiver_."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    Go quickly then to ___dungeon_.",
        "<ce>                     We have no way of knowing how",
        "<ce>                     many Daedra are wandering its",
        "<ce>                     halls. The Mages Guild says to",
        "<ce>                      slay all Daedric beings you",
        "<ce>                      encounter. They will contact",
        "<ce>                     you by spell when they detect",
        "<ce>                     the last invader gone. Hurry,",
        "<ce>                      for in =2dung_ days it will",
        "<ce>                              be too late."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                So you killed the Daedra eh? Actually,",
        "<ce>                 this is kind of embarrassing. It turns",
        "<ce>                   out that we were duped by a rogue",
        "<ce>                  mage. She had summoned a Daedra that",
        "<ce>                 she could not control and wanted us to",
        "<ce>                  slay it before the Guild found out.",
        "<ce>                   She thought that with her story we",
        "<ce>                would do it for free rather than having",
        "<ce>                to pay the Fighters Guild. Normally our",
        "<ce>                   order does not pay its members for",
        "<ce>                   their trouble. This is an unusual",
        "<ce>               situation. Take these _gold_ gold pieces."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "If the people of %reg knew what the Mages Guild knows, everyone'd riot."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "No thanks to %kno, the end of Tamriel was narrowly averted."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The Mages Guild owes %kno for that fiasco over in ___dungeon_, so I hear."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Well, %pcf, as you sort of saved the world, what can I do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "All of Tamriel was nearly destroyed, %pcf. And I'm a little annoyed with you.",
        "<--->",
        "I don't think you can blame me for not trusting you after your last debacle."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " ==qgiver_ in ___qgiver_",
        " says that Daedra are pouring",
        " through a dimensional rift.",
        " I must go to ___dungeon_",
        " and kill them all. They will",
        " contact me by spell when I",
        " have slain the last of them.",
        " I have =2dung_ days before it",
        " is too late."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                      A voice from beyond echoes",
        "<ce>                        in your head, saying...",
        "<ce>                                    ",
        "<ce>                       \"The last Daedra is dead.",
        "<ce>                        With it dead, Tamriel is",
        "<ce>                        safe again. Hey, what are",
        "<ce>                        you doing! Let go of my",
        "<ce>                        arms! I am a guild mage!",
        "<ce>                        Don't blow out that...\""
      ]
    }
  ]
};
