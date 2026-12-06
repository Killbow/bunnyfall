// Translated from vendor/dfu-quests/Quests/O0B10Y06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B10Y06",
  "title": "The Jewel Heist",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B10Y06.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Slip the _jewelry_ out of _mansion_ in __mansion_",
        "done": {
          "item": "_jewelry_"
        },
        "mark": "_mansion_"
      },
      {
        "id": "return",
        "text": "Get the _jewelry_ back to _qgiver_ in ___qgiver_",
        "open": {
          "item": "_jewelry_"
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _jewelry_ is out of _mansion_, and the guild fee is in your purse.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The heist went on without you.",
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
    "_jewelry_": {
      "item": "trinket"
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
      "foe": "is Grizzley_bear"
    },
    "_F.01_": {
      "foe": "is Giant_scorpion"
    },
    "_F.02_": {
      "foe": "is Ranger"
    },
    "_F.03_": {
      "foe": "is Thief"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _jewelry_ at _mansion_ ",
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
        "toting _jewelry_ and _qgiver_ clicked ",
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
      "head": "wizard0 task:",
      "do": [
        "clicked item _jewelry_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when wizard0 and _traveltime_ ",
        "make _jewelry_ permanent ",
        "change repute with _qgiver_ by -20 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       Here's somethin' right up",
        "<ce>                    your thing. Jewelry heist in the",
        "<ce>                      works. Want to get in on it?",
        "<ce>                         Standard guild pay of",
        "<ce>                          _gold_ gold pieces."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      See ya. Got to find a guild",
        "<ce>                       member who wants this job."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                        %oth, bloody brilliant.",
        "<ce>                          Go to the _mansion_",
        "<ce>                             in __mansion_.",
        "<ce>                           Find the _jewelry_",
        "<ce>                         and get it back here.",
        "<ce>                       Keep an eye open. There's",
        "<ce>                        supposed to be some sort",
        "<ce>                        of guardian in the dump."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                            Nice work %pcn.",
        "<ce>                         Here's your guild fee."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "They say _mansion_ is impenetrable."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Someone tried to break into _mansion_, but they failed."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_mansion_ got robbed. It seems barely conceivable.",
        "<--->",
        "If _mansion_ can get robbed, no place is safe."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "How are you doing, %pcf? Didn't spend all that _gold_ gold already, didja?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                      %oth, it's you. The guy who",
        "<ce>                      owns _mansion_ already moved",
        "<ce>                   the _jewelry_, so the whole thing",
        "<ce>                     is over. Thanks a lot for all",
        "<ce>                       your so-called hard work."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ in ___qgiver_",
        " freelanced me to slip the _jewelry_",
        " out of _mansion_",
        " in ___mansion_. I've",
        " got =traveltime_ days to get it back to %g2."
      ]
    }
  ]
};
