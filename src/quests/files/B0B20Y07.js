// Translated from vendor/dfu-quests/Quests/B0B20Y07.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B20Y07",
  "title": "More Trouble with Orcs",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B20Y07.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Break the orc band in ___dungeon_, and be sure of its leader, =monster_",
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
        "text": "The orcs' leader is dead, and the glory of %reg is yours.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The orcs still befoul %reg from ___dungeon_.",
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
        "clear _S.02_ _clearclick_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                     Let me introduce myself. I am",
        "<ce>                         _qgiver_ of ==qgiver_.",
        "<ce>                      Seems there is a bandit band",
        "<ce>                     of orcs holed up around here.",
        "<ce>                         The glory of %reg will",
        "<ce>                     go to whomever wipes them out.",
        "<ce>                       Can I count on you, %pcf?",
        "                                     <--->",
        "<ce>                     The orcs are moving into fair",
        "<ce>                        %reg, befouling the land",
        "<ce>                    as they progress. Will you help",
        "<ce>                         us in this purgation?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      You're my fourth rejection",
        "<ce>                     today. Seems like nobody wants",
        "<ce>                        to tackle orcs any more."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     You don't need to kill every",
        "<ce>                      single orc in the band. Just",
        "<ce>                      get a decent number of them",
        "<ce>                       and be sure to kill their",
        "<ce>                           leader, =monster_.",
        "<ce>                         I happen to know that",
        "<ce>                          they are holed up in",
        "<ce>                         __dungeon_. If you're",
        "<ce>                     not back in =2dung_ days, I'll",
        "<ce>                        sing your praises at the",
        "<ce>                           funeral ceremony."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Good show! The merchants are",
        "<ce>                      already telling me how happy",
        "<ce>                      they are with the orcs gone.",
        "<ce>                     You are a credit to the Order."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The orcs of __dungeon_ are all but destroying normal caravan routes.",
        "<--->",
        "The __dungeon_ orcs used to be fairly peaceful. They sure ain't anymore."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The orcs moved on, all on their own. But I bet that they'll be back."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The %kno saved %reg from the __dungeon_ orcs. The hero was a %ra knight."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I'd be happy to be of service, o Orc Destroyer."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Oh, hello, %pct. I'd be happier to see you if that orc business was successful."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " ==qgiver_ in ___qgiver_",
        " gave me the task of wiping",
        " out an orc band that makes",
        " its home in __dungeon_.",
        " In particular I must get the",
        " leader, a certain _monster_.",
        " I need to get back to %g2",
        " in =2dung_ days or %g will",
        " assume I'm dead."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                      You have killed =monster_.",
        "<ce>                      Without a leader, these orcs",
        "<ce>                  will never be more than a nuisance."
      ]
    }
  ]
};
