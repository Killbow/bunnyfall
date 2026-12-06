// Translated from vendor/dfu-quests/Quests/A0C01Y01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C01Y01",
  "title": "The Bodyguard",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C01Y01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "guard",
        "text": "Be at _qgiverhome_ between nine and midnight, when the assassins come",
        "done": {
          "any": [
            {
              "task": "_spawnenemy_"
            },
            {
              "task": "_slain_"
            }
          ]
        },
        "mark": "_qgiverhome_"
      },
      {
        "id": "slay",
        "text": "Kill both assassins",
        "open": {
          "task": "_spawnenemy_"
        },
        "done": {
          "task": "_slain_"
        },
        "mark": "_qgiverhome_"
      },
      {
        "id": "report",
        "text": "Speak to _qgiver_",
        "open": {
          "task": "_slain_"
        },
        "done": {
          "any": [
            {
              "task": "_questdone_"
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
        "id": "payment",
        "text": "_qgiver_ will need every coin if they come again for the land.",
        "choices": [
          {
            "id": "keep",
            "text": "Take the gold we agreed",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Keep it, and spend it on holding on to your land",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "paid",
        "text": "The assassins are dead, _qgiver_ is safe, and you were paid as agreed.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "waived",
        "text": "The assassins are dead, and _qgiver_ kept the gold to hold on to the land.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser"
      },
      {
        "id": "failed",
        "text": "The assassins found _qgiver_ without you.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Commoners"
  },
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "face 1 group Questor"
    },
    "_qgiverhome_": {
      "place": "local house2"
    },
    "_timer_": {
      "clock": "1.03:00"
    },
    "_villains_": {
      "foe": "is 2 Assassin"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _timer_ ",
        "log 1010 step 0 ",
        "pc at _qgiverhome_ set _inside_"
      ]
    },
    {
      "head": "_timer_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_nighttime_ task:",
      "do": [
        "daily from 21:00 to 23:59",
        "place npc _qgiver_ at _qgiverhome_ "
      ]
    },
    {
      "head": "_slain_ task:",
      "do": [
        "killed 2 _villains_ "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "when _clickqgiver_ and _slain_ ",
        "give pc _gold_ "
      ]
    },
    {
      "head": "_clickqgiver_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_inside_ task:",
      "do": [
        "say 1013"
      ]
    },
    {
      "head": "_inj_ task:",
      "do": [
        "injured _villains_ saying 1011 "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when not _slain_ and _clickqgiver_ ",
        "clear _clickqgiver_ _clearclick_ "
      ]
    },
    {
      "head": "_spawnenemy_ task:",
      "do": [
        "when _inside_ and _nighttime_",
        "create foe _villains_ every 10 minutes 1 times with 100% success "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                    %pcn, I fear for my very life.",
        "<ce>                    Will you protect me? _villains_s",
        "<ce>              have threatened to kill me tonight because I",
        "<ce>                have refused to sell my land. I can pay",
        "<ce>                            you _gold_ gold.",
        "                                     <--->",
        "<ce>               You find me in desperate straits, my dear",
        "<ce>                  %ra. I have received word from some",
        "<ce>                 %cn thugs that they intend to ransack",
        "<ce>                my house tonight. I don't suppose you'd",
        "<ce>                  be available to do a little creative",
        "<ce>                 facial rearrangement on these fellows?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    Fear not for my safety, %pcn. I",
        "<ce>                shall find another protector... somehow."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>             Thank you and bless you! They will strike at",
        "<ce>                 _qgiverhome_ in the three hours before",
        "<ce>              midnight. Be there and wait with me for that",
        "<ce>               time. Once they have been defeated, I will",
        "<ce>                          be safe once again."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                 You have saved my life, %pcf. I will",
        "<ce>                 gladly pay you our agreed upon amount."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                    _qgiver_ is in trouble with the",
        "<ce>                Thieves Guild. I hear they are going to",
        "<ce>                             rough %g2 up."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                    I saw _qgiver_ recently. %G was",
        "<ce>                        beaten up by some thugs."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                        Aren't you the %ra that",
        "<ce>                  chased off those thugs that tried to",
        "<ce>                           beat up _qgiver_?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                 I still remember what you did for me,",
        "<ce>                     %pcf. Chasing off those thugs",
        "<ce>                        leaves me in your debt."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                I still have the scars from when those",
        "<ce>                 thugs found me. I hired you to protect",
        "<ce>                 me and you blew it. Get away from me."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "On %qdt,",
        " _qgiver_ of ___qgiver_ asked",
        " me to protect %g2. _villains_s have",
        " threatened to assault %g2 between",
        " 9 and midnight at _qgiverhome_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>               This is not your problem, stranger. Leave",
        "<ce>                   _qgiver_ to us or we will cut you",
        "<ce>                         down where you stand!"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                  This must be the place. It fits the",
        "<ce>                     description _qgiver_ gave you."
      ]
    }
  ]
};
