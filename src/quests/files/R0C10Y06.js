// Translated from vendor/dfu-quests/Quests/R0C10Y06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y06",
  "title": "The Heirloom",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y06.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Find _questgiver_'s _item_ in the orcs' hideout, ___itemdung_",
        "done": {
          "task": "_pchasitem_"
        },
        "mark": "_itemdung_"
      },
      {
        "id": "return",
        "text": "Bring the _item_ back to _questgiver_ in ___questgiver_",
        "open": {
          "task": "_pchasitem_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The heirloom is home, and the orcs' ransom went to you instead.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_questgiver_ paid the orcs their ransom, and your reward with it.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Nobility"
  },
  "cast": {
    "_item_": {
      "item": "trinket"
    },
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_itemdung_": {
      "place": "remote dungeon1"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _item_ at _itemdung_ ",
        "start timer _1stparton_ ",
        "reveal _itemdung_ ",
        "log 1010 step 0 "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _item_ and _questgiver_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_pchasitem_ task:",
      "do": [
        "clicked item _item_ say 1011 "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "make _item_ permanent ",
        "change repute with _questgiver_ by -5 ",
        "end quest "
      ]
    },
    {
      "head": "variable _qgclicked_",
      "do": []
    },
    {
      "head": "variable _clearclick_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                I have a _item_ that's very precious to",
        "<ce>              me. It's been handed down from generation to",
        "<ce>                generation in my family. Knowing this, a",
        "<ce>                small pack of orcish bandits have stolen",
        "<ce>                it and are holding it for ransom. I have",
        "<ce>                no intention of rewarding them for this",
        "<ce>                 outrage. On the other hand, I will pay",
        "<ce>              the full amount of the ransom, _reward_ gold",
        "<ce>                 pieces to you if you would go to their",
        "<ce>                   hideout and steal the _item_ back.",
        "<ce>                               Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      %oth! You will not do this",
        "<ce>                  for me? Then I will have to pay the",
        "<ce>                    ransom. You disappoint me, %pcf."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  Good. Now, I am given to understand",
        "<ce>                  that the orcs' hideout is in the old ruin,",
        "<ce>                      ___itemdung_. That's where,",
        "<ce>                  I suppose, they're keeping my _item_",
        "<ce>               as well. If you're not back in =1stparton_",
        "<ce>                  days, I'll presume you haven't found",
        "<ce>                 the _item_, and will give your reward",
        "<ce>                money to the orcs as ransom. Don't fail",
        "<ce>                      me on this, %pcf. Good luck."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                      I don't want to talk, %pcf.",
        "<ce>                      I want my _item_. Go get it."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                 Somehow I knew you'd find my _item_,",
        "<ce>                       %pcf. I will happily give",
        "<ce>                   you the gold I was saving for the",
        "<ce>                  _item_'s ransom. I cannot thank you",
        "<ce>                                enough."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There's a bunch of orcs hanging out at ___itemdung_.",
        "<--->",
        "Those orcs at ___itemdung_ are figuring they'll get rich off _questgiver_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The orcs at ___itemdung_ cleared out after _questgiver_ paid them off.",
        "<--->",
        "_questgiver_ is apparently furious at some %ra adventurer."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                 A bunch of orcs are complaining that",
        "<ce>                 _questgiver_ stole a relic of theirs.",
        "                                     <--->",
        "<ce>               ___itemdung_ is apparently not as secure",
        "<ce>                   a hiding spot as one might think."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>           Hello again, my young friend. I haven't forgotten",
        "<ce>                    about the orc affair, you know.",
        "                                     <--->",
        "I hope you haven't spent all my reward gold already, my friend."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                         Go to Oblivion, %pcf.",
        "<ce>                   I haven't forgot about you failing",
        "<ce>                         that mission of mine."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        "_questgiver_ of",
        " __questgiver_ in ___questgiver_",
        " has sent me to ___itemdung_ to",
        " find an old family heirloom, a _item_",
        " stolen by a band of orcs. If I do not",
        " have it back in _questgiver_'s",
        " hands in =1stparton_ days, %g will",
        " pay the ransom, and my reward gold",
        " will be gone."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "You have found the _item_."
      ]
    }
  ]
};
