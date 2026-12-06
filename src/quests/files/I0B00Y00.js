// Translated from vendor/dfu-quests/Quests/I0B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "I0B00Y00",
  "title": "A Special Plant",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/I0B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "fetch",
        "text": "Get the _item_ from _chemist_ at __chemist_ in ___chemist_",
        "done": {
          "task": "_npcclicked_"
        }
      },
      {
        "id": "bring",
        "text": "Bring the _item_ to _questgiver_ in ___questgiver_",
        "open": {
          "task": "_npcclicked_"
        },
        "done": {
          "task": "_qgclicked_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The temple's healer has the _item_, and you have the symbol of Stendarr.",
        "on": {
          "task": "_qgclicked_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _item_ never reached the Temple of Stendarr.",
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
    "_reward_": {
      "item": "common_symbol"
    },
    "_item_": {
      "item": "large_plant"
    },
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_chemist_": {
      "person": "group Chemist remote"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 1 4"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1030 step 0 "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _pcgetsgold_",
      "do": []
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "clicked npc _chemist_ say 1010 ",
        "get item _item_ "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "toting _item_ and _questgiver_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_qgclick2_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclick2_ and not _qgclicked_",
        "say 1003",
        "clear _clearclick_ _qgclick2_"
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "variable _S.05_",
      "do": []
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _npcclicked_ and _1stparton_ ",
        "make _item_ permanent "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                    Our healer needs some sort of a",
        "<ce>                   special plant, called _item_, for",
        "<ce>                     his healing potions. I cannot",
        "<ce>                     offer you much, but I can give",
        "<ce>                   you the holy symbol of the Temple",
        "<ce>                     of Stendarr if you'd bring us",
        "<ce>                    some _item_ for our sacred duty."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    Unfortunately, such is a common",
        "<ce>                    response. We cannot offer great",
        "<ce>                      piles of gold and jewelry to",
        "<ce>                     entice questers. Nevertheless,",
        "<ce>                     I am particularly disappointed",
        "<ce>                        in you, %pcf. I expected",
        "<ce>                           a nobler response."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  You have a kind heart indeed, %pcf.",
        "<ce>                  The _item_ we need is at a place in",
        "<ce>                     ___chemist_ called __chemist_.",
        "<ce>                           A =chemist_ named",
        "<ce>                         _chemist_ will give it",
        "<ce>                   to us for free if you are there in",
        "<ce>                    =1stparton_ days or less. Please",
        "<ce>                    do hurry, %pcf. We have a great",
        "<ce>                    many injured innocents to heal."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                    I am always happy to talk with",
        "<ce>                         thee, %pcf, but please",
        "<ce>                       do not delay in getting us",
        "<ce>                              that _item_."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Is that _item_ you have, %pcf?",
        "<ce>                   Oh, thank Stendarr. Please accept",
        "<ce>                      our humble offering of this",
        "<ce>                          symbol of our order."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The Temple of Stendarr is the only purely philanthropic order I can think of.",
        "<--->",
        "Mother waits for the healer at the Temple of Stendarr. Her condition is bad."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "My sister died waiting for that damned healer at the Temple of Stendarr.",
        "<--->",
        "I hear the Temple's healer couldn't get the herbs he needed in time."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "They had a few scary moments at the Temple. More injured people than usual.",
        "<--->",
        "The god Stendarr was watching over His Temple, that's for certain."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "It would be unkind not to speak with one who brought us the _item_, %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I will control my temper, but didst thou forget the _item_, %pcf?",
        "<--->",
        "Perhaps you'd like to speak to those who died because you did not get the _item_."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                     Here's the _item_, %pcf. Now",
        "<ce>                    hurry back to the Temple. There are",
        "<ce>                    many there waiting to be healed."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " The Temple of Stendarr in",
        " ___questgiver_ has offered me",
        " the symbol of their order if I would",
        " find some _item_ and deliver it to them",
        " in =1stparton_ days.",
        " Someone named _chemist_ in",
        " ___chemist_ in a place called",
        " __chemist_ is willing to give some",
        " if I am able to get there in time."
      ]
    }
  ]
};
