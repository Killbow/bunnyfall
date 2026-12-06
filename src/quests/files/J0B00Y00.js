// Translated from vendor/dfu-quests/Quests/J0B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "J0B00Y00",
  "title": "The Bounty",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/J0B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill the caravan thief in the hideout, ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for the bounty",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The thief is dead, and the caravans of Zenithar travel safer.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The thief still raids the Resolution's caravans.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "HolyOrders"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster1_": {
      "foe": "is Nightblade"
    },
    "_monster2_": {
      "foe": "is Assassin"
    },
    "_monster3_": {
      "foe": "is Thief"
    },
    "_monster4_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1030 step 0 ",
        "pick one of _S.05_ _S.06_ _S.07_ _S.08_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster4_ ",
        "killed 1 _monster2_ ",
        "killed 1 _monster1_ ",
        "killed 1 _monster3_ "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_",
        "say 1003 ",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "place foe _monster1_ at _mondung_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "place foe _monster2_ at _mondung_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "place foe _monster3_ at _mondung_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "place foe _monster4_ at _mondung_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "injured _monster4_ saying 1020 ",
        "injured _monster3_ saying 1020 ",
        "injured _monster2_ saying 1020 ",
        "injured _monster1_ saying 1020 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>               If you are available for employment, I may",
        "<ce>                 have a job for you. It's a messy little",
        "<ce>                  affair, involving punishing a thief.",
        "<ce>               It will mean a _reward_ gold piece reward.",
        "<ce>                 Sounds like something you'd be at all",
        "<ce>                             interested in?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                Disappointing. Well, we'll find someone",
        "<ce>                           else doubtlessly."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                We seldom take a vigilante stand in our",
        "<ce>                   affairs, but in this case, we feel",
        "<ce>                 justified. This thief, you see, stole",
        "<ce>                 directly from one of our caravans and",
        "<ce>                is extorting us for use of the highway.",
        "<ce>               Such nerve. You will find the little thug",
        "<ce>                    in a hideout called ___mondung_.",
        "<ce>                      Be back in =1stparton_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                    You had best move along, %pcf.",
        "<ce>                     You only have =1stparton_ days",
        "<ce>                          to kill that crook."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                         Very good job, %pcf.",
        "<ce>                     That ought to discourage other",
        "<ce>                    highwaymen. Here's your _reward_",
        "<ce>                            gold. Thank you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "That footpad is single-handedly ruining the economy.",
        "<--->",
        "They think that highwayman is a thief, but the crook is highly trained with a blade."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That robber moved to a different hideout, but the roads still aren't safe.",
        "<--->",
        "I don't know why they can't arrest that highwayman. It ought to be easy."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The merchants are pretty happy that they finally got that thief.",
        "<--->",
        "I don't care that they got that nightblade. The roads still aren't safe."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Of course I'll chat with you, %pcf. I remember those highwaymen you killed."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "The Resolution continues to lose gold to those highwaymen. Not very amusing."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                   You must be from the Resolution.",
        "<ce>                     Prepare to die, bounty hunter!"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " The Resolution of Zenithar",
        " has sent me to kill a thief who has been ransacking",
        " their caravans. ___mondung_ is",
        " the crook's hideout. I need to",
        " kill the thief and be back at",
        " ___questgiver_ in =1stparton_ days."
      ]
    }
  ]
};
