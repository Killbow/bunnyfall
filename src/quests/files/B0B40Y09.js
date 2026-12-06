// Translated from vendor/dfu-quests/Quests/B0B40Y09.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B40Y09",
  "title": "Killing a Giant",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B40Y09.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the _monster_ with the bear claw brand in ___dungeon_",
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
        "id": "purse",
        "text": "The herders the giant robbed have scraped together a purse for you.",
        "choices": [
          {
            "id": "keep",
            "text": "Take the herders' purse",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Refuse it, and let them buy new cattle",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "paid",
        "text": "The giant is dead, and the herders paid what they could.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "refused",
        "text": "The giant is dead, and the herders kept their purse to buy new cattle. %reg will remember it.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser"
      },
      {
        "id": "failed",
        "text": "The giant of ___dungeon_ still raids the farms of %reg.",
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
    "_local_": {
      "person": "face 207 group Resident2 female local"
    },
    "_dungeon_": {
      "place": "remote dungeon13"
    },
    "_2dung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Giant"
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
        "give pc nothing",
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
        "<ce>                      I've just gotten word of a",
        "<ce>                      _monster_ raiding farms and",
        "<ce>                       devouring cattle. My name?",
        "<ce>                       A thousand apologies %pcf.",
        "<ce>                        I am _qgiver_. Will you",
        "<ce>                         go slay the _monster_?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     Where are the noble knights?",
        "<ce>                      Have they all vanished from",
        "<ce>                           %reg? Begone %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     The _monster_ has made a den",
        "<ce>                         out of ___dungeon_. Go",
        "<ce>                        there and kill him. You",
        "<ce>                      might find other _monster_s",
        "<ce>                     there. Kill them if you must,",
        "<ce>                       but be sure to get the one",
        "<ce>                       with the bear claw branded",
        "<ce>                      on his arm. I can only give",
        "<ce>                           you =2dung_ days."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Now you are a true _monster_",
        "<ce>                       killer, %pcf! And to think",
        "<ce>                       I got to shake your hand."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Giants are not generally all that aggressive. But the one in ___dungeon_ sure is."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I hear the ___dungeon_ giant moved down south. They must be cursing us there."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The %kno saved %reg again. A %ra of their order killed the ___dungeon_ giant."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Hullo, %pcf the Giant-Killer. What can I do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Come back when you know how to slay one lousy giant, %pcf."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " __qgiver_ in ___qgiver_",
        " told me of a _monster_ that needs",
        " slaying in ___dungeon_.",
        " I only have =2dung_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                     A bear claw brand is clearly",
        "<ce>                      visible on the upper arm of",
        "<ce>                      the _monster_. This must be",
        "<ce>                       the one _qgiver_ spoke of."
      ]
    }
  ]
};
