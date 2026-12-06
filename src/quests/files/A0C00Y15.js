// Translated from vendor/dfu-quests/Quests/A0C00Y15.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C00Y15",
  "title": "The Courier",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C00Y15.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver _questgiver_'s package to _pickupregion_ in ___pickupregion_ in time",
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
        "text": "A thief on the road knows what you carry and demands it.",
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
        "text": "You fought off a thief on the road and still delivered the package.",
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
        "text": "_pickupregion_ has the package, and you have your pay.",
        "on": {
          "task": "_S.11_"
        },
        "pay": "standard"
      },
      {
        "id": "yielded",
        "text": "You handed _questgiver_'s package to a thief, and it never reached ___pickupregion_.",
        "on": {
          "task": "_yes_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The package never reached ___pickupregion_.",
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
      "item": "gold"
    },
    "_questgiver_": {
      "person": "face 137 group Questor"
    },
    "_pickupregion_": {
      "person": "face 232 group Local_3.0 remote"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 1 range 1 4"
    },
    "_thief_": {
      "foe": "is Burglar"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "pick one of _S.01_ _S.10_ ",
        "pick one of _S.14_ _S.15_ _S.15_ _S.15_ ",
        "create npc _pickupregion_ "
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
        "toting _jewelry_ and _pickupregion_ clicked ",
        "toting _mensclothing_ and _pickupregion_ clicked ",
        "toting _painting_ and _pickupregion_ clicked ",
        "toting _potion_ and _pickupregion_ clicked ",
        "toting _weapon_ and _pickupregion_ clicked ",
        "toting _book_ and _pickupregion_ clicked ",
        "toting _ingredient_ and _pickupregion_ clicked ",
        "toting _womensclothing_ and _pickupregion_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "clicked npc _pickupregion_ "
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
        "create foe _thief_ every 200 minutes 3 times with 10% success "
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
        "<ce>                      I have heard of you, %pcn.",
        "<ce>                         I am _questgiver_. May",
        "<ce>                  I beg a boon of you? Are you passing",
        "<ce>                      by ___pickupregion_ any time",
        "<ce>                    soon? If so, I need to deliver a",
        "<ce>                   package to someone there. I would",
        "<ce>                   gladly pay you _gold_ gold pieces.",
        "                                     <--->",
        "<ce>                     Your reputation precedes you,",
        "<ce>                        %pcn. I am in need of a",
        "<ce>                    courier. Would you by chance be",
        "<ce>                    heading toward ___pickupregion_",
        "<ce>                   anytime soon? Could I entrust you",
        "<ce>                    to drop off a package there for",
        "<ce>                    me? I would pay you _gold_ gold",
        "<ce>                        pieces for your trouble."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                               Too bad.",
        "                                     <--->",
        "<ce>                   I'll have to find someone willing",
        "<ce>                         to work for a living.",
        "                                     <--->",
        "<ce>                     You must be a different %pcn",
        "<ce>              than the one whom I've heard so much about."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       Great! Take this package",
        "<ce>                        to ___pickupregion_ and",
        "<ce>                        ask for _pickupregion_.",
        "<ce>                       %G will pay you. It needs",
        "<ce>                   to be there in =traveltime_ days.",
        "<ce>                          Here is the package.",
        "                                     <--->",
        "<ce>                What luck! My friend is _pickupregion_",
        "<ce>                     in ___pickupregion_. Just ask",
        "<ce>                  around, everyone knows %g2. %G will",
        "<ce>                    pay you right away. If you take",
        "<ce>                   longer than =traveltime_ days, you",
        "<ce>                      might as well throw it away.",
        "<ce>                              Here it is."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       I was hoping _questgiver_",
        "<ce>                would be able to get this to me in time.",
        "<ce>                      %G has been so busy lately.",
        "<ce>                 Here is the _gold_ you were promised."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                The orcs are stirring up trouble again."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>               They say the spirit of dead King Lysandus",
        "<ce>                      has been seen in Daggerfall."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                A sea storm wrecked a ship just off the",
        "<ce>                shores of Daggerfall. I hear it carried",
        "<ce>                     an emissary from the emperor."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>               My humble thanks for taking that package",
        "<ce>                          to ___pickupregion_."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  Scoundrel! What did you do with my",
        "<ce>                 package? Sell it? It never arrived at",
        "<ce>                     ___pickupregion_. Just leave."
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
        " a package to _pickupregion_",
        " of ___pickupregion_.",
        " I have to have it there within",
        " =traveltime_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                    This book has some sentimental",
        "<ce>                     value. _pickupregion_ has not",
        "<ce>                         seen a copy of _book_",
        "<ce>                               in years."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                       _pickupregion_ needs this",
        "<ce>                       _ingredient_ for a special",
        "<ce>                           brew %g is making."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                       This _jewelry_ is a gift",
        "<ce>                      to _pickupregion_ that will",
        "<ce>                     seal my arrangement with %g2."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                   This is a special _mensclothing_",
        "<ce>                        that my mother made for",
        "<ce>                  _pickupregion_ for the celebration."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                    _pickupregion_ commissioned this",
        "<ce>                          _painting_. It needs to be there",
        "<ce>                          for %g3 gathering tomorrow."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                       _pickupregion_ needs this",
        "<ce>                     _potion_ as soon as possible."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                        _pickupregion_ has been",
        "<ce>                       threatened. This _weapon_",
        "<ce>                     should put %g3 fears to rest."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>                  I bought this fine _womensclothing_",
        "<ce>                     for _pickupregion_'s wedding.",
        "<ce>                  It would be dreadfully embarrassing",
        "<ce>                     if it does not arrive in time."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                    What do you want? _questgiver_?",
        "<ce>                     Yes, %g promised to send me a",
        "<ce>                    package. If I don't get it soon,",
        "<ce>                          it will be too late."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                    I know you have a package from",
        "<ce>                         _questgiver_. Hand it",
        "<ce>                       over and nobody gets hurt."
      ]
    }
  ]
};
