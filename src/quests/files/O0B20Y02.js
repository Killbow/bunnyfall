// Translated from vendor/dfu-quests/Quests/O0B20Y02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B20Y02",
  "title": "A Prized Item",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B20Y02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Steal the _magicitem_ from _mansion_ in __mansion_. It is guarded.",
        "done": {
          "item": "_magicitem_"
        },
        "mark": "_mansion_"
      },
      {
        "id": "return",
        "text": "Bring the _magicitem_ back to _qgiver_ at __qgiver_ in ___qgiver_",
        "open": {
          "item": "_magicitem_"
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _magicitem_ changed hands, and the man who is not called _qgiver_ paid the standard fee.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The deal is off: the _magicitem_ never came back.",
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
    "_magicitem_": {
      "item": "magic_item"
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
      "foe": "is 2 Spellsword"
    },
    "_F.01_": {
      "foe": "is Gargoyle"
    },
    "_F.02_": {
      "foe": "is Flesh_atronach"
    },
    "_F.03_": {
      "foe": "is Ghost"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _magicitem_ at _mansion_ ",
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
        "toting _magicitem_ and _qgiver_ clicked ",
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
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       Keep your voice down. My",
        "<ce>                      name is ... er, just call me",
        "<ce>                           _qgiver_. I have a",
        "<ce>                      guild job for you. Standard",
        "<ce>                        pay. Interested so far?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      Glad I didn't tell you any",
        "<ce>                     details. Now get out of here."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                         You need to steal the",
        "<ce>                       _magicitem_ from _mansion_",
        "<ce>                           in __mansion_. You",
        "<ce>                     have =traveltime_ days or the",
        "<ce>                       deal is off. Did I mention",
        "<ce>                       that the place is guarded?",
        "<ce>                      Could have sworn I said so."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Got the goods? Ah! Well done.",
        "<ce>                      Standard pay for this job is",
        "<ce>                    _gold_ gold pieces. Don't spend",
        "<ce>                          it all in one place."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_mansion_ in __mansion_ has an extensive collection of magical exotica."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "They moved the _magicitem_ out of _mansion_ for security's sake."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "That _magicitem_ was stolen from _mansion_. It's a real scandal."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Surprised to see me, %pcf? Thought I'd run off with the _magicitem_, maybe?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  They already moved the _magicitem_",
        "<ce>                       out of _mansion_, %pcf. In",
        "<ce>                 other words, you failed your mission.",
        "<ce>                             Now, go away."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_, (or so %g called %g2-self)",
        " of the guild contracted me to",
        " steal the _magicitem_ from",
        " _mansion_ in __mansion_.",
        " I have =traveltime_ days to get",
        " it back to %g2 in __qgiver_",
        " in ___qgiver_."
      ]
    }
  ]
};
