// Translated from vendor/dfu-quests/Quests/O0B2XY04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B2XY04",
  "title": "Valuable Pages",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B2XY04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Steal the rare book _book_ from _mansion_ in __mansion_",
        "done": {
          "item": "_book_"
        },
        "mark": "_mansion_"
      },
      {
        "id": "return",
        "text": "Bring _book_ back to _qgiver_ in ___qgiver_",
        "open": {
          "item": "_book_"
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_book_ has a new owner, and you have the standard guild fee.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_book_ never reached _qgiver_ in time.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "ThievesGuild"
  },
  "cast": {
    "_book_": {
      "item": "book3"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mansion_": {
      "place": "remote house1"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_F.00_": {
      "foe": "is Battle_mage"
    },
    "_F.01_": {
      "foe": "is Iron_atronach"
    },
    "_F.02_": {
      "foe": "is Daedra_seducer"
    },
    "_F.03_": {
      "foe": "is Werewolf"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _book_ at _mansion_ ",
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "pc at _mansion_ set _S.01_ "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "pick one of _guard1_ _guard2_ _guard3_ _guard4_ "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "toting _book_ and _qgiver_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_guard1_ task:",
      "do": [
        "create foe _F.00_ every 4 minutes 1 times with 10% success "
      ]
    },
    {
      "head": "_guard2_ task:",
      "do": [
        "create foe _F.01_ every 4 minutes 1 times with 10% success "
      ]
    },
    {
      "head": "_guard3_ task:",
      "do": [
        "create foe _F.02_ every 4 minutes 1 times with 10% success "
      ]
    },
    {
      "head": "_guard4_ task:",
      "do": [
        "create foe _F.03_ every 4 minutes 1 times with 10% success "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "clicked item _book_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _traveltime_ and _S.07_ ",
        "make _book_ permanent "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                     I have a job. Ordinary guild",
        "<ce>                   work. Worth _gold_ gold. Just the",
        "<ce>                    standard guild fee. Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        Too bad for you, %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                           Go to __mansion_.",
        "<ce>                            Find _mansion_.",
        "<ce>                    Inside is a rare book, entitled",
        "<ce>                         _book_. Bring it back",
        "<ce>                    to me within =traveltime_ days,",
        "<ce>                        and I'll pay you. Simple",
        "<ce>                              enough, eh?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        Ah. %oth. Here is your",
        "<ce>                      guild fee. Maybe some day we",
        "<ce>                        can work together again."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "A collector in __mansion_ just bought a rare copy of _book_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The security in _mansion_ wasn't great, so they moved the valuables out."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "That copy of _book_ that was stolen from _mansion_ was irreplaceable."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Oh, hello, %pcf. Good work on getting that book, if I didn't mention it before."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                    Don't fumble for excuses, %pcf.",
        "<ce>               I told you where to find the book and told",
        "<ce>                 you to hurry, but you didn't. Now it's",
        "<ce>                  too late, and I'm tired. Just, be a",
        "<ce>                    good %ra and sod off, will you?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A Thieves Guild member in",
        " ___qgiver_ offered me a job to",
        " steal a book, _book_",
        " from _mansion_ in",
        " __mansion_. I have",
        " =traveltime_ days to get it",
        " and return to _qgiver_."
      ]
    }
  ]
};
