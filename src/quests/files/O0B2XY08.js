// Translated from vendor/dfu-quests/Quests/O0B2XY08.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B2XY08",
  "title": "A Prized Herb",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B2XY08.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Steal the _drugs_ from _mansion_ in __mansion_",
        "done": {
          "item": "_drugs_"
        },
        "mark": "_mansion_"
      },
      {
        "id": "return",
        "text": "Slip the _drugs_ to _qgiver_ in ___qgiver_",
        "open": {
          "item": "_drugs_"
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _drugs_ went into _qgiver_'s pocket, and nobody saw a thing.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _drugs_ never reached _qgiver_ in time.",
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
    "_drugs_": {
      "item": "drug"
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
        "place item _drugs_ at _mansion_ ",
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
        "toting _drugs_ and _qgiver_ clicked ",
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
        "clicked item _drugs_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _S.07_ and _traveltime_ ",
        "make _drugs_ permanent "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                         _qgiver_ is my name.",
        "<ce>                      This one is a little touchy,",
        "<ce>                        %pcf. I have _gold_ gold",
        "<ce>                       for you if you will steal",
        "<ce>                         some _drugs_ for me. I",
        "<ce>                      assume you know what _drugs_",
        "<ce>                      is? It's a highly addictive",
        "<ce>                       herb. Do you want the job?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                       If word leaks out of this",
        "<ce>                      job, you know who I'll come",
        "<ce>                           looking for %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                           Go to __mansion_.",
        "<ce>                            Find _mansion_.",
        "<ce>                           Steal the _drugs_.",
        "<ce>                Bring it back within =traveltime_ days,",
        "<ce>                          and you'll get paid."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Just slip them into my pocket.",
        "<ce>                     Good. I don't think anyone saw",
        "<ce>                     you do it. Here's your _gold_",
        "<ce>                              gold, %pcn."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Everyone's wondering where the _drugs_ trade in __mansion_ is coming from."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "There was a _drugs_ dealer living in _mansion_ in __mansion_ but he's moved."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_mansion_ in __mansion_ was robbed, but the owner isn't going to the magistrate."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Just be casual, %pcf. The _drugs_ deal is still hot in the air."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                         %oth, %pcf. I thought",
        "<ce>                    I could trust you to get me that",
        "<ce>                    _drugs_. Apparently, if you want",
        "<ce>                     a job done right, kill the %ra",
        "<ce>                         involved first. Go to",
        "<ce>                             Oblivion, kid."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of the",
        " Thieves Guild in  ___qgiver_",
        " will pay me to steal some",
        " _drugs_ from _mansion_",
        " in __mansion_.",
        " I have to get back to him in",
        " =traveltime_ days for my money."
      ]
    }
  ]
};
