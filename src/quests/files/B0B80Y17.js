// Translated from vendor/dfu-quests/Quests/B0B80Y17.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B80Y17",
  "title": "The Army of Undead",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B80Y17.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Destroy the lich raising an army of undead in ___dungeon_",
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
        "id": "books",
        "text": "The lich's books of necromancy: the Mages Guild would buy them, the temple would burn them.",
        "choices": [
          {
            "id": "keep",
            "text": "Sell them to the Mages Guild",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Burn them, as the temple asks",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "sold",
        "text": "The lich is destroyed, and its books have gone to the Mages Guild's scholars.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard",
        "standing": {
          "The_Mages_Guild": 3
        }
      },
      {
        "id": "burned",
        "text": "The lich is destroyed, and its books are ash.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "Generic_Temple": 4
        }
      },
      {
        "id": "failed",
        "text": "The lich of ___dungeon_ still gathers its army.",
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
      "place": "remote dungeon0"
    },
    "_2dung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_F.00_": {
      "foe": "is Ancient_lich"
    },
    "_F.01_": {
      "foe": "is Lich"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 ",
        "pick one of _old_ _S.04_ _S.04_ "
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
        "killed 1 _F.00_ saying 1011 ",
        "killed 1 _F.01_ saying 1011 "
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
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "place foe _F.01_ at _dungeon_ "
      ]
    },
    {
      "head": "_old_ task:",
      "do": [
        "place foe _F.00_ at _dungeon_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                      I am _qgiver_ of ==qgiver_.",
        "<ce>                     I have a most dangerous quest",
        "<ce>                        %pcn. You are one of the",
        "<ce>                      few that could possibly take",
        "<ce>                      it on. A lich is raising an",
        "<ce>                    army of undead. We need someone",
        "<ce>                     to go in and put a stop to it."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                          I understand, %pcn.",
        "<ce>                     This is too dangerous even for",
        "<ce>                    you. There are one or two other",
        "<ce>                      heroes that might be able to",
        "<ce>                     pull this one off. I'll go ask",
        "<ce>                                 them."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    You are brave indeed. The lich",
        "<ce>                       has made ___dungeon_ into",
        "<ce>                     its lair. Go there and destroy",
        "<ce>                    the foul thing. In =2dung_ days",
        "<ce>                     we will send out someone else,",
        "<ce>                         should you not return."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        Hail to the hero, %pcn!",
        "<ce>                      Well done! Your name will be",
        "<ce>                     recorded in all the histories."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The Great Lich of ___dungeon_ is awake again."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The Lich of ___dungeon_ went across the Bay, I hear.",
        "<--->",
        "The Lich is gathering forces outside of %reg."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Thank %god for ==qgiver_. They saved us all.",
        "<--->",
        "A %ra from ==qgiver_ destroyed the Lich of ___dungeon_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I would be honored to help you in any way, hero."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "After the ___dungeon_ debacle, you have a lot of nerve returning.",
        "<--->",
        "I trusted you to slay that lich. Think of my situation!"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " ==qgiver_ in ___qgiver_",
        " charged me with the duty of",
        " destroying the lich of",
        " ___dungeon_. I have =2dung_",
        " days to finish the task."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                       The lich is dead. Without",
        "<ce>                        his magical support, the",
        "<ce>                     army of undead will return to",
        "<ce>                               the grave."
      ]
    }
  ]
};
