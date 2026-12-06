// Translated from vendor/dfu-quests/Quests/R0C10Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y00",
  "title": "Jewel Smuggling",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "emerald",
        "text": "Deliver the emerald to _npc1_ at __npc1_ in ___npc1_",
        "done": {
          "task": "_S.03_"
        }
      },
      {
        "id": "deliver",
        "text": "Bring the _item2_ to _npc2_ at __npc2_ in ___npc2_",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_S.04_"
        }
      }
    ],
    "branches": [
      {
        "id": "thief",
        "text": "A Thieves Guild cutpurse knows of the emerald and will let you off easy if you hand it over.",
        "choices": [
          {
            "id": "surrender",
            "text": "Hand over the emerald",
            "sets": "_S.11_"
          },
          {
            "id": "refuse",
            "text": "Refuse, and fight on",
            "sets": "_no_"
          }
        ]
      }
    ],
    "success": "delivered",
    "outcomes": [
      {
        "id": "defied",
        "text": "You faced down the Thieves Guild, and the _item2_ reached _npc2_ all the same.",
        "on": {
          "all": [
            {
              "task": "_S.04_"
            },
            {
              "task": "_no_"
            }
          ]
        },
        "pay": "greater",
        "standing": {
          "The_Thieves_Guild": -3
        }
      },
      {
        "id": "delivered",
        "text": "The _item2_ reached _npc2_, and _questgiver_ will not forget your discretion.",
        "on": {
          "task": "_S.04_"
        },
        "pay": "standard"
      },
      {
        "id": "surrendered",
        "text": "You handed the emerald to the Thieves Guild, and _questgiver_'s smuggling run died with it.",
        "on": {
          "task": "_S.11_"
        },
        "pay": "none",
        "standing": {
          "The_Thieves_Guild": 2
        },
        "failure": true
      },
      {
        "id": "failed",
        "text": "The delivery ran out of time, and _questgiver_ is mad as hell at you.",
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
      "item": "gold"
    },
    "_item1_": {
      "item": "emerald"
    },
    "_item2_": {
      "item": "drug"
    },
    "_questgiver_": {
      "person": "face 136 group Questor"
    },
    "_npc1_": {
      "person": "group Local_3.0 remote"
    },
    "_npc2_": {
      "person": "face 248 group Shopkeeper remote"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 1 4"
    },
    "_2ndparton_": {
      "clock": "00:00 0 flag 1 range 1 4"
    },
    "_thief_": {
      "foe": "is Thief"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1011 step 0 ",
        "get item _item1_ ",
        "create npc _npc1_ "
      ]
    },
    {
      "head": "variable _pcgetsgold_",
      "do": []
    },
    {
      "head": "variable _pchasitem1_",
      "do": []
    },
    {
      "head": "variable _pchasitem2_",
      "do": []
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "toting _item1_ and _npc1_ clicked ",
        "start timer _2ndparton_ ",
        "log 1012 step 1 ",
        "get item _item2_ ",
        "say 1010 ",
        "create npc _npc2_ "
      ]
    },
    {
      "head": "until _S.03_ performed:",
      "do": [
        "create foe _thief_ every 10 minutes 5 times with 50% success "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "toting _item2_ and _npc2_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "when _1stparton_ and not _S.03_ ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "variable _1stparton_",
      "do": []
    },
    {
      "head": "_2ndparton_ task:",
      "do": [
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "injured _thief_ ",
        "prompt 1020 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "have _item1_ set _S.11_ "
      ]
    },
    {
      "head": "variable _no_",
      "do": []
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "give item _item1_ to _thief_ ",
        "say 1021 ",
        "restrain foe _thief_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "when _queston_ or _2ndparton_ ",
        "make _item2_ permanent ",
        "make _item1_ permanent "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>             If you are available for hire, I need someone",
        "<ce>            reliable to carry out a certain, covert mission.",
        "<ce>            It might be rather time-consuming, but I assure",
        "<ce>             you that you will be suitably compensated. Are",
        "<ce>                            you interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>              Really? Too busy, perhaps. That is a shame."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>            Very good. I'm giving you an emerald for you to",
        "<ce>                       give my contact, _npc1_ of",
        "<ce>                    ___npc1_.  %G will be waiting in",
        "<ce>                      __npc1_.  The item needs to",
        "<ce>               be there in =1stparton_ days. That's very",
        "<ce>                important. Once you've made it that far,",
        "<ce>                        _npc1_ will have further",
        "<ce>            instructions. I am counting on your discretion,",
        "<ce>                     %pcf, and you will be watched.",
        "<ce>                        Good luck and thank you."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>           I don't believe we have anything else to discuss",
        "<ce>                               right now.",
        "                                     <--->",
        "<ce>                            Do I know you?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Ah, good to see you %pcf. And the",
        "<ce>          _item2_ too. Excellent. And here is a _reward_ gold",
        "<ce>           reward for your effort and, I might add, for your",
        "<ce>              discretion. Your name will not be forgotten."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>       _questgiver_ is still in the smuggling business, I hear.",
        "                                     <--->",
        "<ce>      There's been an extraordinary increase in smuggling lately."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>      I hear _questgiver_ is mad as hell at some %ra adventurer."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>     No one knows who the kingpin is behind the _item2_ smuggling."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>            Ah, my occasional smuggler. How may I help you?",
        "                                     <--->",
        "<ce>       Hello again. I'm afraid I have no more deliveries needed."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                Crawling back to apologize for failing",
        "<ce>                 that mission, eh? Well, it's too late.",
        "                                     <--->",
        "<ce>                       You're the %ra who failed",
        "<ce>                   that delivery mission, aren't you?",
        "<ce>                            Go to Oblivion."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                Ah good. The last carrier _questgiver_",
        "<ce>           hired never found me and we had to hunt him down.",
        "<ce>             Most unpleasant.  Here's the _item2_. It goes",
        "<ce>                         to _npc2_, this =npc2_",
        "<ce>                         in ___npc2_. You need",
        "<ce>             to get it there in less than =2ndparton_ days.",
        "<ce>                            Good luck, %pcf."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " _questgiver_ of __questgiver_",
        " in ___questgiver_ has sent me to",
        " __npc1_ in ___npc1_",
        " to deliver an emerald to _npc1_.",
        " I have =1stparton_ days to accomplish this.",
        " Once there, I may be given further instructions."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " _npc1_ sent me",
        " on to ___npc2_ with a _item2_",
        " to bring to _npc2_ in a place",
        " called __npc2_. _npc1_",
        " described _npc2_ as a",
        " =npc2_. _npc2_ will",
        " give me my reward if I make it to %g2",
        " in =2ndparton_ days."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                    The Thieves Guild has word that",
        "<ce>                     you are carrying a gemstone of",
        "<ce>                    considerable value. Hand it over",
        "<ce>                       and I'll let you off easy."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                    Like taking coin from a child.",
        "<ce>                     Now, get out of my sight, you",
        "<ce>                          weak-kneed courier."
      ]
    }
  ]
};
