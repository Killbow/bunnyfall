// Translated from vendor/dfu-quests/Quests/A0C01Y09.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C01Y09",
  "title": "The Birthday Present",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C01Y09.txt",
  "sheet": {
    "objectives": [
      {
        "id": "buy",
        "text": "Buy the _item_ from _merchant_ at _store_ for 20 gold",
        "done": {
          "task": "_S.04_"
        },
        "mark": "_store_"
      },
      {
        "id": "sister",
        "text": "Bring the _item_ to _sister_ instead, as she begs",
        "optional": true,
        "open": {
          "task": "_S.09_"
        },
        "done": {
          "all": [
            {
              "task": "_S.12_"
            },
            {
              "task": "_S.09_"
            }
          ]
        }
      },
      {
        "id": "deliver",
        "text": "Bring the _item_ to _questg_ in ___questg_ before _sister_'s birthday",
        "open": {
          "task": "_S.04_"
        },
        "done": {
          "task": "_S.13_"
        },
        "fail": {
          "task": "_S.12_"
        }
      }
    ],
    "branches": [
      {
        "id": "present",
        "text": "Whose hands will the _item_ reach?",
        "choices": [
          {
            "id": "brother",
            "text": "Give it to _questg_",
            "sets": "_S.13_"
          },
          {
            "id": "sister",
            "text": "Give it to _sister_",
            "sets": "_S.12_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "complicit",
        "text": "_sister_ warned you what the _item_ was for, and you sold it to _questg_ anyway.",
        "on": {
          "all": [
            {
              "task": "_S.13_"
            },
            {
              "task": "_S.09_"
            }
          ]
        },
        "pay": "standard",
        "legal": -3
      },
      {
        "id": "delivered",
        "text": "_questg_ has the _item_ for the celebration, and you have your pay.",
        "on": {
          "task": "_S.13_"
        },
        "pay": "standard"
      },
      {
        "id": "saved",
        "text": "You gave the _item_ to _sister_, and her brother's poison will never be brewed.",
        "on": {
          "all": [
            {
              "task": "_S.12_"
            },
            {
              "task": "_S.09_"
            }
          ]
        },
        "pay": "none",
        "legal": 3
      },
      {
        "id": "spoiled",
        "text": "You handed the _item_ to _sister_ herself, and _questg_ paid you nothing.",
        "on": {
          "task": "_S.12_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The birthday came and went without the _item_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Commoners"
  },
  "cast": {
    "_item_": {
      "item": "large_plant"
    },
    "_gold_": {
      "item": "gold"
    },
    "_questg_": {
      "person": "face 4 group Questor"
    },
    "_sister_": {
      "person": "face 2 group Resident2 female local"
    },
    "_merchant_": {
      "person": "face 1 faction The_Merchants local"
    },
    "_item0_": {
      "place": "local house2"
    },
    "_store_": {
      "place": "local generalstore"
    },
    "_questtime_": {
      "clock": "31.00:00 0 flag 1 range 0 1"
    },
    "_shortdelay_": {
      "clock": "01:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _questtime_ ",
        "log 1025 step 0 ",
        "pick one of _S.01_ _S.02_ _S.01_ _S.02_ ",
        "create npc _sister_ ",
        "place npc _merchant_ at _store_ "
      ]
    },
    {
      "head": "_questtime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _S.01_",
      "do": []
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "variable _S.03_",
      "do": []
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked _merchant_ and at least 20 gold otherwise do _S.05_ ",
        "get item _item_ ",
        "say 1040 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "say 1041 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "toting _item_ and _questg_ clicked ",
        "prompt 1013 yes _S.13_ no _S.11_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "clicked npc _sister_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _S.07_ and _S.01_ ",
        "say 1050 "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _S.07_ and _S.02_ ",
        "say 1051 "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "toting _item_ and _sister_ clicked ",
        "prompt 1011 yes _S.12_ no _S.11_ "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "get item _item_ "
      ]
    },
    {
      "head": "variable _S.12_",
      "do": []
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "give pc _gold_ "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when _S.01_ and _S.12_ ",
        "say 1060 "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "when _S.02_ and _S.12_ ",
        "say 1061 "
      ]
    },
    {
      "head": "_shortdelay_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "when _S.06_ or _S.10_ ",
        "start timer _shortdelay_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                   Excuse me? _questg_ is the name.",
        "<ce>                   I don't know how I feel about you,",
        "<ce>              but I do need a favor. My sister, _sister_,",
        "<ce>              is having a birthday next month and I could",
        "<ce>              really use some _item_ for the celebration.",
        "<ce>            It's worth _gold_ gold pieces. What do you say?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Just as well, I suppose. Good day.",
        "                                     <--->",
        "<ce>                            Sorry I asked.",
        "                                     <--->",
        "<ce>                  Then we never talked. I'd hate for",
        "<ce>                       you to spoil the surprise.",
        "                                     <--->",
        "<ce>                 Whatever. It was easy gold, you know.",
        "                                     <--->",
        "<ce>             Leave me then. I have a celebration to plan."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    Excellent! You are a smart one.",
        "<ce>                    This is easy gold. Go to _store_",
        "<ce>                and find _merchant_. %G has the specific",
        "<ce>                   _item_ I need. Remember, there is",
        "<ce>                   only a month 'til the celebration.",
        "                                     <--->",
        "<ce>          Very good. This is easy gold. You'll have to go to",
        "<ce>                 _store_ to find the exact kind I need.",
        "<ce>                 Talk to _merchant_. %G runs the place."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>             Very good, %pcn. Here's the gold I promised."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                  I hear that _questg_ really doesn't",
        "<ce>                  like %g3 sister, _sister_. And %g is",
        "<ce>                         about to get married."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                 Did you hear that _sister_ uncovered",
        "<ce>                       an attempt to poison %g2?"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                     _sister_ was found dead! And",
        "<ce>                   on the eve of %g3 wedding day, too."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                 Ahem. Well, yes. I suppose since you",
        "<ce>                  did get that... item for my sister's",
        "<ce>                     nuptials, I do owe you a debt."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 Traitor! I send you on a simple fetch",
        "<ce>                   mission and you have to blab it to",
        "<ce>                 _sister_. You'll get no help from me."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                     You are carrying the _item_.",
        "<ce>                  Do you want to give it to _sister_?"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                     You are carrying the _item_.",
        "<ce>                       Do you want to give it to",
        "<ce>                               _questg_?"
      ]
    },
    {
      "id": 1025,
      "lines": [
        "%qdt:",
        " I have promised _questg_ of ___questg_",
        " that I will obtain some _item_ from",
        " _merchant_ at _store_",
        " in return for _gold_ gold pieces. I must return with",
        " the _item_ before the birthday celebration",
        " of _questg_'s sister, _sister_,",
        " which is in one month."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                     Hello. Yes, I am _merchant_.",
        "<ce>               Some _item_? Yes, I have it. I'll take your",
        "<ce>              20 gold pieces and you can have the _item_.",
        "<ce>                        Thanks for stopping by."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                     Hello. Yes, I am _merchant_.",
        "<ce>               Some _item_? Yes, I have it. I'll take your",
        "<ce>              20 gold pieces and you can have the _item_.",
        "<ce>             Oh, I'm sorry. You don't seem to have enough",
        "<ce>                         gold to pay for that."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                   Hello? Why are you here? You say",
        "<ce>                       _questg_ wants some _item_",
        "<ce>           for my birthday celebration? Oh, what a wonderful",
        "<ce>               idea! I promise not to spoil the surprise!"
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>                 Hello? How did you get in here? What?",
        "<ce>                  _questg_ asked you to bring %g2 some",
        "<ce>                 _item_? Oh my... do you have any idea",
        "<ce>                   what he plans to do with it? I do.",
        "<ce>                    _item_ is part of a potion that",
        "<ce>               my loving brother likes to make. A potion",
        "<ce>                that kills. You must not give it to %g2!",
        "<ce>                    Please! Bring the _item_ to me.",
        "<ce>                 You must do this or I may be killed!"
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>                        I'll take it, I guess.",
        "<ce>                  But doesn't this ruin the surprise?",
        "<ce>                      You are a strange one, %pcn."
      ]
    },
    {
      "id": 1061,
      "lines": [
        "<ce>                     Thank you. My brother cannot",
        "<ce>                    use it now. You have done well.",
        "<ce>                               Thank you."
      ]
    }
  ]
};
