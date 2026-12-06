// Translated from vendor/dfu-quests/Quests/N0C00Y10.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0C00Y10",
  "title": "Missing Book",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0C00Y10.txt",
  "sheet": {
    "objectives": [
      {
        "id": "ask",
        "text": "Ask around ___giver_ after the stolen _book_. The taverns hear everything.",
        "done": {
          "any": [
            {
              "task": "_S.05_"
            },
            {
              "item": "_book_"
            }
          ]
        }
      },
      {
        "id": "thief",
        "text": "Find _thief_ and take back the _book_",
        "open": {
          "task": "_S.05_"
        },
        "done": {
          "item": "_book_"
        }
      },
      {
        "id": "return",
        "text": "Bring the _book_ back to _giver_",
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
        "text": "_book_ is back on the Guild's shelves, and _giver_ owes you a good word.",
        "on": {
          "task": "_S.06_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The Guild's rare edition of _book_ is lost for good.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MagesGuild"
  },
  "cast": {
    "_book_": {
      "item": "book1 anyInfo 1010 used 1011"
    },
    "_informant_": {
      "person": "face 245 group Group_6.0 male local"
    },
    "_giver_": {
      "person": "group Questor"
    },
    "_thief_": {
      "person": "face 99 group Chemist female local anyInfo 1027 rumors 1027"
    },
    "_inn_": {
      "place": "local tavern"
    },
    "_store_": {
      "place": "local weaponstore"
    },
    "_house_": {
      "place": "local house2"
    },
    "_informant1_": {
      "place": "local tavern"
    },
    "_S.00_": {
      "clock": "00:00 0 flag 9 range 0 0"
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
        "dialog link for person _thief_ ",
        "dialog link for location _house_ person _informant_ ",
        "start timer _S.01_ ",
        "log 1003 step 0 ",
        "give item _book_ to _thiefFoe_ ",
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
        "place foe _thiefFoe_ at _house_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "daily from 16:02 to 23:59 ",
        "place foe _thiefFoe_ at _inn_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "daily from 08:01 to 16:01 ",
        "place foe _thiefFoe_ at _store_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "clicked npc _informant_ say 1025 ",
        "add dialog for person _thief_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "toting _book_ and _giver_ clicked ",
        "give pc nothing ",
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
        "injured _thiefFoe_ saying 1040 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                     My name is _giver_. You want",
        "<ce>               work but you aren't a member of the Mages",
        "<ce>              guild? I'm sure you can understand that we",
        "<ce>              only provide quality work for our members.",
        "<ce>                However, I do have a little errand that",
        "<ce>                 needs to be done. One of our books is",
        "<ce>              missing. If you were to find and return it,",
        "<ce>               I would consider it a personal favor, one",
        "<ce>                that would reflect well on you with the",
        "<ce>                             entire guild."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Obviously you are not interested in",
        "<ce>               being on good terms with the Mages Guild."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>               We have no clues at the moment. The name",
        "<ce>                    of the book is _book_. You will",
        "<ce>                have to snoop around and ask people if",
        "<ce>               they have heard anything. Bring the book",
        "<ce>                      back to me if you find it."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "%qdt:",
        " I have agreed to find the book _book_",
        " for the Mages Guild of ___giver_.",
        " If I find it, I need to get it back to",
        " _giver_ and %g will put in a",
        " good word for me with the guild."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                              Ah, _book_.",
        "<ce>                           Well done, %pcf.",
        "<ce>                      The Guild is certainly more",
        "<ce>                       favorably inclined toward",
        "<ce>                                 you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The Mages Guild has a very rare edition of _book_. Or at least, they had one.",
        "<--->",
        "_book_ is a rare book, but the edition the Mages Guild had was even more rare."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "It's a great loss to the Mages Guild -- that special edition of _book_.",
        "<--->",
        "The Mages Guild library isn't what it used to be, now that _book_ is gone."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The Mages Guild's library is enriched now that _book_ is back on the shelves."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Did you happen to read _book_ when you had it? It's quite fascinating."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                      I gave you a chance, %pcf.",
        "<ce>                  Remember? If you had found _book_,",
        "<ce>                    I'd be happy to talk to you. As",
        "<ce>                      it is now, well, you can go",
        "<ce>                               away now."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                          You may want to try",
        "<ce>                     _informant_ in _informant1_.",
        "<ce>                           %G seems to know",
        "<ce>                        everything that goes on",
        "<ce>                         around __informant1_.",
        "                                     <--->",
        "<ce>                         You should ask at the",
        "<ce>                       local inns. They are full",
        "<ce>                              of gossip.",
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
      "id": 1011,
      "lines": [
        "<ce>        This must be the book, which was stolen from __giver_."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>                   Hello, %pcn. Word is that you've",
        "<ce>                 been asking about me. I should know,",
        "<ce>                   all of __informant1_'s news comes",
        "<ce>                          through these ears.",
        "<ce>              Enough about me. I did hear something about",
        "<ce>                _giver_'s misfortunes. You want to find",
        "<ce>                     _thief_, %g has been looking",
        "<ce>                    for a first printing of _book_",
        "<ce>                for some time. And %g is also the type",
        "<ce>                   who takes things without asking,",
        "<ce>                       if you know what I mean."
      ]
    },
    {
      "id": 1027,
      "lines": [
        "_thief_ lives at _house_ in __house_.",
        "<--->",
        "_thief_ does live in _house_.",
        "<--->",
        "_thief_ spends %g3 nights at _house_.",
        "<--->",
        "You should try to find _thief_ at home, %g does live in _house_.",
        "<--->",
        "_thief_ does a lot of trading at _store_.",
        "<--->",
        "You may want to start shopping at _store_, _thief_ does.",
        "<--->",
        "_store_ is a popular place to trade stolen goods, which _thief_ has a lot of.",
        "<--->",
        "_thief_ has been seen at _store_.",
        "<--->",
        "_inn_ is a hang out for many thieves.",
        "<--->",
        "_thief_ likes to drink at _inn_.",
        "<--->",
        "_thief_'s favorite tavern is _inn_.",
        "<--->",
        "_thief_'s favorite meals are served at _inn_."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                I hear you've been looking for _thief_.",
        "<ce>             Well, you've found %g2.  Now get lost before",
        "<ce>                 you make me really want to hurt you."
      ]
    }
  ]
};
