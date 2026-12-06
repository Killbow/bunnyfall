// Translated from vendor/dfu-quests/Quests/R0C10Y20.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y20",
  "title": "A Rare Ingredient",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y20.txt",
  "sheet": {
    "objectives": [
      {
        "id": "trade",
        "text": "Trade the _item1_ to _contact_ at __contact_ in ___contact_ for the _item2_",
        "done": {
          "task": "_pchasitem2_"
        }
      },
      {
        "id": "return",
        "text": "Bring the fresh _item2_ back to _questgiver_ in ___questgiver_",
        "open": {
          "task": "_pchasitem2_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_questgiver_'s alchemist has a most excellent _item2_, and you have your _reward_.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _item2_ never reached _questgiver_'s alchemist in time.",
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
    "_reward_": {
      "item": "gem"
    },
    "_item1_": {
      "item": "turquoise"
    },
    "_item2_": {
      "item": "skin"
    },
    "_questgiver_": {
      "person": "face 72 group Questor"
    },
    "_contact_": {
      "person": "face 80 group Chemist remote"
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
        "log 1015 step 0 ",
        "get item _item1_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _item2_ and _questgiver_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _qgclicked_",
      "do": []
    },
    {
      "head": "variable _npcclicked_",
      "do": []
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "make _item2_ permanent ",
        "make _item1_ permanent ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "variable _pchasitem1_",
      "do": []
    },
    {
      "head": "_pchasitem2_ task:",
      "do": [
        "toting _item1_ and _contact_ clicked ",
        "get item _item2_ ",
        "say 1010 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  How would you like to have a lovely",
        "<ce>                    _reward_ from my treasury, %pcf?",
        "<ce>                  My alchemist has ordered a very rare",
        "<ce>                  ingredient he needs for an important",
        "<ce>                   experiment and we need someone to",
        "<ce>                   pick it up. Do you think you could",
        "<ce>                           handle that, %pcf?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      Well, that's odd. You might",
        "<ce>                   try not to have such a mercenary's",
        "<ce>                              heart, %pcf."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                        Excellent, %pcf, I knew",
        "<ce>                      you would be game. Take this",
        "<ce>                       _item1_ down to __contact_",
        "<ce>                        in ___contact_. There's",
        "<ce>                           a =contact_ there",
        "<ce>                       by the name of _contact_.",
        "<ce>                    Ask %g2 to give you the _item2_",
        "<ce>                        %g's brought up from the",
        "<ce>                   south. Make sure you're there and",
        "<ce>                  back in =1stparton_ days. All righty",
        "<ce>                        then, %pcf. I'm relying",
        "<ce>                           on you. Don't make",
        "<ce>                             me regret it."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                          The _item2_, %pcf?",
        "<ce>                      Remember? And don't dawdle."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Good timing, %pcf. My alchemist",
        "<ce>                   will be so pleased -- it is a most",
        "<ce>                   excellent _item2_. As I promised,",
        "<ce>                         here is your _reward_.",
        "<ce>                           Pretty, isn't it?"
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_questgiver_'s alchemist once refused a chip of ebonium -- it wasn't \"fresh\".",
        "<--->",
        "_questgiver_'s alchemist always requires very fresh elements. Don't know why."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_questgiver_ is having trouble with %g3 alchemist. Very temperamental, I hear.",
        "<--->",
        "A whole batch of _questgiver_'s alchemist's potions had to be thrown away."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Really strange smells coming out of _questgiver_'s palace lately, you notice?",
        "<--->",
        "I saw this puff of red smoke rise out of _questgiver_'s palace like a bird."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Don't think for a minute I've forgotten you, %pcf. How are you, friend?",
        "<--->",
        "My alchemist wanted to thank you personally, %pcf, but he's busy. How are you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                    If my alchemist were here, he'd",
        "<ce>                         demand the _item2_ you",
        "<ce>                  were to retrieve, and then brain you",
        "<ce>                    with it. But, as it is, consider",
        "<ce>                      this a warning. Do not fail",
        "<ce>                       me in the future, should I",
        "<ce>                          need your services.",
        "<ce>                              That is all."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                      And you must be %pcf, sent",
        "<ce>                         by _questgiver_, yes?",
        "<ce>                      Well, here's that _item2_ %g",
        "<ce>                   wanted. You better hurry back with",
        "<ce>                  it -- %g3 alchemist has very strong",
        "<ce>                    feelings about the freshness of",
        "<ce>                   ingredients. Misplaced, of course.",
        "<ce>                     _item2_ doesn't spoil. Still,",
        "<ce>                    you know what they say about one",
        "<ce>                   man's poison ... Now hurry along."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        "I will be given a _reward_",
        " by _questgiver_ of __questgiver_,",
        " ___questgiver_, if I get a",
        " fresh _item2_ for %g2 from",
        " _contact_ in =1stparton_ days or",
        " less. _contact_ is in __contact_",
        " in ___contact_."
      ]
    }
  ]
};
