// Translated from vendor/dfu-quests/Quests/C0B3XY09.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0B3XY09",
  "title": "The Great Evil",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0B3XY09.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Find the evil _evilfocus_ in ___dungeon_",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_dungeon_"
      },
      {
        "id": "destroy",
        "text": "Destroy the Daedra seducer the _evilfocus_ became",
        "open": {
          "task": "_no_"
        },
        "done": {
          "task": "_S.04_"
        },
        "mark": "_dungeon_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.04_"
        },
        "done": {
          "task": "_success_"
        }
      }
    ],
    "branches": [
      {
        "id": "bargain",
        "text": "The _evilfocus_ became a Daedra seducer, who offered you a magic _magicitem_ to tell the temple you never found it.",
        "choices": [
          {
            "id": "refuse",
            "text": "Refuse her and fight",
            "sets": "_no_"
          },
          {
            "id": "accept",
            "text": "Take the _magicitem_ and lie to the temple",
            "sets": "_yes_"
          }
        ]
      }
    ],
    "success": "destroyed",
    "outcomes": [
      {
        "id": "destroyed",
        "text": "The evil in ___dungeon_ is destroyed, and every temple has heard who resisted it.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard",
        "standing": {
          "Generic_Temple": 2
        }
      },
      {
        "id": "bribed",
        "text": "You took the seducer's _magicitem_ and left the evil to thrive in ___dungeon_.",
        "on": {
          "task": "_yes_"
        },
        "pay": "betrayal",
        "standing": {
          "Generic_Temple": -3
        }
      },
      {
        "id": "failed",
        "text": "The evil in ___dungeon_ was never destroyed.",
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
    "_evilfocus_": {
      "item": "religious"
    },
    "_gold_": {
      "item": "gold"
    },
    "_magicitem_": {
      "item": "magic_item"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_guardian_": {
      "foe": "is Daedra_seducer"
    },
    "_spiders_": {
      "foe": "is 6 Spider"
    },
    "_F.02_": {
      "foe": "is Gargoyle"
    },
    "_F.03_": {
      "foe": "is Harpy"
    },
    "_lesserdaedra_": {
      "foe": "is Daedroth"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _evilfocus_ at _dungeon_ ",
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
      "head": "_S.01_ task:",
      "do": [
        "clicked item _evilfocus_ ",
        "place foe _guardian_ at _dungeon_ ",
        "prompt 1011 yes _yes_ no _no_ ",
        "take _evilfocus_ from pc"
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "remove foe _guardian_",
        "get item _magicitem_ ",
        "make _magicitem_ permanent ",
        "change repute with _qgiver_ by -10 ",
        "say 1014",
        "end quest "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "create foe _F.02_ every 5 minutes 1 times with 100% success ",
        "create foe _spiders_ every 9 minutes 1 times with 100% success ",
        "create foe _lesserdaedra_ every 7 minutes 1 times with 100% success ",
        "create foe _F.03_ every 3 minutes 1 times with 100% success ",
        "say 1012 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "killed 1 _guardian_ ",
        "say 1013"
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _questdone_ and _S.04_",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _questdone_ and not _S.04_ ",
        "clear _questdone_ _clearclick_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                           %pcn, my name is",
        "<ce>                          _qgiver_. %god has",
        "<ce>                        prophesied a great evil",
        "<ce>                        growing in the heart of",
        "<ce>                         a nearby dungeon. We",
        "<ce>                        need you to go destroy",
        "<ce>                         this thing. Will you",
        "<ce>                                do it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                       I have no time to spare.",
        "<ce>                        I must find someone to",
        "<ce>                          take up this quest."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      There is no time to waste.",
        "<ce>                      Travel to the ___dungeon_.",
        "<ce>                        There you will find the",
        "<ce>                        _evilfocus_. Destroy it",
        "<ce>                   within =traveltime_ days and all",
        "<ce>                         will be well again. A",
        "<ce>                        sign will appear in the",
        "<ce>                       temple when this is done.",
        "<ce>                        Return to me and I will",
        "<ce>                             pay you well."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                          %pcn, you have the",
        "<ce>                       thanks of all our clergy.",
        "<ce>                             The evil has",
        "<ce>                         been destroyed. As I",
        "<ce>                     promised, here is _gold_ gold",
        "<ce>                        pieces for your reward."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "__qgiver_ are very interested in ___dungeon_ suddenly."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The Evil is still within ___dungeon_, but it's changed its form."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "__qgiver_ destroyed an Evil within ___dungeon_ few knew existed."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "You're the destroyer of The _evilfocus_, of course, I remember you."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "The _evilfocus_ yet thrives. I have nothing for you but scorn."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A member of __qgiver_",
        " in ___qgiver_ named",
        " _qgiver_ charged me",
        " with the task of destroying",
        " the evil _evilfocus_ in",
        " the ___dungeon_. It",
        " must be done within =traveltime_",
        " days or the evil will be",
        " unleashed upon an innocent",
        " world. Or mostly innocent anyway."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                   As you reach for the _evilfocus_",
        "<ce>                 it transforms into a beautiful woman.",
        "<ce>                                    ",
        "<ce>                      \"What a tasty young mortal!",
        "<ce>                       I see you came to destroy",
        "<ce>                        the _evilfocus_. I have",
        "<ce>                       a better idea. If I give",
        "<ce>                      you this magic _magicitem_,",
        "<ce>                       you go back to the temple",
        "<ce>                        and tell them that you",
        "<ce>                    couldn't find the _evilfocus_.",
        "<ce>                      They can hardly blame you,",
        "<ce>                        and you get to keep the",
        "<ce>                             _magicitem_.\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                        \"Then die like the pious",
        "<ce>                            mortal you are!\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>  The curse is lifted. You should report to _qgiver_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>  __qgiver_'s wrath will not",
        "<ce> be easily placated for this betrayal."
      ]
    }
  ]
};
