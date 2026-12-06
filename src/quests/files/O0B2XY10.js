// Translated from vendor/dfu-quests/Quests/O0B2XY10.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B2XY10",
  "title": "A Treasured Potion",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B2XY10.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Lift the _potion_ from _alchemyshop_ in __alchemyshop_",
        "done": {
          "item": "_potion_"
        },
        "mark": "_alchemyshop_"
      },
      {
        "id": "return",
        "text": "Bring the _potion_ to _qgiver_ in ___qgiver_",
        "open": {
          "item": "_potion_"
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _potion_ is _qgiver_'s now, and the fee is yours.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _potion_ never reached _qgiver_ in time.",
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
    "_potion_": {
      "item": "Elixir_vitae"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_alchemyshop_": {
      "place": "remote apothecary"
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
        "place item _potion_ at _alchemyshop_ ",
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "pc at _alchemyshop_ set _S.01_ "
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
        "toting _potion_ and _qgiver_ clicked ",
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
        "clicked item _potion_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _traveltime_ and _S.07_ ",
        "make _potion_ permanent "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                           %pcn, my name is",
        "<ce>                        _qgiver_. I have a line",
        "<ce>                         on a _potion_. I need",
        "<ce>                         someone to lift it for",
        "<ce>                      me. I'll pay you _gold_ gold",
        "<ce>                       to do it. What do you say?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                       Let me know when you want",
        "<ce>                        to get real work, %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                          At _alchemyshop_ in",
        "<ce>                        __alchemyshop_ you will",
        "<ce>                         find a _potion_. Take",
        "<ce>                        it and bring it to me in",
        "<ce>                      =traveltime_ days, and I'll",
        "<ce>                        pay you. That's not too",
        "<ce>                           tough now, is it?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                         Not bad, %pcn. Here's",
        "<ce>                           your _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_alchemyshop_ has some of the best ingredients in __alchemyshop_.",
        "<--->",
        "If you want just about anything, go to _alchemyshop_ in __alchemyshop_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "There was a rare _potion_ in _alchemyshop_, but it's in a safer place now."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Someone stole a bottle of _potion_ right out of _alchemyshop_. What cheek!"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Sure, I remember you, %pcf. The _potion_, right?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  Don't tell me. You went all the way",
        "<ce>                      to _alchemyshop_, found the",
        "<ce>                       _potion_, and accidentally",
        "<ce>                    drank it, right? %oth, different",
        "<ce>                         thief, same old story."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_, a Thieves Guild member",
        " in ___qgiver_ offered me a job to",
        " steal a _potion_ from",
        " _alchemyshop_ in",
        " __alchemyshop_. I have",
        " =traveltime_ days to get it to %g2."
      ]
    }
  ]
};
