// Translated from vendor/dfu-quests/Quests/K0C00Y08.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "K0C00Y08",
  "title": "A Rare Book",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/K0C00Y08.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Find _book_ in ___mondung_",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Bring _book_ to _qgiver_ in __qgiver_ within =queston_ days",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_S.02_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_qgiver_ has _book_, and the rest of your fee is paid.",
        "on": {
          "task": "_S.02_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The days ran out before _book_ reached _qgiver_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Merchants"
  },
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_upfront_": {
      "item": "gold range 5 to 50"
    },
    "_book_": {
      "item": "book2"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _book_ at _mondung_ ",
        "start timer _queston_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "get item _upfront_ ",
        "make _upfront_ permanent "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "have _book_ set _S.03_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked item _book_ ",
        "say 1011 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "toting _book_ and _qgiver_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "say 1012 ",
        "make _book_ permanent "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                        You've heard of _book_?",
        "<ce>               It is a very rare tome, almost never seen,",
        "<ce>               but I have located a copy buried away in a",
        "<ce>                      dungeon here in %reg. I will",
        "<ce>           give you _upfront_ gold pieces now and _gold_ gold",
        "<ce>                     once the book is in my hands.",
        "<ce>                                Agreed?",
        "                                     <--->",
        "<ce>               I am looking for a very special book, one",
        "<ce>            that is not available in any store, at least not",
        "<ce>           for any price less than astronomical. Recently, I",
        "<ce>           have heard that a copy of it has surfaced not too",
        "<ce>            far from here, in a dungeon. If you will accept",
        "<ce>             this quest to find this tome, I will give you",
        "<ce>           _upfront_ gold pieces now and another _gold_ gold",
        "<ce>                   pieces when you return. Do we have",
        "<ce>                           a deal then, %pcf?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      Very well. I'll look for a",
        "<ce>                       different mercenary then."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>             Good. I'll give you =queston_ days to get the",
        "<ce>                      book out of ___mondung_ and",
        "<ce>            return. After that time, the _gold_ gold pieces",
        "<ce>                will be forfeit. The name of the book is",
        "<ce>                           _book_. Good luck,",
        "<ce>                                 %pcf."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Ah, marvelous. Here's the _gold_",
        "<ce>                 gold pieces I promised. Thank you very",
        "<ce>                              much, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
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
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_qgiver_ is happy as a harpy about %g3 new acquisition."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "What can I do for you, o %ra who brought me _book_?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                        As _book_ is lost once",
        "<ce>                      again, I find it in dubious",
        "<ce>                      taste that you are bothering",
        "<ce>                          me. Go get stuffed."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " __qgiver_, ___qgiver_ has",
        " sent me to ___mondung_ in",
        " search of _book_,",
        " a very rare book. I will be given _gold_",
        " gold pieces if I return in =queston_ days or less."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                             You picked up",
        "<ce>                                _book_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                           _qgiver_ will be",
        "<ce>                   angry. This is past the time when",
        "<ce>                    you were to bring %g2 the book."
      ]
    }
  ]
};
