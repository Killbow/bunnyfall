// Translated from vendor/dfu-quests/Quests/B0B70Y16.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B70Y16",
  "title": "The Dragonslayer",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B70Y16.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the dragonling hatched in ___dungeon_",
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
        "id": "glory",
        "text": "_qgiver_ would have you tell the order you both stood before the dragon, as you agreed.",
        "choices": [
          {
            "id": "keep",
            "text": "Keep the bargain",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Tell the order the truth",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "shared",
        "text": "The dragonling is dead, and you and _qgiver_ share the glory, as you agreed.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "truth",
        "text": "The dragonling is dead, and the order knows who truly slew it and who did not.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "greater"
      },
      {
        "id": "failed",
        "text": "The dragonling of ___dungeon_ lives, and there is no glory for anyone.",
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
      "person": "face 93 group Resident2 male local"
    },
    "_dungeon_": {
      "place": "remote dungeon14"
    },
    "_2dung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Dragonling"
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
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _S.02_ and _S.01_",
        "give pc nothing ",
        "change repute with _local_ by +6 ",
        "change repute with _qgiver_ by +10 ",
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
        "<ce>                   Shhh! Don't let anyone else hear",
        "<ce>                         this, %pct. I just got",
        "<ce>               word that a dragon has been spotted! Well,",
        "<ce>                 not a full-grown dragon, just a little",
        "<ce>               dragonling. There is no quest more heroic",
        "<ce>                 for a member of ==qgiver_ than to slay",
        "<ce>               a dragon. I know where it is, you go kill",
        "<ce>               it. We can both lay claim to the glory. Is",
        "<ce>                             it a bargain?",
        "                                     <--->",
        "<ce>                    'Tis time for you to prove that",
        "<ce>                      you are truly of ==qgiver_,",
        "<ce>                      %pct. It is time for you to",
        "<ce>                             slay a dragon."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      You tell anyone else about",
        "<ce>                     this and I'll see you drummed",
        "<ce>                           out of ==qgiver_."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      The dragon egg just hatched",
        "<ce>                        in ___dungeon_. I don't",
        "<ce>                      know if there are any other",
        "<ce>                       dragonlings there or not.",
        "<ce>                       I can keep it all a secret",
        "<ce>                           for =2dung_ days."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                         All hail %pcn, known",
        "<ce>                      from this point onward as a",
        "<ce>                         dragonslayer! All hail",
        "<ce>                         _qgiver_, strong right",
        "<ce>                       arm and valued confidant!"
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Nothing much of any interest going on.",
        "<--->",
        "I got a boil the other day ... but it healed.",
        "<--->",
        "I just had a three hour conversation about the weather.",
        "<--->",
        "The weather is pretty usual for this time of year.",
        "<--->",
        "It seems a trifle coolish in %cn for this time of year.",
        "<--->",
        "It sure is a lot warmer today than this time last year.",
        "<--->",
        "My great aunt is going to a specialist across the Bay.",
        "<--->",
        "It's always funny what time it gets dark around here.",
        "<--->",
        "We should erect a war statue around here.",
        "<--->",
        "The kids these days with their magic. %oth, I don't know.",
        "<--->",
        "I had the weirdest dream last night.",
        "<--->",
        "I heard a great joke. %jok",
        "<--->",
        "%jok Actually, that's a joke.",
        "<--->",
        "%jok Can you explain that to me?",
        "<--->",
        "The legal system in %reg has its good points and bad ones."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "%kno went stomping about in ___dungeon_ for no reason."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The dragon in ___dungeon_ was fifty feet long!",
        "<--->",
        "The ___dungeon_ dragon was a hundred feet long!",
        "<--->",
        "The dragon that %ra slew ate forty cows for lunch!"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "What can I do for my fellow dragon slayer?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "You really let me down with that dragon. Leave me alone."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " ==qgiver_ in ___qgiver_",
        " told me that a dragon's egg",
        " hatched in ___dungeon_.",
        " I have =2dung_ days to slay",
        " the beast and bask in the",
        " glory of the deed."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                        The dragonling is dead.",
        "<ce>                       They'll talk about this in",
        "<ce>                          ==qgiver_ for years!"
      ]
    }
  ]
};
