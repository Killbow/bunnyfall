// Translated from vendor/dfu-quests/Quests/M0B40Y05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B40Y05",
  "title": "Hunt for a Spriggan",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B40Y05.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Hunt down the spriggan in ___dungeon_",
        "done": {
          "any": [
            {
              "task": "_S.04_"
            },
            {
              "task": "_S.01_"
            }
          ]
        },
        "mark": "_dungeon_"
      },
      {
        "id": "woodsman",
        "text": "Persuade _woodsman_ in __woodsman_ to log the forest with care",
        "open": {
          "task": "_yes_"
        },
        "done": {
          "task": "_notkill_"
        }
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "any": [
            {
              "task": "_S.01_"
            },
            {
              "task": "_notkill_"
            }
          ]
        },
        "done": {
          "task": "_victory_"
        }
      }
    ],
    "branches": [
      {
        "id": "spriggan",
        "text": "The wounded spriggan pleads its case: the woodsmen were killing its seedlings.",
        "choices": [
          {
            "id": "spare",
            "text": "Spare it and talk to the woodsman",
            "sets": "_yes_"
          },
          {
            "id": "kill",
            "text": "Finish the job",
            "sets": "_no_"
          }
        ]
      }
    ],
    "success": "slain",
    "outcomes": [
      {
        "id": "peace",
        "text": "The woodsmen log with care now, and the spriggan lets them be.",
        "on": {
          "all": [
            {
              "task": "_victory_"
            },
            {
              "task": "_notkill_"
            }
          ]
        },
        "pay": "greater",
        "standing": {
          "The_Fighters_Guild": 2
        }
      },
      {
        "id": "slain",
        "text": "The spriggan is dead and the woodsmen are back at work.",
        "on": {
          "task": "_victory_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The spriggan still haunts ___dungeon_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "FightersGuild"
  },
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_woodsman_": {
      "person": "face 168 group Resident2 remote"
    },
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_2dung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_end_": {
      "clock": "00:00"
    },
    "_monster_": {
      "foe": "is Spriggan"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 ",
        "pick one of _map_ _nomap_",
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
        "killed 1 _monster_ saying 1011 ",
        "hide npc _woodsman_",
        "remove log step 1"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_normalvict_ task:",
      "do": [
        "when _qgclicked_ and _S.01_",
        "say 1003",
        "start task _victory_"
      ]
    },
    {
      "head": "_victory_ task:",
      "do": [
        "give pc _gold_ ",
        "start timer _end_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.01_ and not _S.07_ ",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "injured _monster_"
      ]
    },
    {
      "head": "_injtalk_ task:",
      "do": [
        "when _S.04_ and not _S.01_",
        "prompt 1020 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "add dialog for person _woodsman_ ",
        "log 1030 step 1 ",
        "say 1021 ",
        "restrain foe _monster_"
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say 1022 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "clicked npc _woodsman_"
      ]
    },
    {
      "head": "_notkill_ task:",
      "do": [
        "when _S.07_ and _injtalk_ and not _S.01_",
        "say 1023 ",
        "change repute with _woodsman_ by +10 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _qgclicked_ and _notkill_ ",
        "say 1025 ",
        "start task _victory_"
      ]
    },
    {
      "head": "variable _map_",
      "do": []
    },
    {
      "head": "variable _nomap_",
      "do": []
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _map_ and _victory_ ",
        "reveal _newdung_ readmap",
        "say 1080 "
      ]
    },
    {
      "head": "_end_ task:",
      "do": [
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                     Some woodsmen have hired the",
        "<ce>                       guild to kill a spriggan.",
        "<ce>                    Seems the monster is attacking",
        "<ce>                     them when they are out in the",
        "<ce>                     woods logging. Want to take a",
        "<ce>                           hack at it %pcn?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     Fair enough. Run along. I've",
        "<ce>                      got to find someone to take",
        "<ce>                               this job."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      Two attempted ambushes have",
        "<ce>                     failed. The spriggan is just",
        "<ce>                     too smart. You'll have to go",
        "<ce>                     to its lair, in ___dungeon_.",
        "<ce>                     Get back to me within =2dung_",
        "<ce>                    days and I'll have _gold_ gold",
        "<ce>                           waiting for you."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                       The spriggan is kindling?",
        "<ce>                      You are proving yourself to",
        "<ce>                       be quite reliable, %pct."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       Here is your _gold_ gold",
        "<ce>                             as promised."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                     I hear _woodsman_ is stirring",
        "<ce>                up the woodsmen against the spriggans.",
        "<ce>                 Funny. I've never known the spriggans",
        "<ce>                      to cause us trouble before."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                   Another woodsman died. I hear it",
        "<ce>                      was _woodsman_. The rest of",
        "<ce>                  them have decided to log elsewhere."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                  I haven't heard about that spriggan",
        "<ce>                   lately. Must have left the area."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                  Well done work with that spriggan."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                    Spriggans aren't so tough. What",
        "<ce>                   happened? You got scared and hid?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "On %qdt,",
        " The Fighters Guild of ___qgiver_",
        " hired me to kill a spriggan",
        " that is molesting woodsmen.",
        " It's hiding in ___dungeon_.",
        " I was given =2dung_ days to",
        " get the job done."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                         The spriggan is dead.",
        "<ce>                       Those woodsmen can log in",
        "<ce>                              safety now."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                     You attack me without cause,",
        "<ce>                         %ra. Yes I did wreak",
        "<ce>                     vengeance upon the slayers of",
        "<ce>                     wood. Know that they did slay",
        "<ce>                     seedlings of mine. Would you",
        "<ce>                    stand rooted while someone slew",
        "<ce>                   your seedlings? I have no quarrel",
        "<ce>                    with you. Convince the woodsmen",
        "<ce>                    to prune with care, and I shall",
        "<ce>                     leave them in peace. Will you",
        "<ce>                         take this mission up?"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                    The main culprit is _woodsman_,",
        "<ce>                  who hacks down trees without care. Go to",
        "<ce>                    __woodsman_ in  ___woodsman_",
        "<ce>                   and secure %g3 promise. Do not visit me again. I",
        "<ce>                 shall know of your success or failure",
        "<ce>                  by how the woodsmen do their work."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                  I should have known better than to",
        "<ce>                   trust a creature of flesh. Now I",
        "<ce>                      shall give you no quarter."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                   So the tree creature wants to cut",
        "<ce>                   a deal, eh? Well I suppose I can",
        "<ce>                   convince the boys to only log the",
        "<ce>                   big trees. But if his kind attack",
        "<ce>                  us again, we'll burn every sapling",
        "<ce>                  we can find! You've got yourself a",
        "<ce>                              deal, %pcn."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>                   You worked it so the woodsmen and",
        "<ce>                   the spriggan ain't fightin'? Very",
        "<ce>                   clever %pcn. You'll go far if you",
        "<ce>                        keep those wits sharp."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " The spriggan has convinced me that",
        " it is not the villain. Apparently a",
        " woodsman named _woodsman_",
        " in __woodsman_, ___woodsman_",
        " has been cutting down its trees. If I can get",
        " _woodsman_ to agree to log",
        " the forest more carefully, this whole",
        " thing can be settled without bloodshed."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>               By the way, since I'm feelin' charitable,",
        "<ce>              here's a map to a hole called ___newdung_.",
        "<ce>              Full of monsters needin' killing, treasure",
        "<ce>                    to loot, the works. Have fun."
      ]
    }
  ]
};
