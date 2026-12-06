// Translated from vendor/dfu-quests/Quests/B0C00Y06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0C00Y06",
  "title": "The Hunter",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0C00Y06.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill the _monster_ raiding the farms, in ___dungeon_",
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
        "text": "The _monster_ is dead, and _qgiver_ trusts you a little more.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _monster_ still raids the farms, and _qgiver_ still does not trust you.",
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
        "<ce>                        I don't trust you, %pcn.",
        "<ce>                      You are not a member of our",
        "<ce>                    order. If you would like to earn",
        "<ce>                   my trust, and maybe even a modicum",
        "<ce>                   of respect, go kill the _monster_",
        "<ce>                  raiding the farms. Are you up to it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     I thought so. The heart of a",
        "<ce>                    coward beats within your chest.",
        "<ce>                     The sight of you makes me ill."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  The _monster_ has made its lair in",
        "<ce>                       ___dungeon_. Go there and",
        "<ce>                      kill it. There may be other",
        "<ce>                  _monster_s there, but I don't care.",
        "<ce>                   I am only interested in one with a",
        "<ce>                 large burn mark on its back. It's the",
        "<ce>                one that has been raiding the peasants.",
        "<ce>                         You have =2dung_ days."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                      Hmmph. You did better than",
        "<ce>                     expected, %pcn. Maybe someday",
        "<ce>                      you will even be worthy of a",
        "<ce>                   membership in the knightly order."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "That _monster_ is a real nuisance in ___qgiver_.",
        "<--->",
        "Many wish the knights would do something about that _monster_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Thank %god, and not the knightly order, the _monster_ moved on.",
        "<--->",
        "It's only natural that the _monster_ moved. But it'll return."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Everyone is thanking the knights for slaying that _monster_.",
        "<--->",
        "No one expected the knightly order to do anything about the _monster_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Awright, kid. After what you did, I can be civil to you."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "_monster_ Lover, get outta here.",
        "<--->",
        "You make me sick, _monster_ Lover."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " the knightly order in ___qgiver_",
        " told me of a _monster_ that needs",
        " slaying in ___dungeon_.",
        " I only have =2dung_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                        On its back is a large",
        "<ce>                      scorched area. This must be",
        "<ce>                       the one _qgiver_ spoke of."
      ]
    }
  ]
};
