// Translated from vendor/dfu-quests/Quests/B0C00Y13.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0C00Y13",
  "title": "The Infested House",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0C00Y13.txt",
  "sheet": {
    "objectives": [
      {
        "id": "clear",
        "text": "Rid _house_ in __house_ of its infestation",
        "done": {
          "task": "_S.03_"
        },
        "mark": "_house_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_success_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_house_ is clean, and _qgiver_ may put in a good word for you.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The day ran out before _house_ was clean.",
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
    "_house_": {
      "place": "local house"
    },
    "_oneday_": {
      "clock": "1.00:00 0 flag 1 range 0 1"
    },
    "_spiders_": {
      "foe": "is Spider"
    },
    "_rats_": {
      "foe": "is Giant_rat"
    },
    "_scorpions_": {
      "foe": "is Giant_scorpion"
    },
    "_bats_": {
      "foe": "is Giant_bat"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _oneday_ ",
        "log 1010 step 0 ",
        "pc at _house_ set _S.01_ "
      ]
    },
    {
      "head": "_oneday_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "say 1012",
        "pick one of _S.04_ _S.05_ _S.06_ _S.07_ "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _S.03_ and _questdone_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "killed 6 _bats_ ",
        "killed 7 _rats_ ",
        "killed 3 _scorpions_ ",
        "killed 3 _spiders_ ",
        "say 1011 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "create foe _bats_ every 2 minutes 8 times with 100% success "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "create foe _rats_ every 2 minutes 10 times with 100% success "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "create foe _scorpions_ every 3 minutes 4 times with 100% success "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "create foe _spiders_ every 3 minutes 4 times with 100% success"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when not _S.03_ and _questdone_ ",
        "clear _questdone_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                        Why should I trust you,",
        "<ce>                          %pcn? I suppose some",
        "<ce>                       small trial of arms is in",
        "<ce>                      order. I certainly wouldn't",
        "<ce>                      give you anything important,",
        "<ce>                        seeing as you are not a",
        "<ce>                     member of this knightly order.",
        "<ce>                        I own a building that is",
        "<ce>                        infested with creatures.",
        "<ce>                       Kill them for me and maybe",
        "<ce>                    I'll put in a good word for you."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     I guess I'll just have to do",
        "<ce>                      it myself. You are even more",
        "<ce>                       worthless than I thought."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      I am only giving you 1 day",
        "<ce>                      to clean _house_ out. After",
        "<ce>                      that, I'll just do it myself",
        "<ce>                    and tell everyone what a coward",
        "<ce>                            you really are."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        Quite acceptable %pcn.",
        "<ce>                      I'll put in a good word for",
        "<ce>                      you with my knightly order."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Very strange sounds come out of the _house_.",
        "<--->",
        "_qgiver_'s house has really gone to Oblivion."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Poor _qgiver_ has to hire an exterminator.",
        "<--->",
        "It's going to cost _qgiver_ to clean that house."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_house_ is finally at peace.",
        "<--->",
        "Those critters are out of _house_ at last."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Well, you did clean out my house. What do you need?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "You can't even kill a few critters. Don't waste my time.",
        "<--->",
        "I wouldn't waste my breath talking to a lickspittle."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " In ___qgiver_,",
        " I met _qgiver_ of the knightly order.",
        " I can curry favor with the knights",
        " if I rid _house_ in __house_",
        " of its infestation for %g2."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                You have cleaned out _qgiver_'s house."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>  You hear scratching noises coming from the walls.",
        "<ce>  The creatures will most certainly react poorly",
        "<ce>  to your intrusion on their territory."
      ]
    }
  ]
};
