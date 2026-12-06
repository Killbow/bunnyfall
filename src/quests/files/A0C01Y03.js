// Translated from vendor/dfu-quests/Quests/A0C01Y03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C01Y03",
  "title": "The Riddle",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C01Y03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "spouse",
        "text": "Take the flowers to _spouse_ in ___spouse_ and ask after _hermit_",
        "done": {
          "task": "_S.02_"
        }
      },
      {
        "id": "teacher",
        "text": "Take _spouse_'s book to _teacher_ in __school_",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "task": "_S.03_"
        },
        "mark": "_school_"
      },
      {
        "id": "hermit",
        "text": "Find _hermit_ in ___dungeon_ and show them the riddle",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_S.04_"
        },
        "mark": "_dungeon_"
      },
      {
        "id": "answer",
        "text": "Bring _hermit_'s answer to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.04_"
        },
        "done": {
          "any": [
            {
              "task": "_S.05_"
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
        "text": "_qgiver_ has the answer, and a wedding to pay for.",
        "choices": [
          {
            "id": "keep",
            "text": "Take the gold, as promised",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Keep it as a wedding gift for the couple",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "paid",
        "text": "_qgiver_ knows the answer is kindness, and _spouse_ will marry them.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "gift",
        "text": "_qgiver_ learned kindness twice over: from the riddle, and from you.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser"
      },
      {
        "id": "failed",
        "text": "Three months passed, and _spouse_ married another.",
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
    "_book_": {
      "item": "book"
    },
    "_letter_": {
      "item": "letter used 1014"
    },
    "_flowers_": {
      "item": "yellow_flowers"
    },
    "_answer_": {
      "item": "letter used 1017"
    },
    "_gold_": {
      "item": "gold"
    },
    "_hermit_": {
      "person": "face 1 group Group_7.2 remote"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_spouse_": {
      "person": "group Group_7.1 remote"
    },
    "_teacher_": {
      "person": "face 1 faction The_Academics remote"
    },
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_school_": {
      "place": "remote library"
    },
    "_S.01_": {
      "clock": "90.00:00"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for location _school_ person _teacher_ ",
        "dialog link for location _dungeon_ person _hermit_ ",
        "start timer _S.01_ ",
        "log 1010 step 0 ",
        "get item _flowers_ ",
        "get item _letter_ ",
        "create npc _spouse_ ",
        "place npc _hermit_ at _dungeon_ ",
        "place npc _teacher_ at _school_ "
      ]
    },
    {
      "head": "variable _questdone_",
      "do": []
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "toting _flowers_ and _spouse_ clicked saying 1011 ",
        "add dialog for location _school_ person _teacher_ ",
        "log 1015 step 1 ",
        "get item _book_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "toting _book_ and _teacher_ clicked saying 1012 ",
        "add dialog for person _hermit_ ",
        "reveal _dungeon_ ",
        "log 1016 step 2 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "toting _letter_ and _hermit_ clicked saying 1013 ",
        "get item _answer_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "toting _answer_ and _qgiver_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       I am _qgiver_, and I need",
        "<ce>                the services of a hunter of men. I am in",
        "<ce>                      love with _spouse_. Alas, %g",
        "<ce>             refuses to marry unless I prove my worthiness",
        "<ce>                    by answering a riddle %g3 mentor",
        "<ce>                 _hermit_ left behind when %g vanished.",
        "<ce>               I need you to find %g2 and find the answer",
        "<ce>               to %g3 riddle. I will pay you _gold_ gold",
        "<ce>                         pieces if you succeed."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>              I will continue my search for an adventurer",
        "<ce>               willing to take up my charge. If you meet",
        "<ce>                anyone who would be interested in such a",
        "<ce>                    quest, direct them to _qgiver_."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                The only person who might help you find",
        "<ce>                         _hermit_ is _spouse_.",
        "<ce>                     %G can be found in ___spouse_.",
        "<ce>              Take these flowers. They are %g3 favorites.",
        "<ce>                 They may gain you some favor with %g2.",
        "<ce>                    Here is a letter with _hermit_'s",
        "<ce>               riddle inscribed upon it. If you have not",
        "<ce>                returned in three months, I will assume",
        "<ce>                         that you have failed."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  _qgiver_ rips open the letter from",
        "<ce>                  _hermit_. \"Kindness! Of course. Now",
        "<ce>                  I understand why _spouse_ sent me on",
        "<ce>               this quest. It is not enough to love %g2,",
        "<ce>                I have to show %g2 kindness as well. You",
        "<ce>                   have been most helpful, %pcf. Here",
        "<ce>                      is the gold I promised you.\""
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                    _qgiver_ is smitten with love.",
        "<ce>                   %G has been trying to get _spouse_",
        "<ce>                to accept a marriage proposal for ages."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                     I hear that _spouse_ over in",
        "<ce>                      ___spouse_ married. _qgiver_",
        "<ce>                 will be heartbroken when %g finds out."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                        Good news! _spouse_ and",
        "<ce>                    _qgiver_ were married recently."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                  Anything for the %ra that found the",
        "<ce>                     answer to my riddle. _spouse_",
        "<ce>                      and I are married, you know."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>              You are the %ra that was unable to find the",
        "<ce>              answer to the hermit's riddle. I have no use",
        "<ce>                           for failed heroes."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of ___qgiver_",
        " asked me to find _hermit_.",
        " Supposedly, _hermit_ has the",
        " answer to a riddle. The only clue",
        " I have is that %g once worked with",
        " _spouse_ in ___spouse_.",
        " I have three months to report my success."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>               The _flowers_ were not really necessary.",
        "<ce>                    _hermit_ left to study under the",
        "<ce>                      famous teacher _teacher_ in",
        "<ce>                    __school_. If you give %g2 this",
        "<ce>                 book, %g may look upon you favorably."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                    _hermit_ asked me not to reveal",
        "<ce>                 %g3 whereabouts to strangers. However,",
        "<ce>                      since you bring _book_ from",
        "<ce>                   _spouse_, you are clearly not just",
        "<ce>                    some stranger. _hermit_ secluded",
        "<ce>                  %g2self in a dungeon to study arcane",
        "<ce>                  lore. I have marked its location on",
        "<ce>                       your map. Good luck, %pcn."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                  I hate being bothered! If the only",
        "<ce>                  way to get you to leave me alone is",
        "<ce>                 to give you the answer to that stupid",
        "<ce>                  riddle, then here, take it. Now get",
        "<ce>                   out of here before I summon a fire",
        "<ce>                      daedra to show you the way."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Speak not of love or hate, but tell",
        " me this: what gift can you give to",
        " me that I can never buy for myself?"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "On %qdt, I spoke with",
        " _spouse_. %G told me that",
        " _hermit_ left to",
        " study under _teacher_",
        " in __school_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "On %qdt, I met with",
        " _hermit_'s teacher,",
        " _teacher_ of",
        " __school_. %G said that",
        " _hermit_ had secluded %g2self in",
        " ___dungeon_."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "Speak not of love or hate, but tell",
        " me this: what gift can you give to",
        " me that I can never buy for myself?",
        " ",
        " 'It's KINDNESS, stupid!'"
      ]
    }
  ]
};
