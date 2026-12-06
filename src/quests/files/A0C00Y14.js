// Translated from vendor/dfu-quests/Quests/A0C00Y14.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C00Y14",
  "title": "The Delivery Boy",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C00Y14.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver _questgiver_'s package to _pickuplocal_ in ___pickuplocal_ by this time tomorrow",
        "done": {
          "task": "_S.11_"
        },
        "fail": {
          "task": "_yes_"
        }
      },
      {
        "id": "recover",
        "text": "Take the package back from the thief",
        "optional": true,
        "open": {
          "task": "_yes_"
        },
        "done": {
          "all": [
            {
              "task": "_S.11_"
            },
            {
              "task": "_yes_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "thief",
        "text": "A thief who overheard _questgiver_ demands the package.",
        "choices": [
          {
            "id": "fight",
            "text": "Keep the package and fight",
            "sets": "_no_"
          },
          {
            "id": "yield",
            "text": "Hand it over",
            "sets": "_yes_"
          }
        ]
      }
    ],
    "success": "delivered",
    "outcomes": [
      {
        "id": "defended",
        "text": "You fought off a thief and still delivered the package on time.",
        "on": {
          "all": [
            {
              "task": "_S.11_"
            },
            {
              "task": "_no_"
            }
          ]
        },
        "pay": "greater"
      },
      {
        "id": "recovered",
        "text": "You gave the package up to a thief, took it back, and delivered it after all.",
        "on": {
          "all": [
            {
              "task": "_S.11_"
            },
            {
              "task": "_yes_"
            }
          ]
        },
        "pay": "standard"
      },
      {
        "id": "delivered",
        "text": "_pickuplocal_ has the package, and you have your pay.",
        "on": {
          "task": "_S.11_"
        },
        "pay": "standard"
      },
      {
        "id": "yielded",
        "text": "You handed _questgiver_'s package to a thief, and _pickuplocal_ never got it.",
        "on": {
          "task": "_yes_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The package never reached _pickuplocal_.",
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
      "item": "book0"
    },
    "_womensclothing_": {
      "item": "womens_clothing"
    },
    "_potion_": {
      "item": "misc"
    },
    "_mensclothing_": {
      "item": "mens_clothing"
    },
    "_painting_": {
      "item": "portrait"
    },
    "_weapon_": {
      "item": "weapon"
    },
    "_ingredient_": {
      "item": "large_plant"
    },
    "_jewelry_": {
      "item": "trinket"
    },
    "_gold_": {
      "item": "gold range 30 to 75"
    },
    "_questgiver_": {
      "person": "face 137 group Questor"
    },
    "_pickuplocal_": {
      "person": "face 232 group Local_3.0 local"
    },
    "_oneday_": {
      "clock": "1.00:00"
    },
    "_thief_": {
      "foe": "is Burglar"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _oneday_ ",
        "log 1010 step 0 ",
        "pick one of _S.01_ _S.10_ ",
        "pick one of _S.14_ _S.15_ _S.15_ _S.15_ ",
        "create npc _pickuplocal_ "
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
        "pick one of _S.02_ _snitch0_ _S.04_ _S.05_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "get item _book_ saying 1011 "
      ]
    },
    {
      "head": "_snitch0_ task:",
      "do": [
        "get item _ingredient_ saying 1012 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "get item _jewelry_ saying 1013 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "get item _mensclothing_ saying 1014 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "get item _painting_ saying 1015 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "get item _potion_ saying 1016 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "get item _weapon_ saying 1017 "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "get item _womensclothing_ saying 1018 "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "pick one of _S.06_ _S.07_ _S.08_ _S.09_ "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "toting _jewelry_ and _pickuplocal_ clicked ",
        "toting _mensclothing_ and _pickuplocal_ clicked ",
        "toting _painting_ and _pickuplocal_ clicked ",
        "toting _potion_ and _pickuplocal_ clicked ",
        "toting _weapon_ and _pickuplocal_ clicked ",
        "toting _book_ and _pickuplocal_ clicked ",
        "toting _ingredient_ and _pickuplocal_ clicked ",
        "toting _womensclothing_ and _pickuplocal_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "clicked npc _pickuplocal_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "when _S.12_ and not _S.11_ ",
        "say 1019 ",
        "clear _S.12_ _S.13_ "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "create foe _thief_ every 20 minutes 3 times with 25% success "
      ]
    },
    {
      "head": "variable _S.15_",
      "do": []
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "injured _thief_ ",
        "prompt 1020 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "restrain foe _thief_ "
      ]
    },
    {
      "head": "variable _no_",
      "do": []
    },
    {
      "head": "_yes1_ task:",
      "do": [
        "when _yes_ and _S.02_ ",
        "take _book_ from pc",
        "give item _book_ to _thief_ "
      ]
    },
    {
      "head": "_yes2_ task:",
      "do": [
        "when _yes_ and _snitch0_ ",
        "take _ingredient_ from pc",
        "give item _ingredient_ to _thief_ "
      ]
    },
    {
      "head": "_yes3_ task:",
      "do": [
        "when _yes_ and _S.04_ ",
        "take _jewelry_ from pc",
        "give item _jewelry_ to _thief_ "
      ]
    },
    {
      "head": "_yes4_ task:",
      "do": [
        "when _yes_ and _S.05_ ",
        "take _mensclothing_ from pc",
        "give item _mensclothing_ to _thief_ "
      ]
    },
    {
      "head": "_ring_ task:",
      "do": [
        "when _yes_ and _S.06_ ",
        "take _painting_ from pc",
        "give item _painting_ to _thief_ "
      ]
    },
    {
      "head": "_yes6_ task:",
      "do": [
        "when _yes_ and _S.07_",
        "take _potion_ from pc ",
        "give item _potion_ to _thief_ "
      ]
    },
    {
      "head": "_note_ task:",
      "do": [
        "when _yes_ and _S.08_ ",
        "take _weapon_ from pc",
        "give item _weapon_ to _thief_ "
      ]
    },
    {
      "head": "_poet_ task:",
      "do": [
        "when _yes_ and _S.09_ ",
        "take _womensclothing_ from pc",
        "give item _womensclothing_ to _thief_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       My name is _questgiver_.",
        "<ce>                      I have a simple task. If you",
        "<ce>                    could see your way to delivering",
        "<ce>                      an item to a friend of mine,",
        "<ce>                    I would be grateful to the tune",
        "<ce>                     of _gold_ gold pieces. What do",
        "<ce>                             you say, %pcf?",
        "                                     <--->",
        "<ce>                         Hi, I'm _questgiver_.",
        "<ce>                     I need someone to drop off an",
        "<ce>                     item for me. It's just a short",
        "<ce>                     trip across town, but I'm too",
        "<ce>                  busy right now. There's _gold_ gold",
        "<ce>                             in it for ya."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                               Too bad.",
        "                                     <--->",
        "<ce>                     You don't have to get uppity",
        "<ce>                               about it!",
        "                                     <--->",
        "<ce>                   I'll have to find someone willing",
        "<ce>                         to work for a living."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   Great! Here is the package. Take",
        "<ce>                      it to _pickuplocal_ here in",
        "<ce>                    town. %G will pay you. It needs",
        "<ce>                   to be there by this time tomorrow.",
        "                                     <--->",
        "<ce>                   At last, someone willing to work",
        "<ce>                    for a living. Just take this to",
        "<ce>                      _pickuplocal_ here in town.",
        "<ce>                    %G'll give you the _gold_ gold.",
        "<ce>                       Get it to %g2 by this time",
        "<ce>                               tomorrow."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       I was hoping _questgiver_",
        "<ce>                would be able to get this to me in time.",
        "<ce>                      %G has been so busy lately.",
        "<ce>                  Here is the _gold_ %g promised you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                   The weather generally stinks this",
        "<ce>                             time of year."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                 I hear the queen is having an affair!"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                     Are all %ra people this nosy?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                 Thank you for delivering that package",
        "<ce>                              for me, %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                    Thief! You took my package and",
        "<ce>                      _pickuplocal_ never got it.",
        "<ce>                        I would never help you."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _questgiver_ of",
        " ___questgiver_ has charged",
        " me with the task of delivering",
        " a package to _pickuplocal_,",
        " also of ___pickuplocal_.",
        " I have to have it there by this",
        " time tomorrow."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                    This book has some sentimental",
        "<ce>                      value. _pickuplocal_ has not",
        "<ce>                         seen a copy of _book_",
        "<ce>                               in years."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                       _pickuplocal_ needs this",
        "<ce>                       _ingredient_ for a special",
        "<ce>                           brew %g is making."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                       This _jewelry_ is a gift",
        "<ce>                       to _pickuplocal_ that will",
        "<ce>                     seal my arrangement with %g2."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                   This is a special _mensclothing_",
        "<ce>                        that my mother made for",
        "<ce>                   _pickuplocal_ for the celebration."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                    _pickuplocal_ commissioned this",
        "<ce>                          _painting_. It needs to be there",
        "<ce>                          for %g3 gathering tomorrow."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                       _pickuplocal_ needs this",
        "<ce>                     _potion_ as soon as possible."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                        _pickuplocal_ has been",
        "<ce>                       threatened. This _weapon_",
        "<ce>                     should put %g3 fears to rest."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>                  I bought this fine _womensclothing_",
        "<ce>                      for _pickuplocal_'s wedding.",
        "<ce>                  It would be dreadfully embarrassing",
        "<ce>                     if it does not arrive in time."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                    What do you want? _questgiver_?",
        "<ce>                    Yes, %g promised to send over a",
        "<ce>                     package sometime today. If you",
        "<ce>                     go find %g2, %g might even pay",
        "<ce>                      you to bring it over to me."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                       I overheard _questgiver_",
        "<ce>                       saying %g would pay you to",
        "<ce>                     deliver the package. Just give",
        "<ce>                     it to me and I won't hurt you."
      ]
    }
  ]
};
