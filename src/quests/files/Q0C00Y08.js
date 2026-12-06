// Translated from vendor/dfu-quests/Quests/Q0C00Y08.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "Q0C00Y08",
  "title": "A Rare Tome",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/Q0C00Y08.txt",
  "sheet": {
    "objectives": [
      {
        "id": "contact",
        "text": "Meet _contact_, a =contact_, at __contact_ in ___contact_ for the stolen book",
        "done": {
          "task": "_S.04_"
        },
        "mark": "_contact_"
      },
      {
        "id": "return",
        "text": "Bring _book_ to ==qgiver_ before the guards of ___contact_ catch you",
        "open": {
          "task": "_S.04_"
        },
        "done": {
          "task": "_qgclicked_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_book_ is on the coven's shelf, and the guards never found it.",
        "on": {
          "task": "_qgclicked_"
        },
        "pay": "standard"
      },
      {
        "id": "late",
        "text": "_book_ came too late. ==qgiver_ had no more use for it.",
        "on": {
          "task": "_S.01_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "_book_ never reached ==qgiver_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Witches"
  },
  "cast": {
    "_mitem_": {
      "item": "magic_item"
    },
    "_book_": {
      "item": "book2"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_daedra_": {
      "person": "face 1 factiontype Daedra remote"
    },
    "_contact_": {
      "person": "face 68 group Innkeeper male remote"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 1 2"
    },
    "_guard_": {
      "foe": "is Knight"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "hide npc _daedra_",
        "start timer _queston_ ",
        "log 1010 step 0 "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "when _queston_ and _S.05_ ",
        "say 1013 ",
        "make _book_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _queston_ and not _S.05_ ",
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "toting _book_ and _qgiver_ clicked ",
        "give pc _mitem_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _contact_ ",
        "get item _book_ ",
        "say 1011 ",
        "have _book_ set _S.05_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "create foe _guard_ every 20 minutes 20 times with 50% success msg 1012 ",
        "legal repute -30 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 Yes, as a matter of fact, thou could",
        "<ce>                       help us, %pcf. We are an",
        "<ce>                 isolated coven, viewed with fear and",
        "<ce>                  hostility in the outside world. If",
        "<ce>                  thou would procure for us a certain",
        "<ce>                    rare tome being held for us in",
        "<ce>                         ___contact_, we would",
        "<ce>                 be happy to give you, say, a special",
        "<ce>                  _mitem_ personally created for you."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   Well, then we shall wait for the",
        "<ce>                   next wandering traveler. Our need",
        "<ce>                        is not that desperate."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 Wouldst thou? The name of the tome is",
        "<ce>                           _book_ -- a very",
        "<ce>                 rare book indeed. Even if one were to",
        "<ce>                 find a copy, the price would be quite",
        "<ce>                 prohibitive. We are lucky, therefore,",
        "<ce>                   to have a friend in ___contact_,",
        "<ce>                      a =contact_ named _contact_",
        "<ce>                who has stolen a copy. If thou wouldst",
        "<ce>                        meet %g2 at __contact_,",
        "<ce>                  %g will give thee the book. We will",
        "<ce>                  expect thee back in =queston_ days.",
        "<ce>                    After that time, the book will",
        "<ce>                        be of no use to us. May",
        "<ce>                     ==daedra_ watch thy journey."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Ah, there it is. I hoped you had an",
        "<ce>                 opportunity to peruse the page, good",
        "<ce>                       %pcf. You are not likely",
        "<ce>                   to find its like again very soon.",
        "<ce>                      Well, here is your _mitem_."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_contact_ is under some suspicion. They say %g consorts with witches.",
        "<--->",
        "_contact_, some say, is a secret witch."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_contact_ was arrested and burned at the stake. Serves %g2 right.",
        "<--->",
        "Poor _contact_ never could keep %g3 mouth shut. Well, 'tis shut now."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "That _contact_ was arrested, but they didn't find _book_.",
        "<--->",
        "They caught _contact_, but %g wasn't apparently the =contact_ who stole _book_"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Oh, hello, %pcf. I was just reading _book_ -- the copy thou got for us."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                            _book_ is lost,",
        "<ce>                     probably forever. Now is not",
        "<ce>                     the time to speak. Go, leave",
        "<ce>                          ==qgiver_. Thou art",
        "<ce>                            not wanted now."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " ==qgiver_ have sent",
        " me to ___contact_",
        " to meet a =contact_",
        " named _contact_ at",
        " __contact_ about",
        " a very rare book. I am to return the",
        " book to ==qgiver_",
        " in =queston_ days or less."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                       Awright, %pcf, here's the",
        "<ce>                 book. Just watch yourself. The guards",
        "<ce>                        are combing ___contact_",
        "<ce>                            for that thing."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                             Stop! Thief!"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                         It suddenly occurs to",
        "<ce>                     you that the witches expected",
        "<ce>                     the book at this very moment."
      ]
    }
  ]
};
