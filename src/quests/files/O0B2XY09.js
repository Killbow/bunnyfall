// Translated from vendor/dfu-quests/Quests/O0B2XY09.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B2XY09",
  "title": "The Rich Merchant",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B2XY09.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Pinch the _coastal_ from _mansion_ in __mansion_",
        "done": {
          "item": "_coastal_"
        },
        "mark": "_mansion_"
      },
      {
        "id": "return",
        "text": "Bring the _coastal_ back to _qgiver_ at __qgiver_ in ___qgiver_",
        "open": {
          "item": "_coastal_"
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The merchant's _coastal_ turned out better than hoped, and you were paid for it.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The merchant kept his _coastal_.",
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
    "_coastal_": {
      "item": "mineral"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mansion_": {
      "place": "remote generalstore"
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
        "place item _coastal_ at _mansion_ ",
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
        "toting _coastal_ and _qgiver_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_guard1_ task:",
      "do": [
        "create foe _F.00_ every 2 minutes 1 times with 10% success "
      ]
    },
    {
      "head": "_guard2_ task:",
      "do": [
        "create foe _F.01_ every 2 minutes 1 times with 10% success "
      ]
    },
    {
      "head": "_guard3_ task:",
      "do": [
        "create foe _F.02_ every 2 minutes 1 times with 10% success "
      ]
    },
    {
      "head": "_guard4_ task:",
      "do": [
        "create foe _F.03_ every 2 minutes 1 times with 10% success "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "clicked item _coastal_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _S.07_ and _traveltime_ ",
        "make _coastal_ permanent "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       You can call me _qgiver_.",
        "<ce>                     I have wind of some _coastal_",
        "<ce>                      that some pig of a merchant",
        "<ce>                       just bought. I want you to",
        "<ce>                       pinch it an bring it here.",
        "<ce>                       I'll pay you _gold_ gold.",
        "<ce>                          Are you interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                           Move along %pcn.",
        "<ce>                         I need to find a thief",
        "<ce>                          worthy of the name."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                          In __mansion_ go to",
        "<ce>                        _mansion_. It shouldn't",
        "<ce>                        be too tough to find the",
        "<ce>                         _coastal_. Get it back",
        "<ce>                      to me in =traveltime_ days,",
        "<ce>                          and I'll pay you. No",
        "<ce>                            questions? Good."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        Oh ho! This shipment is",
        "<ce>                       better than I had thought.",
        "<ce>                        Here's your _gold_ gold",
        "<ce>                        %pcn. Don't spend it all",
        "<ce>                           on drink or vice."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "A new shipment of _coastal_ came into __mansion_. No one knows exactly where."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Someone must've found the _coastal_ in __mansion_. They're shipping it out again."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Turns out where they were keeping the _coastal_ was robbed the other day."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Now, you ain't spending that gold on drink or vice, are you, %pcf?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  What do you want? I told you where",
        "<ce>                 to find the _coastal_, but you diddled",
        "<ce>               around until it didn't do no one no good.",
        "<ce>                     Just get out, %pcf. Yer giving",
        "<ce>                             me a headache."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " the Thieves Guild has hired",
        " me to steal some _coastal_",
        " from _mansion_ in",
        " __mansion_. I have to get",
        " it back to __qgiver_",
        " in ___qgiver_ in =traveltime_",
        " days for my payment."
      ]
    }
  ]
};
