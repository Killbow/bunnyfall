// Translated from vendor/dfu-quests/Quests/C0B10Y06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0B10Y06",
  "title": "The Expiatory Sacrifice",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0B10Y06.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Find untainted _ingredient_ in ___dungeon_",
        "done": {
          "task": "_S.02_"
        },
        "mark": "_dungeon_"
      },
      {
        "id": "bring",
        "text": "Bring the _ingredient_ to _qgiver_ at __qgiver_ for the rite",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The rite of atonement can be held, and the angered god pacified.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The rite of atonement was never held.",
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
    "_ingredient_": {
      "item": "organs"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _ingredient_ at _dungeon_ ",
        "start timer _traveltime_ ",
        "reveal _dungeon_ ",
        "log 1010 step 0 "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "toting _ingredient_ and _qgiver_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked item _ingredient_",
        "say 1011 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                They tell me that you are quite loyal to",
        "<ce>                the temple. I need you to perform a vital",
        "<ce>                   task for us. %god has become angry",
        "<ce>                 with us. You need not concern yourself",
        "<ce>                  with why. Our only hope is to hold a",
        "<ce>                rite of atonement. We need _ingredient_",
        "<ce>                  for the ceremony. My sources tell me",
        "<ce>                 that some can be found in ___dungeon_.",
        "<ce>                        Will you bring it to us?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      Your loyalty to the temple",
        "<ce>                        is not what I thought it",
        "<ce>                               was, %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       The ceremony must be held",
        "<ce>                     within =traveltime_ days. The",
        "<ce>                         temple will reward you",
        "<ce>                       with _gold_ gold for this.",
        "<ce>                      Only untainted _ingredient_",
        "<ce>                        will do. %god's blessing",
        "<ce>                        is upon you so that you",
        "<ce>                         will know it when you",
        "<ce>                                find it."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                      You have it? _ingredient_!",
        "<ce>                         %god will be pacified.",
        "<ce>                      You have done well. Here is",
        "<ce>                              your reward."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Things have been rather ... tense around __qgiver_ lately.",
        "<--->",
        "There was supposedly an unauthorized orgy in __qgiver_.",
        "<--->",
        "Someone spoke %god's name backwards in a ceremony at __qgiver_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "__qgiver_ is still out of favor with their god."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "__qgiver_ is back in favor with their god."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "You have pacified %god, %pct. Of course, how can I help you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "While %god hates __qgiver_, I shall hate thee, %pct."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of __qgiver_,",
        " in ___qgiver_, told me that %g3 god was",
        " angered. %G needs untainted",
        " _ingredient_ from ___dungeon_",
        " for a rite of atonement. It",
        " must be in _qgiver_'s",
        " hands at __qgiver_",
        " within =traveltime_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                      This is it! I can feel the",
        "<ce>                      purity of the _ingredient_.",
        "<ce>                         Now to get it back to",
        "<ce>                               _qgiver_."
      ]
    }
  ]
};
