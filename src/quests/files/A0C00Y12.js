// Translated from vendor/dfu-quests/Quests/A0C00Y12.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C00Y12",
  "title": "The First Printing",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C00Y12.txt",
  "sheet": {
    "objectives": [
      {
        "id": "ask",
        "text": "Ask around ___giver_ who took _giver_'s first printing of _book_",
        "done": {
          "task": "_S.05_"
        }
      },
      {
        "id": "thief",
        "text": "Track down _thief_ and take back _book_",
        "open": {
          "task": "_S.05_"
        },
        "done": {
          "any": [
            {
              "item": "_book_"
            },
            {
              "task": "_S.06_"
            }
          ]
        }
      },
      {
        "id": "return",
        "text": "Return _book_ to _giver_ in ___giver_",
        "open": {
          "item": "_book_"
        },
        "done": {
          "task": "_S.06_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_giver_ has the first printing back and tells everyone who found it.",
        "on": {
          "task": "_S.06_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_giver_ gave up and bought another copy.",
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
      "item": "book2 anyInfo 1014 used 1015"
    },
    "_gold_": {
      "item": "gold"
    },
    "_informant_": {
      "person": "face 241 group Cleric local"
    },
    "_giver_": {
      "person": "group Questor"
    },
    "_thief_": {
      "person": "face 97 faction The_Thieves_Guild local anyInfo 1027 rumors 1027"
    },
    "_inn_": {
      "place": "local tavern"
    },
    "_store_": {
      "place": "local generalstore"
    },
    "_house_": {
      "place": "local house2"
    },
    "_informant1_": {
      "place": "local tavern"
    },
    "_S.01_": {
      "clock": "10.00:00 0 flag 9 range 0 1"
    },
    "_thiefFoe_": {
      "foe": "is Thief"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for location _house_ person _informant_ ",
        "dialog link for location _inn_ ",
        "dialog link for location _store_ person _thief_ ",
        "start timer _S.01_ ",
        "log 1010 step 0 ",
        "place npc _informant_ at _informant1_ "
      ]
    },
    {
      "head": "variable _S.00_",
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
        "daily from 00:00 to 08:00 ",
        "pc at _house_ set _S.09_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "daily from 16:02 to 23:59 ",
        "pc at _inn_ set _S.10_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "daily from 08:01 to 16:01 ",
        "pc at _store_ set _S.11_"
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "clicked npc _informant_ say 1025 ",
        "add dialog for person _thief_ ",
        "log 1035 step 1 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "toting _book_ and _giver_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _S.07_",
      "do": []
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "injured _thiefFoe_ ",
        "give item _book_ to _thiefFoe_ ",
        "say 1030 "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "place foe _thiefFoe_ at _house_"
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "place foe _thiefFoe_ at _inn_ "
      ]
    },
    {
      "head": "_S.11_ task: ",
      "do": [
        "place foe _thiefFoe_ at _store_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                Pardon me. Have you ever read the book",
        "<ce>                    _book_? It is excellent, and I",
        "<ce>           have a first printing of it. Or, might I say, had",
        "<ce>          a first printing. Seems someone has taken it. I'll",
        "<ce>          gladly pay _gold_ gold pieces to the first one who",
        "<ce>            returns it to me. Do you think you can find it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>               Too bad. I really need to find that book."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>           Great! It is very important to me, being a first",
        "<ce>            printing and all. Unfortunately, I have no idea",
        "<ce>             who took it. You may try to ask around town."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>             Splendid! My copy of _book_! Well done, %pcn.",
        "<ce>                Here is the _gold_ gold I promised you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                _giver_ has been desperately trying to",
        "<ce>               find his smelly old book. Who would want",
        "<ce>                          to steal it anyway?"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                   I hear that _giver_ finally gave",
        "<ce>                   up and bought another copy of his",
        "<ce>             precious book. Did you know that %g actually",
        "<ce>                hired someone to find it? What a fool!"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                    You must be the %ra that found",
        "<ce>                 _giver_'s book for %g2. %G is telling",
        "<ce>                 everyone about it. You'd think it was",
        "<ce>                     the king that had been saved."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                     Anything for my friend %pcf.",
        "<ce>                  You recovered my precious book and",
        "<ce>                         I am quite grateful."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  Hmmph. I hired you to find my book.",
        "<ce>                   When you failed, I had to go out",
        "<ce>                    and buy another copy. I do not",
        "<ce>                        wish to speak with you."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _giver_ of ___giver_ has offered me _gold_",
        " gold to find %g3 book, _book_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                  You may want to try _informant_ in",
        "<ce>              _informant1_. %G seems to know everything",
        "<ce>                 that goes on around __informant1_.",
        "                                     <--->",
        "<ce>                   You should ask at the local inns.",
        "<ce>                       They are full of gossip.",
        "                                     <--->",
        "<ce>                            You should try",
        "<ce>               _informant1_. There's always talk there.",
        "                                     <--->",
        "<ce>                      It was stolen from _giver_.",
        "                                     <--->",
        "<ce>               _giver_ has been asking around about it.",
        "                                     <--->",
        "<ce>                  I really enjoyed it when I read it.",
        "                                     <--->",
        "<ce>                 You should probably visit a library."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>         This must be the book that was stolen from _giver_."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>                   Hello, %pcn. Word is that you've",
        "<ce>                 been asking about me. I should know.",
        "<ce>                   All of __informant1_'s news comes",
        "<ce>                          through these ears.",
        "<ce>              Enough about me. I did hear something about",
        "<ce>                _giver_'s misfortunes. You want to find",
        "<ce>                     _thief_. %G has been looking",
        "<ce>                    for a first printing of _book_",
        "<ce>                for some time. And %g is also the type",
        "<ce>                   who takes things without asking,",
        "<ce>                       if you know what I mean."
      ]
    },
    {
      "id": 1035,
      "lines": [
        "%qdt:",
        " _informant_ has given me valuable",
        " information about the missing",
        " _book_. %G seems to think that",
        " _thief_ might be mixed up in it",
        " somehow. Now if I could just find %g2..."
      ]
    },
    {
      "id": 1027,
      "lines": [
        "_thief_ lives at _house_ in __house_.",
        "<--->",
        "_thief_ lives in __house_.",
        "<--->",
        "_thief_ spends %g3 nights at _house_.",
        "<--->",
        "You should try to find _thief_ at %g3 home. %G lives in __house_.",
        "<--->",
        "_thief_ does a lot of trading at _store_.",
        "<--->",
        "You may want to start shopping at _store_. _thief_ does.",
        "<--->",
        "_store_ is a popular place to trade stolen goods, which _thief_ has a lot of.",
        "<--->",
        "_thief_ has been seen at _store_.",
        "<--->",
        "_inn_ is a hangout for many thieves.",
        "<--->",
        "_thief_ likes to drink at _inn_.",
        "<--->",
        "_thief_'s favorite tavern is _inn_.",
        "<--->",
        "_thief_'s favorite meals are served at _inn_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                You want the book? You're not so tough.",
        "<ce>                     Just try and take it from me!"
      ]
    }
  ]
};
